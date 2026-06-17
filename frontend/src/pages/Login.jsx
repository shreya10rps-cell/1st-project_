import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TID } from "@/constants/testIds";

export default function Login() {
  const { login, formatApiError } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      const u = await login(email, password);
      nav(u.role === "teacher" ? "/teacher" : "/student");
    } catch (e) { setErr(formatApiError(e)); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen brand-grid-bg flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-md bg-white border border-[var(--border-1)] p-8">
        <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-3">Sign in</div>
        <h1 className="text-3xl font-bold tracking-tight mb-6">Welcome back.</h1>
        {err && <div data-testid={TID.loginError}
          className="border border-[var(--c-error)] bg-red-50 text-[var(--c-error)] text-sm p-3 mb-4">{err}</div>}
        <Label className="text-xs uppercase tracking-wider">Email</Label>
        <Input data-testid={TID.loginEmail} value={email} onChange={(e)=>setEmail(e.target.value)}
          type="email" required className="rounded-none mb-4" placeholder="you@college.edu" />
        <Label className="text-xs uppercase tracking-wider">Password</Label>
        <Input data-testid={TID.loginPwd} value={password} onChange={(e)=>setPassword(e.target.value)}
          type="password" required className="rounded-none mb-6" />
        <Button data-testid={TID.loginSubmit} type="submit" disabled={loading}
          className="w-full rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white h-11">
          {loading ? "Signing in…" : "Sign in"}
        </Button>
        <div className="text-sm text-[var(--text-secondary)] mt-5 text-center">
          New here? <Link data-testid={TID.toRegister} to="/register" className="underline hover:text-[var(--text-primary)]">Create account</Link>
        </div>
      </form>
    </div>
  );
}
