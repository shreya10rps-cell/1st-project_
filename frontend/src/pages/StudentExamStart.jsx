import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import Header from "@/components/Header";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import { loadModels, detectFull } from "@/lib/proctorEngine";
import {
  Upload, ShieldCheck, AlertCircle, Camera, Check, ArrowRight,
  Leaf, RefreshCw, Sparkles, ScanFace
} from "lucide-react";

function FloatingLeaves() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d");
    let w = (c.width = window.innerWidth), h = (c.height = window.innerHeight);
    const leaves = Array.from({ length: 16 }).map(() => ({
      x: Math.random()*w, y: Math.random()*h, r: 7+Math.random()*12,
      vy: .12+Math.random()*.35, vx: -.22+Math.random()*.44,
      a: Math.random()*Math.PI*2, va: -.008+Math.random()*.016,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0,0,w,h);
      leaves.forEach(l => {
        l.y+=l.vy; l.x+=l.vx; l.a+=l.va;
        if (l.y > h+20) { l.y = -20; l.x = Math.random()*w; }
        ctx.save(); ctx.translate(l.x,l.y); ctx.rotate(l.a);
        ctx.fillStyle = "rgba(134,179,137,.26)";
        ctx.beginPath(); ctx.ellipse(0,0,l.r,l.r*.5,0,0,Math.PI*2); ctx.fill();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const r = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    window.addEventListener("resize", r);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", r); };
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />;
}

export default function StudentExamStart() {
  const { code } = useParams();
  const nav = useNavigate();
  const [exam, setExam] = useState(null);
  const [idPhoto, setIdPhoto] = useState(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [camReady, setCamReady] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/exams/by-code/${code.toUpperCase()}`);
        setExam(data);
      } catch (e) { toast.error(formatApiError(e)); }
    })();
    loadModels().then(() => setModelsReady(true)).catch(() => toast.error("Failed to load AI models"));
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play();
        }
        setCamReady(true);
      } catch (err) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "SecurityError") toast.error("Camera/mic permission denied. Allow access and reload.");
        else if (name === "NotFoundError" || name === "OverconstrainedError") toast.error("No webcam detected.");
        else if (name === "NotReadableError") toast.error("Webcam is in use by another app.");
        else toast.error("Webcam access failed: " + (err?.message || name || "unknown"));
      }
    })();
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, [code]);

  const handleFile = (file) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setIdPhoto(r.result);
    r.readAsDataURL(file);
  };

  const onPick = (e) => handleFile(e.target.files?.[0]);
  const onDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const startExam = async () => {
    if (!idPhoto) return toast.error("Upload your ID photo first");
    if (!modelsReady) return toast.error("AI models still loading…");
    if (!videoRef.current || !camReady) return toast.error("Webcam not ready");
    if (!consent) return toast.error("Please confirm you understand before starting");
    setBusy(true);
    try {
      const idImg = await loadImage(idPhoto);
      const idDet = await detectFull(idImg);
      const liveDet = await detectFull(videoRef.current);
      if (idDet.length === 0) { toast.error("No face in ID photo."); setBusy(false); return; }
      if (liveDet.length === 0) { toast.error("Camera doesn't see your face."); setBusy(false); return; }
      const { euclideanDistance } = await import("@/lib/proctorEngine");
      const dist = euclideanDistance(idDet[0].descriptor, liveDet[0].descriptor);
      const similarity = Math.max(0, Math.min(1, 1 - dist));
      const matched = dist < 0.55;
      const { data: session } = await api.post("/sessions/start", { exam_code: code, id_photo_b64: idPhoto });
      await api.post(`/sessions/${session.id}/face-match`, { matched, similarity });
      if (!matched) toast.warning(`Face match low (${(similarity*100).toFixed(0)}%). Teacher will be alerted.`);
      else toast.success(`Face match OK (${(similarity*100).toFixed(0)}%)`);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      nav(`/student/exam/${session.id}`);
    } catch (e) { toast.error(formatApiError(e)); } finally { setBusy(false); }
  };

  const stepsDone = (idPhoto ? 1 : 0) + (camReady ? 1 : 0) + (consent ? 1 : 0);
  const allReady = idPhoto && modelsReady && camReady && consent;

  return (
    <div className="min-h-screen relative overflow-hidden"
      style={{ background: "linear-gradient(135deg,#ecfdf5 0%,#d1fae5 55%,#a7f3d0 100%)", fontFamily: "Fraunces, Georgia, serif" }}>
      <FloatingLeaves />
      <div className="relative z-10">
        <Header />
        <main className="max-w-6xl mx-auto px-6 py-10">
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/40 backdrop-blur border border-white/60 text-xs uppercase tracking-[0.25em] text-emerald-900/70 mb-4">
              <Sparkles size={14}/> Pre-flight check
            </div>
            <h1 className="text-5xl text-emerald-950 leading-tight">{exam?.title || "…"}</h1>
            <p className="text-emerald-900/70 mt-3 text-lg max-w-2xl">
              Upload your college ID photo. We'll match it once against your webcam to gently confirm you're the right student.
            </p>
          </div>

          <div className="mb-8 flex items-center gap-3">
            <StepPill n={1} label="Reference photo" done={!!idPhoto} active={!idPhoto}/>
            <Connector active={!!idPhoto}/>
            <StepPill n={2} label="Live webcam" done={camReady} active={!!idPhoto && !camReady}/>
            <Connector active={camReady}/>
            <StepPill n={3} label="Begin" done={false} active={!!idPhoto && camReady}/>
            <div className="ml-auto text-xs text-emerald-800/60 tracking-widest uppercase">{stepsDone}/3 ready</div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white/55 backdrop-blur-xl border border-white/70 rounded-3xl p-6 shadow-xl shadow-emerald-900/5">
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck size={18} className="text-emerald-700"/>
                <h2 className="text-emerald-950 text-lg">1. Reference ID photo</h2>
                {idPhoto && <Check size={16} className="text-emerald-600 ml-auto"/>}
              </div>
              {idPhoto ? (
                <div>
                  <img src={idPhoto} alt="id" className="w-full aspect-video object-contain rounded-2xl border border-emerald-200/60 bg-emerald-50/50"/>
                  <button onClick={() => setIdPhoto(null)} className="mt-3 inline-flex items-center gap-1.5 text-sm text-emerald-700/80 hover:text-emerald-900 transition">
                    <RefreshCw size={14}/> Replace photo
                  </button>
                </div>
              ) : (
                <label onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)} onDrop={onDrop}
                  className={`block aspect-video rounded-2xl border-2 border-dashed transition cursor-pointer
                    ${dragOver ? "border-emerald-500 bg-emerald-50/80" : "border-emerald-300/70 bg-white/40 hover:bg-white/60"}
                    flex items-center justify-center`}>
                  <div className="text-center px-4">
                    <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-emerald-100/80 border border-emerald-200/60 flex items-center justify-center">
                      <Upload size={20} className="text-emerald-700"/>
                    </div>
                    <div className="text-emerald-950 text-base">Drop your ID photo here</div>
                    <div className="text-xs text-emerald-800/60 mt-1">or click to browse · JPG / PNG</div>
                  </div>
                  <input data-testid={TID?.sIdPhotoInput || "id-photo-input"} type="file" accept="image/*" onChange={onPick} className="hidden"/>
                </label>
              )}
            </div>

            <div className="bg-white/55 backdrop-blur-xl border border-white/70 rounded-3xl p-6 shadow-xl shadow-emerald-900/5">
              <div className="flex items-center gap-2 mb-4">
                <Camera size={18} className="text-emerald-700"/>
                <h2 className="text-emerald-950 text-lg">2. Live webcam</h2>
                {camReady && <Check size={16} className="text-emerald-600 ml-auto"/>}
              </div>
              <div className="aspect-video rounded-2xl bg-emerald-950/90 relative overflow-hidden border border-emerald-200/40">
                <video ref={videoRef} muted playsInline className="w-full h-full object-cover"/>
                <div className="pointer-events-none absolute inset-0 rounded-2xl"
                  style={{ background: "radial-gradient(circle at 50% 50%, transparent 55%, rgba(16,185,129,0.18) 75%, transparent 100%)" }}/>
                <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/50 backdrop-blur px-2 py-1 rounded-full">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full rounded-full opacity-70 animate-ping bg-emerald-400"/>
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400"/>
                  </span>
                  <span className="text-[10px] uppercase tracking-widest text-white" style={{ fontFamily:"ui-monospace, monospace" }}>Preview</span>
                </div>
                {!camReady && <div className="absolute inset-0 flex items-center justify-center text-emerald-100/80 text-sm">Waiting for camera…</div>}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <StatusPill icon={<ScanFace size={14}/>} label="AI models" ready={modelsReady}/>
                <StatusPill icon={<Camera size={14}/>} label="Webcam" ready={camReady}/>
              </div>
            </div>
          </div>

          <div className="mt-6 bg-white/55 backdrop-blur-xl border border-white/70 rounded-3xl p-6 shadow-xl shadow-emerald-900/5">
            <div className="flex flex-col lg:flex-row items-start gap-5">
              <div className="flex items-start gap-3 max-w-2xl">
                <AlertCircle size={18} className="mt-1 text-emerald-700 flex-shrink-0"/>
                <p className="text-emerald-900/85 text-[15px] leading-relaxed">
                  By starting the exam you consent to local webcam &amp; microphone monitoring. Detection runs in your browser;
                  only flagged events and snapshots are sent to your teacher. You may end the session at any time.
                </p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none ml-auto whitespace-nowrap">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                  data-testid="consent-checkbox" className="h-4 w-4 accent-emerald-600 rounded"/>
                <span className="text-sm text-emerald-900">I understand</span>
              </label>
            </div>

            <button data-testid={TID?.sStartExamBtn || "start-exam-btn"} onClick={startExam} disabled={!allReady || busy}
              className={`mt-6 w-full py-4 rounded-2xl text-lg font-medium transition inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed
                ${allReady ? "bg-emerald-900 hover:bg-emerald-950 text-emerald-50 shadow-lg shadow-emerald-900/20" : "bg-emerald-200/60 text-emerald-900/60"}`}
              style={allReady && !busy ? { animation: "sage-glow 3s ease-in-out infinite" } : {}}>
              {busy ? "Verifying…" : (<>Begin the exam <ArrowRight size={18}/></>)}
            </button>

            <p className="text-center text-xs text-emerald-800/60 mt-3 italic flex items-center justify-center gap-1.5">
              <Leaf size={12}/> You've got this. Breathe in. Breathe out.
            </p>
          </div>
        </main>
      </div>

      <style>{`
        @keyframes sage-glow {
          0%, 100% { box-shadow: 0 10px 30px -10px rgba(6,78,59,.25); }
          50%      { box-shadow: 0 14px 40px -8px rgba(6,78,59,.45); }
        }
      `}</style>
    </div>
  );
}

function StepPill({ n, label, done, active }) {
  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs
      ${done ? "bg-emerald-100/80 border-emerald-300/70 text-emerald-900"
        : active ? "bg-white/70 border-emerald-200/70 text-emerald-900"
        : "bg-white/40 border-white/60 text-emerald-900/60"}`}>
      <span className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-medium
        ${done ? "bg-emerald-600 text-white" : "bg-emerald-200/70 text-emerald-900"}`}>
        {done ? <Check size={12}/> : n}
      </span>
      <span className="uppercase tracking-widest">{label}</span>
    </div>
  );
}

function Connector({ active }) {
  return <div className={`flex-1 h-px transition ${active ? "bg-emerald-400" : "bg-emerald-200/60"}`} />;
}

function StatusPill({ icon, label, ready }) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs transition
      ${ready ? "bg-emerald-100/80 border-emerald-300/60 text-emerald-900" : "bg-amber-50/80 border-amber-200/60 text-amber-900"}`}>
      <span className={ready ? "text-emerald-700" : "text-amber-700"}>{icon}</span>
      <span className="uppercase tracking-widest">{label}</span>
      <span className="ml-auto inline-flex items-center gap-1">
        {ready ? <Check size={12} className="text-emerald-600"/> : <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"/>}
        <span className="text-[10px]">{ready ? "ready" : "…"}</span>
      </span>
    </div>
  );
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}