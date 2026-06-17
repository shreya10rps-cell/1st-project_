import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip,
} from "recharts";
import {
  ShieldCheck, Bell, Info, User, LogOut, Download, FileText, ArrowLeft,
  AlertTriangle, Eye, UserX, UserPlus, Smartphone, Volume2, Brain,
  CheckCircle2, XCircle, MessageSquare,
} from "lucide-react";

const SEV_WEIGHT = { high: 7, medium: 3, low: 1 };
const EVENT_META = {
  no_face:        { label: "Face Not Detected",  icon: UserX,    color: "var(--pw-alert)" },
  multi_face:     { label: "Multiple Faces",     icon: UserPlus, color: "var(--pw-alert)" },
  looking_away:   { label: "Looking Away",       icon: Eye,      color: "var(--pw-warn)" },
  tab_switch:     { label: "Tab Switch",         icon: Smartphone,color:"#fb923c" },
  audio_anomaly:  { label: "Audio Anomaly",      icon: Volume2,  color: "#fb923c" },
  emotion_stress: { label: "Stress Signal",      icon: Brain,    color: "var(--pw-warn)" },
  emotion_confusion:{label: "Confusion Signal",  icon: Brain,    color: "var(--pw-warn)" },
  face_match_low: { label: "Face Match Low",     icon: UserX,    color: "var(--pw-alert)" },
};

function fmtTime(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleTimeString("en-US", { hour12: false }); }
  catch { return iso.slice(11, 19); }
}
function fmtClock(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  } catch { return iso.slice(11, 16); }
}

export default function TeacherReport() {
  const { sessionId } = useParams();
  const nav = useNavigate();
  const { user, logout } = useAuth();
  const [session, setSession] = useState(null);
  const [exam, setExam] = useState(null);
  const [events, setEvents] = useState([]);
  const [verdict, setVerdict] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data: s } = await api.get(`/sessions/${sessionId}`);
        setSession(s);
        if (s?.exam_id) {
          try {
            const { data: ex } = await api.get(`/exams/${s.exam_id}`);
            setExam(ex);
          } catch (err) { console.warn("[Report] exam fetch failed", err); }
        }
        const { data: ev } = await api.get(`/sessions/${sessionId}/events`);
        setEvents(ev);
      } catch (e) { toast.error(formatApiError(e)); }
    })();
  }, [sessionId]);

  // Reconstruct an attention curve from events: start at 100, subtract severity weight
  const chart = useMemo(() => {
    if (!session) return [];
    const start = session.started_at ? new Date(session.started_at).getTime() : Date.now() - 7200000;
    const end = session.ended_at ? new Date(session.ended_at).getTime() : Date.now();
    const evSorted = [...events].sort((a, b) => (a.ts || "").localeCompare(b.ts || ""));
    let attn = 100;
    let gaze = 100;
    const buckets = [];
    const buckets_n = 24;
    for (let i = 0; i < buckets_n; i++) {
      const t = start + ((end - start) * i) / (buckets_n - 1);
      // apply events in bucket
      evSorted.forEach((e) => {
        const et = new Date(e.ts).getTime();
        if (et <= t && !e._applied) {
          attn = Math.max(0, attn - (SEV_WEIGHT[e.severity] || 1));
          if (e.type === "looking_away") gaze = Math.max(20, gaze - 6);
          else gaze = Math.max(20, gaze - 2);
          e._applied = true;
        }
      });
      // mild gaze recovery
      gaze = Math.min(100, gaze + 1.5);
      buckets.push({
        t, time: new Date(t).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }),
        attention: Math.round(attn), gaze: Math.round(gaze),
      });
    }
    evSorted.forEach((e) => delete e._applied);
    return buckets;
  }, [events, session]);

  // Pick event markers to overlay
  const markers = useMemo(() => {
    const sorted = [...events].sort((a, b) => (a.ts || "").localeCompare(b.ts || ""));
    return sorted.slice(0, 8).map((e) => ({
      ts: e.ts, type: e.type, severity: e.severity,
      label: new Date(e.ts).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }),
    }));
  }, [events]);

  const snapshots = useMemo(
    () => events.filter((e) => e.snapshot_b64).slice(0, 8),
    [events]
  );

  const finalAttn = session?.attention_score ?? 100;
  const attnTone = finalAttn >= 80 ? "ok" : finalAttn >= 50 ? "warn" : "alert";
  const grade = finalAttn >= 90 ? "A" : finalAttn >= 80 ? "B" : finalAttn >= 70 ? "C" : finalAttn >= 60 ? "D" : "F";

  const downloadPdf = async () => {
    try {
      const res = await api.get(`/sessions/${sessionId}/report.pdf`, { responseType: "blob" });
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `report-${session?.student_name || sessionId}.pdf`;
      a.click(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(formatApiError(e)); }
  };

  return (
    <div className="pw-shell" data-testid={TID.reportPage}>
      {/* Top bar */}
      <div className="pw-topbar">
        <div className="flex items-center gap-3">
          <button className="pw-icon-btn" onClick={() => nav(-1)} title="Back"><ArrowLeft size={16} /></button>
          <div className="pw-crest"><ShieldCheck size={18} /></div>
          <span className="pw-mono" style={{ color: "var(--pw-accent)", fontSize: 13, letterSpacing: "0.2em", fontWeight: 700 }}>
            PROCTORWATCH:
          </span>
          <span className="pw-mono uppercase truncate" style={{ color: "var(--pw-text)", fontSize: 13, letterSpacing: "0.16em", fontWeight: 600 }}>
            Integrity Summary: {(session?.student_name || "—").toUpperCase()} · {(exam?.title || "EXAM").toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button className="pw-pill mono" style={{ height: 36 }}>INSTRUCTORS</button>
          <button className="pw-icon-btn"><Bell size={16} /><span className="pw-badge-dot" /></button>
          <button className="pw-icon-btn"><Info size={16} /></button>
          <button className="pw-icon-btn"><User size={16} /></button>
          <button className="pw-icon-btn" onClick={async () => { await logout(); nav("/login"); }}><LogOut size={16} /></button>
        </div>
      </div>

      <div className="max-w-[1500px] mx-auto px-6 py-6 grid gap-5"
        style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}>
        {/* LEFT column: profile + timeline chart + flagged log */}
        <div className="grid gap-5">
          {/* Student profile */}
          <div className="pw-card">
            <div className="pw-card-title">Student Profile</div>
            <div className="p-5 flex items-center gap-5">
              {session?.id_photo_b64 ? (
                <img src={session.id_photo_b64} alt="ref"
                  className="w-28 h-28 object-cover"
                  style={{ borderRadius: 8, border: "1px solid var(--pw-border-2)" }} />
              ) : (
                <div className="w-28 h-28 grid place-items-center"
                  style={{ background: "var(--pw-panel-2)", borderRadius: 8, border: "1px solid var(--pw-border)" }}>
                  <User size={32} color="var(--pw-text-mute)" />
                </div>
              )}
              <div className="flex-1">
                <div className="text-3xl font-extrabold tracking-tight" style={{ color: "var(--pw-text)" }}>
                  {session?.student_name || "—"}
                </div>
                <div className="pw-mono mt-1" style={{ fontSize: 12, letterSpacing: "0.18em", color: "var(--pw-text-mute)" }}>
                  REFERENCE PHOTO · {(session?.id || "").slice(-3).toUpperCase() || "—"}
                </div>
                <div className="mt-3 flex items-center gap-6">
                  <div>
                    <div className="pw-mono" style={{ fontSize: 10, letterSpacing: "0.22em", color: "var(--pw-text-mute)" }}>
                      FINAL ATTENTION SCORE
                    </div>
                    <div className={`pw-attn-score ${attnTone}`}>{finalAttn}% <span style={{ fontSize: 22 }}>({grade})</span></div>
                  </div>
                  <div>
                    <div className="pw-mono" style={{ fontSize: 10, letterSpacing: "0.22em", color: "var(--pw-text-mute)" }}>
                      FACE MATCH
                    </div>
                    <div className="text-xl font-bold tab-num" style={{
                      color: (session?.face_match ?? true) ? "var(--pw-ok)" : "var(--pw-alert)",
                    }}>
                      {session?.face_match_similarity != null
                        ? `${Math.round(session.face_match_similarity * 100)}%`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="pw-mono" style={{ fontSize: 10, letterSpacing: "0.22em", color: "var(--pw-text-mute)" }}>
                      FLAGS
                    </div>
                    <div className="text-xl font-bold tab-num" style={{ color: "var(--pw-text)" }}>{events.length}</div>
                  </div>
                </div>
              </div>
              <Button onClick={downloadPdf}
                className="bg-[color:var(--pw-accent)] hover:bg-blue-500 text-white border-0 rounded-md h-10">
                <Download size={14} className="mr-2" /> PDF
              </Button>
            </div>
          </div>

          {/* Behavior timeline */}
          <div className="pw-card" data-testid={TID.reportTimeline}>
            <div className="pw-card-title">
              <span>Behavior Timeline</span>
              <span className="pw-mono" style={{ fontSize: 10, letterSpacing: "0.18em", color: "var(--pw-text-mute)" }}>
                [DYNAMIC TIMELINE (4s) · EVIDENCE SNAPSHOT]
              </span>
            </div>
            <div className="p-4">
              {/* event marker row */}
              <div className="relative h-7 mb-1 flex">
                {markers.map((m, i) => {
                  const meta = EVENT_META[m.type] || { label: m.type, icon: AlertTriangle, color: "var(--pw-text-mute)" };
                  const Icon = meta.icon;
                  return (
                    <div key={i}
                      className="flex-1 flex flex-col items-center"
                      title={`${meta.label} · ${m.label}`}>
                      <div className="w-6 h-6 grid place-items-center" style={{
                        background: "var(--pw-panel-2)", border: `1px solid ${meta.color}`, borderRadius: 4, color: meta.color,
                      }}>
                        <Icon size={12} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart} margin={{ top: 8, right: 20, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#1d3a66" strokeDasharray="3 3" />
                    <XAxis dataKey="time" tick={{ fill: "#97B3DA", fontSize: 11, fontFamily: "JetBrains Mono" }} />
                    <YAxis domain={[0, 100]} tick={{ fill: "#97B3DA", fontSize: 11, fontFamily: "JetBrains Mono" }}
                      label={{ value: "Attention", angle: -90, position: "insideLeft", fill: "#97B3DA", style: { fontFamily: "JetBrains Mono", fontSize: 11 } }} />
                    <Tooltip
                      contentStyle={{
                        background: "#0a1a33", border: "1px solid #25497c", borderRadius: 6,
                        color: "#E8F0FF", fontFamily: "JetBrains Mono", fontSize: 12,
                      }}
                      labelStyle={{ color: "#97B3DA" }} />
                    {markers.map((m, i) => (
                      <ReferenceLine key={i} x={m.label}
                        stroke={EVENT_META[m.type]?.color || "#fb923c"}
                        strokeDasharray="2 2" strokeOpacity={0.6} />
                    ))}
                    <Line type="monotone" dataKey="attention" stroke="#22C55E" strokeWidth={2.5} dot={false} name="Attention" />
                    <Line type="monotone" dataKey="gaze" stroke="#3B82F6" strokeWidth={2} strokeDasharray="5 4" dot={false} name="Gaze Consistency" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex items-center justify-center gap-6 pw-mono"
                style={{ fontSize: 11, letterSpacing: "0.16em", color: "var(--pw-text-dim)" }}>
                <span className="flex items-center gap-2">
                  <span style={{ width: 18, height: 2, background: "#22C55E" }} /> ATTENTION
                </span>
                <span className="flex items-center gap-2">
                  <span style={{ width: 18, height: 2, background: "#3B82F6",
                    backgroundImage: "linear-gradient(90deg, #3B82F6 50%, transparent 50%)", backgroundSize: "8px 100%" }} />
                  GAZE CONSISTENCY
                </span>
              </div>
            </div>
          </div>

          {/* Flagged events log */}
          <div className="pw-card" data-testid={TID.reportEventsLog}>
            <div className="pw-card-title">
              <span>Flagged Events Log</span>
              <span className="pw-pill mono" style={{ fontSize: 10 }}>SEVERITY · HIGH MED LOW</span>
            </div>
            <div className="p-3 space-y-2" style={{ maxHeight: 280, overflowY: "auto" }}>
              {events.length === 0 ? (
                <div className="pw-mono py-6 text-center" style={{ color: "var(--pw-text-mute)", fontSize: 11, letterSpacing: "0.2em" }}>
                  NO FLAGGED EVENTS
                </div>
              ) : events.map((e) => {
                const meta = EVENT_META[e.type] || { label: e.type, icon: AlertTriangle, color: "var(--pw-text-mute)" };
                const Icon = meta.icon;
                return (
                  <div key={e.id} className="flex items-center gap-3 px-3 py-2"
                    style={{ background: "var(--pw-panel-2)", border: "1px solid var(--pw-border)", borderRadius: 4 }}>
                    <div className="pw-mono tab-num" style={{ fontSize: 12, color: "var(--pw-text)", minWidth: 78 }}>
                      {fmtTime(e.ts)}
                    </div>
                    <span className="px-2 py-0.5 pw-mono" style={{
                      fontSize: 10, letterSpacing: "0.18em", borderRadius: 3,
                      background: e.severity === "high" ? "rgba(239,68,68,0.18)"
                                : e.severity === "medium" ? "rgba(249,115,22,0.18)"
                                : "rgba(250,204,21,0.16)",
                      color: e.severity === "high" ? "var(--pw-alert)"
                           : e.severity === "medium" ? "#fb923c"
                           : "var(--pw-warn)",
                    }}>
                      <span style={{
                        display: "inline-block", width: 7, height: 7, borderRadius: 999, marginRight: 6,
                        background: e.severity === "high" ? "var(--pw-alert)" : e.severity === "medium" ? "#fb923c" : "var(--pw-warn)",
                      }} />
                      {e.severity.toUpperCase()}
                    </span>
                    <Icon size={14} color={meta.color} />
                    <div className="flex-1 text-sm" style={{ color: "var(--pw-text)" }}>{meta.label}</div>
                    {e.details && Object.keys(e.details).length > 0 && (
                      <span className="pw-mono" style={{ fontSize: 11, color: "var(--pw-text-mute)" }}>
                        {Object.entries(e.details).map(([k, v]) => `${k}=${v}`).join(" · ")}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT column: snapshots + verification */}
        <div className="grid gap-5" style={{ alignContent: "start" }}>
          <div className="pw-card" data-testid={TID.reportSnapshots}>
            <div className="pw-card-title">
              <span>Evidence Snapshots</span>
              <span className="pw-mono" style={{ fontSize: 10, color: "var(--pw-text-mute)", letterSpacing: "0.18em" }}>
                GALLERY · {snapshots.length}
              </span>
            </div>
            <div className="p-3 grid gap-3" style={{ maxHeight: "70vh", overflowY: "auto" }}>
              {snapshots.length === 0 ? (
                <div className="pw-mono py-10 text-center" style={{ color: "var(--pw-text-mute)", fontSize: 11, letterSpacing: "0.2em" }}>
                  NO EVIDENCE CAPTURED
                </div>
              ) : snapshots.map((e) => {
                const meta = EVENT_META[e.type] || { label: e.type, color: "var(--pw-alert)" };
                const tag = e.type === "multi_face" ? "Unrecognized Face"
                  : e.type === "no_face" ? "No Face"
                  : e.type === "looking_away" ? "Looking Away"
                  : meta.label;
                return (
                  <div key={e.id} className="pw-snapshot">
                    <img src={e.snapshot_b64} alt="evidence" className="w-full block" />
                    <span className="pw-snap-time">[{fmtTime(e.ts)}]</span>
                    <span className="pw-snap-tag red">{tag}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Teacher verification */}
          <div className="pw-card" data-testid={TID.reportVerification}
            style={{ background: "#0a1a33" }}>
            <div className="pw-card-title">Teacher Verification</div>
            <div className="p-4">
              <div className="text-sm mb-4" style={{ color: "var(--pw-text-dim)" }}>
                Review evidence &amp; log verdict. Severity-weighted signals are <b style={{ color: "var(--pw-text)" }}>soft cues, not accusations</b>.
              </div>
              <div className="grid gap-2">
                <button
                  onClick={() => { setVerdict("dismiss"); toast.success("Flags dismissed for this session."); }}
                  className="flex items-center justify-between px-3 py-2 text-left text-sm transition-colors"
                  style={{
                    border: `1px solid ${verdict === "dismiss" ? "var(--pw-ok)" : "var(--pw-border)"}`,
                    background: verdict === "dismiss" ? "rgba(34,197,94,0.10)" : "var(--pw-panel-2)",
                    borderRadius: 4, color: "var(--pw-text)",
                  }}>
                  <span className="flex items-center gap-2"><CheckCircle2 size={14} color="var(--pw-ok)" /> Dismiss Flags</span>
                  <span className="pw-mono" style={{ fontSize: 10, color: "var(--pw-text-mute)" }}>[CLEAR]</span>
                </button>
                <button
                  onClick={() => { setVerdict("discuss"); toast.info("Discussion requested with student."); }}
                  className="flex items-center justify-between px-3 py-2 text-left text-sm transition-colors"
                  style={{
                    border: `1px solid ${verdict === "discuss" ? "var(--pw-accent)" : "var(--pw-border)"}`,
                    background: verdict === "discuss" ? "rgba(59,130,246,0.10)" : "var(--pw-panel-2)",
                    borderRadius: 4, color: "var(--pw-text)",
                  }}>
                  <span className="flex items-center gap-2"><MessageSquare size={14} color="var(--pw-accent)" /> Request Discussion (S)</span>
                  <span className="pw-mono" style={{ fontSize: 10, color: "var(--pw-text-mute)" }}>[SOFT]</span>
                </button>
                <button
                  onClick={() => { setVerdict("escalate"); toast.warning("Escalated for review."); }}
                  className="flex items-center justify-between px-3 py-2 text-left text-sm transition-colors"
                  style={{
                    border: `1px solid ${verdict === "escalate" ? "var(--pw-alert)" : "var(--pw-border)"}`,
                    background: verdict === "escalate" ? "rgba(239,68,68,0.10)" : "var(--pw-panel-2)",
                    borderRadius: 4, color: "var(--pw-text)",
                  }}>
                  <span className="flex items-center gap-2"><XCircle size={14} color="var(--pw-alert)" /> Escalate Infraction</span>
                  <span className="pw-mono" style={{ fontSize: 10, color: "var(--pw-text-mute)" }}>[HARD]</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
