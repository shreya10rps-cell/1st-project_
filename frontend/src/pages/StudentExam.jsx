import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  loadModels, detectFull, estimateYaw, estimatePitch, faceOffCenter,
  topExpression, captureSnapshot, AudioMonitor,
} from "@/lib/proctorEngine";

import { CheckCircle2, AlertTriangle, EyeOff, LogOut, ShieldCheck } from "lucide-react";

const DETECT_MS = 700;

const MOOD_LABEL = {
  focused: "FOCUSED",
  stress: "STRESS",
  confusion: "CONFUSION",
  away: "AWAY",
  multi: "MULTIPLE FACES",
  noface: "NO FACE",
};

export default function StudentExam() {
  const { sessionId } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [session, setSession] = useState(null);
  const [attn, setAttn] = useState(100);
  const [mood, setMood] = useState("focused");
  const [faceOk, setFaceOk] = useState(true);
  const [reminder, setReminder] = useState("Maintain focus for optimal tracking.");
  const [answers, setAnswers] = useState({});
  const [qIdx, setQIdx] = useState(0);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioMonRef = useRef(null);
  const intervalRef = useRef(null);
  const heartbeatRef = useRef(null);
  const stateRef = useRef({
    awaySince: null, multiSince: null, noFaceSince: null,
    lastFire: {}, lastEmotion: null,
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
        audioMonRef.current = new AudioMonitor(s, {
          threshold: 0.07, sustainMs: 1500, cooldownMs: 8000,
          onAnomaly: () => fire("audio_anomaly", "medium"),
        });
        intervalRef.current = setInterval(tick, DETECT_MS);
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

    const onVis = () => {
      if (document.hidden) fire("tab_switch", "high", { hidden: true }, true);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      clearInterval(intervalRef.current);
      clearInterval(heartbeatRef.current);
      document.removeEventListener("visibilitychange", onVis);
      if (audioMonRef.current) audioMonRef.current.stop();
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line
  }, [sessionId]);

  const fire = async (type, severity, details = {}, withSnapshot = false) => {
    const now = Date.now();
    const last = stateRef.current.lastFire[type] || 0;
    const cooldown = severity === "high" ? 5000 : 10000;
    if (now - last < cooldown) return;
    stateRef.current.lastFire[type] = now;
    let snapshot_b64 = null;
    if (withSnapshot && videoRef.current) {
      try { snapshot_b64 = await captureSnapshot(videoRef.current); }
      catch (err) { console.warn("[StudentExam] evidence snapshot failed:", err); }
    }
    try {
      const { data } = await api.post(`/sessions/${sessionId}/events`, {
        type, severity, details, snapshot_b64,
        client_ts: new Date().toISOString(),
      });
      setAttn(data.attention_score);
      const m = type === "no_face" ? "noface"
              : type === "multi_face" ? "multi"
              : type === "looking_away" ? "away"
              : type === "emotion_stress" ? "stress"
              : type === "emotion_confusion" ? "confusion"
              : "focused";
      setMood(m);
      // Gentle reminder copy per severity
      if (severity === "high") {
        setReminder("System detected unusual activity. Maintain a single face on camera.");
      } else if (severity === "medium") {
        setReminder("Background audio detected. Reduce surrounding noise.");
      } else {
        setReminder("System detected gaze occasionally away from screen. Maintain focus for optimal tracking.");
      }
      setTimeout(() => { setMood("focused"); setFaceOk(true); }, 4000);
    } catch (err) {
      console.warn("[StudentExam] event post failed:", err?.message || err);
    }
  };

  const tick = async () => {
    const v = videoRef.current;
    if (!v || v.readyState < 2) return;
    let detections;
    try { detections = await detectFull(v); }
    catch (err) { console.warn("[StudentExam] face detection tick failed:", err); return; }
    const now = Date.now();
    const st = stateRef.current;

    if (detections.length === 0) {
      setFaceOk(false);
      if (!st.noFaceSince) st.noFaceSince = now;
      else if (now - st.noFaceSince > 3500) fire("no_face", "medium", { ms: now - st.noFaceSince }, true);
      st.multiSince = null; st.awaySince = null;
      return;
    } else {
      st.noFaceSince = null;
      setFaceOk(true);
    }

    if (detections.length > 1) {
      if (!st.multiSince) st.multiSince = now;
      else if (now - st.multiSince > 1500) fire("multi_face", "high", { count: detections.length }, true);
    } else {
      st.multiSince = null;
    }

    if (detections.length === 1) {
      const d = detections[0];
      const yaw = estimateYaw(d.landmarks);
      if (Math.abs(yaw) > 0.32) {
        if (!st.awaySince) st.awaySince = now;
        else if (now - st.awaySince > 2500) fire("looking_away", "low", { yaw: yaw.toFixed(2) });
      } else {
        st.awaySince = null;
      }
      const [emo, conf] = topExpression(d.expressions);
      if (conf > 0.7 && (emo === "fearful" || emo === "sad" || emo === "angry")) {
        if (st.lastEmotion !== emo) { st.lastEmotion = emo; fire("emotion_stress", "low", { emotion: emo, conf: conf.toFixed(2) }); }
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
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      toast.success("Exam submitted.");
      nav("/student");
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const exam = session?.exam || {};
  const questions = exam.questions || [];
  const total = questions.length || 1;
  const q = questions[qIdx] || null;

  const previewTone =
    mood === "noface" || mood === "multi" ? "is-alert"
    : mood === "away" || mood === "stress" || mood === "confusion" ? "is-warn"
    : "";

  const moodLabel = MOOD_LABEL[mood] || "FOCUSED";

  return (
    <div className="se-shell">
      {/* Slim header bar */}
      <header style={{ background: "#fff", borderBottom: "1px solid #E2E8F0" }}>
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div style={{
              width: 30, height: 30, borderRadius: 6,
              background: "linear-gradient(135deg, #0F172A, #1E293B)",
              display: "grid", placeItems: "center", color: "#3B82F6",
            }}>
              <ShieldCheck size={16} />
            </div>
            <span className="font-bold tracking-tight">Sage</span>
            <span className="pw-mono ml-3 px-2 py-1" style={{ fontSize: 10, letterSpacing: "0.2em", color: "#475569", background: "#F1F5F9", borderRadius: 4 }}>
              EXAM MODE
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="pw-mono" style={{ fontSize: 11, letterSpacing: "0.18em", color: "#475569" }}>
              {(user?.name || "STUDENT").toUpperCase()} ({total})
            </span>
            <Button data-testid={TID.sEndExam} onClick={endExam}
              variant="outline" className="rounded-md border-red-200 text-red-700 hover:bg-red-50 h-9">
              <LogOut size={14} className="mr-2" /> Submit &amp; end
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 pb-44">
        {/* Question card */}
        <div data-testid={TID.sQuestionCard} className="se-card p-8 sm:p-10">
          {q ? (
            <>
              <div className="se-q-num">QUESTION {qIdx + 1} OF {total}</div>
              <div className="se-q-text mb-2">{q.q}</div>
              <div className="text-sm mb-6" style={{ color: "#64748B" }}>Choose the most appropriate answer:</div>
              <div className="space-y-3">
                {(q.options || []).filter(Boolean).map((opt, oi) => (
                  <label key={oi}
                    className={`se-option ${answers[qIdx] === oi ? "is-selected" : ""}`}
                    data-testid={`s-q-${qIdx}-opt-${oi}`}>
                    <input type="radio" name={`q-${qIdx}`} checked={answers[qIdx] === oi}
                      onChange={() => setAnswers({ ...answers, [qIdx]: oi })} className="sr-only" />
                    <span className="se-option-key">{String.fromCharCode(65 + oi)}</span>
                    <span className="text-base">{opt}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-between mt-8 pt-6" style={{ borderTop: "1px solid #E2E8F0" }}>
                <Button variant="outline" disabled={qIdx === 0}
                  onClick={() => setQIdx((i) => Math.max(0, i - 1))}
                  className="rounded-md h-10" data-testid="s-prev-q">← Previous</Button>
                <div className="pw-mono" style={{ fontSize: 11, letterSpacing: "0.2em", color: "#64748B" }}>
                  {qIdx + 1} / {total}
                </div>
                {qIdx === total - 1 ? (
                  <Button onClick={endExam}
                    className="rounded-md h-10 bg-[#0F172A] hover:bg-slate-800 text-white" data-testid="s-finish">
                    Finish & Submit
                  </Button>
                ) : (
                  <Button onClick={() => setQIdx((i) => Math.min(total - 1, i + 1))}
                    className="rounded-md h-10 bg-[#0F172A] hover:bg-slate-800 text-white" data-testid="s-next-q">
                    Next →
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div>
              <div className="se-q-num">FREE-RESPONSE</div>
              <div className="se-q-text mb-4">Type your answers below.</div>
              <textarea rows={18}
                className="w-full p-4 rounded-md pw-mono text-sm"
                style={{ border: "1px solid #E2E8F0" }}
                placeholder="Your answer…" />
            </div>
          )}
        </div>

        {/* Gentle reminder */}
        <div data-testid={TID.sGentleReminder} className="se-reminder mt-6">
          <div className="flex-1">
            <div className="se-reminder-label mb-1 flex items-center gap-2">
              <AlertTriangle size={12} /> GENTLE REMINDER
            </div>
            <div className="text-sm" style={{ color: "#0F172A" }}>{reminder}</div>
          </div>
          <div className="flex items-center gap-6">
            <div>
              <div className="se-reminder-label">Current Mood</div>
              <div className="pw-mono font-bold text-sm tab-num" style={{
                color: mood === "focused" ? "var(--pw-ok)"
                     : mood === "noface" || mood === "multi" ? "var(--pw-alert)"
                     : "#b45309",
              }}>{moodLabel} (S)</div>
            </div>
            <div>
              <div className="se-reminder-label">Attention</div>
              <div className="pw-mono font-bold text-sm tab-num" style={{
                color: attn > 80 ? "var(--pw-ok)" : attn > 50 ? "#b45309" : "var(--pw-alert)",
              }}>{attn}% (S)</div>
            </div>
          </div>
        </div>
      </main>

      {/* Live preview thumbnail (sticky bottom-right) */}
      <div data-testid={TID.sLivePreview} className={`se-preview ${previewTone}`}>
        <div className="se-preview-label">
          <span>LIVE PREVIEW (YOU)</span>
          {faceOk ? <CheckCircle2 size={14} color="var(--pw-ok)" /> : <EyeOff size={14} color="var(--pw-alert)" />}
        </div>
        <div className="se-preview-video">
          <video ref={videoRef} muted playsInline />
        </div>
        <div className="se-preview-status" data-testid={TID.sFaceDetected}>
          {faceOk
            ? <><CheckCircle2 size={14} /> FACE DETECTED</>
            : <><AlertTriangle size={14} /> NO FACE</>}
        </div>
      </div>
    </div>
  );
}
