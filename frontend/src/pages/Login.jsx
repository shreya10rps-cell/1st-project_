import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import { ShieldCheck, Mail, Lock, ArrowRight } from "lucide-react";

export default function Login() {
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
      toast.success(`Welcome back, ${data.name || "friend"}!`);
      nav(data.role === "teacher" ? "/teacher" : "/student");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden"
      style={{ background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 50%, #A7F3D0 100%)" }}>

      {/* Floating blobs */}
      <div style={{ position: "absolute", top: "10%", left: "10%", width: 280, height: 280, background: "radial-gradient(circle, rgba(167,243,208,0.7), transparent 70%)", filter: "blur(40px)", borderRadius: "50%" }} />
      <div style={{ position: "absolute", bottom: "5%", right: "10%", width: 320, height: 320, background: "radial-gradient(circle, rgba(110,231,183,0.5), transparent 70%)", filter: "blur(50px)", borderRadius: "50%" }} />

      <div className="pl-rise w-full max-w-md relative z-10">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2 mb-8 justify-center" style={{ textDecoration: "none" }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(135deg, #10B981, #059669)", display: "grid", placeItems: "center", color: "white", boxShadow: "0 10px 24px -8px rgba(16,185,129,0.5)" }}>
            <ShieldCheck size={20} />
          </div>
          <span style={{ fontWeight: 800, fontSize: 20, color: "#064E3B", letterSpacing: "-0.02em" }}>ProctorLens</span>
        </Link>

        {/* Card */}
        <div style={{ background: "rgba(255,255,255,0.75)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.8)", borderRadius: 20, padding: 36, boxShadow: "0 30px 60px -20px rgba(6,78,59,0.18)" }}>
          <div style={{ fontFamily: "JetBrains Mono", fontSize: 11, letterSpacing: "0.25em", color: "#047857", textTransform: "uppercase", marginBottom: 8 }}>
            Sign in
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.03em", color: "#064E3B", marginBottom: 28 }}>
            Welcome back.
          </h1>

          <form onSubmit={submit} className="space-y-5">
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6, letterSpacing: "0.04em" }}>EMAIL</label>
              <div style={{ position: "relative" }}>
                <Mail size={16} style={{ position: "absolute", left: 14, top: 14, color: "#10B981" }} />
                <input data-testid={TID.loginEmail || "login-email"} type="email" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  style={{ width: "100%", height: 46, paddingLeft: 40, paddingRight: 14, border: "1.5px solid #A7F3D0", borderRadius: 12, fontSize: 14, background: "white", outline: "none", transition: "all 0.15s", color: "#064E3B" }}
                  onFocus={(e) => { e.target.style.borderColor = "#10B981"; e.target.style.boxShadow = "0 0 0 4px rgba(16,185,129,0.15)"; }}
                  onBlur={(e) => { e.target.style.borderColor = "#A7F3D0"; e.target.style.boxShadow = "none"; }} />
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6, letterSpacing: "0.04em" }}>PASSWORD</label>
              <div style={{ position: "relative" }}>
                <Lock size={16} style={{ position: "absolute", left: 14, top: 14, color: "#10B981" }} />
                <input data-testid={TID.loginPassword || "login-password"} type="password" required
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: "100%", height: 46, paddingLeft: 40, paddingRight: 14, border: "1.5px solid #A7F3D0", borderRadius: 12, fontSize: 14, background: "white", outline: "none", transition: "all 0.15s", color: "#064E3B" }}
                  onFocus={(e) => { e.target.style.borderColor = "#10B981"; e.target.style.boxShadow = "0 0 0 4px rgba(16,185,129,0.15)"; }}
                  onBlur={(e) => { e.target.style.borderColor = "#A7F3D0"; e.target.style.boxShadow = "none"; }} />
              </div>
            </div>
            <button data-testid={TID.loginSubmit || "login-submit"} type="submit" disabled={loading}
              style={{ width: "100%", height: 50, background: loading ? "#86EFAC" : "linear-gradient(135deg, #10B981, #059669)", color: "white", border: 0, borderRadius: 12, fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em", cursor: loading ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 10px 24px -8px rgba(16,185,129,0.5)", transition: "transform 0.15s" }}
              onMouseDown={(e) => e.currentTarget.style.transform = "scale(0.98)"}
              onMouseUp={(e) => e.currentTarget.style.transform = "scale(1)"}
              onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}>
              {loading ? "Signing in…" : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <div style={{ marginTop: 26, textAlign: "center", fontSize: 14, color: "#047857" }}>
            New here? <Link to="/register" style={{ color: "#059669", fontWeight: 700, textDecoration: "none" }}>Create account →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}