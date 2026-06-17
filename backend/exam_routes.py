"""Exam, session, event endpoints + PDF report."""
import io
import secrets as _secrets
import string
import zipfile
import json
from datetime import datetime, timezone
from typing import Optional, List, Dict, Set
from fastapi import APIRouter, HTTPException, Depends, Response, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from bson import ObjectId
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak
)
import base64
from PIL import Image as PILImage
import jwt
import os

from ws_bus import bus, LiveBus  # extracted for testability
from datetime import datetime, timezone
from typing import Optional, List, Dict, Set
from fastapi import APIRouter, HTTPException, Depends, Response, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from bson import ObjectId
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak
)
import base64
from PIL import Image as PILImage
import jwt
import os


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _gen_code(length=6):
    alphabet = string.ascii_uppercase + string.digits
    return "".join(_secrets.choice(alphabet) for _ in range(length))


# ----- Severity weights -----
SEVERITY_WEIGHT = {"low": 1, "medium": 3, "high": 7}

EVENT_DEFAULT_SEVERITY = {
    "no_face": "medium",
    "multi_face": "high",
    "looking_away": "low",
    "head_turn": "low",
    "tab_switch": "high",
    "audio_anomaly": "medium",
    "face_mismatch": "high",
    "face_match_ok": "low",
    "emotion_stress": "low",
    "emotion_confusion": "low",
    "session_start": "low",
    "session_end": "low",
}


# ----- (LiveBus moved to ws_bus.py) -----


class SnapshotIn(BaseModel):
    snapshot_b64: str


# ----- Schemas -----
class ExamCreate(BaseModel):
    title: str
    duration_minutes: int = Field(ge=1, le=600, default=60)
    instructions: Optional[str] = ""
    questions: List[dict] = []  # [{q, options:[], answer (optional)}]


class SessionStart(BaseModel):
    exam_code: str
    id_photo_b64: Optional[str] = None  # uploaded reference photo


class FaceMatchUpdate(BaseModel):
    matched: bool
    similarity: float


class EventIn(BaseModel):
    type: str
    severity: Optional[str] = None
    details: Optional[dict] = None
    snapshot_b64: Optional[str] = None
    client_ts: Optional[str] = None


def make_router(db, get_current_user):
    router = APIRouter(prefix="/api", tags=["exam"])

    # -------- Exams (teacher) --------
    @router.post("/exams")
    async def create_exam(body: ExamCreate, user=Depends(get_current_user)):
        if user["role"] != "teacher":
            raise HTTPException(403, "Only teachers can create exams")
        code = _gen_code()
        # Avoid collisions
        while await db.exams.find_one({"code": code}):
            code = _gen_code()
        doc = {
            "title": body.title,
            "code": code,
            "duration_minutes": body.duration_minutes,
            "instructions": body.instructions,
            "questions": body.questions,
            "teacher_id": str(user["_id"]),
            "teacher_name": user.get("name", ""),
            "created_at": _now_iso(),
            "active": True,
        }
        res = await db.exams.insert_one(doc)
        doc["id"] = str(res.inserted_id)
        doc.pop("_id", None)
        return doc

    @router.get("/exams")
    async def list_exams(user=Depends(get_current_user)):
        q = {} if user["role"] == "teacher" else {"active": True}
        if user["role"] == "teacher":
            q = {"teacher_id": str(user["_id"])}
        cursor = db.exams.find(q).sort("created_at", -1)
        out = []
        async for d in cursor:
            d["id"] = str(d.pop("_id"))
            out.append(d)
        return out

    @router.get("/exams/{exam_id}")
    async def get_exam(exam_id: str, user=Depends(get_current_user)):
        try:
            oid = ObjectId(exam_id)
        except Exception:
            raise HTTPException(400, "Bad exam id")
        d = await db.exams.find_one({"_id": oid})
        if not d:
            raise HTTPException(404, "Exam not found")
        d["id"] = str(d.pop("_id"))
        return d

    @router.get("/exams/by-code/{code}")
    async def get_exam_by_code(code: str, user=Depends(get_current_user)):
        d = await db.exams.find_one({"code": code.upper()})
        if not d:
            raise HTTPException(404, "Exam not found")
        d["id"] = str(d.pop("_id"))
        # don't leak teacher info beyond name
        return d

    # -------- Sessions --------
    @router.post("/sessions/start")
    async def start_session(body: SessionStart, user=Depends(get_current_user)):
        if user["role"] != "student":
            raise HTTPException(403, "Only students can start sessions")
        exam = await db.exams.find_one({"code": body.exam_code.upper()})
        if not exam:
            raise HTTPException(404, "Invalid exam code")
        # one active session per (student, exam)
        existing = await db.sessions.find_one({
            "exam_id": str(exam["_id"]),
            "student_id": str(user["_id"]),
            "status": "active",
        })
        if existing:
            existing["id"] = str(existing.pop("_id"))
            existing["exam"] = {**exam, "id": str(exam["_id"])}
            existing["exam"].pop("_id", None)
            return existing
        now = _now_iso()
        doc = {
            "exam_id": str(exam["_id"]),
            "exam_title": exam["title"],
            "student_id": str(user["_id"]),
            "student_name": user.get("name", ""),
            "student_email": user.get("email", ""),
            "started_at": now,
            "ended_at": None,
            "status": "active",
            "id_photo_b64": body.id_photo_b64,
            "face_matched": None,
            "face_similarity": None,
            "attention_score": 100,
            "severity_total": 0,
            "last_event_at": now,
            "last_status": "ok",
        }
        res = await db.sessions.insert_one(doc)
        doc["id"] = str(res.inserted_id)
        doc.pop("_id", None)
        doc["exam"] = {**exam, "id": str(exam["_id"])}
        doc["exam"].pop("_id", None)
        return doc

    @router.post("/sessions/{session_id}/face-match")
    async def update_face_match(session_id: str, body: FaceMatchUpdate,
                                 user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess or sess["student_id"] != str(user["_id"]):
            raise HTTPException(404, "Session not found")
        await db.sessions.update_one(
            {"_id": oid},
            {"$set": {"face_matched": body.matched,
                      "face_similarity": body.similarity}}
        )
        # Record an event
        ev_type = "face_match_ok" if body.matched else "face_mismatch"
        await db.events.insert_one({
            "session_id": session_id,
            "exam_id": sess["exam_id"],
            "type": ev_type,
            "severity": EVENT_DEFAULT_SEVERITY[ev_type],
            "details": {"similarity": body.similarity},
            "snapshot_b64": None,
            "ts": _now_iso(),
        })
        return {"ok": True}

    @router.post("/sessions/{session_id}/end")
    async def end_session(session_id: str, user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess:
            raise HTTPException(404, "Session not found")
        if sess["student_id"] != str(user["_id"]) and user["role"] != "teacher":
            raise HTTPException(403, "Forbidden")
        await db.sessions.update_one(
            {"_id": oid},
            {"$set": {"status": "ended", "ended_at": _now_iso()}}
        )
        await db.events.insert_one({
            "session_id": session_id,
            "exam_id": sess["exam_id"],
            "type": "session_end",
            "severity": "low",
            "details": {},
            "snapshot_b64": None,
            "ts": _now_iso(),
        })
        await bus.broadcast(sess["exam_id"], {
            "kind": "session_end", "session_id": session_id,
        })
        return {"ok": True}

    async def _assert_can_view_session(sess, user):
        if user["role"] == "student":
            if sess["student_id"] != str(user["_id"]):
                raise HTTPException(403, "Forbidden")
        elif user["role"] == "teacher":
            exam = await db.exams.find_one({"_id": ObjectId(sess["exam_id"])})
            if not exam or exam["teacher_id"] != str(user["_id"]):
                raise HTTPException(403, "Forbidden")

    @router.get("/sessions/{session_id}")
    async def get_session(session_id: str, user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess:
            raise HTTPException(404, "Session not found")
        await _assert_can_view_session(sess, user)
        sess["id"] = str(sess.pop("_id"))
        # Attach exam (with questions) so the student exam page can render them.
        try:
            exam = await db.exams.find_one({"_id": ObjectId(sess["exam_id"])})
            if exam:
                exam["id"] = str(exam.pop("_id"))
                sess["exam"] = exam
        except Exception:
            pass
        return sess

    # -------- Events --------
    @router.post("/sessions/{session_id}/events")
    async def post_event(session_id: str, body: EventIn,
                          user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess:
            raise HTTPException(404, "Session not found")
        if sess["student_id"] != str(user["_id"]):
            raise HTTPException(403, "Forbidden")
        sev = body.severity or EVENT_DEFAULT_SEVERITY.get(body.type, "low")
        weight = SEVERITY_WEIGHT.get(sev, 1)
        ev = {
            "session_id": session_id,
            "exam_id": sess["exam_id"],
            "type": body.type,
            "severity": sev,
            "details": body.details or {},
            "snapshot_b64": body.snapshot_b64,
            "ts": body.client_ts or _now_iso(),
        }
        await db.events.insert_one(ev)
        # update session
        new_attn = max(0, sess.get("attention_score", 100) - weight)
        await db.sessions.update_one(
            {"_id": oid},
            {"$set": {
                "attention_score": new_attn,
                "severity_total": sess.get("severity_total", 0) + weight,
                "last_event_at": ev["ts"],
                "last_status": sev,
            }},
        )
        # Broadcast to teacher WS subscribers
        await bus.broadcast(sess["exam_id"], {
            "kind": "event",
            "session_id": session_id,
            "student_name": sess.get("student_name"),
            "attention_score": new_attn,
            "last_status": sev,
            "event": {
                "type": body.type, "severity": sev,
                "ts": ev["ts"], "details": body.details or {},
            },
        })
        return {"ok": True, "attention_score": new_attn}

    @router.get("/sessions/{session_id}/events")
    async def list_events(session_id: str, user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess:
            raise HTTPException(404, "Session not found")
        await _assert_can_view_session(sess, user)
        cursor = db.events.find({"session_id": session_id}).sort("ts", -1)
        out = []
        async for d in cursor:
            d["id"] = str(d.pop("_id"))
            out.append(d)
        return out

    # -------- Teacher live monitoring --------
    @router.get("/exams/{exam_id}/sessions")
    async def exam_sessions(exam_id: str, user=Depends(get_current_user)):
        if user["role"] != "teacher":
            raise HTTPException(403, "Forbidden")
        cursor = db.sessions.find({"exam_id": exam_id}).sort("started_at", -1)
        out = []
        async for d in cursor:
            d["id"] = str(d.pop("_id"))
            # strip id photo to keep payload light
            d.pop("id_photo_b64", None)
            out.append(d)
        return out

    @router.get("/exams/{exam_id}/live")
    async def exam_live(exam_id: str, user=Depends(get_current_user)):
        """Returns sessions + latest 5 events each for live grid."""
        if user["role"] != "teacher":
            raise HTTPException(403, "Forbidden")
        cursor = db.sessions.find({"exam_id": exam_id})
        sessions = []
        async for d in cursor:
            sid = str(d["_id"])
            d["id"] = sid
            d.pop("_id", None)
            d.pop("id_photo_b64", None)
            # keep last_snapshot_b64 so tile can render it
            ev_cursor = db.events.find({"session_id": sid}).sort("ts", -1).limit(5)
            recent = []
            async for e in ev_cursor:
                e["id"] = str(e.pop("_id"))
                e.pop("snapshot_b64", None)
                recent.append(e)
            d["recent_events"] = recent
            sessions.append(d)
        return {"sessions": sessions}

    # -------- Lightweight snapshot heartbeat (no event) --------
    @router.post("/sessions/{session_id}/snapshot")
    async def push_snapshot(session_id: str, body: SnapshotIn,
                             user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess:
            raise HTTPException(404, "Session not found")
        if sess["student_id"] != str(user["_id"]):
            raise HTTPException(403, "Forbidden")
        await db.sessions.update_one(
            {"_id": oid},
            {"$set": {"last_snapshot_b64": body.snapshot_b64,
                      "last_snapshot_at": _now_iso()}},
        )
        await bus.broadcast(sess["exam_id"], {
            "kind": "snapshot",
            "session_id": session_id,
            "snapshot_b64": body.snapshot_b64,
        })
        return {"ok": True}

    # -------- Bulk ZIP report --------
    @router.get("/exams/{exam_id}/reports.zip")
    async def bulk_reports(exam_id: str, user=Depends(get_current_user)):
        if user["role"] != "teacher":
            raise HTTPException(403, "Forbidden")
        try:
            exam = await db.exams.find_one({"_id": ObjectId(exam_id)})
        except Exception:
            raise HTTPException(400, "Bad exam id")
        if not exam or exam["teacher_id"] != str(user["_id"]):
            raise HTTPException(403, "Forbidden")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            async for sess in db.sessions.find({"exam_id": exam_id}):
                sid = str(sess["_id"])
                events = []
                async for e in db.events.find({"session_id": sid}).sort("ts", 1):
                    events.append(e)
                pdf = _build_pdf(sess, events)
                safe_name = "".join(c for c in (sess.get("student_name") or "student")
                                    if c.isalnum() or c in "-_ ").strip().replace(" ", "_") or "student"
                zf.writestr(f"{safe_name}_{sid}.pdf", pdf)
        buf.seek(0)
        title = (exam.get("title") or "exam").replace(" ", "_")
        return Response(
            content=buf.getvalue(),
            media_type="application/zip",
            headers={"Content-Disposition": f'attachment; filename="{title}_reports.zip"'},
        )

    # -------- WebSocket: teacher live stream --------
    @router.websocket("/ws/exams/{exam_id}")
    async def ws_exam(ws: WebSocket, exam_id: str, token: Optional[str] = None):
        await ws.accept()
        # Auth via cookie or ?token=
        tok = token or ws.cookies.get("access_token")
        if not tok:
            await ws.close(code=4401)
            return
        try:
            payload = jwt.decode(tok, os.environ["JWT_SECRET"], algorithms=["HS256"])
            if payload.get("role") != "teacher":
                await ws.close(code=4403)
                return
        except Exception:
            await ws.close(code=4401)
            return
        # Verify teacher owns this exam
        try:
            exam = await db.exams.find_one({"_id": ObjectId(exam_id)})
        except Exception:
            await ws.close(code=4404)
            return
        if not exam or exam["teacher_id"] != payload["sub"]:
            await ws.close(code=4403)
            return
        await bus.join(exam_id, ws)
        try:
            await ws.send_text(json.dumps({"kind": "hello"}))
            while True:
                # We don't expect client messages; keep alive
                await ws.receive_text()
        except WebSocketDisconnect:
            pass
        except Exception:
            pass
        finally:
            await bus.leave(exam_id, ws)

    @router.post("/client-errors")
    async def report_client_error(body: dict, user=Depends(get_current_user)):
        doc = {
            "user_id": str(user["_id"]),
            "user_email": user.get("email"),
            "role": user.get("role"),
            "level": (body.get("level") or "warn")[:16],
            "message": str(body.get("message", ""))[:2000],
            "context": body.get("context") or {},
            "ua": str(body.get("ua", ""))[:300],
            "url": str(body.get("url", ""))[:500],
            "ts": _now_iso(),
        }
        await db.client_errors.insert_one(doc)
        return {"ok": True}

    # -------- PDF Report --------
    @router.get("/sessions/{session_id}/report.pdf")
    async def session_report(session_id: str, user=Depends(get_current_user)):
        try:
            oid = ObjectId(session_id)
        except Exception:
            raise HTTPException(400, "Bad session id")
        sess = await db.sessions.find_one({"_id": oid})
        if not sess:
            raise HTTPException(404, "Session not found")
        # Permission: teacher of that exam or the student
        if user["role"] == "student" and sess["student_id"] != str(user["_id"]):
            raise HTTPException(403, "Forbidden")
        if user["role"] == "teacher":
            exam = await db.exams.find_one({"_id": ObjectId(sess["exam_id"])})
            if not exam or exam["teacher_id"] != str(user["_id"]):
                raise HTTPException(403, "Forbidden")
        events = []
        async for e in db.events.find({"session_id": session_id}).sort("ts", 1):
            events.append(e)
        pdf_bytes = _build_pdf(sess, events)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="report-{session_id}.pdf"'
            },
        )

    return router


def _decode_b64_image(b64: str) -> Optional[io.BytesIO]:
    try:
        if b64.startswith("data:"):
            b64 = b64.split(",", 1)[1]
        raw = base64.b64decode(b64)
        img = PILImage.open(io.BytesIO(raw))
        img.thumbnail((300, 300))
        out = io.BytesIO()
        if img.mode != "RGB":
            img = img.convert("RGB")
        img.save(out, format="JPEG", quality=70)
        out.seek(0)
        return out
    except Exception:
        return None


def _build_pdf(sess: dict, events: list) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=LETTER, leftMargin=0.6 * inch,
                            rightMargin=0.6 * inch, topMargin=0.6 * inch,
                            bottomMargin=0.6 * inch)
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Heading1"], textColor=colors.HexColor("#0F172A"),
                        fontSize=20, spaceAfter=10)
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], textColor=colors.HexColor("#0F172A"),
                        fontSize=14, spaceAfter=6)
    body = ParagraphStyle("body", parent=styles["BodyText"], fontSize=10,
                          textColor=colors.HexColor("#1E293B"))
    mono = ParagraphStyle("mono", parent=styles["BodyText"], fontName="Courier",
                          fontSize=8, textColor=colors.HexColor("#475569"))

    story = []
    story.append(Paragraph("Proctoring Session Report", h1))
    story.append(Paragraph(
        f"<b>Student:</b> {sess.get('student_name','')}  &nbsp; "
        f"<b>Email:</b> {sess.get('student_email','')}", body))
    story.append(Paragraph(
        f"<b>Exam:</b> {sess.get('exam_title','')}  &nbsp; "
        f"<b>Status:</b> {sess.get('status','')}", body))
    story.append(Paragraph(
        f"<b>Started:</b> {sess.get('started_at','')}  &nbsp; "
        f"<b>Ended:</b> {sess.get('ended_at') or 'In progress'}", body))
    fm = sess.get("face_matched")
    fm_label = "Not verified" if fm is None else ("Matched" if fm else "Mismatched")
    sim = sess.get("face_similarity")
    sim_lbl = f"{sim:.2f}" if isinstance(sim, (int, float)) else "n/a"
    story.append(Paragraph(
        f"<b>ID Face Match:</b> {fm_label} (similarity {sim_lbl})", body))
    story.append(Spacer(1, 8))

    # Summary metrics
    attn = sess.get("attention_score", 100)
    total_events = len(events)
    high = sum(1 for e in events if e.get("severity") == "high")
    med = sum(1 for e in events if e.get("severity") == "medium")
    low = sum(1 for e in events if e.get("severity") == "low")
    summary_data = [
        ["Attention Score", "Total Events", "High", "Medium", "Low"],
        [str(attn), str(total_events), str(high), str(med), str(low)],
    ]
    t = Table(summary_data, colWidths=[1.4 * inch] * 5)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 6),
        ("TOPPADDING", (0, 0), (-1, 0), 6),
        ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F1F5F9")),
    ]))
    story.append(t)
    story.append(Spacer(1, 14))

    # Disclaimer
    story.append(Paragraph(
        "<i>This report surfaces flagged events for teacher review. It is not an automated "
        "verdict of cheating. All decisions remain with the instructor.</i>", body))
    story.append(Spacer(1, 12))

    # Events table
    story.append(Paragraph("Flagged Events Timeline", h2))
    rows = [["Timestamp", "Type", "Severity", "Details"]]
    sev_color = {"high": colors.HexColor("#DC2626"),
                 "medium": colors.HexColor("#EAB308"),
                 "low": colors.HexColor("#64748B")}
    for e in events:
        rows.append([
            (e.get("ts", "") or "").replace("T", " ")[:19],
            e.get("type", ""),
            (e.get("severity", "") or "").upper(),
            str(e.get("details") or "")[:60],
        ])
    et = Table(rows, colWidths=[1.6*inch, 1.4*inch, 0.9*inch, 2.7*inch])
    style_cmds = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#E2E8F0")),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("FONTNAME", (0, 1), (-1, -1), "Courier"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]
    for i, e in enumerate(events, start=1):
        c = sev_color.get(e.get("severity"), colors.HexColor("#64748B"))
        style_cmds.append(("TEXTCOLOR", (2, i), (2, i), c))
    et.setStyle(TableStyle(style_cmds))
    story.append(et)

    # Evidence snapshots
    snap_events = [e for e in events if e.get("snapshot_b64")]
    if snap_events:
        story.append(PageBreak())
        story.append(Paragraph("Evidence Snapshots", h2))
        for e in snap_events[:20]:
            img_buf = _decode_b64_image(e["snapshot_b64"])
            if not img_buf:
                continue
            story.append(Paragraph(
                f"<b>{e['type']}</b> &nbsp; <font color='#475569'>"
                f"{(e.get('ts','') or '').replace('T',' ')[:19]}</font>", body))
            story.append(Image(img_buf, width=3.2*inch, height=2.4*inch))
            story.append(Spacer(1, 8))

    doc.build(story)
    return buf.getvalue()
