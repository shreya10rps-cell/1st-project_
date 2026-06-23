import { useEffect, useRef, useState, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import Header from "@/components/Header";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  loadModels, detectFull, estimateYaw, estimatePitch, topExpression,
  captureSnapshot, AudioMonitor, loadPhoneModel, detectObjects, mouthOpenness,
} from "@/lib/proctorEngine";
import {
  LogOut, Activity, ShieldAlert, ChevronLeft, ChevronRight,
  Leaf, Sparkles, Smartphone, Users, EyeOff, Wifi, MessageSquare, Camera
} from "lucide-react";

const DETECT_MS = 900;
const OBJ_MS = 1500;
const SUSPICIOUS = new Set(["cell phone", "remote", "laptop", "tv", "book", "tablet"]);

function FloatingLeaves() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d");
    let w = (c.width = window.innerWidth), h = (c.height = window.innerHeight);
    const L = Array.from({ length: 14 }).map(() => ({
      x: Math.random()*w, y: Math.random()*h, r: 6+Math.random()*11,
      vy: .1+Math.random()*.3, vx: -.2+Math.random()*.4,
      a: Math.random()*Math.PI*2, va: -.008+Math.random()*.016,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0,0,w,h);
      L.forEach(l => { l.y+=l.vy; l.x+=l.vx; l.a+=l.va; if (l.y>h+20){l.y=-20;l.x=Math.random()*w;}
        ctx.save(); ctx.translate(l.x,l.y); ctx.rotate(l.a);
        ctx.fillStyle = "rgba(134,179,137,.22)";
        ctx.beginPath(); ctx.ellipse(0,0,l.r,l.r*.5,0,0,Math.PI*2); ctx.fill(); ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const r = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    window.addEventListener("resize", r);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", r); };
  }, []);
  return <canvas ref={ref} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />;
}

const eventIcon = {
  phone_detected: <Smartphone size={12}/>, object_detected: <Smartphone size={12}/>,
  multi_face: <Users size={12}/>, no_face: <EyeOff size={12}/>,
  looking_away: <EyeOff size={12}/>, tab_switch: <Wifi size={12}/>,
  audio_anomaly: <MessageSquare size={12}/>, talking: <MessageSquare size={12}/>,
};

export default function StudentExam() {
  const { sessionId } = useParams();
  const nav = useNavigate();
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState({ label: "Initializing", tone: "amber" });
  const [attn, setAttn] = useState(100);
  const [events, setEvents] = useState([]);
  const [answers, setAnswers] = useState({});
  const [qIdx, setQIdx] = useState(0);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioMonRef = useRef(null);
  const intervalRef = useRef(null);
  const objIntervalRef = useRef(null);
  const heartbeatRef = useRef(null);
  const stateRef = useRef({
    awaySince: null, multiSince: null, noFaceSince: null,
    talkingSince: null, audioActive: false, lastFire: {}, lastEmotion: null,
  });

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/sessions/${sessionId}`);
        setSession(data); setAttn(data.attention_score ?? 100);
      } catch (e) { toast.error(formatApiError(e)); }
    })();
    (async () => {
      try {
        await loadModels();
        loadPhoneModel().catch(() => console.warn("phone model failed"));
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = s;
        if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play(); }
        audioMonRef.current = new AudioMonitor(s, {
          threshold: 0.05, sustainMs: 900, cooldownMs: 6000,
          onAnomaly: () => { stateRef.current.audioActive = true; setTimeout(() => stateRef.current.audioActive = false, 3000); fire("audio_anomaly", "medium"); },
        });
        setStatus({ label: "Monitoring", tone: "emerald" });
        intervalRef.current = setInterval(tick, DETECT_MS);
        objIntervalRef.current = setInterval(objectTick, OBJ_MS);
        heartbeatRef.current = setInterval(async () => {
          if (!videoRef.current || document.hidden) return;
          try {
            const snap = await captureSnapshot(videoRef.current, 240);
            api.post(`/sessions/${sessionId}/snapshot`, { snapshot_b64: snap }).catch(() => {});
          } catch {}
        }, 6000);
      } catch (err) {
        toast.error("Webcam access failed: " + (err?.message || err?.name || "unknown"));
      }
    })();

    const onVis = () => { if (document.hidden) fire("tab_switch", "high", { hidden: true }, true); };
    const onBlur = () => fire("tab_switch", "high", { focus_lost: true }, true);
    const blockKey = (e) => {
      if (e.key === "F12") { e.preventDefault(); fire("tab_switch", "high", { key: "devtools" }, true); }
      if ((e.ctrlKey || e.metaKey) && ["c","v","x","a","p","u","s"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        fire("tab_switch", "high", { key: `ctrl+${e.key}` }, true);
        toast.warning("Copy/paste shortcuts are disabled during the exam.");
      }
      if (e.ctrlKey && e.shiftKey && ["I","J","C"].includes(e.key)) { e.preventDefault(); fire("tab_switch", "high", { key: "devtools" }, true); }
    };
    const blockCtx = (e) => { e.preventDefault(); fire("tab_switch", "medium", { key: "right_click" }); };
    const onFs = () => { if (!document.fullscreenElement) fire("tab_switch", "medium", { fullscreen: "exited" }); };

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("keydown", blockKey);
    document.addEventListener("contextmenu", blockCtx);
    document.addEventListener("fullscreenchange", onFs);

    return () => {
      clearInterval(intervalRef.current);
      clearInterval(objIntervalRef.current);
      clearInterval(heartbeatRef.current);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("keydown", blockKey);
      document.removeEventListener("contextmenu", blockCtx);
      document.removeEventListener("fullscreenchange", onFs);
      if (audioMonRef.current) audioMonRef.current.stop();
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
    // eslint-disable-next-line
  }, [sessionId]);

  const fire = async (type, severity, details = {}, withSnapshot = false) => {
    const now = Date.now();
    const last = stateRef.current.lastFire[type] || 0;
    const cd = severity === "high" ? 4000 : severity === "medium" ? 8000 : 12000;
    if (now - last < cd) return;
    stateRef.current.lastFire[type] = now;
    let snap = null;
    if (withSnapshot && videoRef.current) { try { snap = await captureSnapshot(videoRef.current); } catch {} }
    try {
      const { data } = await api.post(`/sessions/${sessionId}/events`, {
        type, severity, details, snapshot_b64: snap, client_ts: new Date().toISOString(),
      });
      setAttn(data.attention_score);
      setEvents((es) => [{ id: Math.random().toString(36), type, severity, ts: new Date().toISOString() }, ...es].slice(0, 10));
      const tone = severity === "high" ? "rose" : severity === "medium" ? "amber" : "emerald";
      setStatus({ label: type.replace(/_/g, " "), tone });
      setTimeout(() => setStatus({ label: "Monitoring", tone: "emerald" }), 4000);
    } catch {}
  };

  const tick = async () => {
    const v = videoRef.current; if (!v || v.readyState < 2) return;
    let dets; try { dets = await detectFull(v); } catch { return; }
    const now = Date.now(); const st = stateRef.current;
    if (dets.length === 0) {
      if (!st.noFaceSince) st.noFaceSince = now;
      else if (now - st.noFaceSince > 2200) fire("no_face", "medium", {}, true);
      st.multiSince = null; st.awaySince = null; st.talkingSince = null; return;
    }
    st.noFaceSince = null;
    if (dets.length > 1) {
      if (!st.multiSince) st.multiSince = now;
      else if (now - st.multiSince > 1000) fire("multi_face", "high", { count: dets.length }, true);
    } else { st.multiSince = null; }
    if (dets.length === 1) {
      const d = dets[0];
      const yaw = estimateYaw(d.landmarks), pitch = estimatePitch(d.landmarks);
      if (Math.abs(yaw) > 0.22 || Math.abs(pitch) > 0.45) {
        if (!st.awaySince) st.awaySince = now;
        else if (now - st.awaySince > 1100) fire("looking_away", "medium", { yaw: yaw.toFixed(2) }, true);
      } else { st.awaySince = null; }
      const mar = mouthOpenness(d.landmarks);
      if (mar > 0.38) {
        if (!st.talkingSince) st.talkingSince = now;
        else if (now - st.talkingSince > 900) {
          fire("talking", st.audioActive ? "high" : "medium", { mar: mar.toFixed(2) }, true);
        }
      } else { st.talkingSince = null; }
      const [emo, conf] = topExpression(d.expressions);
      if (conf > 0.7 && ["fearful","sad","angry"].includes(emo)) {
        if (st.lastEmotion !== emo) { st.lastEmotion = emo; fire("emotion_stress", "low", { emotion: emo }); }
      } else if (conf > 0.7 && emo === "surprised") fire("emotion_confusion", "low", { emotion: emo });
      else st.lastEmotion = null;
    }
  };

  const objectTick = async () => {
    const v = videoRef.current; if (!v || v.readyState < 2) return;
    const objs = await detectObjects(v);
    if (!objs.length) return;
    const phone = objs.find((o) => o.class === "cell phone" && o.score > 0.55);
    const other = objs.find((o) => SUSPICIOUS.has(o.class) && o.score > 0.6 && o.class !== "cell phone");
    if (phone) fire("phone_detected", "high", { score: phone.score.toFixed(2) }, true);
    else if (other) fire("object_detected", "medium", { class: other.class }, true);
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

  const questions = useMemo(() => (session?.exam?.questions || []).map((q) => ({
    prompt: q.prompt || q.q || q.text || "",
    choices: (q.choices || q.options || []).filter(Boolean),
  })), [session]);

  const q = questions[qIdx];
  const total = questions.length;
  const answered = Object.keys(answers).length;
  const progress = total ? (answered / total) * 100 : 0;

  const toneBg = { emerald: "bg-emerald-100/70 text-emerald-900 border-emerald-300/60",
                   amber:   "bg-amber-100/70 text-amber-900 border-amber-300/60",
                   rose:    "bg-rose-100/70 text-rose-900 border-rose-300/60" }[status.tone];
  const attnColor = attn > 80 ? "bg-emerald-500" : attn > 50 ? "bg-amber-500" : "bg-rose-500";

  return (
    <div className="min-h-screen relative overflow-hidden"
         style={{ background: "linear-gradient(135deg,#ecfdf5 0%,#d1fae5 55%,#a7f3d0 100%)", fontFamily: "Fraunces, Georgia, serif" }}>
      <FloatingLeaves />
      <div className="relative z-10">
        <Header />
        <main className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/40 backdrop-blur border border-white/60 text-xs uppercase tracking-[0.25em] text-emerald-900/70 mb-2">
                <Sparkles size={12}/> In exam
              </div>
              <h1 className="text-3xl text-emerald-950">{session?.exam_title || "…"}</h1>
            </div>
            <button data-testid={TID?.sEndExam || "end-exam-btn"} onClick={() => setConfirmEnd(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-100/80 hover:bg-rose-200/80 text-rose-900 border border-rose-300/60 transition">
              <LogOut size={16}/> Submit & end
            </button>
          </div>

          {total > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between text-xs text-emerald-800/70 mb-1.5">
                <span className="uppercase tracking-widest">Progress</span><span>{answered} / {total}</span>
              </div>
              <div className="h-1.5 rounded-full bg-emerald-200/50 overflow-hidden">
                <div className="h-full bg-emerald-600 transition-all duration-500" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 order-2 lg:order-1 bg-white/60 backdrop-blur-xl border border-white/70 rounded-3xl p-8 shadow-xl shadow-emerald-900/5 min-h-[60vh]">
              {total === 0 ? (
                <div className="text-emerald-900/70">
                  <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60 mb-3">Free response</div>
                  <p className="text-sm mb-4">No structured questions. Use the space below as your answer area.</p>
                  <textarea rows={18} placeholder="Type your answers here…"
                    className="w-full rounded-2xl p-4 bg-white/70 border border-emerald-200/60 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 outline-none text-emerald-950 placeholder:text-emerald-900/30 transition"
                    style={{ fontFamily: "Fraunces, Georgia, serif" }} />
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60">Question {qIdx + 1} of {total}</div>
                    {answers[qIdx] != null && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100/80 text-emerald-900 border border-emerald-300/50">answered</span>}
                  </div>
                  <h2 className="text-2xl text-emerald-950 leading-relaxed mb-6">{q?.prompt || "—"}</h2>
                  <div className="space-y-2.5">
                    {(q?.choices || []).map((opt, oi) => {
                      const selected = answers[qIdx] === oi;
                      return (
                        <label key={oi}
                          className={`flex items-center gap-3 px-4 py-3 rounded-2xl cursor-pointer transition border
                            ${selected ? "bg-emerald-100/80 border-emerald-400 shadow-sm shadow-emerald-200/50"
                                       : "bg-white/60 border-emerald-200/50 hover:bg-white/85 hover:border-emerald-300"}`}>
                          <input type="radio" name={`q-${qIdx}`} checked={selected}
                            onChange={() => setAnswers({...answers, [qIdx]: oi})} className="accent-emerald-600"/>
                          <span className="text-emerald-950">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="mt-8 pt-5 border-t border-emerald-200/40 flex items-center justify-between">
                    <button disabled={qIdx === 0} onClick={() => setQIdx((i) => Math.max(0, i-1))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/60 border border-emerald-200/60 text-emerald-900 hover:bg-white/85 disabled:opacity-40 disabled:cursor-not-allowed transition">
                      <ChevronLeft size={16}/> Previous
                    </button>
                    {qIdx < total - 1 ? (
                      <button onClick={() => setQIdx((i) => Math.min(total-1, i+1))}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-emerald-50 transition">
                        Next <ChevronRight size={16}/>
                      </button>
                    ) : (
                      <button onClick={() => setConfirmEnd(true)}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-900 hover:bg-emerald-950 text-emerald-50 transition">
                        Finish <ChevronRight size={16}/>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="order-1 lg:order-2 space-y-4">
              <div className="rounded-2xl bg-emerald-950 text-emerald-50 p-3 border border-emerald-200/30 shadow-lg shadow-emerald-900/20">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-70 animate-ping"/>
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500"/>
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.2em]">Recording</span>
                  </div>
                  <span className={`text-[10px] uppercase tracking-[0.2em] px-2 py-0.5 rounded-full border ${toneBg}`}>{status.label}</span>
                </div>
                <div className="aspect-video rounded-xl overflow-hidden bg-black border border-emerald-200/20 relative">
                  <video ref={videoRef} muted playsInline className="w-full h-full object-cover"/>
                  <div className="pointer-events-none absolute inset-0 rounded-xl"
                       style={{ background: "radial-gradient(circle at 50% 50%, transparent 55%, rgba(16,185,129,.18) 75%, transparent 100%)" }}/>
                </div>
              </div>

              <div className="rounded-2xl bg-white/60 backdrop-blur-xl border border-white/70 p-4">
                <div className="flex items-center justify-between mb-1">
                  <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60">Attention score</div>
                  <Activity size={14} className="text-emerald-700/60"/>
                </div>
                <div className="text-4xl text-emerald-950 font-medium tracking-tight">{attn}</div>
                <div className="h-1.5 rounded-full bg-emerald-100 mt-2 overflow-hidden">
                  <div className={`h-full transition-all duration-700 ${attnColor}`} style={{ width: `${attn}%` }}/>
                </div>
                <div className="text-[10px] text-emerald-800/60 mt-2 italic">A soft signal for your teacher — not a verdict.</div>
              </div>

              <div className="rounded-2xl bg-white/60 backdrop-blur-xl border border-white/70 p-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-emerald-800/60 mb-3">
                  <ShieldAlert size={12}/> Recent events
                </div>
                {events.length === 0 ? (
                  <div className="text-xs text-emerald-800/50 italic flex items-center gap-1.5"><Leaf size={12}/> All calm. Keep going.</div>
                ) : (
                  <ul className="space-y-1.5">
                    {events.map((e) => (
                      <li key={e.id} className="flex items-center gap-2 text-xs">
                        <span className={`inline-flex items-center justify-center h-5 w-5 rounded border
                          ${e.severity === "high" ? "bg-rose-100/80 text-rose-700 border-rose-300/60"
                          : e.severity === "medium" ? "bg-amber-100/80 text-amber-700 border-amber-300/60"
                          : "bg-emerald-100/80 text-emerald-700 border-emerald-300/60"}`}>
                          {eventIcon[e.type] || "·"}
                        </span>
                        <span className="flex-1 truncate text-emerald-900/85">{e.type.replace(/_/g, " ")}</span>
                        <span className="text-[10px] text-emerald-800/50" style={{fontFamily:"ui-monospace,monospace"}}>{e.ts.slice(11,19)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {confirmEnd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/40 backdrop-blur-sm p-6" onClick={() => setConfirmEnd(false)}>
          <div className="bg-white/95 rounded-3xl border border-emerald-200/60 max-w-md p-8 shadow-2xl" onClick={(e) => e.stopPropagation()}
               style={{ fontFamily: "Fraunces, Georgia, serif" }}>
            <h3 className="text-2xl text-emerald-950 mb-2">Submit & end?</h3>
            <p className="text-emerald-900/70 mb-6">Once submitted, you can't change your answers. Take a breath — you've done your part.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setConfirmEnd(false)} className="px-5 py-2 rounded-full border border-emerald-300/60 text-emerald-900 hover:bg-emerald-50 transition">Not yet</button>
              <button onClick={endExam} className="px-5 py-2 rounded-full bg-emerald-900 hover:bg-emerald-950 text-emerald-50 transition">Yes, submit</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}