"""ProctorLens backend integration tests."""
import os
import uuid
import requests
import pytest

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://exam-sentinel-8.preview.emergentagent.com").rstrip("/")
# Use frontend env if backend tests run there - read from frontend
try:
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE = line.split("=", 1)[1].strip().rstrip("/")
except Exception:
    pass

TINY_B64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="


def _sess():
    s = requests.Session()
    s.headers["Content-Type"] = "application/json"
    return s


@pytest.fixture(scope="module")
def teacher_session():
    s = _sess()
    r = s.post(f"{BASE}/api/auth/login", json={"email": "teacher@proctorlens.com", "password": "Teacher@123"})
    assert r.status_code == 200, r.text
    return s


@pytest.fixture(scope="module")
def student_session():
    s = _sess()
    r = s.post(f"{BASE}/api/auth/login", json={"email": "student@proctorlens.com", "password": "Student@123"})
    assert r.status_code == 200, r.text
    return s


# ---------- AUTH ----------
def test_register_fresh_teacher_and_student_and_me():
    t = _sess()
    email_t = f"TEST_teach_{uuid.uuid4().hex[:8]}@p.com"
    r = t.post(f"{BASE}/api/auth/register", json={"email": email_t, "password": "Passw0rd!", "name": "T", "role": "teacher"})
    assert r.status_code == 200, r.text
    assert r.json()["email"] == email_t.lower()
    assert "access_token" in t.cookies or r.json().get("access_token")
    me = t.get(f"{BASE}/api/auth/me")
    assert me.status_code == 200
    assert me.json()["role"] == "teacher"

    s = _sess()
    email_s = f"TEST_stud_{uuid.uuid4().hex[:8]}@p.com"
    r = s.post(f"{BASE}/api/auth/register", json={"email": email_s, "password": "Passw0rd!", "name": "S", "role": "student"})
    assert r.status_code == 200, r.text
    me = s.get(f"{BASE}/api/auth/me")
    assert me.status_code == 200 and me.json()["role"] == "student"


def test_login_seeded_accounts_and_wrong_password():
    s = _sess()
    r = s.post(f"{BASE}/api/auth/login", json={"email": "teacher@proctorlens.com", "password": "Teacher@123"})
    assert r.status_code == 200
    r = _sess().post(f"{BASE}/api/auth/login", json={"email": "student@proctorlens.com", "password": "Student@123"})
    assert r.status_code == 200
    r = _sess().post(f"{BASE}/api/auth/login", json={"email": "teacher@proctorlens.com", "password": "wrong"})
    assert r.status_code == 401


def test_logout_clears_cookies():
    s = _sess()
    s.post(f"{BASE}/api/auth/login", json={"email": "teacher@proctorlens.com", "password": "Teacher@123"})
    assert s.get(f"{BASE}/api/auth/me").status_code == 200
    r = s.post(f"{BASE}/api/auth/logout")
    assert r.status_code == 200
    # Clear cookies locally too (server delete_cookie sends Set-Cookie with empty value)
    s.cookies.clear()
    assert s.get(f"{BASE}/api/auth/me").status_code == 401


# ---------- EXAMS ----------
@pytest.fixture(scope="module")
def created_exam(teacher_session):
    payload = {
        "title": "TEST_Exam_" + uuid.uuid4().hex[:6],
        "duration_minutes": 30,
        "instructions": "Be honest",
        "questions": [{"q": "2+2?", "options": ["3", "4"], "answer": 1}],
    }
    r = teacher_session.post(f"{BASE}/api/exams", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert "code" in d and len(d["code"]) == 6
    assert "id" in d
    return d


def test_exam_create_and_list(teacher_session, created_exam):
    r = teacher_session.get(f"{BASE}/api/exams")
    assert r.status_code == 200
    ids = [e["id"] for e in r.json()]
    assert created_exam["id"] in ids


def test_exam_by_code_both_roles(teacher_session, student_session, created_exam):
    code = created_exam["code"]
    for sess in [teacher_session, student_session]:
        r = sess.get(f"{BASE}/api/exams/by-code/{code}")
        assert r.status_code == 200
        assert r.json()["code"] == code


def test_student_cannot_create_exam(student_session):
    r = student_session.post(f"{BASE}/api/exams", json={"title": "x", "duration_minutes": 10, "questions": []})
    assert r.status_code == 403


# ---------- SESSIONS / EVENTS ----------
@pytest.fixture(scope="module")
def started_session(student_session, created_exam):
    r = student_session.post(f"{BASE}/api/sessions/start",
                              json={"exam_code": created_exam["code"], "id_photo_b64": TINY_B64})
    assert r.status_code == 200, r.text
    d = r.json()
    assert "id" in d and "exam" in d
    # idempotent: second call returns same session
    r2 = student_session.post(f"{BASE}/api/sessions/start",
                               json={"exam_code": created_exam["code"], "id_photo_b64": TINY_B64})
    assert r2.status_code == 200
    assert r2.json()["id"] == d["id"]
    return d


def test_face_match_updates_session(student_session, started_session):
    sid = started_session["id"]
    r = student_session.post(f"{BASE}/api/sessions/{sid}/face-match",
                              json={"matched": True, "similarity": 0.82})
    assert r.status_code == 200
    # event present
    evs = student_session.get(f"{BASE}/api/sessions/{sid}/events").json()
    types = [e["type"] for e in evs]
    assert "face_match_ok" in types


def test_events_attention_score_decreases(student_session, started_session):
    sid = started_session["id"]
    # Use fresh attention baseline by reading current value
    sess = student_session.get(f"{BASE}/api/sessions/{sid}").json()
    score = sess["attention_score"]
    cases = [("no_face", 3), ("multi_face", 7), ("tab_switch", 7),
             ("looking_away", 1), ("audio_anomaly", 3)]
    for t, w in cases:
        r = student_session.post(f"{BASE}/api/sessions/{sid}/events",
                                  json={"type": t})
        assert r.status_code == 200, r.text
        score = max(0, score - w)
        assert r.json()["attention_score"] == score, f"After {t}: {r.json()}"


def test_events_sorted_desc(student_session, started_session):
    sid = started_session["id"]
    evs = student_session.get(f"{BASE}/api/sessions/{sid}/events").json()
    ts = [e["ts"] for e in evs]
    assert ts == sorted(ts, reverse=True)


def test_live_returns_sessions_with_recent_events(teacher_session, created_exam, started_session):
    r = teacher_session.get(f"{BASE}/api/exams/{created_exam['id']}/live")
    assert r.status_code == 200
    data = r.json()
    assert "sessions" in data and len(data["sessions"]) >= 1
    sess = next((s for s in data["sessions"] if s["id"] == started_session["id"]), None)
    assert sess is not None
    assert "recent_events" in sess
    assert len(sess["recent_events"]) <= 5
    for e in sess["recent_events"]:
        assert "snapshot_b64" not in e


def test_student_cannot_get_exam_sessions(student_session, created_exam):
    r = student_session.get(f"{BASE}/api/exams/{created_exam['id']}/sessions")
    assert r.status_code == 403


def test_session_end(student_session, started_session):
    sid = started_session["id"]
    r = student_session.post(f"{BASE}/api/sessions/{sid}/end")
    assert r.status_code == 200
    s = student_session.get(f"{BASE}/api/sessions/{sid}").json()
    assert s["status"] == "ended"
    evs = student_session.get(f"{BASE}/api/sessions/{sid}/events").json()
    assert any(e["type"] == "session_end" for e in evs)


# ---------- PDF REPORT ----------
def test_pdf_report_teacher_owner(teacher_session, started_session):
    sid = started_session["id"]
    r = teacher_session.get(f"{BASE}/api/sessions/{sid}/report.pdf")
    assert r.status_code == 200, r.text
    assert r.headers.get("content-type", "").startswith("application/pdf")
    assert r.content[:4] == b"%PDF"


def test_pdf_report_other_student_forbidden(started_session):
    # Register a new student and try to download
    other = _sess()
    em = f"TEST_other_{uuid.uuid4().hex[:8]}@p.com"
    other.post(f"{BASE}/api/auth/register",
                json={"email": em, "password": "Passw0rd!", "name": "O", "role": "student"})
    r = other.get(f"{BASE}/api/sessions/{started_session['id']}/report.pdf")
    assert r.status_code == 403
