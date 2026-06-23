import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, formatApiError, API } from "@/lib/api";
import Header from "@/components/Header";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Download, AlertTriangle, Eye, EyeOff, Wifi, WifiOff, FileArchive,
  ArrowLeft, Copy, Check, Clock, Users, Leaf, ShieldCheck, ShieldAlert
} from "lucide-react";
import { toast } from "sonner";
import { TID } from "@/constants/testIds";

const FALLBACK_POLL_MS = 8000;

function statusClass(score, lastStatus) {
  if (lastStatus === "high" || score < 50) return "critical";
  if (lastStatus === "medium" || score < 80) return "watch";
  return "ok";
}

const severityChip = (s) =>
  s === "high"
    ? "bg-rose-100/80 text-rose-900 border-rose-200/70"
    : s === "medium"
    ? "bg-amber-100/80 text-amber-900 border-amber-200/70"
    : "bg-emerald-100/80 text-emerald-900 border-emerald-200/70";

const cardRing = {
  ok:       "ring-emerald-300/60",
  watch:    "ring-amber-300/70",
  critical: "ring-rose-300/70",
};
const cardDot = {
  ok:       "bg-emerald-500",
  watch:    "bg-amber-500",
  critical: "bg-rose-500",
};
const cardLabel = { ok: "Calm", watch: "Watch", critical: "Critical" };

/* ---------- Drifting leaves ---------- */
function FloatingLeaves() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d");
    let w = (c.width = window.innerWidth);
    let h = (c.height = window.innerHeight);
    const leaves = Array.from({ length: 16 }).map(() => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 7 + Math.random() * 12,
      vy: 0.12 + Math.random() * 0.35,
      vx: -0.22 + Math.random() * 0.44,
      a: Math.random() * Math.PI * 2,
      va: -0.008 + Math.random() * 0.016,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      leaves.forEach((l) => {
        l.y += l.vy; l.x += l.vx; l.a += l.va;
        if (l.y > h + 20) { l.y = -20; l.x = Math.random() * w; }
        ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.a);
        ctx.fillStyle = "rgba(134, 179, 137, 0.25)";
        ctx.beginPath(); ctx.ellipse(0, 0, l.r, l.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const r = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    window.addEventListener("resize", r);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", r); };
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />;
}

export default function TeacherLive() {
  const { examId } = useParams();
  const [exam, setExam] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [wsLive, setWsLive] = useState(false);
  const [copied, setCopied] = useState(false);
  const wsRef = useRef(null);
  const pollRef = useRef(null);

  const refresh = async () => {
    try {
      const { data } = await api.get(`/exams/${examId}/live`);
      setSessions(data.sessions || []);
    } catch (err) {
      console.warn("[TeacherLive] live poll failed:", formatApiError(err));
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/exams/${examId}`);
        setExam(data);
      } catch (e) { toast.error(formatApiError(e)); }
    })();
    refresh();

    const wsUrl = API.replace(/^http/, "ws") + `/ws/exams/${examId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    ws.onopen = () => setWsLive(true);
    ws.onclose = () => setWsLive(false);
    ws.onerror = () => setWsLive(false);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.kind === "snapshot") {
          setSessions((prev) => prev.map((s) =>
            s.id === msg.session_id ? { ...s, last_snapshot_b64: msg.snapshot_b64 } : s));
        } else if (msg.kind === "event") {
          setSessions((prev) => prev.map((s) =>
            s.id === msg.session_id ? {
              ...s,
              attention_score: msg.attention_score,
              last_status: msg.last_status,
              recent_events: [msg.event, ...(s.recent_events || [])].slice(0, 5),
            } : s));
        } else if (msg.kind === "session_end") {
          refresh();
        }
      } catch (err) {
        console.warn("[TeacherLive] bad WS payload:", err);
      }
    };

    pollRef.current = setInterval(refresh, FALLBACK_POLL_MS);
    return () => {
      try { ws.close(); } catch {}
      clearInterval(pollRef.current);
    };
    // eslint-disable-next-line
  }, [examId]);

  const openDetail = async (s) => {
    setSelected(s);
    try {
      const { data } = await api.get(`/sessions/${s.id}/events`);
      setEvents(data);
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const downloadReport = async (sid) => {
    try {
      const res = await api.get(`/sessions/${sid}/report.pdf`, { responseType: "blob" });
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `report-${sid}.pdf`;
      a.click(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const downloadBulk = async () => {
    try {
      toast.info("Building zip…");
      const res = await api.get(`/exams/${examId}/reports.zip`, { responseType: "blob" });
      const blob = new Blob([res.data], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(exam?.title || "exam").replace(/\s+/g, "_")}_reports.zip`;
      a.click(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const copyCode = () => {
    if (!exam?.code) return;
    navigator.clipboard.writeText(exam.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const counts = sessions.reduce((acc, s) => {
    const cls = statusClass(s.attention_score, s.last_status);
    acc[cls] = (acc[cls] || 0) + 1; return acc;
  }, { ok: 0, watch: 0, critical: 0 });

  /* Alert ticker (only medium/high) */
  const tickerEvents = sessions
    .flatMap((s) => (s.recent_events || []).map((e) => ({ ...e, _student: s.student_name })))
    .filter((e) => e.severity !== "low")
    .slice(0, 30);

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      style={{ background: "linear-gradient(135deg,#ecfdf5 0%,#d1fae5 55%,#a7f3d0 100%)", fontFamily: "Fraunces, Georgia, serif" }}
    >
      <FloatingLeaves />

      <div className="relative z-10">
        <Header />

        {/* Calm alert ticker */}
        {tickerEvents.length > 0 && (
          <div data-testid="alert-ticker" className="overflow-hidden border-y border-emerald-200/50 bg-white/40 backdrop-blur">
            <div className="ticker-track py-2 px-4 text-xs whitespace-nowrap">
              {[...tickerEvents, ...tickerEvents].map((e, i) => (
                <span key={i} className="inline-flex items-center gap-2 mr-8">
                  <span className={`px-1.5 py-0.5 rounded uppercase tracking-widest text-[10px] border ${severityChip(e.severity)}`}>{e.severity}</span>
                  <span className="text-emerald-900/90">{e._student}</span>
                  <span className="text-emerald-700/40">·</span>
                  <span className="text-emerald-900/80">{e.type?.replace(/_/g, " ")}</span>
                  <span className="text-emerald-700/40" style={{ fontFamily: "ui-monospace, monospace" }}>{(e.ts || "").slice(11, 19)}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <main className="max-w-7xl mx-auto px-6 py-10">
          {/* Top row */}
          <div className="flex items-center justify-between mb-8">
            <Link to="/teacher" data-testid="back-to-dashboard" className="inline-flex items-center gap-2 text-emerald-800/80 hover:text-emerald-900 transition">
              <ArrowLeft size={18} /> <span className="text-sm">Back to dashboard</span>
            </Link>
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur border text-xs uppercase tracking-[0.2em] transition ${wsLive ? "bg-emerald-100/70 border-emerald-300/60 text-emerald-900" : "bg-amber-100/70 border-amber-300/60 text-amber-900"}`}>
              {wsLive ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{wsLive ? "Live · ws" : "Polling"}</span>
              <span className="relative flex h-2 w-2 ml-1">
                <span className={`absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping ${wsLive ? "bg-emerald-400" : "bg-amber-400"}`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${wsLive ? "bg-emerald-500" : "bg-amber-500"}`} />
              </span>
            </div>
          </div>

          {/* Header */}
          <div className="mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/40 backdrop-blur border border-white/60 text-xs uppercase tracking-[0.25em] text-emerald-900/70 mb-4">
              <Leaf size={14} /> Live monitor
            </div>
            <h1 className="text-5xl text-emerald-950 leading-tight">{exam?.title || "…"}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-emerald-900/80">
              <button onClick={copyCode} data-testid="copy-code" className="group inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/55 border border-white/70 backdrop-blur hover:bg-white/80 transition">
                <span className="text-xs uppercase tracking-widest text-emerald-700/70">code</span>
                <span className="text-emerald-950 tracking-[0.25em] font-medium" style={{ fontFamily: "ui-monospace, monospace" }}>
                  {exam?.code || "------"}
                </span>
                {copied ? <Check size={14} className="text-emerald-700"/> : <Copy size={14} className="text-emerald-700/60 group-hover:text-emerald-800"/>}
              </button>
              <span className="inline-flex items-center gap-1.5 text-sm"><Clock size={14}/> {exam?.duration_minutes ?? 0} min</span>
              <span className="inline-flex items-center gap-1.5 text-sm"><Users size={14}/> {sessions.length} student{sessions.length === 1 ? "" : "s"}</span>
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
            <StatCard icon={<ShieldCheck size={18}/>}    label="Calm"     value={counts.ok}       tone="emerald" />
            <StatCard icon={<AlertTriangle size={18}/>}  label="Watch"    value={counts.watch}    tone="amber" />
            <StatCard icon={<ShieldAlert size={18}/>}    label="Critical" value={counts.critical} tone="rose" />
            <button
              onClick={downloadBulk}
              disabled={sessions.length === 0}
              data-testid="bulk-report-btn"
              className="group rounded-2xl bg-emerald-900 hover:bg-emerald-950 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-50 p-5 text-left transition shadow-lg shadow-emerald-900/10"
            >
              <FileArchive size={20} className="mb-2 transition group-hover:translate-y-0.5" />
              <div className="text-xs uppercase tracking-[0.25em] text-emerald-100/80">Reports</div>
              <div className="text-lg mt-1">Bulk PDF</div>
            </button>
          </div>

          {/* Sessions */}
          {sessions.length === 0 ? (
            <EmptyState code={exam?.code} />
          ) : (
            <div data-testid={TID?.liveGrid || "live-grid"} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {sessions.map((s) => (
                <SessionCard key={s.id} session={s} onClick={() => openDetail(s)} />
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setEvents([]); } }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl border-emerald-200/60 bg-white/90 backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle className="text-3xl text-emerald-950" style={{ fontFamily: "Fraunces, Georgia, serif" }}>
              {selected?.student_name}
              <span className="ml-2 text-sm text-emerald-700/70" style={{ fontFamily: "ui-monospace, monospace" }}>{selected?.student_email}</span>
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div>
              <div className="grid grid-cols-3 gap-3 mb-5">
                <MiniStat label="Attention" value={selected.attention_score} />
                <MiniStat label="Severity"  value={selected.severity_total} tone="amber" />
                <MiniStat label="Status"    value={selected.status} tone="emerald" small />
              </div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs uppercase tracking-[0.25em] text-emerald-800/60">Event timeline</div>
                <button
                  data-testid={TID?.downloadReport || "download-report"}
                  onClick={() => downloadReport(selected.id)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-700 text-emerald-50 hover:bg-emerald-800 transition text-sm"
                >
                  <Download size={14} /> PDF report
                </button>
              </div>
              <div data-testid={TID?.liveTimeline || "live-timeline"} className="rounded-2xl border border-emerald-200/60 overflow-hidden bg-white/70">
                {events.length === 0 ? (
                  <div className="p-6 text-sm text-emerald-800/60 text-center">No events yet.</div>
                ) : events.map((e) => (
                  <div key={e.id} className="flex items-start gap-3 px-4 py-3 border-b border-emerald-100/70 last:border-b-0">
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-widest border ${severityChip(e.severity)}`}>{e.severity}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-emerald-950">{e.type?.replace(/_/g, " ")}</div>
                      <div className="text-[10px] text-emerald-700/70" style={{ fontFamily: "ui-monospace, monospace" }}>{e.ts?.replace("T", " ").slice(0, 19)}</div>
                      {e.details && Object.keys(e.details).length > 0 && (
                        <div className="text-[10px] text-emerald-700/50 mt-1 truncate" style={{ fontFamily: "ui-monospace, monospace" }}>{JSON.stringify(e.details)}</div>
                      )}
                    </div>
                    {e.snapshot_b64 && (
                      <img src={e.snapshot_b64} alt="evidence" className="w-24 rounded-lg border border-emerald-200/60" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Ticker keyframes */}
      <style>{`
        .ticker-track { display: inline-block; padding-left: 100%; animation: ticker 50s linear infinite; }
        @keyframes ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
      `}</style>
    </div>
  );
}

/* ---------- Subcomponents ---------- */

function StatCard({ icon, label, value, tone }) {
  const toneMap = {
    emerald: "from-emerald-50 to-emerald-100 text-emerald-900 border-emerald-200/70",
    amber:   "from-amber-50 to-amber-100 text-amber-900 border-amber-200/70",
    rose:    "from-rose-50 to-rose-100 text-rose-900 border-rose-200/70",
  };
  const glow = value > 0 ? "shadow-lg shadow-emerald-900/5" : "";
  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${toneMap[tone]} ${glow} backdrop-blur-sm p-5 transition hover:-translate-y-0.5`}>
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] opacity-80">{icon}{label}</div>
      <div className="text-5xl mt-3 font-medium">{value}</div>
    </div>
  );
}

function MiniStat({ label, value, tone = "slate", small }) {
  const tones = {
    slate:   "text-emerald-950",
    amber:   "text-amber-700",
    emerald: "text-emerald-700",
  };
  return (
    <div className="rounded-xl border border-emerald-200/60 bg-white/70 px-3 py-2">
      <div className="text-[10px] uppercase tracking-widest text-emerald-800/60">{label}</div>
      <div className={`${small ? "text-base" : "text-xl"} ${tones[tone]} font-medium tracking-tight mt-0.5`}>{value}</div>
    </div>
  );
}

function SessionCard({ session, onClick }) {
  const cls = statusClass(session.attention_score, session.last_status);
  const snap = session.last_snapshot_b64;
  return (
    <button
      data-testid="live-card"
      onClick={onClick}
      className={`group text-left rounded-2xl bg-white/55 backdrop-blur-xl border border-white/70 p-4 ring-2 ${cardRing[cls]} hover:bg-white/75 transition shadow-sm hover:shadow-md hover:-translate-y-0.5`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="text-emerald-950 font-medium truncate">{session.student_name}</div>
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] uppercase tracking-widest ${cls === "critical" ? "bg-rose-100/80 text-rose-900" : cls === "watch" ? "bg-amber-100/80 text-amber-900" : "bg-emerald-100/80 text-emerald-900"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${cardDot[cls]}`} /> {cardLabel[cls]}
        </span>
      </div>

      <div className="aspect-video rounded-xl bg-emerald-950/90 border border-emerald-200/40 flex items-center justify-center relative overflow-hidden">
        {snap ? (
          <img src={snap} alt="" className="w-full h-full object-cover" />
        ) : cls === "critical" ? (
          <AlertTriangle size={28} className="text-rose-300" />
        ) : cls === "watch" ? (
          <EyeOff size={28} className="text-amber-300" />
        ) : (
          <Eye size={28} className="text-emerald-300" />
        )}
        <div className="absolute bottom-1.5 left-1.5 text-[9px] uppercase tracking-widest bg-black/40 text-white px-1.5 py-0.5 rounded" style={{ fontFamily: "ui-monospace, monospace" }}>
          attn {session.attention_score}
        </div>
        {snap && (
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1 bg-black/40 text-white px-1.5 py-0.5 rounded">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full opacity-70 animate-ping bg-emerald-400" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
            </span>
            <span className="text-[9px] uppercase tracking-widest" style={{ fontFamily: "ui-monospace, monospace" }}>live</span>
          </div>
        )}
      </div>

      <div className="mt-3 space-y-1 min-h-[36px]">
        {(session.recent_events || []).slice(0, 2).map((e, i) => (
          <div key={e.id || i} className="flex items-center gap-2 text-[11px]">
            <span className={`px-1.5 py-0.5 rounded uppercase tracking-widest text-[9px] border ${severityChip(e.severity)}`}>{e.severity?.[0]}</span>
            <span className="truncate text-emerald-900/80">{e.type?.replace(/_/g, " ")}</span>
          </div>
        ))}
      </div>
    </button>
  );
}

function EmptyState({ code }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-white/45 backdrop-blur-xl border border-white/70 p-16 text-center">
      <div className="absolute inset-0 pointer-events-none opacity-50"
           style={{ background: "radial-gradient(600px 200px at 50% 0%, rgba(167, 243, 208, 0.6), transparent 70%)" }} />
      <div className="relative">
        <div className="mx-auto mb-6 h-20 w-20 rounded-full bg-emerald-100/70 border border-emerald-200/70 flex items-center justify-center">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600" />
          </span>
        </div>
        <div className="text-xs uppercase tracking-[0.3em] text-emerald-800/60 mb-2">Waiting for students</div>
        <p className="text-emerald-900/80 text-lg">
          Share code{" "}
          <span className="inline-block mx-1 px-3 py-1 rounded-lg bg-white/70 border border-emerald-200/60 text-emerald-950 tracking-[0.25em] font-medium align-middle"
                style={{ fontFamily: "ui-monospace, monospace" }}>
            {code || "------"}
          </span>
          {" "}— the grid will bloom as they join.
        </p>
      </div>
    </div>
  );
}