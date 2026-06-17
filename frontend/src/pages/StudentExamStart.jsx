import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import { loadModels, detectFull, isLoaded } from "@/lib/proctorEngine";
import { Upload, ShieldCheck, AlertCircle, Camera } from "lucide-react";

export default function StudentExamStart() {
  const { code } = useParams();
  const nav = useNavigate();
  const [exam, setExam] = useState(null);
  const [idPhoto, setIdPhoto] = useState(null); // dataURL
  const [modelsReady, setModelsReady] = useState(false);
  const [camReady, setCamReady] = useState(false);
  const [busy, setBusy] = useState(false);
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
    // request webcam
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
        if (name === "NotAllowedError" || name === "SecurityError") {
          toast.error("Camera/mic permission denied. Allow access in your browser and reload.");
        } else if (name === "NotFoundError" || name === "OverconstrainedError") {
          toast.error("No webcam detected. Plug in a camera and reload.");
        } else if (name === "NotReadableError") {
          toast.error("Webcam is in use by another app. Close it and reload.");
        } else {
          toast.error("Webcam access failed: " + (err?.message || name || "unknown"));
        }
        console.error("[StudentExamStart] getUserMedia failed:", err);
      }
    })();
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, [code]);

  const onPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setIdPhoto(r.result);
    r.readAsDataURL(file);
  };

  const startExam = async () => {
    if (!idPhoto) { toast.error("Upload your ID photo first"); return; }
    if (!modelsReady) { toast.error("AI models still loading…"); return; }
    if (!videoRef.current || !camReady) { toast.error("Webcam not ready"); return; }
    setBusy(true);
    try {
      // 1. Compute descriptors for ID + live
      const idImg = await loadImage(idPhoto);
      const idDet = await detectFull(idImg);
      const liveDet = await detectFull(videoRef.current);
      if (idDet.length === 0) {
        toast.error("No face in ID photo. Please upload a clear ID photo.");
        setBusy(false); return;
      }
      if (liveDet.length === 0) {
        toast.error("Camera doesn't see your face. Center your face in frame.");
        setBusy(false); return;
      }
      const { euclideanDistance } = await import("@/lib/proctorEngine");
      const dist = euclideanDistance(idDet[0].descriptor, liveDet[0].descriptor);
      const similarity = Math.max(0, Math.min(1, 1 - dist));
      const matched = dist < 0.55;

      // 2. Start session
      const { data: session } = await api.post("/sessions/start", {
        exam_code: code, id_photo_b64: idPhoto,
      });
      // 3. Update face-match outcome
      await api.post(`/sessions/${session.id}/face-match`, { matched, similarity });
      if (!matched) {
        toast.warning(`Face match low (${(similarity*100).toFixed(0)}%). Teacher will be alerted.`);
      } else {
        toast.success(`Face match OK (${(similarity*100).toFixed(0)}%)`);
      }
      // Stop the local preview stream — exam page will reacquire
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      nav(`/student/exam/${session.id}`);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally { setBusy(false); }
  };

  return (
    <>
      <Header />
      <main className="max-w-5xl mx-auto p-6">
        <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-2">Pre-flight check</div>
        <h1 className="text-3xl font-bold tracking-tight">{exam?.title || "…"}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-2 mb-8">
          Upload your college ID photo. We'll match it once against your webcam to confirm you're the right student.
        </p>

        <div className="grid lg:grid-cols-2 gap-4">
          {/* ID upload */}
          <div className="border border-[var(--border-1)] bg-white p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck size={18} />
              <h2 className="font-semibold">1. Reference ID photo</h2>
            </div>
            {idPhoto ? (
              <div>
                <img src={idPhoto} alt="id" className="w-full aspect-video object-contain border border-[var(--border-1)] bg-slate-50" />
                <Button onClick={() => setIdPhoto(null)} variant="outline" size="sm"
                  className="rounded-none mt-3 border-[var(--border-1)]">Replace</Button>
              </div>
            ) : (
              <label className="block aspect-video border border-dashed border-[var(--border-1)] flex items-center justify-center cursor-pointer hover:bg-slate-50">
                <div className="text-center">
                  <Upload size={20} className="mx-auto text-[var(--text-secondary)]" />
                  <div className="text-sm mt-2">Click to upload ID photo</div>
                  <div className="mono text-[10px] text-[var(--text-muted)] mt-1 uppercase tracking-widest">JPG / PNG</div>
                </div>
                <input data-testid={TID.sIdPhotoInput} type="file" accept="image/*"
                  onChange={onPick} className="hidden" />
              </label>
            )}
          </div>

          {/* Webcam preview */}
          <div className="border border-[var(--border-1)] bg-white p-5">
            <div className="flex items-center gap-2 mb-3">
              <Camera size={18} />
              <h2 className="font-semibold">2. Live webcam</h2>
            </div>
            <div className="aspect-video bg-slate-900 relative overflow-hidden">
              <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
              <div className="absolute top-2 left-2 flex items-center gap-2 bg-black/60 px-2 py-1">
                <div className="rec-dot" />
                <span className="mono text-[10px] uppercase tracking-widest text-white">Preview</span>
              </div>
            </div>
            <ul className="text-xs text-[var(--text-secondary)] mt-3 space-y-1">
              <li className="flex items-center gap-2"><Dot ok={modelsReady} /> AI models {modelsReady ? "ready" : "loading…"}</li>
              <li className="flex items-center gap-2"><Dot ok={camReady} /> Webcam {camReady ? "ready" : "—"}</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border border-[var(--border-1)] bg-white p-5">
          <div className="flex items-start gap-3 text-sm text-[var(--text-secondary)] max-w-xl">
            <AlertCircle size={18} className="mt-0.5 text-[var(--c-warning)]" />
            <span>
              By starting the exam you consent to local webcam &amp; microphone monitoring. Detection runs in your browser; only
              flagged events and snapshots are sent to your teacher. You may end the session at any time.
            </span>
          </div>
          <Button data-testid={TID.sStartExamBtn} onClick={startExam} disabled={!idPhoto || !modelsReady || !camReady || busy}
            className="rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white h-11 px-6">
            {busy ? "Verifying…" : "Verify & start"}
          </Button>
        </div>
      </main>
    </>
  );
}

function Dot({ ok }) {
  return <span className="inline-block w-2 h-2" style={{ background: ok ? "var(--c-success)" : "var(--c-warning)" }} />;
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
