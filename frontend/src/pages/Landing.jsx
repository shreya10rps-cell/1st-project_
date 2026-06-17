import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { TID } from "@/constants/testIds";
import { Eye, Activity, Camera, ShieldCheck } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen brand-grid-bg">
      <div className="max-w-6xl mx-auto px-6 pt-24 pb-16">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <div className="mono text-xs uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-5">
              College Proctoring · Built for fairness
            </div>
            <h1 data-testid={TID.landingTitle}
                className="text-5xl lg:text-6xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.05]">
              Surveillance that <span className="underline decoration-[var(--c-error)] decoration-4 underline-offset-[6px]">surfaces signals</span>,<br/>
              not verdicts.
            </h1>
            <p className="mt-6 text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
              ProctorLens watches each student's webcam, flags head turns, missing faces, multi-face frames, tab switches
              and audio anomalies — and surfaces them as a timestamped timeline for the teacher to review.
              Teachers decide. Students stay in control of their context.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login">
                <Button data-testid={TID.landingLoginBtn}
                  className="rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white px-6 h-11">
                  Sign in
                </Button>
              </Link>
              <Link to="/register">
                <Button data-testid={TID.landingRegisterBtn} variant="outline"
                  className="rounded-none border-[var(--border-1)] hover:bg-slate-900 hover:text-white px-6 h-11">
                  Create account
                </Button>
              </Link>
            </div>
            <div className="mt-10 grid sm:grid-cols-3 gap-3 stagger">
              {[
                { icon: Camera, t: "In-browser ML", d: "face-api.js runs locally" },
                { icon: Activity, t: "Soft signals", d: "Attention score, not verdict" },
                { icon: ShieldCheck, t: "Teacher decides", d: "No auto-accusations" },
              ].map((f) => (
                <div key={f.t} className="border border-[var(--border-1)] bg-white p-4 fade-in lift">
                  <f.icon size={18} className="text-[var(--bg-dark)]" />
                  <div className="mt-3 text-sm font-semibold">{f.t}</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">{f.d}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="border border-[var(--border-1)] bg-white p-4 scan-overlay float-up">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="rec-dot"></div>
                  <span className="mono text-[10px] tracking-widest uppercase text-[var(--text-secondary)]">Live · Section 4B</span>
                </div>
                <span className="mono text-[10px] text-[var(--text-muted)]">24 students</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  "status-ok", "status-warning", "status-ok",
                  "status-critical", "status-ok", "status-ok",
                  "status-ok", "status-warning", "status-ok",
                ].map((s, i) => (
                  <div key={`tile-${i}-${s}`} className={`border-2 aspect-video bg-slate-900 ${s} relative`}>
                    <div className="absolute bottom-1 left-1 mono text-[9px] text-white/70">ST-{(i+1).toString().padStart(2,'0')}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">
                <span>OK · 6</span>
                <span className="text-[var(--c-warning)]">Watch · 2</span>
                <span className="text-[var(--c-error)]">Critical · 1</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
