import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import {
  ShieldCheck, Mail, Lock, ArrowRight, ArrowLeft,
  Users, GraduationCap,
} from "lucide-react";

const THEMES = {
  teacher: {
    label: "TEACHER SIGN IN",
    title: "Welcome back, educator.",
    sub: "Manage your exams and monitor students.",
    bg: "linear-gradient(135deg, #064E3B 0%, #047857 50%, #059669 100%)",
    cardBg: "rgba(255,255,255,0.92)",
    accent: "#047857",
    accentDeep: "#064E3B",
    btnGrad: "linear-gradient(135deg, #047857, #065F46)",
    Icon: Users,
    crestBg: "linear-gradient(135deg, #047857, #064E3B)",
  },
  student: {
    label: "STUDENT SIGN IN",
    title: "Welcome back.",
    sub: "Sign in to join your exam.",
    bg: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 50%, #A7F3D0 100%)",
    cardBg: "rgba(255,255,255,0.75)",
    accent: "#059669",
    accentDeep: "#064E3B",
    btnGrad: "linear-gradient(135deg, #10B981, #059669)",
    Icon: GraduationCap,
    crestBg: "linear-gradient(135deg, #10B981, #059669)",
  },
};

export default function Login() {
  const { role: roleParam } = useParams();
  const role = roleParam === "teacher" ? "teacher" : "student";
  const t = THEMES[role];
  const { login, formatApiError } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await login(email, password);
      // STRICT: account role must match the login page they chose
      if (data.role !== role) {
        toast.error(
          `This is the ${role} sign-in. Your account is a ${data.role} — use the ${data.role} sign-in instead.`
        );
        setLoading(false);
        return;
      }
      toast.success(`Welcome back, ${data.name || "friend"}!`);
      nav(data.role === "teacher" ? "/teacher" : "/student");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally { setLoading(false); }
  };

  const isTeacher = role === "teacher";
  const labelColor = isTeacher ? "white" : "#065F46";
  const textOnCard = isTeacher ? "#064E3B" : "#064E3B";

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden"
      style={{ background: t.bg }}>

      <div style={{ position: "absolute", top: "10%", left: "10%", width: 280, height: 280, background: "radial-gradient(circle, rgba(167,243,208,0.5), transparent 70%)", filter: "blur(40px)", borderRadius: "50%" }} />
      <div style={{ position: "absolute", bottom: "5%", right: "10%", width: 320, height: 320, background: "radial-gradient(circle, rgba(110,231,183,0.4), transparent 70%)", filter: "blur(50px)", borderRadius: "50%" }} />

      <div className="pl-rise w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center gap-2 mb-6 justify-center" style={{ textDecoration: "none" }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: t.crestBg, display: "grid", placeItems: "center", color: "white", boxShadow: "0 10px 24px -8px rgba(6,78,59,0.5)" }}>
            <ShieldCheck size={20} />
          </div>
          <span style={{ fontWeight: 800, fontSize: 20, color: isTeacher ? "white" : "#064E3B", letterSpacing: "-0.02em" }}>Sage</span>
        </Link>

        {/* Role chip */}
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <Link to="/login" data-testid="login-switch-role"
            style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "6px 14px",
              background: isTeacher ? "rgba(255,255,255,0.15)" : "rgba(4,120,87,0.10)",
              border: `1px solid ${isTeacher ? "rgba(255,255,255,0.25)" : "rgba(4,120,87,0.25)"}`,
              borderRadius: 999,
              fontFamily: "JetBrains Mono", fontSize: 11,
              letterSpacing: "0.22em", textTransform: "uppercase",
              color: isTeacher ? "white" : "#047857",
              textDecoration: "none",
              fontWeight: 600,
            }}>
            <t.Icon size={14} /> {t.label}
            <span style={{ opacity: 0.6, marginLeft: 6 }}>· switch</span>
          </Link>
        </div>

        <div style={{
          background: t.cardBg,
          backdropFilter: "blur(20px)",
          border: `1px solid ${isTeacher ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.8)"}`,
          borderRadius: 20, padding: 36,
          boxShadow: "0 30px 60px -20px rgba(6,78,59,0.28)",
        }}>
          <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: t.accentDeep, marginBottom: 4 }}>
            {t.title}
          </h1>
          <p style={{ fontSize: 14, color: "#047857", marginBottom: 24 }}>{t.sub}</p>

          <form onSubmit={submit} className="space-y-5">
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6, letterSpacing: "0.04em" }}>EMAIL</label>
              <div style={{ position: "relative" }}>
                <Mail size={16} style={{ position: "absolute", left: 14, top: 14, color: t.accent }} />
                <input data-testid={TID.loginEmail || "login-email"} type="email" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  style={{ width: "100%", height: 46, paddingLeft: 40, paddingRight: 14, border: "1.5px solid #A7F3D0", borderRadius: 12, fontSize: 14, background: "white", outline: "none", transition: "all 0.15s", color: textOnCard }}
                  onFocus={(e) => { e.target.style.borderColor = t.accent; e.target.style.boxShadow = `0 0 0 4px ${isTeacher ? "rgba(4,120,87,0.18)" : "rgba(16,185,129,0.15)"}`; }}
                  onBlur={(e) => { e.target.style.borderColor = "#A7F3D0"; e.target.style.boxShadow = "none"; }} />
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6, letterSpacing: "0.04em" }}>PASSWORD</label>
              <div style={{ position: "relative" }}>
                <Lock size={16} style={{ position: "absolute", left: 14, top: 14, color: t.accent }} />
                <input data-testid={TID.loginPassword || "login-password"} type="password" required
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: "100%", height: 46, paddingLeft: 40, paddingRight: 14, border: "1.5px solid #A7F3D0", borderRadius: 12, fontSize: 14, background: "white", outline: "none", transition: "all 0.15s", color: textOnCard }}
                  onFocus={(e) => { e.target.style.borderColor = t.accent; e.target.style.boxShadow = `0 0 0 4px ${isTeacher ? "rgba(4,120,87,0.18)" : "rgba(16,185,129,0.15)"}`; }}
                  onBlur={(e) => { e.target.style.borderColor = "#A7F3D0"; e.target.style.boxShadow = "none"; }} />
              </div>
            </div>
            <button data-testid={TID.loginSubmit || "login-submit"} type="submit" disabled={loading}
              style={{ width: "100%", height: 50, background: loading ? "#86EFAC" : t.btnGrad, color: "white", border: 0, borderRadius: 12, fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em", cursor: loading ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 10px 24px -8px rgba(6,78,59,0.5)", transition: "transform 0.15s" }}
              onMouseDown={(e) => e.currentTarget.style.transform = "scale(0.98)"}
              onMouseUp={(e) => e.currentTarget.style.transform = "scale(1)"}
              onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}>
              {loading ? "Signing in…" : <>Sign in as {role} <ArrowRight size={16} /></>}
            </button>
          </form>

          <div style={{ marginTop: 26, textAlign: "center", fontSize: 14, color: "#047857" }}>
            New here? <Link to={`/register/${role}`} style={{ color: "#059669", fontWeight: 700, textDecoration: "none" }}>Create {role} account →</Link>
          </div>
        </div>

        <div style={{ marginTop: 16, textAlign: "center" }}>
          <Link to="/login" style={{
            color: isTeacher ? "rgba(255,255,255,0.85)" : "#047857",
            fontSize: 13, textDecoration: "none",
            display: "inline-flex", alignItems: "center", gap: 4,
          }}>
            <ArrowLeft size={14} /> Choose a different role
          </Link>
        </div>
      </div>
    </div>
  );
}