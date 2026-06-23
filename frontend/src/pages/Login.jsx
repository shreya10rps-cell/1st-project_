import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { Leaf, Mail, Lock, Eye, EyeOff, GraduationCap, BookOpen, ArrowRight, Sparkles } from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";

// Floating leaves animation in background
function FloatingLeaves() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const leaves = Array.from({ length: 18 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      size: Math.random() * 14 + 8,
      speed: Math.random() * 0.4 + 0.15,
      drift: Math.random() * 0.6 - 0.3,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.015,
      opacity: Math.random() * 0.35 + 0.15,
      hue: Math.random() * 30 + 130, // soft greens
    }));

    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      leaves.forEach((l) => {
        l.y += l.speed;
        l.x += l.drift;
        l.rotation += l.rotSpeed;
        if (l.y > h + 20) {
          l.y = -20;
          l.x = Math.random() * w;
        }
        if (l.x > w + 20) l.x = -20;
        if (l.x < -20) l.x = w + 20;

        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rotation);
        ctx.fillStyle = `hsla(${l.hue}, 55%, 55%, ${l.opacity})`;
        // Leaf shape
        ctx.beginPath();
        ctx.ellipse(0, 0, l.size * 0.5, l.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `hsla(${l.hue}, 50%, 40%, ${l.opacity * 0.6})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -l.size);
        ctx.lineTo(0, l.size);
        ctx.stroke();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-0" />;
}

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    document.title = "Sign in — Sage";
    setMounted(true);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await axios.post(`${API}/api/auth/login`, {
        email: email.trim().toLowerCase(),
        password,
        role,
      });
      const { token, user } = res.data;
      localStorage.setItem("sage_token", token);
      localStorage.setItem("sage_user", JSON.stringify(user));
      localStorage.setItem("sage_role", user?.role || role);
      navigate(role === "teacher" ? "/teacher" : "/student");
    } catch (err) {
      setError(err?.response?.data?.detail || err?.response?.data?.message || "Couldn't sign you in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50">
      {/* Soft radial glow */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-emerald-200/40 blur-3xl" />
        <div className="absolute -right-32 -bottom-32 h-96 w-96 rounded-full bg-teal-200/40 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-green-100/30 blur-3xl" />
      </div>

      <FloatingLeaves />

      {/* Top brand */}
      <div className="relative z-20 mx-auto max-w-7xl px-6 py-7">
        <Link to="/" className="inline-flex items-center gap-2.5 group">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-500/30 transition group-hover:bg-emerald-500/25 group-hover:rotate-12">
            <Leaf className="h-5 w-5 text-emerald-700" />
          </div>
          <span className="text-xl font-semibold tracking-tight text-emerald-900" style={{ fontFamily: "'Fraunces', Georgia, serif" }}>
            Sage
          </span>
        </Link>
      </div>

      {/* Center card */}
      <div className="relative z-20 mx-auto flex max-w-md flex-col items-center px-6 pb-16 pt-4">
        {/* Welcome text */}
        <div
          className={`mb-8 text-center transition-all duration-700 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/50 bg-white/60 px-4 py-1.5 text-xs text-emerald-700 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5" />
            Welcome back
          </div>
          <h1
            className="text-4xl text-emerald-950 md:text-5xl"
            style={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 500 }}
          >
            Breathe in.
            <br />
            <span className="italic text-emerald-700">Sign in.</span>
          </h1>
          <p className="mt-3 text-sm text-emerald-800/70">
            Calm proctoring, made for humans.
          </p>
        </div>

        {/* Card */}
        <div
          className={`w-full rounded-3xl border border-white/60 bg-white/70 p-8 shadow-[0_20px_70px_-15px_rgba(16,185,129,0.25)] backdrop-blur-xl transition-all duration-700 delay-100 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
        >
          {/* Role tabs */}
          <div className="relative mb-7 grid grid-cols-2 rounded-2xl bg-emerald-100/60 p-1">
            <div
              className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-md shadow-emerald-200/50 transition-transform duration-300 ease-out"
              style={{ transform: role === "teacher" ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
            />
            <button
              type="button"
              onClick={() => setRole("student")}
              className={`relative z-10 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition ${
                role === "student" ? "text-emerald-900" : "text-emerald-700/60 hover:text-emerald-800"
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              Student
            </button>
            <button
              type="button"
              onClick={() => setRole("teacher")}
              className={`relative z-10 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition ${
                role === "teacher" ? "text-emerald-900" : "text-emerald-700/60 hover:text-emerald-800"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Teacher
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-emerald-800/70">
                Email
              </label>
              <div className="group relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600/60 transition group-focus-within:text-emerald-700" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu"
                  className="w-full rounded-xl border border-emerald-200/70 bg-white/80 py-3 pl-11 pr-4 text-emerald-950 placeholder-emerald-400 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-emerald-800/70">
                Password
              </label>
              <div className="group relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600/60 transition group-focus-within:text-emerald-700" />
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-emerald-200/70 bg-white/80 py-3 pl-11 pr-12 text-emerald-950 placeholder-emerald-400 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-emerald-600/60 transition hover:bg-emerald-100/50 hover:text-emerald-700"
                  tabIndex={-1}
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-2 text-right">
                <Link to="/forgot" className="text-xs text-emerald-700/80 hover:text-emerald-900 hover:underline">
                  Forgot password?
                </Link>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-sm text-rose-700 animate-shake">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-emerald-600 py-3.5 font-medium text-white shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-700 hover:shadow-xl hover:shadow-emerald-500/40 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ animation: loading ? "none" : "sage-glow 3s ease-in-out infinite" }}
            >
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              {loading ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Signing you in...
                </>
              ) : (
                <>
                  Continue as {role === "teacher" ? "Teacher" : "Student"}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-emerald-200/60" />
            <span className="text-xs text-emerald-700/60">New to Sage?</span>
            <div className="h-px flex-1 bg-emerald-200/60" />
          </div>

          <Link
            to="/register"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/60 bg-white/60 py-3 text-sm font-medium text-emerald-800 transition hover:border-emerald-400 hover:bg-white hover:text-emerald-900"
          >
            Create an account
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-emerald-800/50">
          By continuing, you agree to Sage's gentle{" "}
          <a href="#" className="underline decoration-emerald-300 underline-offset-2 hover:text-emerald-700">
            terms
          </a>
          {" "}and{" "}
          <a href="#" className="underline decoration-emerald-300 underline-offset-2 hover:text-emerald-700">
            privacy
          </a>
          .
        </p>
      </div>

      <style>{`
        @keyframes sage-glow {
          0%, 100% { box-shadow: 0 10px 25px -10px rgba(16, 185, 129, 0.4); }
          50% { box-shadow: 0 15px 35px -10px rgba(16, 185, 129, 0.55); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        .animate-shake { animation: shake 0.35s ease-in-out; }
      `}</style>
    </div>
  );
}