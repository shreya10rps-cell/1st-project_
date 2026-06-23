import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { ArrowLeft, Sparkles, Clock, FileText, Copy, Check, Plus, Trash2, Leaf } from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";

function FloatingLeaves() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const leaves = Array.from({ length: 22 }).map(() => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 8 + Math.random() * 14,
      vy: 0.2 + Math.random() * 0.5,
      vx: -0.3 + Math.random() * 0.6,
      a: Math.random() * Math.PI * 2,
      va: -0.01 + Math.random() * 0.02,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      leaves.forEach((l) => {
        l.y += l.vy; l.x += l.vx; l.a += l.va;
        if (l.y > h + 20) { l.y = -20; l.x = Math.random() * w; }
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.a);
        ctx.fillStyle = "rgba(134, 179, 137, 0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 0, l.r, l.r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const onResize = () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />;
}

const newQ = () => ({
  id: Math.random().toString(36).slice(2, 10),
  prompt: "",
  choices: ["", "", "", ""],
  correct: 0,
});

export default function TeacherExamStart() {
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(30);
  const [instructions, setInstructions] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const addQ = () => setQuestions((q) => [...q, newQ()]);
  const updateQ = (id, patch) => setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const removeQ = (id) => setQuestions((qs) => qs.filter((q) => q.id !== id));

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return toast.error("Please give your exam a name.");
    setLoading(true);
    try {
const cleanQuestions = questions
  .filter((q) => q.prompt.trim())
  .map((q) => ({ prompt: q.prompt.trim(), choices: q.choices.map((c) => c.trim()), correct: q.correct }));
const { data } = await api.post("/exams", {  title: title.trim(),
  duration_minutes: Number(duration),
  instructions: instructions.trim(),
  questions: cleanQuestions,
});
      setCreated(data);
      toast.success("Exam created. Share the join code with your students.");
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Could not create exam.");
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(created.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "linear-gradient(135deg,#ecfdf5 0%,#d1fae5 60%,#a7f3d0 100%)", fontFamily: "Fraunces, Georgia, serif" }}>
      <FloatingLeaves />

      <div className="relative z-10 max-w-3xl mx-auto px-6 py-12">
        <Link to="/teacher" data-testid="back-to-dashboard" className="inline-flex items-center gap-2 text-emerald-800/80 hover:text-emerald-900 mb-8 transition">
          <ArrowLeft size={18} /> <span className="text-sm">Back to dashboard</span>
        </Link>

        <div className="mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/40 backdrop-blur border border-white/60 text-xs uppercase tracking-[0.2em] text-emerald-900/70 mb-4">
            <Sparkles size={14} /> New exam
          </div>
          <h1 className="text-5xl text-emerald-950 leading-tight">Plant something new.</h1>
          <p className="text-emerald-900/70 mt-3 text-lg">Set a title, duration, gentle instructions and your questions. We'll grow a join code for your students.</p>
        </div>

        {!created ? (
          <form onSubmit={handleCreate} className="bg-white/55 backdrop-blur-xl border border-white/70 rounded-3xl p-8 shadow-xl shadow-emerald-900/5 space-y-6">
            <div>
              <label className="flex items-center gap-2 text-sm text-emerald-900/80 mb-2"><FileText size={16}/> Exam title</label>
              <input
                data-testid="exam-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Algebra · Mid-term"
                className="w-full px-4 py-3 rounded-xl bg-white/70 border border-emerald-200/60 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 outline-none text-emerald-950 placeholder:text-emerald-900/30 transition"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm text-emerald-900/80 mb-2"><Clock size={16}/> Duration (minutes)</label>
              <input
                data-testid="exam-duration-input"
                type="number" min={1} max={600}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white/70 border border-emerald-200/60 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 outline-none text-emerald-950 transition"
              />
            </div>

            <div>
              <label className="text-sm text-emerald-900/80 mb-2 block">Instructions <span className="text-emerald-900/40">(optional)</span></label>
              <textarea
                data-testid="exam-instructions-input"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                rows={3}
                placeholder="Keep your camera on. Breathe. You've got this."
                className="w-full px-4 py-3 rounded-xl bg-white/70 border border-emerald-200/60 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 outline-none text-emerald-950 placeholder:text-emerald-900/30 resize-none transition"
              />
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-sm text-emerald-900/80"><Leaf size={16}/> Questions <span className="text-emerald-900/40">(optional)</span></label>
                <button type="button" onClick={addQ} data-testid="add-question-btn" className="inline-flex items-center gap-1 text-sm text-emerald-800 hover:text-emerald-950 transition">
                  <Plus size={16}/> Add question
                </button>
              </div>

              {questions.length === 0 && (
                <p className="text-sm text-emerald-900/50 italic">No questions yet — you can add them now or later.</p>
              )}

              <div className="space-y-4">
                {questions.map((q, idx) => (
                  <div key={q.id} className="bg-white/60 border border-emerald-200/60 rounded-2xl p-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-2 text-xs uppercase tracking-widest text-emerald-700/60">Q{idx + 1}</span>
                      <input
                        data-testid={`question-prompt-${idx}`}
                        value={q.prompt}
                        onChange={(e) => updateQ(q.id, { prompt: e.target.value })}
                        placeholder="Question prompt"
                        className="flex-1 px-3 py-2 rounded-lg bg-white/70 border border-emerald-200/60 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 outline-none text-emerald-950 placeholder:text-emerald-900/30"
                      />
                      <button type="button" onClick={() => removeQ(q.id)} className="text-emerald-800/50 hover:text-rose-600 transition mt-2">
                        <Trash2 size={16}/>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pl-12">
                      {q.choices.map((c, ci) => (
                        <label key={ci} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition ${q.correct === ci ? "bg-emerald-100/80 border-emerald-400" : "bg-white/60 border-emerald-200/60 hover:border-emerald-300"}`}>
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={q.correct === ci}
                            onChange={() => updateQ(q.id, { correct: ci })}
                            className="accent-emerald-600"
                          />
                          <input
                            data-testid={`question-${idx}-choice-${ci}`}
                            value={c}
                            onChange={(e) => {
                              const choices = [...q.choices];
                              choices[ci] = e.target.value;
                              updateQ(q.id, { choices });
                            }}
                            placeholder={`Choice ${ci + 1}`}
                            className="flex-1 bg-transparent outline-none text-sm text-emerald-950 placeholder:text-emerald-900/30"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              data-testid="create-exam-submit-btn"
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-emerald-50 text-lg font-medium transition shadow-lg shadow-emerald-900/10 disabled:opacity-60"
            >
              {loading ? "Growing…" : "Create exam"}
            </button>
          </form>
        ) : (
          <div data-testid="exam-created-card" className="bg-white/60 backdrop-blur-xl border border-white/70 rounded-3xl p-10 shadow-xl shadow-emerald-900/5 text-center">
            <div className="text-sm uppercase tracking-[0.3em] text-emerald-800/60 mb-2">Join code</div>
            <div className="text-6xl tracking-[0.3em] text-emerald-950 font-medium mb-6" data-testid="exam-join-code">{created.code}</div>
            <button onClick={copyCode} data-testid="copy-code-btn" className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-emerald-700 text-emerald-50 hover:bg-emerald-800 transition mb-8">
              {copied ? <><Check size={16}/> Copied</> : <><Copy size={16}/> Copy code</>}
            </button>
            <p className="text-emerald-900/70 mb-8">Share this code with your students. They'll find a calm space to begin.</p>
            <div className="flex gap-3 justify-center">
              <Link to="/teacher" data-testid="done-btn" className="px-5 py-2 rounded-full border border-emerald-700/30 text-emerald-900 hover:bg-white/40 transition">Done</Link>
              <Link to={`/teacher/live/${created.id}`} data-testid="open-live-view-btn" className="px-5 py-2 rounded-full bg-emerald-900 text-emerald-50 hover:bg-emerald-950 transition">Open live view</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}