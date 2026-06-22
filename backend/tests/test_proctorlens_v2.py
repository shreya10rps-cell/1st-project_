"""ProctorLens v2 tests: snapshots, WS broadcast, WS auth, bulk zip."""
import os
import io
import json
import uuid
import zipfile
import asyncio
import requests
import pytest
import websockets

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://exam-sentinel-8.preview.emergentagent.com").rstrip("/")
try:
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE = line.split("=", 1)[1].strip().rstrip("/")
except Exception:
    pass

WS_BASE = BASE.replace("https://", "wss://").replace("http://", "ws://")
TINY_B64 = ("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAA"
            "C0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=")


def _login(email, pw):
    s = requests.Session()
    s.headers["Content-Type"] = "application/json"
    r = s.post(f"{BASE}/api/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    tok = r.json().get("access_token") or s.cookies.get("access_token")
    return s, tok


@pytest.fixture(scope="module")
def teacher():
    return _login("teacher@proctorlens.com", "Teacher@123")


@pytest.fixture(scope="module")
def student():
    return _login("student@proctorlens.com", "Student@123")


@pytest.fixture(scope="module")
def exam(teacher):
    s, _ = teacher
    payload = {"title": "TEST_V2_" + uuid.uuid4().hex[:6], "duration_minutes": 30,
               "instructions": "x", "questions": []}
    r = s.post(f"{BASE}/api/exams", json=payload)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def session(student, exam):
    s, _ = student
    r = s.post(f"{BASE}/api/sessions/start",
               json={"exam_code": exam["code"], "id_photo_b64": TINY_B64})
    assert r.status_code == 200, r.text
    return r.json()


# ---------- Snapshot heartbeat ----------
def test_snapshot_ok_and_appears_in_live(student, teacher, exam, session):
    s_stu, _ = student
    s_t, _ = teacher
    sid = session["id"]
    r = s_stu.post(f"{BASE}/api/sessions/{sid}/snapshot", json={"snapshot_b64": TINY_B64})
    assert r.status_code == 200, r.text
    assert r.json().get("ok") is True
    live = s_t.get(f"{BASE}/api/exams/{exam['id']}/live").json()
    sess = next((x for x in live["sessions"] if x["id"] == sid), None)
    assert sess is not None
    assert sess.get("last_snapshot_b64") == TINY_B64


def test_snapshot_other_student_forbidden(session):
    other = requests.Session()
    other.headers["Content-Type"] = "application/json"
    em = f"TEST_snapother_{uuid.uuid4().hex[:8]}@p.com"
    rr = other.post(f"{BASE}/api/auth/register",
                    json={"email": em, "password": "Passw0rd!", "name": "O", "role": "student"})
    assert rr.status_code == 200, rr.text
    r = other.post(f"{BASE}/api/sessions/{session['id']}/snapshot",
                   json={"snapshot_b64": TINY_B64})
    assert r.status_code == 403


# ---------- WebSocket auth ----------
def test_ws_no_token_closes_4401(exam):
    async def go():
        try:
            async with websockets.connect(f"{WS_BASE}/api/ws/exams/{exam['id']}") as ws:
                await ws.recv()
        except websockets.exceptions.ConnectionClosed as e:
            return e.code
        return None
    code = asyncio.get_event_loop().run_until_complete(go())
    assert code == 4401, f"expected 4401 got {code}"


def test_ws_student_token_closes_4403(student, exam):
    _, tok = student
    async def go():
        try:
            async with websockets.connect(f"{WS_BASE}/api/ws/exams/{exam['id']}?token={tok}") as ws:
                await ws.recv()
        except websockets.exceptions.ConnectionClosed as e:
            return e.code
        return None
    code = asyncio.get_event_loop().run_until_complete(go())
    assert code == 4403, f"expected 4403 got {code}"


def test_ws_teacher_not_owner_closes_4403(exam):
    # register a fresh teacher who doesn't own this exam
    s = requests.Session()
    s.headers["Content-Type"] = "application/json"
    em = f"TEST_t2_{uuid.uuid4().hex[:8]}@p.com"
    r = s.post(f"{BASE}/api/auth/register",
               json={"email": em, "password": "Passw0rd!", "name": "T2", "role": "teacher"})
    assert r.status_code == 200, r.text
    tok = r.json().get("access_token") or s.cookies.get("access_token")
    async def go():
        try:
            async with websockets.connect(f"{WS_BASE}/api/ws/exams/{exam['id']}?token={tok}") as ws:
                await ws.recv()
        except websockets.exceptions.ConnectionClosed as e:
            return e.code
        return None
    code = asyncio.get_event_loop().run_until_complete(go())
    assert code == 4403, f"expected 4403 got {code}"


# ---------- WS hello + event broadcast ----------
def test_ws_hello_and_event_and_snapshot_broadcast(teacher, student, exam, session):
    _, tok = teacher
    s_stu, _ = student
    sid = session["id"]

    async def runner():
        url = f"{WS_BASE}/api/ws/exams/{exam['id']}?token={tok}"
        async with websockets.connect(url) as ws:
            hello = json.loads(await asyncio.wait_for(ws.recv(), timeout=10))
            assert hello.get("kind") == "hello"

            # Trigger event via student
            loop = asyncio.get_event_loop()
            def post_event():
                return s_stu.post(f"{BASE}/api/sessions/{sid}/events",
                                  json={"type": "multi_face", "severity": "high"})
            r = await loop.run_in_executor(None, post_event)
            assert r.status_code == 200, r.text

            # collect broadcasts up to 8 sec, accept any order
            seen = {}
            try:
                while len(seen) < 2:
                    msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=8))
                    seen[msg.get("kind")] = msg
                    if "event" in seen:
                        # Now trigger snapshot
                        def post_snap():
                            return s_stu.post(f"{BASE}/api/sessions/{sid}/snapshot",
                                              json={"snapshot_b64": TINY_B64})
                        await loop.run_in_executor(None, post_snap)
            except asyncio.TimeoutError:
                pass

            assert "event" in seen, f"no event broadcast, got {list(seen)}"
            ev = seen["event"]
            assert ev.get("session_id") == sid
            assert "attention_score" in ev
            assert ev.get("event", {}).get("type") == "multi_face"

            assert "snapshot" in seen, f"no snapshot broadcast, got {list(seen)}"
            sn = seen["snapshot"]
            assert sn.get("session_id") == sid
            assert sn.get("snapshot_b64") == TINY_B64

    asyncio.get_event_loop().run_until_complete(runner())


# ---------- Bulk zip ----------
def test_bulk_zip_teacher_owner(teacher, exam):
    s, _ = teacher
    r = s.get(f"{BASE}/api/exams/{exam['id']}/reports.zip")
    assert r.status_code == 200, r.text
    assert r.headers.get("content-type", "").startswith("application/zip")
    zf = zipfile.ZipFile(io.BytesIO(r.content))
    names = zf.namelist()
    assert len(names) >= 1
    assert all(n.endswith(".pdf") for n in names)
    # ensure pdf headers
    for n in names:
        assert zf.read(n)[:4] == b"%PDF"


def test_bulk_zip_student_forbidden(student, exam):
    s, _ = student
    r = s.get(f"{BASE}/api/exams/{exam['id']}/reports.zip")
    assert r.status_code == 403


def test_bulk_zip_other_teacher_forbidden(exam):
    s = requests.Session()
    s.headers["Content-Type"] = "application/json"
    em = f"TEST_t3_{uuid.uuid4().hex[:8]}@p.com"
    s.post(f"{BASE}/api/auth/register",
           json={"email": em, "password": "Passw0rd!", "name": "T3", "role": "teacher"})
    r = s.get(f"{BASE}/api/exams/{exam['id']}/reports.zip")
    assert r.status_code == 403
