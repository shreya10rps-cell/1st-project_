import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TID } from "@/constants/testIds";

export default function Register() {
  const { register, formatApiError } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      const u = await register({ name, email, password, role });
      nav(u.role === "teacher" ? "/teacher" : "/student");
    } catch (e) { setErr(formatApiError(e)); }
    finally { setLoading(false); }
  };

  const RoleBtn = ({ value, label, testid }) => (
    <button
      type="button"
      data-testid={testid}
      onClick={() => setRole(value)}
      className={`px-4 py-3 border text-sm font-medium uppercase tracking-wider transition-colors ${
        role === value
          ? "bg-[var(--bg-dark)] text-white border-[var(--bg-dark)]"
          : "bg-white text-[var(--text-primary)] border-[var(--border-1)] hover:bg-slate-50"
      }`}
    >{label}</button>
  );

  return (
    <div className="min-h-screen brand-grid-bg flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-md bg-white border border-[var(--border-1)] p-8">
        <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-3">Create account</div>
        <h1 className="text-3xl font-bold tracking-tight mb-6">Join the room.</h1>
        {err && <div className="border border-[var(--c-error)] bg-red-50 text-[var(--c-error)] text-sm p-3 mb-4">{err}</div>}

        <div className="grid grid-cols-2 gap-2 mb-5">
          <RoleBtn value="student" label="Student" testid={TID.regRoleStudent} />
          <RoleBtn value="teacher" label="Teacher" testid={TID.regRoleTeacher} />
        </div>

        <Label className="text-xs uppercase tracking-wider">Full name</Label>
        <Input data-testid={TID.regName} value={name} onChange={(e)=>setName(e.target.value)}
          required className="rounded-none mb-4" />
        <Label className="text-xs uppercase tracking-wider">Email</Label>
        <Input data-testid={TID.regEmail} value={email} onChange={(e)=>setEmail(e.target.value)}
          type="email" required className="rounded-none mb-4" />
        <Label className="text-xs uppercase tracking-wider">Password</Label>
        <Input data-testid={TID.regPwd} value={password} onChange={(e)=>setPassword(e.target.value)}
          type="password" minLength={6} required className="rounded-none mb-6" />

        <Button data-testid={TID.regSubmit} type="submit" disabled={loading}
          className="w-full rounded-none bg-[var(--bg-dark)] hover:bg-slate-800 text-white h-11">
          {loading ? "Creating…" : "Create account"}
        </Button>
        <div className="text-sm text-[var(--text-secondary)] mt-5 text-center">
          Have an account? <Link data-testid={TID.toLogin} to="/login" className="underline hover:text-[var(--text-primary)]">Sign in</Link>
        </div>
      </form>
    </div>
  );
}
