import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  loadModels, detectFull, estimateYaw, topExpression,
  captureSnapshot, AudioMonitor,
} from "@/lib/proctorEngine";
import { LogOut, Eye, Activity } from "lucide-react";

const DETECT_MS = 1200; // detection cadence

export default function StudentExam() {
  const { sessionId } = useParams();
  const nav = useNavigate();
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState({ label: "Initializing", cls: "status-idle" });
  const [attn, setAttn] = useState(100);
  const [events, setEvents] = useState([]);
  const [answers, setAnswers] = useState({});

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioMonRef = useRef(null);
  const intervalRef = useRef(null);
  const heartbeatRef = useRef(null);
  const stateRef = useRef({
    awaySince: null,
    multiSince: null,
    noFaceSince: null,
    lastFire: {},
    lastEmotion: null,
  });

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/sessions/${sessionId}`);
        setSession(data);
        setAttn(data.attention_score ?? 100);
      } catch (e) { toast.error(formatApiError(e)); }
    })();
    (async () => {
      try {
        await loadModels();
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play();
        }
        // audio anomaly
        audioMonRef.current = new AudioMonitor(s, {
          threshold: 0.07, sustainMs: 1500, cooldownMs: 8000,
          onAnomaly: () => fire("audio_anomaly", "medium"),
        });
        setStatus({ label: "Monitoring", cls: "status-ok" });
        intervalRef.current = setInterval(tick, DETECT_MS);
        // Heartbeat snapshot every 6s so the teacher tile shows a live thumbnail
        heartbeatRef.current = setInterval(async () => {
          if (!videoRef.current || document.hidden) return;
          try {
            const snap = await captureSnapshot(videoRef.current, 240);
            api.post(`/sessions/${sessionId}/snapshot`, { snapshot_b64: snap })
              .catch((err) => console.warn("[StudentExam] snapshot push failed:", err?.message || err));
          } catch (err) {
            console.warn("[StudentExam] snapshot capture failed:", err);
          }
        }, 6000);
      } catch (err) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          toast.error("Camera/mic permission denied — proctoring cannot run. Please allow access and reload.");
        } else if (name === "NotFoundError") {
          toast.error("No webcam detected. Plug in a camera and reload.");
        } else if (name === "NotReadableError") {
          toast.error("Webcam is in use by another app. Close it and reload.");
        } else {
          toast.error("Webcam access failed: " + (err?.message || name || "unknown"));
        }
        console.error("[StudentExam] getUserMedia failed:", err);
      }
    })();

    // Tab visibility
    const onVis = () => {
      if (document.hidden) fire("tab_switch", "high", { hidden: true }, true);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      clearInterval(intervalRef.current);
      clearInterval(heartbeatRef.current);
      document.removeEventListener("visibilitychange", onVis);
      if (audioMonRef.current) audioMonRef.current.stop();
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
    // eslint-disable-next-line
  }, [sessionId]);

  const fire = async (type, severity, details = {}, withSnapshot = false) => {
    const now = Date.now();
    const last = stateRef.current.lastFire[type] || 0;
    // throttle each event type
    const cooldown = severity === "high" ? 5000 : 10000;
    if (now - last < cooldown) return;
    stateRef.current.lastFire[type] = now;
    let snapshot_b64 = null;
    if (withSnapshot && videoRef.current) {
      try {
        snapshot_b64 = await captureSnapshot(videoRef.current);
      } catch (err) {
        console.warn("[StudentExam] evidence snapshot failed:", err);
      }
    }
    try {
      const { data } = await api.post(`/sessions/${sessionId}/events`, {
        type, severity, details, snapshot_b64,
        client_ts: new Date().toISOString(),
      });
      setAttn(data.attention_score);
      setEvents((es) => [{ id: Math.random().toString(36), type, severity, ts: new Date().toISOString() }, ...es].slice(0, 8));
      // Update status badge
      const cls = severity === "high" ? "status-critical" : severity === "medium" ? "status-warning" : "status-ok";
      const label = type.replace(/_/g, " ");
      setStatus({ label: label.charAt(0).toUpperCase() + label.slice(1), cls });
      // Soft auto-revert to ok after 4s
      setTimeout(() => setStatus({ label: "Monitoring", cls: "status-ok" }), 4000);
    } catch (err) {
      // Don't bombard the student with toasts when we lose connectivity mid-exam;
      // surface persistent issues via the console for the developer to investigate.
      console.warn("[StudentExam] event post failed:", err?.message || err);
    }
  };

  const tick = async () => {
    const v = videoRef.current;
    if (!v || v.readyState < 2) return;
    let detections;
    try {
      detections = await detectFull(v);
    } catch (err) {
      console.warn("[StudentExam] face detection tick failed:", err);
      return;
    }
    const now = Date.now();
    const st = stateRef.current;

    if (detections.length === 0) {
      // no face
      if (!st.noFaceSince) st.noFaceSince = now;
      else if (now - st.noFaceSince > 3500) {
        fire("no_face", "medium", { ms: now - st.noFaceSince }, true);
      }
      st.multiSince = null;
      st.awaySince = null;
      return;
    } else {
      st.noFaceSince = null;
    }

    if (detections.length > 1) {
      if (!st.multiSince) st.multiSince = now;
      else if (now - st.multiSince > 1500) {
        fire("multi_face", "high", { count: detections.length }, true);
      }
    } else {
      st.multiSince = null;
    }

    // single face — analyze head + emotion
    if (detections.length === 1) {
      const d = detections[0];
      const yaw = estimateYaw(d.landmarks);
      if (Math.abs(yaw) > 0.32) {
        if (!st.awaySince) st.awaySince = now;
        else if (now - st.awaySince > 2500) {
          fire("looking_away", "low", { yaw: yaw.toFixed(2) });
        }
      } else {
        st.awaySince = null;
      }
      const [emo, conf] = topExpression(d.expressions);
      if (conf > 0.7 && (emo === "fearful" || emo === "sad" || emo === "angry")) {
        if (st.lastEmotion !== emo) {
          st.lastEmotion = emo;
          fire("emotion_stress", "low", { emotion: emo, conf: conf.toFixed(2) });
        }
      } else if (conf > 0.7 && emo === "surprised") {
        fire("emotion_confusion", "low", { emotion: emo, conf: conf.toFixed(2) });
      } else {
        st.lastEmotion = null;
      }
    }
  };

  const endExam = async () => {
    try {
      await api.post(`/sessions/${sessionId}/end`);
      if (audioMonRef.current) audioMonRef.current.stop();
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      toast.success("Exam submitted.");
      nav("/student");
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const exam = session?.exam || {};
  const questions = exam.questions || [];

  return (
    <>
      <Header />
      <main className="max-w-7xl mx-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-1">In exam</div>
            <h1 className="text-2xl font-bold tracking-tight">{session?.exam_title || "…"}</h1>
          </div>
          <Button data-testid={TID.sEndExam} onClick={endExam} variant="outline"
            className="rounded-none border-[var(--c-error)] text-[var(--c-error)] hover:bg-red-50">
            <LogOut size={16} className="mr-2" /> Submit &amp; end
          </Button>
        </div>

        <div className="grid lg:grid-cols-3 gap-4">
          <div data-testid={TID.sExamPanel} className="lg:col-span-2 order-2 lg:order-1 border border-[var(--border-1)] bg-white p-4 sm:p-6">
            {questions.length === 0 ? (
              <div className="text-sm text-[var(--text-secondary)]">
                No structured questions. Use the space below as a free-response answer area.
                <textarea className="mt-3 w-full border border-[var(--border-1)] rounded-none p-3 mono text-sm" rows={20}
                  placeholder="Type your answers here…" />
              </div>
            ) : (
              <ol className="space-y-6">
                {questions.map((q, i) => (
                  <li key={i}>
                    <div className="mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)] mb-1">Question {i+1}</div>
                    <div className="font-semibold mb-3">{q.q}</div>
                    <div className="space-y-2">
                      {(q.options || []).filter(Boolean).map((opt, oi) => (
                        <label key={oi} className={`flex items-center gap-2 px-3 py-2 border cursor-pointer transition-colors
                          ${answers[i] === oi ? "border-[var(--bg-dark)] bg-slate-50" : "border-[var(--border-1)] hover:bg-slate-50"}`}>
                          <input type="radio" name={`q-${i}`} checked={answers[i] === oi}
                            onChange={() => setAnswers({...answers, [i]: oi})} />
                          <span className="text-sm">{opt}</span>
                        </label>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Sticky monitoring sidebar — collapses to sticky top bar on mobile */}
          <div className="order-1 lg:order-2 space-y-3 lg:static lg:top-auto sticky top-[56px] z-20 bg-[var(--bg-main)] pt-1 pb-2 lg:pt-0 lg:pb-0">
            <div className={`border-2 ${status.cls} bg-slate-900 text-white p-3 flex lg:block gap-3`}>
              <div className="flex-1 lg:flex-none">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="rec-dot" />
                    <span className="mono text-[10px] uppercase tracking-widest">Recording</span>
                  </div>
                  <span className="mono text-[10px] uppercase tracking-widest opacity-80">{status.label}</span>
                </div>
                <div className="w-32 lg:w-auto aspect-video bg-black border border-slate-700">
                  <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
                </div>
              </div>
              <div className="flex-1 lg:hidden flex flex-col justify-between">
                <div>
                  <div className="mono text-[10px] uppercase tracking-widest opacity-70">Attention</div>
                  <div className="text-3xl font-bold">{attn}</div>
                </div>
                <div className="h-1 bg-slate-700">
                  <div className="h-full" style={{ width: `${attn}%`,
                    background: attn > 80 ? "var(--c-success)" : attn > 50 ? "var(--c-warning)" : "var(--c-error)" }} />
                </div>
              </div>
            </div>

            <div className="hidden lg:block border border-[var(--border-1)] bg-white p-4">
              <div className="flex items-center justify-between mb-1">
                <div className="mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">Attention score</div>
                <Activity size={14} className="text-[var(--text-muted)]" />
              </div>
              <div className="text-4xl font-bold tracking-tight tab-num">{attn}</div>
              <div className="h-1 bg-slate-100 mt-2">
                <div className="h-full" style={{ width: `${attn}%`,
                  background: attn > 80 ? "var(--c-success)" : attn > 50 ? "var(--c-warning)" : "var(--c-error)" }} />
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-2">A soft signal for your teacher — not a verdict.</div>
            </div>

            <div className="hidden lg:block border border-[var(--border-1)] bg-white p-4">
              <div className="mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)] mb-2">Recent events</div>
              {events.length === 0 ? (
                <div className="text-xs text-[var(--text-muted)]">No flagged events yet — keep going.</div>
              ) : (
                <ul className="space-y-1.5">
                  {events.map((e) => (
                    <li key={e.id} className="flex items-center gap-2 text-xs">
                      <span className={`mono uppercase tracking-widest px-1.5 py-0.5 ${e.severity === "high" ? "sev-high" : e.severity === "medium" ? "sev-medium" : "sev-low"}`}>{e.severity[0]}</span>
                      <span className="flex-1 truncate">{e.type.replace(/_/g, " ")}</span>
                      <span className="mono text-[10px] text-[var(--text-muted)]">{e.ts.slice(11, 19)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
