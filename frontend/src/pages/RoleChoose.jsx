import { Link, useParams } from "react-router-dom";
import { ShieldCheck, GraduationCap, Users, ArrowRight, ArrowLeft } from "lucide-react";

export default function RoleChoose() {
  const { mode } = useParams(); // "login" or "register"
  const isLogin = mode !== "register";
  const action = isLogin ? "Sign in" : "Create account";
  const subtitle = isLogin
    ? "Pick how you want to sign in to ProctorLens."
    : "Pick the kind of account you want to create.";

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden"
      style={{ background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 50%, #A7F3D0 100%)" }}>

      <div style={{ position: "absolute", top: "10%", left: "8%", width: 320, height: 320, background: "radial-gradient(circle, rgba(167,243,208,0.7), transparent 70%)", filter: "blur(50px)", borderRadius: "50%" }} />
      <div style={{ position: "absolute", bottom: "5%", right: "8%", width: 360, height: 360, background: "radial-gradient(circle, rgba(110,231,183,0.5), transparent 70%)", filter: "blur(60px)", borderRadius: "50%" }} />

      <div className="pl-rise w-full max-w-3xl relative z-10">
        <Link to="/" className="flex items-center gap-2 mb-10 justify-center" style={{ textDecoration: "none" }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(135deg, #10B981, #059669)", display: "grid", placeItems: "center", color: "white", boxShadow: "0 10px 24px -8px rgba(16,185,129,0.5)" }}>
            <ShieldCheck size={20} />
          </div>
          <span style={{ fontWeight: 800, fontSize: 22, color: "#064E3B", letterSpacing: "-0.02em" }}>ProctorLens</span>
        </Link>

        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontFamily: "JetBrains Mono", fontSize: 11, letterSpacing: "0.28em", color: "#047857", textTransform: "uppercase", marginBottom: 10 }}>
            {action}
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 800, letterSpacing: "-0.03em", color: "#064E3B", marginBottom: 10 }}>
            Who are you today?
          </h1>
          <p style={{ color: "#047857", fontSize: 15 }}>{subtitle}</p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {/* TEACHER CARD */}
          <Link to={`/${mode || "login"}/teacher`}
            data-testid="role-choose-teacher"
            className="pl-rise pl-rise-1"
            style={{
              textDecoration: "none",
              background: "linear-gradient(135deg, #047857, #065F46)",
              borderRadius: 22, padding: 32, color: "white",
              boxShadow: "0 30px 60px -20px rgba(6,78,59,0.35)",
              border: "1px solid rgba(255,255,255,0.15)",
              transition: "transform 0.2s ease, box-shadow 0.2s ease",
              display: "block",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-4px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; }}>
            <div style={{ width: 56, height: 56, borderRadius: 14, background: "rgba(255,255,255,0.15)", display: "grid", placeItems: "center", marginBottom: 20, backdropFilter: "blur(8px)" }}>
              <Users size={28} />
            </div>
            <div style={{ fontFamily: "JetBrains Mono", fontSize: 10, letterSpacing: "0.25em", textTransform: "uppercase", color: "rgba(255,255,255,0.7)", marginBottom: 6 }}>
              FOR EDUCATORS
            </div>
            <div style={{ fontWeight: 800, fontSize: 26, letterSpacing: "-0.02em", marginBottom: 8 }}>
              I'm a Teacher
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.6, color: "rgba(255,255,255,0.85)", marginBottom: 22 }}>
              Create exams, monitor students live, review reports & download PDFs.
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700 }}>
              Continue <ArrowRight size={16} />
            </div>
          </Link>

          {/* STUDENT CARD */}
          <Link to={`/${mode || "login"}/student`}
            data-testid="role-choose-student"
            className="pl-rise pl-rise-2"
            style={{
              textDecoration: "none",
              background: "rgba(255,255,255,0.85)",
              borderRadius: 22, padding: 32,
              color: "#064E3B",
              boxShadow: "0 30px 60px -20px rgba(6,78,59,0.18)",
              border: "2px solid #A7F3D0",
              transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
              display: "block",
              backdropFilter: "blur(12px)",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.borderColor = "#10B981"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "#A7F3D0"; }}>
            <div style={{ width: 56, height: 56, borderRadius: 14, background: "linear-gradient(135deg, #10B981, #059669)", display: "grid", placeItems: "center", marginBottom: 20, color: "white" }}>
              <GraduationCap size={28} />
            </div>
            <div style={{ fontFamily: "JetBrains Mono", fontSize: 10, letterSpacing: "0.25em", textTransform: "uppercase", color: "#047857", marginBottom: 6 }}>
              FOR STUDENTS
            </div>
            <div style={{ fontWeight: 800, fontSize: 26, letterSpacing: "-0.02em", marginBottom: 8 }}>
              I'm a Student
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.6, color: "#065F46", marginBottom: 22 }}>
              Join your exam by code, verify identity, and take it under live proctoring.
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700, color: "#059669" }}>
              Continue <ArrowRight size={16} />
            </div>
          </Link>
        </div>

        <div style={{ marginTop: 32, textAlign: "center", fontSize: 14, color: "#047857" }}>
          {isLogin ? (
            <>New here? <Link to="/register" style={{ color: "#059669", fontWeight: 700, textDecoration: "none" }}>Create account →</Link></>
          ) : (
            <>Already have an account? <Link to="/login" style={{ color: "#059669", fontWeight: 700, textDecoration: "none" }}>Sign in →</Link></>
          )}
        </div>

        <div style={{ marginTop: 18, textAlign: "center" }}>
          <Link to="/" style={{ color: "#047857", fontSize: 13, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}>
            <ArrowLeft size={14} /> Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}