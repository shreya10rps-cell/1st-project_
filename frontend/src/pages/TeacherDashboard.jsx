import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  ShieldCheck, Plus, LogOut, Eye, Copy, X, Clock, Users, Sparkles,
} from "lucide-react";

export default function TeacherDashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [exams, setExams] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [dur, setDur] = useState(60);
  const [instr, setInstr] = useState("");
  const [questions, setQuestions] = useState([{ q: "", options: ["", "", "", ""] }]);
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    try { const { data } = await api.get("/exams"); setExams(data); }
    catch (e) { toast.error(formatApiError(e)); }
  };
  useEffect(() => { refresh(); }, []);

  const createExam = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const cleanQs = questions.filter((q) => q.q.trim()).map((q) => ({ q: q.q, options: q.options.filter(Boolean) }));
      const { data } = await api.post("/exams", { title, duration_minutes: dur, instructions: instr, questions: cleanQs });
      toast.success(`Created! Code: ${data.code}`);
      setShowCreate(false); setTitle(""); setDur(60); setInstr("");
      setQuestions([{ q: "", options: ["", "", "", ""] }]);
      refresh();
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setLoading(false); }
  };

  const copyCode = (code) => { navigator.clipboard.writeText(code); toast.success(`Copied ${code}`); };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)" }}>
      {/* Header */}
      <header style={{ background: "rgba(255,255,255,0.7)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(167,243,208,0.6)", position: "sticky", top: 0, zIndex: 30 }}>
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #10B981, #059669)", display: "grid", placeItems: "center", color: "white", boxShadow: "0 8px 18px -6px rgba(16,185,129,0.5)" }}><ShieldCheck size={18} /></div>
            <span style={{ fontWeight: 800, fontSize: 18, color: "#064E3B", letterSpacing: "-0.02em" }}>ProctorLens</span>
          </div>
          <div className="flex items-center gap-3">
            <span style={{ fontSize: 13, fontWeight: 600, color: "#065F46" }}>{user?.name}</span>
            <span style={{ padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", background: "#A7F3D0", color: "#065F46" }}>TEACHER</span>
            <button onClick={async () => { await logout(); nav("/login"); }} style={{ height: 36, padding: "0 14px", background: "white", color: "#065F46", border: "1.5px solid #A7F3D0", borderRadius: 999, fontWeight: 600, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}><LogOut size={14} /> Sign out</button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Hero */}
        <div className="pl-rise flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <div style={{ fontFamily: "JetBrains Mono", fontSize: 11, letterSpacing: "0.25em", color: "#047857", textTransform: "uppercase" }}>TEACHER CONSOLE</div>
            <h1 style={{ fontSize: 44, fontWeight: 800, letterSpacing: "-0.03em", color: "#064E3B", marginTop: 6 }}>Your exams</h1>
            <p style={{ marginTop: 8, fontSize: 15, color: "#047857" }}>Create an exam, share the 6-letter code, watch the live grid.</p>
          </div>
          <button data-testid={TID.tCreateExamBtn || "t-create-exam-btn"} onClick={() => setShowCreate(true)}
            style={{ height: 52, padding: "0 24px", background: "linear-gradient(135deg, #10B981, #059669)", color: "white", border: 0, borderRadius: 999, fontWeight: 700, fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 14px 28px -10px rgba(16,185,129,0.55)" }}>
            <Plus size={18} /> Create exam
          </button>
        </div>

        {/* Exam list */}
        {exams.length === 0 ? (
          <div className="pl-rise" style={{ padding: 56, textAlign: "center", background: "rgba(255,255,255,0.7)", backdropFilter: "blur(20px)", border: "2px dashed #A7F3D0", borderRadius: 20 }}>
            <Sparkles size={32} color="#10B981" style={{ margin: "0 auto 12px" }} />
            <div style={{ fontFamily: "JetBrains Mono", fontSize: 11, letterSpacing: "0.25em", color: "#047857", textTransform: "uppercase" }}>No exams yet</div>
            <div style={{ marginTop: 8, fontSize: 18, fontWeight: 700, color: "#064E3B" }}>Create your first exam to get a join code.</div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {exams.map((ex, i) => (
              <div key={ex.id} className={`pl-rise pl-rise-${(i % 4) + 1}`} style={{ background: "rgba(255,255,255,0.85)", backdropFilter: "blur(16px)", border: "1px solid rgba(167,243,208,0.8)", borderRadius: 18, padding: 22, boxShadow: "0 14px 28px -16px rgba(6,78,59,0.15)", transition: "transform 0.2s" }}
                onMouseEnter={(e) => e.currentTarget.style.transform = "translateY(-3px)"}
                onMouseLeave={(e) => e.currentTarget.style.transform = "translateY(0)"}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div style={{ fontSize: 19, fontWeight: 800, color: "#064E3B", letterSpacing: "-0.01em" }}>{ex.title}</div>
                    <div style={{ marginTop: 4, fontSize: 13, color: "#047857", display: "flex", gap: 12 }}>
                      <span className="flex items-center gap-1"><Clock size={12} /> {ex.duration_minutes} min</span>
                      <span className="flex items-center gap-1"><Users size={12} /> {ex.questions?.length || 0} Qs</span>
                    </div>
                  </div>
                  <button onClick={() => copyCode(ex.code)} title="Copy code"
                    style={{ background: "linear-gradient(135deg, #ECFDF5, #D1FAE5)", border: "1.5px solid #A7F3D0", borderRadius: 10, padding: "8px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 14, color: "#065F46", letterSpacing: "0.1em" }}>
                    {ex.code} <Copy size={12} />
                  </button>
                </div>
                <button data-testid={TID.tOpenLive || "t-open-live"} onClick={() => nav(`/teacher/live/${ex.id}`)}
                  style={{ width: "100%", height: 42, marginTop: 6, background: "#064E3B", color: "white", border: 0, borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <Eye size={14} /> Open Live Monitor
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create exam modal */}
      {showCreate && (
        <div onClick={() => setShowCreate(false)} style={{ position: "fixed", inset: 0, background: "rgba(6,78,59,0.4)", backdropFilter: "blur(8px)", display: "grid", placeItems: "center", padding: 24, zIndex: 50, animation: "pl-rise 0.3s both" }}>
          <div onClick={(e) => e.stopPropagation()} className="pl-rise" style={{ background: "white", borderRadius: 20, padding: 32, width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 40px 80px -20px rgba(6,78,59,0.4)" }}>
            <div className="flex items-center justify-between mb-5">
              <h2 style={{ fontSize: 24, fontWeight: 800, color: "#064E3B", letterSpacing: "-0.02em" }}>New exam</h2>
              <button onClick={() => setShowCreate(false)} style={{ background: "#ECFDF5", border: 0, borderRadius: 10, width: 32, height: 32, cursor: "pointer", display: "grid", placeItems: "center", color: "#065F46" }}><X size={16} /></button>
            </div>
            <form onSubmit={createExam} className="space-y-4">
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#065F46", marginBottom: 6, letterSpacing: "0.05em" }}>TITLE</label>
                <input data-testid={TID.tExamTitle || "t-exam-title"} required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. CS101 Midterm"
                  style={{ width: "100%", height: 44, padding: "0 14px", border: "1.5px solid #A7F3D0", borderRadius: 10, fontSize: 14, outline: "none", color: "#064E3B" }} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#065F46", marginBottom: 6, letterSpacing: "0.05em" }}>DURATION (MIN)</label>
                  <input type="number" min={5} max={300} value={dur} onChange={(e) => setDur(parseInt(e.target.value) || 60)}
                    style={{ width: "100%", height: 44, padding: "0 14px", border: "1.5px solid #A7F3D0", borderRadius: 10, fontSize: 14, outline: "none", color: "#064E3B" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#065F46", marginBottom: 6, letterSpacing: "0.05em" }}>INSTRUCTIONS</label>
                  <input value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="Optional"
                    style={{ width: "100%", height: 44, padding: "0 14px", border: "1.5px solid #A7F3D0", borderRadius: 10, fontSize: 14, outline: "none", color: "#064E3B" }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#065F46", letterSpacing: "0.05em" }}>QUESTIONS</label>
                  <button data-testid={TID.tAddQuestion || "t-add-question"} type="button" onClick={() => setQuestions([...questions, { q: "", options: ["", "", "", ""] }])}
                    style={{ background: "transparent", border: "1.5px solid #A7F3D0", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, color: "#065F46", cursor: "pointer" }}>+ Add question</button>
                </div>
                <div className="space-y-3">
                  {questions.map((q, i) => (
                    <div key={i} style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 12, padding: 12 }}>
                      <input placeholder="Question text" value={q.q}
                        onChange={(e) => setQuestions(questions.map((x, xi) => xi === i ? { ...x, q: e.target.value } : x))}
                        style={{ width: "100%", height: 36, padding: "0 12px", border: "1px solid #BBF7D0", borderRadius: 8, fontSize: 13, background: "white", outline: "none", color: "#064E3B" }} />
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        {q.options.map((o, oi) => (
                          <input key={oi} placeholder={`Option ${String.fromCharCode(65 + oi)}`} value={o}
                            onChange={(e) => setQuestions(questions.map((x, xi) => xi === i ? { ...x, options: x.options.map((y, yi) => yi === oi ? e.target.value : y) } : x))}
                            style={{ height: 34, padding: "0 10px", border: "1px solid #BBF7D0", borderRadius: 8, fontSize: 12, background: "white", outline: "none", color: "#064E3B" }} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <button data-testid={TID.tCreateSubmit || "t-create-submit"} type="submit" disabled={loading}
                style={{ width: "100%", height: 50, background: loading ? "#86EFAC" : "linear-gradient(135deg, #10B981, #059669)", color: "white", border: 0, borderRadius: 12, fontWeight: 700, fontSize: 15, cursor: loading ? "wait" : "pointer", marginTop: 8, boxShadow: "0 10px 24px -8px rgba(16,185,129,0.5)" }}>
                {loading ? "Creating…" : "Create exam →"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}