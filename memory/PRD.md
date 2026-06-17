# ProctorLens — Product Requirements (Living Doc)

## Original Problem Statement
Exam proctoring web app for college that monitors students through webcam in real time, detects face presence, head direction, multi-face/no-face, picks up emotional state as a *soft signal* (never as automated proof), and surfaces everything to a teacher dashboard as a timestamped, severity-weighted alert timeline. Includes tab/window switching detection, basic audio anomaly detection (volume-based, no transcription), one-time ID face match at exam start, running attention score, auto-captured snapshot evidence on high-severity events, multi-student grid with color-coded borders, and a per-student post-exam PDF report.

## Personas
- **Teacher** — creates exams, watches the live grid, reviews flagged events, downloads PDF reports.
- **Student** — joins via 6-letter exam code, uploads reference ID photo, takes the exam under local in-browser monitoring.

## Architecture
- **Frontend:** React 19 + Tailwind + shadcn/ui. `face-api.js` for in-browser face detection / descriptors / expressions. Web Audio API analyser for sustained-loudness anomaly. Page Visibility API for tab switches.
- **Backend:** FastAPI + Motor + MongoDB. JWT cookie auth. `reportlab` for PDF generation. Routes under `/api`.
- **Realtime:** Teacher dashboard polls `/api/exams/{id}/live` every 3s.

## What's Implemented (2026-02-17)
- JWT email/password auth (httpOnly cookies **+ localStorage Bearer fallback**) — register/login/logout/me. Role: `student | teacher`. Bearer token attached automatically by axios interceptor for browsers that block cookies.
- **2026-02-17 UI overhaul** — three flagship screens redesigned to a ProctorWatch dark-navy command-center aesthetic:
  - `TeacherLive.jsx` — multi-student grid with color-coded borders (green/yellow/red), per-tile Attention/Gaze/Faces/Mood stats, right-side Real-Time Alerts Timeline with severity-coloured cards, top counts strip (Good Focus / Watch / Alert).
  - `StudentExam.jsx` — focused light layout, big QUESTION X OF Y card with A/B/C/D options, Prev/Next navigation, sticky Live Preview thumbnail (bottom-right, green border + FACE DETECTED indicator), Gentle Reminder bar showing Current Mood + Attention.
  - `TeacherReport.jsx` (new route `/teacher/report/:sessionId`) — Student Profile + Final Attention Score with grade, Behavior Timeline chart (recharts: Attention + Gaze Consistency lines with event markers), Evidence Snapshots gallery, Flagged Events Log with severity badges + icons, Teacher Verification panel (Dismiss / Discuss / Escalate).
- Fonts: Manrope (body) + JetBrains Mono (UI labels/metrics).
- Backend: `GET /sessions/{id}` now includes the full exam (with questions) so the student exam page can render MCQs reliably.
- CORS: tightened to specific preview hostnames + `withCredentials` works correctly.
- Teacher: create exam (MCQ + free-form), unique 6-char code, list own exams, live multi-student grid, per-student event timeline drawer, PDF download.
- Student: join by code, upload ID photo, in-browser face descriptor + ID match (face-api.js `euclideanDistance < 0.55`), exam page with MCQ rendering + sticky webcam preview + attention score.
- In-browser detection loop (every 1.2s): no_face, multi_face, looking_away (yaw), emotion_stress, emotion_confusion (from face-api expressions), with throttled event posting.
- Tab/window visibility detection — `tab_switch` high-severity event with snapshot.
- Web Audio sustained-RMS anomaly — `audio_anomaly` medium event.
- Severity-weighted attention score (low=1, medium=3, high=7) — server-side, floor 0.
- Auto-snapshot capture on no_face / multi_face / tab_switch and at face-match step.
- PDF report: summary metrics, disclaimer (not a verdict), full event timeline, embedded evidence snapshots.
- Authz: student can only view own session; teacher can only view own exam's sessions.

## Tested (iteration 1)
- 14/14 backend tests pass (auth, exams, sessions, events, live, PDF, role/authz guards).

## Backlog
- **P1**
  - Live student tile should show a still frame snapshot (latest evidence thumb) instead of icon placeholder.
  - WebSocket push (replace polling) for sub-second teacher updates.
  - Bulk PDF download (all students for an exam).
- **P2**
  - Multi-section exams with timed sections.
  - Student appeal / note feature on each flagged event.
  - LLM-assisted exam-question generation for teachers (could use Emergent LLM Key, Gemini 3 / Claude Sonnet 4.5).
  - Object storage for snapshots (instead of base64 in Mongo) once volume grows.
- **P3**
  - Mobile responsive student page.
  - Internationalization.

## Files
- `/app/backend/server.py`, `auth.py`, `exam_routes.py`
- `/app/frontend/src/App.js`, `pages/*`, `components/Header.jsx`, `lib/proctorEngine.js`, `lib/api.js`, `contexts/AuthContext.jsx`
- `/app/memory/test_credentials.md` — login credentials
