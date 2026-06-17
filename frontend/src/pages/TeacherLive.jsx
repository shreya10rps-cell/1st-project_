import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, formatApiError, API } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { TID } from "@/constants/testIds";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ShieldCheck, Bell, Info, User, LogOut, Sliders, Download, FileArchive,
  AlertTriangle, FileText, Wifi, WifiOff,
} from "lucide-react";
import { toast } from "sonner";

const FALLBACK_POLL_MS = 8000;

function tileState(score, lastStatus) {
  if (lastStatus === "high" || (score ?? 100) < 50) return "alert";
  if (lastStatus === "medium" || (score ?? 100) < 80) return "warning";
  return "ok";
}

function fmtTime(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleTimeString("en-US", { hour12: false }); }
  catch { return iso.slice(11, 19); }
}

const EVENT_LABEL = {
  no_face: "Face Not Detected",
  multi_face: "Multiple Faces Detected",
  looking_away: "Looking Away",
  tab_switch: "Tab Switched",
  audio_anomaly: "Audio Anomaly",
  emotion_stress: "Stress Signal",
  emotion_confusion: "Confusion Signal",
  face_match_low: "Face Match Low",
};

export default function TeacherLive() {
  const { examId } = useParams();
  const nav = useNavigate();
  const { user, logout } = useAuth();
  const [exam, setExam] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [wsLive, setWsLive] = useState(false);
  const wsRef = useRef(null);
  const pollRef = useRef(null);

  const refresh = async () => {
    try {
      const { data } = await api.get(`/exams/${examId}/live`);
      setSessions(data.sessions || []);
      // seed alerts from each session's recent_events (high/med only)
      const seeded = (data.sessions || []).flatMap((s) =>
        (s.recent_events || []).filter((e) => e.severity !== "low")
          .map((e) => ({ ...e, _student: s.student_name, _sid: s.id }))
      ).sort((a, b) => (b.ts || "").localeCompare(a.ts || "")).slice(0, 25);
      setAlerts(seeded);
    } catch (err) {
      console.warn("[TeacherLive] live poll failed:", formatApiError(err));
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/exams/${examId}`);
        setExam(data);
      } catch (e) { toast.error(formatApiError(e)); }
    })();
    refresh();

    const wsUrl = API.replace(/^http/, "ws") + `/ws/exams/${examId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    ws.onopen = () => setWsLive(true);
    ws.onclose = () => setWsLive(false);
    ws.onerror = () => setWsLive(false);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.kind === "snapshot") {
          setSessions((prev) => prev.map((s) =>
            s.id === msg.session_id ? { ...s, last_snapshot_b64: msg.snapshot_b64 } : s));
        } else if (msg.kind === "event") {
          setSessions((prev) => prev.map((s) =>
            s.id === msg.session_id ? {
              ...s,
              attention_score: msg.attention_score,
              last_status: msg.last_status,
              recent_events: [msg.event, ...(s.recent_events || [])].slice(0, 5),
            } : s));
          if (msg.event && msg.event.severity !== "low") {
            setAlerts((a) => [{ ...msg.event, _student: msg.student_name, _sid: msg.session_id }, ...a].slice(0, 50));
          }
        } else if (msg.kind === "session_end") {
          refresh();
        }
      } catch (err) {
        console.warn("[TeacherLive] bad WS payload:", err);
      }
    };

    pollRef.current = setInterval(refresh, FALLBACK_POLL_MS);
    return () => {
      try { ws.close(); } catch { /* ignore */ }
      clearInterval(pollRef.current);
    };
    // eslint-disable-next-line
  }, [examId]);

  const openDetail = async (s) => {
    setSelected(s);
    try {
      const { data } = await api.get(`/sessions/${s.id}/events`);
      setEvents(data);
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const downloadBulk = async () => {
    try {
      toast.info("Building zip…");
      const res = await api.get(`/exams/${examId}/reports.zip`, { responseType: "blob" });
      const blob = new Blob([res.data], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(exam?.title || "exam").replace(/\s+/g, "_")}_reports.zip`;
      a.click(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const counts = useMemo(() => sessions.reduce((acc, s) => {
    const st = tileState(s.attention_score, s.last_status);
    acc[st] = (acc[st] || 0) + 1;
    return acc;
  }, { ok: 0, warning: 0, alert: 0 }), [sessions]);

  const unread = alerts.filter((a) => a.severity === "high").length;

  return (
    <div className="pw-shell">
      {/* Top bar */}
      <div className="pw-topbar">
        <div className="flex items-center gap-3">
          <div className="pw-crest">
            <ShieldCheck size={18} />
          </div>
          <span className="pw-mono" style={{ color: "var(--pw-accent)", fontSize: 13, letterSpacing: "0.2em", fontWeight: 700 }}>
            PROCTORWATCH:
          </span>
          <span className="pw-mono uppercase" style={{ color: "var(--pw-text)", fontSize: 13, letterSpacing: "0.18em", fontWeight: 600 }}>
            Live Exam Monitor
          </span>
          {exam?.code && (
            <span className="pw-pill ml-2" data-testid="exam-code-pill">CODE · {exam.code}</span>
          )}
          <span className="pw-pill ml-1 flex items-center gap-2">
            {wsLive ? <Wifi size={12} /> : <WifiOff size={12} />}
            {wsLive ? "WS" : "POLL"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button className="pw-icon-btn" title="Filters"><Sliders size={16} /></button>
          <button className="pw-pill mono" style={{ height: 36 }}>INSTRUCTORS</button>
          <button className="pw-icon-btn" title="Alerts">
            <Bell size={16} />
            {unread > 0 && <span className="pw-badge-dot" />}
          </button>
          <button className="pw-icon-btn" title="Info"><Info size={16} /></button>
          <button className="pw-icon-btn" title={user?.name || "Account"}><User size={16} /></button>
          <button className="pw-icon-btn" title="Sign out"
            onClick={async () => { await logout(); nav("/login"); }}>
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* Sub-bar: title + counts + bulk */}
      <div className="max-w-[1500px] mx-auto px-6 py-4 flex flex-wrap items-end gap-4 justify-between">
        <div>
          <div className="pw-mono" style={{ fontSize: 11, letterSpacing: "0.22em", color: "var(--pw-text-mute)" }}>
            EXAM · {exam?.duration_minutes ?? "—"} MIN
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight" style={{ color: "var(--pw-text)" }}>
            {exam?.title || "Loading…"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="pw-counts">
            <div className="pw-count ok">
              <div className="pw-count-label">Good Focus</div>
              <div className="pw-count-value tab-num">{counts.ok}</div>
            </div>
            <div className="pw-count warn">
              <div className="pw-count-label">Watch</div>
              <div className="pw-count-value tab-num">{counts.warning}</div>
            </div>
            <div className="pw-count alert">
              <div className="pw-count-label">Alert</div>
              <div className="pw-count-value tab-num">{counts.alert}</div>
            </div>
          </div>
          <Button data-testid="bulk-report-btn" onClick={downloadBulk} disabled={sessions.length === 0}
            className="bg-[color:var(--pw-accent)] hover:bg-blue-500 text-white border-0 h-[60px] rounded-md">
            <FileArchive size={16} className="mr-2" /> Bulk PDF
          </Button>
        </div>
      </div>

      {/* Main grid: tiles + alerts sidebar */}
      <div className="max-w-[1500px] mx-auto px-6 pb-10 grid gap-5"
        style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}>
        {/* Tiles */}
        {sessions.length === 0 ? (
          <div className="pw-card p-12 text-center">
            <div className="pw-mono" style={{ fontSize: 12, letterSpacing: "0.22em", color: "var(--pw-text-mute)" }}>
              NO ACTIVE SESSIONS
            </div>
            <div className="mt-3" style={{ color: "var(--pw-text-dim)" }}>
              Share code <span className="pw-mono font-bold tracking-widest" style={{ color: "var(--pw-text)" }}>{exam?.code}</span> with students to begin.
            </div>
          </div>
        ) : (
          <div data-testid={TID.liveGrid}
            className="grid gap-3"
            style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
            {sessions.map((s) => {
              const st = tileState(s.attention_score, s.last_status);
              const stClass = st === "alert" ? "is-alert" : st === "warning" ? "is-warning" : "";
              const badgeClass = st === "alert" ? "alert" : st === "warning" ? "warn" : "good";
              const badgeText = st === "alert" ? "ALERT" : st === "warning" ? "WARNING" : "GOOD FOCUS";
              const mood = (s.last_status === "high" ? "ALERT" : "FOCUSED");
              const gaze = s.last_status === "low" ? "OFF" : "ON SCREEN";
              const lastEv = (s.recent_events || [])[0];
              return (
                <div key={s.id} data-testid={TID.liveCard}
                  onClick={() => openDetail(s)}
                  className={`pw-tile ${stClass} fade-in`}>
                  <div className="pw-tile-header">
                    <span className="truncate">{(s.student_name || "—").toUpperCase()}</span>
                    {st === "alert" && (
                      <span className="pw-alert-tag flex items-center gap-1">
                        (ALERT) <AlertTriangle size={11} />
                      </span>
                    )}
                  </div>
                  <div className="pw-tile-media">
                    {s.last_snapshot_b64 ? (
                      <img src={s.last_snapshot_b64} alt="" />
                    ) : (
                      <div className="w-full h-full grid place-items-center" style={{ color: "var(--pw-text-mute)" }}>
                        <div className="rec-dot" />
                      </div>
                    )}
                    <div className={`pw-tile-badge ${badgeClass}`}>{badgeText}</div>
                  </div>
                  <div className="pw-tile-stats">
                    <div><span className="pw-stat-key">Attention: </span><b>{s.attention_score ?? "—"}%</b></div>
                    <div><span className="pw-stat-key">Gaze: </span><b className={gaze === "ON SCREEN" ? "" : ""} style={{ color: gaze === "ON SCREEN" ? "var(--pw-accent)" : "var(--pw-warn)" }}>{gaze}</b> <span className="pw-stat-key">· 1</span></div>
                    <div><span className="pw-stat-key">Faces: </span><b>{lastEv?.type === "multi_face" ? "2+" : "1"}</b></div>
                    <div><span className="pw-stat-key">Mood: </span><b style={{ color: mood === "FOCUSED" ? "var(--pw-ok)" : "var(--pw-alert)" }}>{mood} (S)</b></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Real-time alerts timeline */}
        <aside className="pw-card" data-testid={TID.liveAlerts}>
          <div className="pw-card-title">
            <span>Real-Time Alerts Timeline</span>
            <span className="pw-mono" style={{ color: "var(--pw-accent)", fontSize: 10 }}>{alerts.length}</span>
          </div>
          <div className="p-3" style={{ maxHeight: "70vh", overflowY: "auto" }}>
            {alerts.length === 0 ? (
              <div className="pw-mono text-center py-10" style={{ color: "var(--pw-text-mute)", fontSize: 11, letterSpacing: "0.2em" }}>
                NO ALERTS YET
              </div>
            ) : alerts.map((a, i) => (
              <div key={(a.id || "") + i} className={`pw-alert-card ${a.severity}`}>
                <div className="pw-alert-time">[{fmtTime(a.ts)}] {a._student?.toUpperCase()}:</div>
                <div className="pw-alert-line">
                  <span className="pw-sev-pill">
                    <span style={{
                      width: 8, height: 8, borderRadius: 999,
                      background: a.severity === "high" ? "var(--pw-alert)" : a.severity === "medium" ? "#fb923c" : "var(--pw-warn)",
                    }} />
                    {a.severity.toUpperCase()}
                  </span>
                  {EVENT_LABEL[a.type] || a.type.replace(/_/g, " ").toUpperCase()}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Detail dialog (kept on theme) */}
      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setEvents([]); } }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto border-0 p-0"
          style={{ background: "var(--pw-panel)", color: "var(--pw-text)", borderRadius: 10 }}>
          <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--pw-border)" }}>
            <DialogHeader>
              <DialogTitle className="text-2xl tracking-tight" style={{ color: "var(--pw-text)" }}>
                {selected?.student_name}
                <span className="pw-mono ml-3" style={{ fontSize: 11, color: "var(--pw-text-dim)", letterSpacing: "0.16em" }}>
                  {selected?.student_email}
                </span>
              </DialogTitle>
            </DialogHeader>
          </div>
          {selected && (
            <div className="p-6">
              <div className="grid grid-cols-3 gap-3 mb-5">
                <MiniStat label="Attention" value={`${selected.attention_score ?? 100}%`} tone="ok" />
                <MiniStat label="Severity" value={selected.severity_total ?? 0} tone="warn" />
                <MiniStat label="Status" value={selected.status || "active"} tone="info" small />
              </div>
              <div className="flex items-center justify-between mb-2">
                <div className="pw-mono" style={{ fontSize: 11, letterSpacing: "0.22em", color: "var(--pw-text-dim)" }}>
                  Event Timeline · {events.length}
                </div>
                <Button data-testid={TID.downloadReport}
                  onClick={() => nav(`/teacher/report/${selected.id}`)}
                  className="bg-[color:var(--pw-accent)] hover:bg-blue-500 text-white border-0 h-9 rounded-md">
                  <FileText size={14} className="mr-1" /> Open Integrity Report
                </Button>
              </div>
              <div data-testid={TID.liveTimeline}
                style={{ border: "1px solid var(--pw-border)", borderRadius: 6, overflow: "hidden" }}>
                {events.length === 0 ? (
                  <div className="p-4 text-sm" style={{ color: "var(--pw-text-dim)" }}>No events yet.</div>
                ) : events.map((e) => (
                  <div key={e.id} className="flex items-start gap-3 px-3 py-2.5"
                    style={{ borderBottom: "1px solid var(--pw-border)" }}>
                    <span className="pw-mono uppercase tracking-widest px-2 py-0.5"
                      style={{
                        background: e.severity === "high" ? "rgba(239,68,68,0.18)"
                                  : e.severity === "medium" ? "rgba(249,115,22,0.18)"
                                  : "rgba(250,204,21,0.18)",
                        color: e.severity === "high" ? "var(--pw-alert)"
                             : e.severity === "medium" ? "#fb923c"
                             : "var(--pw-warn)",
                        fontSize: 10, borderRadius: 3,
                      }}>{e.severity}</span>
                    <div className="flex-1">
                      <div className="text-sm font-medium" style={{ color: "var(--pw-text)" }}>
                        {EVENT_LABEL[e.type] || e.type.replace(/_/g, " ")}
                      </div>
                      <div className="pw-mono" style={{ fontSize: 10, color: "var(--pw-text-mute)" }}>
                        {e.ts.replace("T", " ").slice(0, 19)}
                      </div>
                    </div>
                    {e.snapshot_b64 && (
                      <img src={e.snapshot_b64} alt="evidence" className="w-24"
                        style={{ border: "1px solid var(--pw-border)", borderRadius: 4 }} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MiniStat({ label, value, tone, small }) {
  const color = tone === "ok" ? "var(--pw-ok)"
              : tone === "warn" ? "var(--pw-warn)"
              : tone === "alert" ? "var(--pw-alert)"
              : "var(--pw-accent)";
  return (
    <div className="px-4 py-3" style={{ background: "var(--pw-panel-2)", border: "1px solid var(--pw-border)", borderRadius: 6 }}>
      <div className="pw-mono" style={{ fontSize: 10, letterSpacing: "0.22em", color: "var(--pw-text-mute)" }}>{label}</div>
      <div className={small ? "text-base font-bold mt-0.5" : "text-2xl font-extrabold mt-0.5 tab-num"} style={{ color }}>{value}</div>
    </div>
  );
}
