import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { TID } from "@/constants/testIds";
import { toast } from "sonner";
import { ShieldCheck, User, Mail, Lock, ArrowRight, GraduationCap, Users } from "lucide-react";

export default function Register() {
  const { register, formatApiError } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await register({ name, email, password, role });
      toast.success(`Account ready. Hi ${data.name}!`);
      nav(data.role === "teacher" ? "/teacher" : "/student");
    } catch (err) { toast.error(formatApiError(err)); }
    finally { setLoading(false); }
  };

  const inputStyle = { width: "100%", height: 46, paddingLeft: 40, paddingRight: 14, border: "1.5px solid #A7F3D0", borderRadius: 12, fontSize: 14, background: "white", outline: "none", transition: "all 0.15s", color: "#064E3B" };
  const focusOn = (e) => { e.target.style.borderColor = "#10B981"; e.target.style.boxShadow = "0 0 0 4px rgba(16,185,129,0.15)"; };
  const focusOff = (e) => { e.target.style.borderColor = "#A7F3D0"; e.target.style.boxShadow = "none"; };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden"
      style={{ background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 50%, #A7F3D0 100%)" }}>
      <div style={{ position: "absolute", top: "5%", right: "10%", width: 320, height: 320, background: "radial-gradient(circle, rgba(110,231,183,0.6), transparent 70%)", filter: "blur(50px)", borderRadius: "50%" }} />
      <div style={{ position: "absolute", bottom: "10%", left: "10%", width: 280, height: 280, background: "radial-gradient(circle, rgba(167,243,208,0.7), transparent 70%)", filter: "blur(40px)", borderRadius: "50%" }} />

      <div className="pl-rise w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center gap-2 mb-8 justify-center" style={{ textDecoration: "none" }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(135deg, #10B981, #059669)", display: "grid", placeItems: "center", color: "white", boxShadow: "0 10px 24px -8px rgba(16,185,129,0.5)" }}>
            <ShieldCheck size={20} />
          </div>
          <span style={{ fontWeight: 800, fontSize: 20, color: "#064E3B", letterSpacing: "-0.02em" }}>ProctorLens</span>
        </Link>

        <div style={{ background: "rgba(255,255,255,0.75)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.8)", borderRadius: 20, padding: 36, boxShadow: "0 30px 60px -20px rgba(6,78,59,0.18)" }}>
          <div style={{ fontFamily: "JetBrains Mono", fontSize: 11, letterSpacing: "0.25em", color: "#047857", textTransform: "uppercase", marginBottom: 8 }}>Create account</div>
          <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.03em", color: "#064E3B", marginBottom: 22 }}>Join ProctorLens.</h1>

          {/* Role pills */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 22 }}>
            {[
              { v: "student", label: "STUDENT", Icon: GraduationCap },
              { v: "teacher", label: "TEACHER", Icon: Users },
            ].map(({ v, label, Icon }) => (
              <button key={v} type="button" onClick={() => setRole(v)}
                style={{ height: 70, borderRadius: 12, border: `2px solid ${role === v ? "#10B981" : "#A7F3D0"}`, background: role === v ? "linear-gradient(135deg, #10B981, #059669)" : "white", color: role === v ? "white" : "#065F46", fontWeight: 700, fontSize: 12, letterSpacing: "0.15em", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, transition: "all 0.18s", boxShadow: role === v ? "0 10px 20px -8px rgba(16,185,129,0.4)" : "none" }}>
                <Icon size={20} />{label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6 }}>FULL NAME</label>
              <div style={{ position: "relative" }}>
                <User size={16} style={{ position: "absolute", left: 14, top: 14, color: "#10B981" }} />
                <input data-testid={TID.regName || "reg-name"} required value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="Your name" style={inputStyle} onFocus={focusOn} onBlur={focusOff} />
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6 }}>EMAIL</label>
              <div style={{ position: "relative" }}>
                <Mail size={16} style={{ position: "absolute", left: 14, top: 14, color: "#10B981" }} />
                <input data-testid={TID.regEmail || "reg-email"} type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu" style={inputStyle} onFocus={focusOn} onBlur={focusOff} />
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#065F46", marginBottom: 6 }}>PASSWORD</label>
              <div style={{ position: "relative" }}>
                <Lock size={16} style={{ position: "absolute", left: 14, top: 14, color: "#10B981" }} />
                <input data-testid={TID.regPassword || "reg-password"} type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters" minLength={8} style={inputStyle} onFocus={focusOn} onBlur={focusOff} />
              </div>
            </div>
            <button data-testid={TID.regSubmit || "reg-submit"} type="submit" disabled={loading}
              style={{ width: "100%", height: 50, background: loading ? "#86EFAC" : "linear-gradient(135deg, #10B981, #059669)", color: "white", border: 0, borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: loading ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 10px 24px -8px rgba(16,185,129,0.5)", transition: "transform 0.15s", marginTop: 8 }}
              onMouseDown={(e) => e.currentTarget.style.transform = "scale(0.98)"}
              onMouseUp={(e) => e.currentTarget.style.transform = "scale(1)"}
              onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}>
              {loading ? "Creating…" : <>Create account <ArrowRight size={16} /></>}
            </button>
          </form>

          <div style={{ marginTop: 22, textAlign: "center", fontSize: 14, color: "#047857" }}>
            Already have an account? <Link to="/login" style={{ color: "#059669", fontWeight: 700, textDecoration: "none" }}>Sign in →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}