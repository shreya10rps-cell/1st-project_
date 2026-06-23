import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  Sparkles, ArrowRight, Camera, IdCard, Leaf, Clock, BookOpen, User, RefreshCcw
} from "lucide-react";

const CODE_LEN = 6;

/* ---------- Drifting leaves ---------- */
function FloatingLeaves() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d");
    let w = (c.width = window.innerWidth);
    let h = (c.height = window.innerHeight);
    const leaves = Array.from({ length: 18 }).map(() => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 7 + Math.random() * 12,
      vy: 0.12 + Math.random() * 0.35,
      vx: -0.22 + Math.random() * 0.44,
      a: Math.random() * Math.PI * 2,
      va: -0.008 + Math.random() * 0.016,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      leaves.forEach((l) => {
        l.y += l.vy; l.x += l.vx; l.a += l.va;
        if (l.y > h + 20) { l.y = -20; l.x = Math.random() * w; }
        ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.a);
        ctx.fillStyle = "rgba(134, 179, 137, 0.28)";
        ctx.beginPath(); ctx.ellipse(0, 0, l.r, l.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const onR = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    window.addEventListener("resize", onR);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onR); };
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [digits, setDigits] = useState(Array(CODE_LEN).fill(""));
  const [loading, setLoading] = useState(false);
  const [exam, setExam] = useState(null);
  const inputsRef = useRef([]);
  const code = digits.join("");
  const filled = code.length === CODE_LEN;

  /* Auto-lookup when all 6 filled */
  useEffect(() => {
    if (filled && !exam && !loading) lookup(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const focusCell = (i) => {
    const el = inputsRef.current[i];
    if (el) el.focus();
  };

  const setDigit = (i, val) => {
    const v = (val || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 1);
    setDigits((prev) => {
      const next = [...prev]; next[i] = v; return next;
    });
    if (v && i < CODE_LEN - 1) focusCell(i + 1);
  };

  const onKeyDown = (i, e) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      focusCell(i - 1);
    } else if (e.key === "ArrowLeft" && i > 0) {
      focusCell(i - 1);
    } else if (e.key === "ArrowRight" && i < CODE_LEN - 1) {
      focusCell(i + 1);
    }
  };

  const onPaste = (e) => {
    const text = (e.clipboardData.getData("text") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LEN);
    if (!text) return;
    e.preventDefault();
    const next = Array(CODE_LEN).fill("");
    for (let i = 0; i < text.length; i++) next[i] = text[i];
    setDigits(next);
    focusCell(Math.min(text.length, CODE_LEN - 1));
  };

  const lookup = async (c = code) => {
    if (c.length !== CODE_LEN) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/exams/by-code/${c}`);
      setExam(data);
    } catch (e) {
      toast.error(formatApiError(e));
      setExam(null);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setExam(null);
    setDigits(Array(CODE_LEN).fill(""));
    setTimeout(() => focusCell(0), 50);
  };

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      style={{ background: "linear-gradient(135deg,#ecfdf5 0%,#d1fae5 55%,#a7f3d0 100%)", fontFamily: "Fraunces, Georgia, serif" }}
    >
      <FloatingLeaves />

      <div className="relative z-10">
        <Header />

        <main className="max-w-3xl mx-auto px-6 py-12">
          {/* Greeting */}
          <div className="mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/40 backdrop-blur border border-white/60 text-xs uppercase tracking-[0.25em] text-emerald-900/70 mb-4">
              <Sparkles size={14} /> Student console
            </div>
            <h1 className="text-5xl text-emerald-950 leading-tight">
              {greeting()},{" "}
              <span className="italic font-medium">{user?.name?.split(" ")[0] || "there"}</span>.
            </h1>
            <p className="text-emerald-900/70 mt-3 text-lg">
              Enter the 6-character code your teacher shared.<br />
              You'll verify your ID photo before starting — take your time.
            </p>
          </div>

          {/* Code card */}
          {!exam ? (
            <div className="bg-white/55 backdrop-blur-xl border border-white/70 rounded-3xl p-8 shadow-xl shadow-emerald-900/5">
              <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60 mb-4">Exam code</div>

              {/* OTP-style cells */}
              <div className="flex justify-center gap-2 sm:gap-3 mb-6" onPaste={onPaste}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => (inputsRef.current[i] = el)}
                    data-testid={i === 0 ? (TID?.sJoinCode || "student-join-code") : `code-cell-${i}`}
                    value={d}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => onKeyDown(i, e)}
                    maxLength={1}
                    inputMode="text"
                    autoComplete="off"
                    autoFocus={i === 0}
                    className={`w-12 h-14 sm:w-14 sm:h-16 text-center text-2xl sm:text-3xl rounded-2xl bg-white/80 border-2 outline-none transition-all
                      ${d ? "border-emerald-400 text-emerald-950 shadow-md shadow-emerald-200/50" : "border-emerald-200/60 text-emerald-900"}
                      focus:border-emerald-500 focus:ring-4 focus:ring-emerald-200/50`}
                    style={{ fontFamily: "ui-monospace, SFMono-Regular, monospace" }}
                  />
                ))}
              </div>

              <button
                data-testid={TID?.sJoinBtn || "student-join-btn"}
                onClick={() => lookup()}
                disabled={!filled || loading}
                className={`w-full py-4 rounded-2xl text-lg font-medium transition shadow-lg shadow-emerald-900/10 disabled:opacity-50 disabled:cursor-not-allowed
                  ${filled ? "bg-emerald-700 hover:bg-emerald-800 text-emerald-50" : "bg-emerald-200/60 text-emerald-900/60"}
                `}
                style={filled && !loading ? { animation: "sage-glow 3s ease-in-out infinite" } : {}}
              >
                {loading ? "Looking up…" : filled ? "Find my exam" : "Type the 6-character code"}
              </button>

              {/* What to expect */}
              <div className="mt-10 pt-8 border-t border-emerald-200/40">
                <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60 mb-4">What to expect</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Step icon={<Camera size={16} />} title="Camera on" desc="A gentle check that you're in a calm space." />
                  <Step icon={<IdCard size={16} />} title="ID photo" desc="One quick snap to verify it's you." />
                  <Step icon={<Leaf size={16} />} title="Begin" desc="Breathe. The questions appear one by one." />
                </div>
              </div>
            </div>
          ) : (
            <div data-testid="exam-found-card" className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-3xl p-8 shadow-xl shadow-emerald-900/5">
              <div className="flex items-start justify-between mb-2">
                <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60">Exam found</div>
                <button onClick={reset} className="text-xs text-emerald-700/70 hover:text-emerald-900 inline-flex items-center gap-1 transition">
                  <RefreshCcw size={12} /> change code
                </button>
              </div>
              <h2 className="text-3xl text-emerald-950 leading-tight mb-3">{exam.title}</h2>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-emerald-900/70 mb-5">
                <span className="inline-flex items-center gap-1.5"><Clock size={14}/> {exam.duration_minutes} minutes</span>
                <span className="inline-flex items-center gap-1.5"><BookOpen size={14}/> {exam.questions?.length || 0} questions</span>
                <span className="inline-flex items-center gap-1.5"><User size={14}/> {exam.teacher_name}</span>
              </div>

              {exam.instructions && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/60 p-4 mb-6 text-emerald-900/85 whitespace-pre-wrap text-[15px] leading-relaxed">
                  <span className="block text-xs uppercase tracking-[0.25em] text-emerald-700/70 mb-2">A note from your teacher</span>
                  {exam.instructions}
                </div>
              )}

              <button
                onClick={() => nav(`/student/start/${exam.code}`)}
                data-testid="proceed-to-verification-btn"
                className="w-full py-4 rounded-2xl bg-emerald-900 hover:bg-emerald-950 text-emerald-50 text-lg font-medium transition shadow-lg shadow-emerald-900/10 inline-flex items-center justify-center gap-2"
                style={{ animation: "sage-glow 3s ease-in-out infinite" }}
              >
                Proceed to verification <ArrowRight size={18} />
              </button>

              <p className="text-center text-xs text-emerald-800/60 mt-4 italic">
                Take a breath. You've prepared for this.
              </p>
            </div>
          )}
        </main>
      </div>

      <style>{`
        @keyframes sage-glow {
          0%, 100% { box-shadow: 0 10px 30px -10px rgba(6, 78, 59, 0.25); }
          50%      { box-shadow: 0 14px 40px -8px rgba(6, 78, 59, 0.45); }
        }
      `}</style>
    </div>
  );
}

function Step({ icon, title, desc }) {
  return (
    <div className="rounded-2xl bg-white/60 border border-emerald-200/50 p-4">
      <div className="inline-flex items-center gap-2 text-emerald-800 mb-1">
        {icon}
        <span className="text-xs uppercase tracking-[0.2em]">{title}</span>
      </div>
      <p className="text-sm text-emerald-900/70 leading-snug">{desc}</p>
    </div>
  );
}