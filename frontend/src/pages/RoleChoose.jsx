import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Sparkles, BookOpen, GraduationCap, ArrowRight, Heart } from "lucide-react";

function FloatingLeaves() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d");
    let w = (c.width = window.innerWidth), h = (c.height = window.innerHeight);
    const L = Array.from({ length: 18 }).map(() => ({
      x: Math.random()*w, y: Math.random()*h, r: 7+Math.random()*12,
      vy: .12+Math.random()*.35, vx: -.22+Math.random()*.44,
      a: Math.random()*Math.PI*2, va: -.008+Math.random()*.016,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0,0,w,h);
      L.forEach(l => { l.y+=l.vy; l.x+=l.vx; l.a+=l.va; if (l.y>h+20){l.y=-20;l.x=Math.random()*w;}
        ctx.save(); ctx.translate(l.x,l.y); ctx.rotate(l.a);
        ctx.fillStyle = "rgba(134,179,137,.28)";
        ctx.beginPath(); ctx.ellipse(0,0,l.r,l.r*.5,0,0,Math.PI*2); ctx.fill(); ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const r = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    window.addEventListener("resize", r);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", r); };
  }, []);
  return <canvas ref={ref} className="fixed inset-0" style={{ zIndex: 0, pointerEvents: "none" }} />;
}

export default function RoleChoose() {
  const loc = useLocation();
  const nav = useNavigate();
  // Detect mode: if path is /register or /choose-role → register, else login
  const isRegister = loc.pathname.startsWith("/register") || loc.pathname.startsWith("/choose-role");
  const base = isRegister ? "/register" : "/login";
  const altBase = isRegister ? "/login" : "/register";
  const altLabel = isRegister ? "Already a member?" : "New here?";
  const altCta = isRegister ? "Sign in instead →" : "Create an account →";

  const go = (role) => nav(`${base}/${role}`);

  return (
    <div className="min-h-screen relative overflow-hidden"
         style={{ background: "linear-gradient(135deg,#ecfdf5 0%,#d1fae5 55%,#a7f3d0 100%)", fontFamily: "Fraunces, Georgia, serif" }}>
      <FloatingLeaves />
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/40 backdrop-blur border border-white/60 text-xs uppercase tracking-[0.25em] text-emerald-900/70 mb-6">
            <Sparkles size={14}/> Welcome
          </div>
          <h1 className="text-6xl text-emerald-950 leading-tight">
            Who are you <span className="italic font-medium">today?</span>
          </h1>
          <p className="text-emerald-900/70 mt-4 text-lg max-w-xl mx-auto">
            Pick your path and breathe easy. Sage is here to make exams feel kinder — for everyone.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5 max-w-4xl mx-auto">
          {/* Teacher */}
          <button
            onClick={() => go("teacher")}
            data-testid="role-teacher-btn"
            className="group relative text-left rounded-3xl bg-emerald-800 hover:bg-emerald-900 text-emerald-50 p-8 transition shadow-xl shadow-emerald-900/20 hover:-translate-y-1 overflow-hidden"
          >
            <div className="absolute inset-0 opacity-20 pointer-events-none"
                 style={{ background: "radial-gradient(400px 200px at 0% 0%, #d1fae5, transparent 60%)" }}/>
            <div className="relative">
              <div className="h-12 w-12 rounded-2xl bg-emerald-700/60 border border-emerald-500/30 flex items-center justify-center mb-6">
                <BookOpen size={22}/>
              </div>
              <div className="text-xs uppercase tracking-[0.25em] text-emerald-200/80 mb-2">For educators</div>
              <h2 className="text-4xl mb-3">I'm a Teacher</h2>
              <p className="text-emerald-100/80 leading-relaxed">
                Create exams, gently watch over your students, and download calm, clear reports — no scary surveillance.
              </p>
              <div className="mt-8 inline-flex items-center gap-2 text-emerald-100 group-hover:gap-3 transition-all">
                Continue <ArrowRight size={18}/>
              </div>
            </div>
          </button>

          {/* Student */}
          <button
            onClick={() => go("student")}
            data-testid="role-student-btn"
            className="group relative text-left rounded-3xl bg-white/80 hover:bg-white backdrop-blur border border-white/70 text-emerald-950 p-8 transition shadow-xl shadow-emerald-900/5 hover:-translate-y-1 overflow-hidden"
          >
            <div className="absolute inset-0 opacity-40 pointer-events-none"
                 style={{ background: "radial-gradient(400px 200px at 100% 0%, #a7f3d0, transparent 60%)" }}/>
            <div className="relative">
              <div className="h-12 w-12 rounded-2xl bg-emerald-100 border border-emerald-200 flex items-center justify-center mb-6 text-emerald-700">
                <GraduationCap size={22}/>
              </div>
              <div className="text-xs uppercase tracking-[0.25em] text-emerald-700/70 mb-2">For students</div>
              <h2 className="text-4xl mb-3">I'm a Student</h2>
              <p className="text-emerald-900/70 leading-relaxed">
                Join your exam with a simple code. Take a breath, focus, and let Sage handle the rest — kindly.
              </p>
              <div className="mt-8 inline-flex items-center gap-2 text-emerald-700 group-hover:gap-3 group-hover:text-emerald-900 transition-all">
                Continue <ArrowRight size={18}/>
              </div>
            </div>
          </button>
        </div>

        <div className="text-center mt-12">
          <p className="text-emerald-900/70">
            {altLabel}{" "}
            <Link to={altBase} className="text-emerald-800 underline underline-offset-4 hover:text-emerald-950 transition">
              {altCta}
            </Link>
          </p>
          <p className="mt-6 text-xs text-emerald-800/60 inline-flex items-center gap-1.5">
            <Heart size={12} className="text-emerald-600"/> Made with care, not surveillance.
          </p>
        </div>
      </div>
    </div>
  );
}