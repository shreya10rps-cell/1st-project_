import { Link } from "react-router-dom";
import { TID } from "@/constants/testIds";
import {
  ShieldCheck, Camera, Activity, Eye, Brain, Mic, Sparkles, ArrowRight, CheckCircle2,
} from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "var(--bg)" }}>
      <div style={{ position: "absolute", top: "-200px", right: "-200px", width: "600px", height: "600px", background: "radial-gradient(circle, rgba(79,70,229,0.18), transparent 70%)", filter: "blur(40px)", borderRadius: "50%", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "-300px", left: "-200px", width: "700px", height: "700px", background: "radial-gradient(circle, rgba(6,182,212,0.14), transparent 70%)", filter: "blur(60px)", borderRadius: "50%", pointerEvents: "none" }} />

      <header className="relative z-10">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div style={{ width: 38, height: 38, borderRadius: 10, background: "linear-gradient(135deg, #4F46E5, #06B6D4)", display: "grid", placeItems: "center", color: "white", boxShadow: "0 10px 24px -8px rgba(79,70,229,0.5)" }}>
              <ShieldCheck size={20} />
            </div>
            <span style={{ fontWeight: 800, fontSize: 19, letterSpacing: "-0.02em" }}>ProctorLens</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/login" className="pl-btn ghost" data-testid={TID.landingLoginBtn}>Sign in</Link>
            <Link to="/register" className="pl-btn accent" data-testid={TID.landingRegisterBtn}>Get started <ArrowRight size={14} /></Link>
          </div>
        </div>
      </header>

      <section className="relative z-10 max-w-6xl mx-auto px-6 pt-16 pb-24 text-center">
        <div className="pl-rise inline-flex items-center gap-2 px-4 py-1.5 mb-7" style={{ background: "var(--accent-tint)", color: "var(--accent)", borderRadius: 999, fontSize: 13, fontWeight: 600 }}>
          <Sparkles size={14} /> Built for fairness, not accusations
        </div>
        <h1 data-testid={TID.landingTitle} className="display pl-rise pl-rise-1" style={{ fontSize: "clamp(44px, 7vw, 84px)", lineHeight: 1.02, letterSpacing: "-0.045em", color: "var(--ink)", maxWidth: 1000, margin: "0 auto" }}>
          Surveillance that surfaces<br/>
          <span className="pl-gradient-text">signals, not verdicts.</span>
        </h1>
        <p className="pl-rise pl-rise-2" style={{ marginTop: 28, fontSize: 19, lineHeight: 1.6, color: "var(--ink-3)", maxWidth: 640, marginLeft: "auto", marginRight: "auto" }}>
          ProctorLens monitors webcam, gaze, audio, and tab activity in real time — and surfaces a timestamped timeline for the teacher to review. Teachers decide. AI never auto-accuses.
        </p>
        <div className="pl-rise pl-rise-3 mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link to="/register" className="pl-btn accent" style={{ height: 52, padding: "0 26px", fontSize: 15 }}>Start a free exam <ArrowRight size={16} /></Link>
          <Link to="/login" className="pl-btn ghost" style={{ height: 52, padding: "0 26px", fontSize: 15 }}>Sign in as teacher</Link>
        </div>
        <div className="pl-rise pl-rise-4 mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-2" style={{ color: "var(--ink-3)", fontSize: 13 }}>
          {["Runs 100% in browser", "Zero student data leaves device", "Open-source ML"].map((t) => (
            <span key={t} className="flex items-center gap-1.5"><CheckCircle2 size={14} color="var(--success)" /> {t}</span>
          ))}
        </div>
      </section>

      <section className="relative z-10 max-w-6xl mx-auto px-6 pb-28">
        <div className="grid md:grid-cols-3 gap-5">
          {FEATURES.map((f, i) => (
            <div key={f.title} className={`pl-card is-interactive pl-rise pl-rise-${i + 1}`} style={{ padding: 28 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: f.bg, color: f.fg, display: "grid", placeItems: "center", marginBottom: 18 }}>
                <f.icon size={20} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 17, color: "var(--ink)" }}>{f.title}</div>
              <div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.6, color: "var(--ink-3)" }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 max-w-4xl mx-auto px-6 pb-20">
        <div className="pl-card pl-rise" style={{ padding: 48, textAlign: "center", background: "linear-gradient(135deg, #0A0A0A, #1F2937)", borderColor: "transparent", color: "white" }}>
          <h3 style={{ fontSize: 32, letterSpacing: "-0.03em", fontWeight: 800 }}>Bring quiet integrity to your exam hall.</h3>
          <p style={{ marginTop: 12, fontSize: 15, color: "rgba(255,255,255,0.7)", maxWidth: 520, margin: "12px auto 0" }}>
            One link. One ID photo. Real-time soft signals. Zero false accusations.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/register" className="pl-btn" style={{ background: "white", color: "#0A0A0A", height: 50, padding: "0 28px" }}>
              Create your first exam <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative z-10 max-w-6xl mx-auto px-6 pb-10 flex flex-wrap items-center justify-between" style={{ color: "var(--ink-3)", fontSize: 13 }}>
        <span>© {new Date().getFullYear()} ProctorLens · College Project</span>
        <span style={{ fontFamily: "JetBrains Mono", fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase" }}>v0.2 · LOCAL BUILD</span>
      </footer>
    </div>
  );
}

const FEATURES = [
  { icon: Camera,  title: "In-browser face ML", desc: "face-api.js runs locally — no student video ever leaves the device.", bg: "linear-gradient(135deg, #EEF2FF, #E0E7FF)", fg: "#4F46E5" },
  { icon: Eye,     title: "Gaze + head tracking", desc: "Detects looking-away, multiple faces, and missing-face events in real time.", bg: "linear-gradient(135deg, #ECFEFF, #CFFAFE)", fg: "#0891B2" },
  { icon: Mic,     title: "Audio anomaly", desc: "Picks up multiple voices or sustained talking without transcribing speech.", bg: "linear-gradient(135deg, #FEF3C7, #FDE68A)", fg: "#B45309" },
  { icon: Brain,   title: "Soft mood signals", desc: "Stress / confusion are surfaced as discussion starters, never as verdicts.", bg: "linear-gradient(135deg, #FCE7F3, #FBCFE8)", fg: "#BE185D" },
  { icon: Activity,title: "Attention timeline", desc: "Severity-weighted events plotted on a per-student behavior chart.", bg: "linear-gradient(135deg, #DCFCE7, #BBF7D0)", fg: "#15803D" },
  { icon: ShieldCheck, title: "Teacher decides", desc: "Every flag is a soft cue. Dismiss, discuss, or escalate — your call.", bg: "linear-gradient(135deg, #F3F4F6, #E5E7EB)", fg: "#111827" },
];