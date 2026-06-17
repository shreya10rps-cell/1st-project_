import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { TID } from "@/constants/testIds";
import { Button } from "@/components/ui/button";
import { Eye, Moon, Sun } from "lucide-react";

function useTheme() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    return localStorage.getItem("pl-theme") || "light";
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try { localStorage.setItem("pl-theme", theme); }
    catch (err) { console.warn("[Header] theme persist failed:", err); }
  }, [theme]);
  return [theme, setTheme];
}

export default function Header() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [theme, setTheme] = useTheme();
  return (
    <header className="border-b border-[var(--border-1)] bg-white">
      <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link to="/" data-testid={TID.navHome} className="flex items-center gap-2">
          <span className="w-7 h-7 bg-[var(--bg-dark)] text-white flex items-center justify-center">
            <Eye size={16} strokeWidth={2.4} />
          </span>
          <span className="font-semibold tracking-tight">ProctorLens</span>
          <span className="mono text-[10px] text-[var(--text-muted)] ml-2 uppercase tracking-widest">v0.1</span>
        </Link>
        <div className="flex items-center gap-3">
          <Button
            data-testid="theme-toggle"
            variant="outline"
            size="sm"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="rounded-none border-[var(--border-1)] w-9 px-0"
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </Button>
          {user && user !== false && (
            <>
              <span className="text-sm text-[var(--text-secondary)]">
                {user.name} <span className="mono text-xs ml-1 px-1.5 py-0.5 bg-slate-100 rounded-none uppercase tracking-wider">{user.role}</span>
              </span>
              <Button
                data-testid={TID.navLogout}
                variant="outline"
                size="sm"
                onClick={async () => { await logout(); nav("/login"); }}
                className="rounded-none border-[var(--border-1)]"
              >
                Sign out
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
