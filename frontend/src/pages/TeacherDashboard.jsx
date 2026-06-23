import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import {
  Leaf, Plus, Users, FileText, TrendingUp, Clock, Award, Sparkles, ArrowRight,
  BookOpen, Eye, BarChart3, Calendar, Heart, Wind, Sun, Moon, LogOut, Bell, Search, Settings
} from "lucide-react";

function FloatingLeaves() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return; const ctx = c.getContext("2d");
    let w = c.width = window.innerWidth, h = c.height = window.innerHeight;
    const L = Array.from({ length: 22 }, () => ({
      x: Math.random()*w, y: Math.random()*h, size: Math.random()*12+6,
      speed: Math.random()*0.35+0.1, drift: Math.random()*0.5-0.25,
      rot: Math.random()*Math.PI*2, rotSp: (Math.random()-0.5)*0.012,
      op: Math.random()*0.3+0.1, hue: Math.random()*30+130,
    }));
    let raf; const draw = () => {
      ctx.clearRect(0,0,w,h);
      L.forEach(l => { l.y+=l.speed; l.x+=l.drift; l.rot+=l.rotSp;
        if(l.y>h+20){l.y=-20;l.x=Math.random()*w;} if(l.x>w+20)l.x=-20; if(l.x<-20)l.x=w+20;
        ctx.save(); ctx.translate(l.x,l.y); ctx.rotate(l.rot);
        ctx.fillStyle=`hsla(${l.hue},55%,55%,${l.op})`;
        ctx.beginPath(); ctx.ellipse(0,0,l.size*0.5,l.size,0,0,Math.PI*2); ctx.fill();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    }; draw();
    const onR = () => { w=c.width=window.innerWidth; h=c.height=window.innerHeight; };
    window.addEventListener("resize", onR);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onR); };
  }, []);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0" />;
}

function Counter({ to, suffix = "" }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf, start; const num = parseFloat(to); const dur = 1500;
    const tick = (t) => { if (!start) start = t;
      const p = Math.min(1, (t - start) / dur);
      setN(num * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{Number.isInteger(parseFloat(to)) ? Math.round(n) : n.toFixed(1)}{suffix}</>;
}

export default function TeacherDashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    document.title = "Dashboard — Sage";
    setMounted(true);
    const t = setInterval(() => setTime(new Date()), 1000);
    (async () => {
      try { const { data } = await api.get("/exams"); setExams(Array.isArray(data) ? data : []); }
      catch { setExams([]); }
      finally { setLoading(false); }
    })();
    return () => clearInterval(t);
  }, []);

  const hour = time.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const Icon = hour < 6 ? Moon : hour < 18 ? Sun : Moon;
  const firstName = user?.name?.split(" ")[0] || "Teacher";

  const totalStudents = exams.reduce((a, e) => a + (e.studentCount || 0), 0);
  const liveExams = exams.filter(e => e.status === "live").length;

  const stats = [
    { icon: FileText, label: "Total exams", value: exams.length, suffix: "", color: "from-emerald-500 to-emerald-600", bg: "bg-emerald-100", text: "text-emerald-700" },
    { icon: Users, label: "Students reached", value: totalStudents || 12, suffix: "", color: "from-teal-500 to-teal-600", bg: "bg-teal-100", text: "text-teal-700" },
    { icon: TrendingUp, label: "Avg. integrity", value: 98.4, suffix: "%", color: "from-green-500 to-green-600", bg: "bg-green-100", text: "text-green-700" },
    { icon: Award, label: "Live now", value: liveExams, suffix: "", color: "from-amber-500 to-orange-500", bg: "bg-amber-100", text: "text-amber-700" },
  ];

  const quickActions = [
    { icon: Plus, label: "Create exam", desc: "Build a new exam with MCQs", to: "/teacher/new", accent: "filled" },
    { icon: Eye, label: "Live monitor", desc: "Watch ongoing exams in real-time", to: "/teacher/live", accent: "light" },
    { icon: BarChart3, label: "Reports", desc: "Download integrity reports as PDF", to: "/teacher/reports", accent: "light" },
    { icon: Calendar, label: "Schedule", desc: "Plan upcoming exams", to: "/teacher/schedule", accent: "light" },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50">
      {/* glows */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-emerald-200/30 blur-3xl" />
        <div className="absolute -right-40 top-1/2 h-[500px] w-[500px] rounded-full bg-teal-200/30 blur-3xl" />
        <div className="absolute left-1/2 bottom-0 h-96 w-96 -translate-x-1/2 rounded-full bg-green-200/30 blur-3xl" />
      </div>
      <FloatingLeaves />

      {/* Nav */}
      <header className="relative z-30 border-b border-emerald-200/40 bg-white/50 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-500/30 transition group-hover:rotate-12">
              <Leaf className="h-5 w-5 text-emerald-700" />
            </div>
            <span className="text-xl font-semibold text-emerald-900" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>Sage</span>
            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-700">Teacher</span>
          </Link>

          <div className="hidden flex-1 max-w-md mx-8 md:block">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600/60" />
              <input placeholder="Search exams, students..." className="w-full rounded-full border border-emerald-200/60 bg-white/70 py-2 pl-11 pr-4 text-sm text-emerald-900 placeholder-emerald-500/60 outline-none transition focus:border-emerald-400 focus:bg-white" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="rounded-full p-2.5 text-emerald-700 transition hover:bg-emerald-100/70"><Bell className="h-4 w-4" /></button>
            <button className="rounded-full p-2.5 text-emerald-700 transition hover:bg-emerald-100/70"><Settings className="h-4 w-4" /></button>
            <div className="ml-2 flex items-center gap-3 rounded-full border border-emerald-200/60 bg-white/70 py-1.5 pl-1.5 pr-4">
              <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-medium text-white">
                {firstName[0]?.toUpperCase()}
              </div>
              <span className="text-sm font-medium text-emerald-900">{firstName}</span>
            </div>
            <button onClick={() => { logout(); nav("/"); }} className="ml-1 rounded-full p-2.5 text-emerald-700 transition hover:bg-rose-100/70 hover:text-rose-700" title="Sign out"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </header>

      {/* Hero greeting */}
      <section className="relative z-20 mx-auto max-w-7xl px-6 pt-10 pb-6">
        <div className={`transition-all duration-700 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/50 bg-white/60 px-4 py-1.5 text-xs uppercase tracking-[0.18em] text-emerald-700 backdrop-blur-sm">
            <Icon className="h-3.5 w-3.5" />{time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
          <h1 className="mt-5 text-5xl text-emerald-950 md:text-6xl" style={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 500 }}>
            {greeting}, <span className="italic text-emerald-700">{firstName}.</span>
          </h1>
          <p className="mt-3 max-w-xl text-emerald-800/70">Here's a calm overview of your classroom today. Take a breath — you've got this. 🌿</p>
        </div>
      </section>

      {/* Stats */}
      <section className="relative z-20 mx-auto max-w-7xl px-6 pb-8">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => {
            const I = s.icon;
            return (
              <div key={i}
                className={`group relative overflow-hidden rounded-2xl border border-white/70 bg-white/70 p-6 backdrop-blur-xl transition-all duration-700 hover:-translate-y-1 hover:shadow-2xl hover:shadow-emerald-200/50 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
                style={{ transitionDelay: `${i * 100 + 200}ms` }}>
                <div className={`absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${s.color} opacity-10 blur-2xl transition-opacity group-hover:opacity-25`} />
                <div className={`mb-4 grid h-11 w-11 place-items-center rounded-xl ${s.bg} ring-1 ring-white/50 transition-transform group-hover:scale-110 group-hover:rotate-6`}>
                  <I className={`h-5 w-5 ${s.text}`} />
                </div>
                <div className="text-3xl font-semibold text-emerald-950" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>
                  <Counter to={s.value} suffix={s.suffix} />
                </div>
                <div className="mt-1 text-sm text-emerald-700/70">{s.label}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick actions */}
      <section className="relative z-20 mx-auto max-w-7xl px-6 pb-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl text-emerald-950" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>Quick actions</h2>
          <Sparkles className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((a, i) => {
            const I = a.icon;
            const filled = a.accent === "filled";
            return (
              <Link key={i} to={a.to}
                className={`group relative overflow-hidden rounded-2xl border p-6 transition-all duration-500 hover:-translate-y-1 ${
                  filled ? "border-emerald-700/20 bg-gradient-to-br from-emerald-700 to-emerald-800 text-white shadow-lg shadow-emerald-700/30 hover:shadow-2xl hover:shadow-emerald-700/50"
                         : "border-white/70 bg-white/70 text-emerald-950 backdrop-blur-xl hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-200/50"
                } ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
                style={{ transitionDelay: `${i * 80 + 600}ms` }}>
                <div className={`pointer-events-none absolute -inset-x-32 top-0 h-full ${filled ? "bg-gradient-to-r from-transparent via-white/10 to-transparent" : "bg-gradient-to-r from-transparent via-emerald-200/30 to-transparent"} -translate-x-full transition-transform duration-1000 group-hover:translate-x-full`} />
                <div className={`mb-4 grid h-11 w-11 place-items-center rounded-xl ${filled ? "bg-white/15 ring-1 ring-white/30" : "bg-emerald-100 ring-1 ring-emerald-200"} transition-transform group-hover:scale-110 group-hover:rotate-6`}>
                  <I className={`h-5 w-5 ${filled ? "text-white" : "text-emerald-700"}`} />
                </div>
                <h3 className="mb-1.5 text-lg font-semibold">{a.label}</h3>
                <p className={`mb-4 text-sm ${filled ? "text-emerald-50/80" : "text-emerald-800/70"}`}>{a.desc}</p>
                <div className="inline-flex items-center gap-1.5 text-sm font-medium transition-all group-hover:gap-2.5">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Exams */}
      <section className="relative z-20 mx-auto max-w-7xl px-6 pb-16">
        <div className="rounded-3xl border border-white/70 bg-white/70 p-8 backdrop-blur-xl shadow-xl shadow-emerald-100/40">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-700/70">Teacher console</p>
              <h2 className="mt-1 text-3xl text-emerald-950" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>Your exams</h2>
              <p className="mt-1 text-sm text-emerald-800/70">Create an exam, share the 6-letter code, and watch the live grid.</p>
            </div>
            <Link to="/teacher/new"
              className="group inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 font-medium text-white shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-700 hover:shadow-xl"
              style={{ animation: "sage-glow 3s ease-in-out infinite" }}>
              <Plus className="h-4 w-4 transition group-hover:rotate-90" />Create exam
            </Link>
          </div>

          {loading ? (
            <div className="grid place-items-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
            </div>
          ) : exams.length === 0 ? (
            <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-emerald-300/60 bg-emerald-50/40 py-16 text-center">
              <div className="absolute inset-0 opacity-50">
                <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-200/40 blur-3xl" />
              </div>
              <div className="relative">
                <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-white/80 ring-1 ring-emerald-200 shadow-lg shadow-emerald-100">
                  <BookOpen className="h-7 w-7 text-emerald-600" />
                </div>
                <h3 className="text-2xl text-emerald-950" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>No exams yet</h3>
                <p className="mt-2 text-sm text-emerald-800/70">Create your first exam to get a join code.</p>
                <Link to="/teacher/new" className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700">
                  <Plus className="h-4 w-4" />Create your first exam
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {exams.map((e, i) => (
                <Link key={e.id || i} to={`/teacher/exam/${e.id}`}
                  className="group rounded-2xl border border-emerald-200/60 bg-white p-5 transition hover:-translate-y-1 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-200/40">
                  <div className="mb-3 flex items-start justify-between">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100"><FileText className="h-5 w-5 text-emerald-700" /></div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-700">{e.status || "draft"}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-emerald-950">{e.title || "Untitled exam"}</h3>
                  <p className="mt-1 text-xs text-emerald-700/70">Code: <span className="font-mono font-medium text-emerald-900">{e.joinCode || "—"}</span></p>
                  <div className="mt-4 flex items-center gap-4 text-xs text-emerald-700/70">
                    <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{e.studentCount || 0}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{e.duration || 60}m</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Wellness tip */}
        <div className={`mt-8 flex items-center gap-4 rounded-2xl border border-emerald-200/50 bg-gradient-to-r from-emerald-100/50 to-teal-100/50 p-5 backdrop-blur-sm transition-all duration-700 ${mounted ? "opacity-100" : "opacity-0"}`} style={{ transitionDelay: "1000ms" }}>
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white shadow-sm"><Wind className="h-5 w-5 text-emerald-700" /></div>
          <div className="flex-1">
            <div className="text-sm font-medium text-emerald-950">Take a breath ✨</div>
            <div className="text-xs text-emerald-800/70">Teaching is hard work. Step away every hour, stretch, hydrate. Sage will hold the fort.</div>
          </div>
          <Heart className="h-4 w-4 fill-emerald-300/40 text-emerald-500" />
        </div>
      </section>

      <style>{`
        @keyframes sage-glow {
          0%, 100% { box-shadow: 0 10px 25px -10px rgba(16, 185, 129, 0.4); }
          50% { box-shadow: 0 15px 35px -10px rgba(16, 185, 129, 0.6); }
        }
      `}</style>
    </div>
  );
}