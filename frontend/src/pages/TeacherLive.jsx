import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { api, formatApiError, API } from "@/lib/api";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { TID } from "@/constants/testIds";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, AlertTriangle, Eye, EyeOff, Wifi, WifiOff, FileArchive } from "lucide-react";
import { toast } from "sonner";

const FALLBACK_POLL_MS = 8000;

function statusClass(score, lastStatus) {
  if (lastStatus === "high" || score < 50) return "status-critical";
  if (lastStatus === "medium" || score < 80) return "status-warning";
  return "status-ok";
}

function severityClass(s) {
  return s === "high" ? "sev-high" : s === "medium" ? "sev-medium" : "sev-low";
}

export default function TeacherLive() {
  const { examId } = useParams();
  const [exam, setExam] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [wsLive, setWsLive] = useState(false);
  const wsRef = useRef(null);
  const pollRef = useRef(null);

  const refresh = async () => {
    try {
      const { data } = await api.get(`/exams/${examId}/live`);
      setSessions(data.sessions || []);
    } catch (err) {
      // Don't spam the user on every polling failure; log for diagnostics only.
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

    // WebSocket
    const wsUrl = API.replace(/^http/, "ws") + `/ws/exams/${examId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    ws.onopen = () => setWsLive(true);
    ws.onclose = (ev) => {
      setWsLive(false);
      if (ev && ev.code && ev.code !== 1000 && ev.code !== 1001) {
        console.warn(`[TeacherLive] WebSocket closed (code ${ev.code}). Falling back to polling.`);
      }
    };
    ws.onerror = (err) => {
      setWsLive(false);
      console.warn("[TeacherLive] WebSocket error:", err);
    };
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
          // Fallback to a refresh to get the new status
          refresh();
        }
      } catch (err) {
        console.warn("[TeacherLive] bad WS payload:", err);
      }
    };

    // Slow polling as fallback for sessions that joined while WS was down
    pollRef.current = setInterval(refresh, FALLBACK_POLL_MS);
    return () => {
      try { ws.close(); } catch (err) { console.warn("[TeacherLive] WS close failed:", err); }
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

  const counts = sessions.reduce((acc, s) => {
    const cls = statusClass(s.attention_score, s.last_status);
    if (cls === "status-critical") acc.critical += 1;
    else if (cls === "status-warning") acc.warn += 1;
    else acc.ok += 1;
    return acc;
  }, { ok: 0, warn: 0, critical: 0 });

  return (
    <>
      <Header />
      {sessions.length > 0 && (() => {
        const allEvents = sessions.flatMap((s) =>
          (s.recent_events || []).map((e) => ({ ...e, _student: s.student_name }))
        ).filter((e) => e.severity !== "low").slice(0, 30);
        if (allEvents.length === 0) return null;
        const doubled = [...allEvents, ...allEvents];
        return (
          <div data-testid="alert-ticker"
            className="border-b border-[var(--border-1)] bg-[var(--bg-dark)] text-white ticker-bar">
            <div className="ticker-track py-2 px-4 text-xs">
              {doubled.map((e, i) => (
                <span key={`${e.id || i}-${i}`} className="inline-flex items-center gap-2">
                  <span className={`px-1.5 py-0.5 mono uppercase tracking-widest text-[10px] ${
                    e.severity === "high" ? "sev-high" : "sev-medium"}`}>{e.severity}</span>
                  <span className="opacity-90">{e._student}</span>
                  <span className="opacity-70">·</span>
                  <span>{e.type.replace(/_/g, " ")}</span>
                  <span className="mono opacity-50">{(e.ts || "").slice(11, 19)}</span>
                  <span className="opacity-30 mx-3">/</span>
                </span>
              ))}
            </div>
          </div>
        );
      })()}
      <main className="max-w-7xl mx-auto p-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] mb-2 flex items-center gap-2">
              Live monitor
              {wsLive ? <span className="flex items-center gap-1 text-[var(--c-success)]"><Wifi size={12}/> ws</span>
                      : <span className="flex items-center gap-1 text-[var(--c-warning)]"><WifiOff size={12}/> polling</span>}
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{exam?.title || "…"}</h1>
            <div className="mt-2 flex items-center gap-3 text-sm text-[var(--text-secondary)]">
              <span className="mono">Code: <span className="text-[var(--text-primary)] font-semibold tracking-widest">{exam?.code}</span></span>
              <span>·</span><span>{exam?.duration_minutes} min</span>
              <span>·</span><span className="flex items-center gap-1"><div className="rec-dot" /> live</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-3 gap-2">
              <Stat label="OK" value={counts.ok} color="var(--c-success)" />
              <Stat label="Watch" value={counts.warn} color="var(--c-warning)" />
              <Stat label="Critical" value={counts.critical} color="var(--c-error)" />
            </div>
            <Button onClick={downloadBulk} variant="outline" disabled={sessions.length === 0}
              data-testid="bulk-report-btn"
              className="rounded-none border-[var(--border-1)] hover:bg-[var(--bg-dark)] hover:text-white h-[60px]">
              <FileArchive size={16} className="mr-2" /> Bulk PDF
            </Button>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="border border-dashed border-[var(--border-1)] p-12 text-center bg-white">
            <div className="mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">No active sessions</div>
            <div className="mt-2">Share code <span className="mono font-semibold tracking-widest">{exam?.code}</span> with students to join.</div>
          </div>
        ) : (
          <div data-testid={TID.liveGrid} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 stagger">
            {sessions.map((s) => {
              const cls = statusClass(s.attention_score, s.last_status);
              const snap = s.last_snapshot_b64;
              return (
                <button key={s.id} data-testid={TID.liveCard} onClick={() => openDetail(s)}
                  className={`text-left bg-slate-900 text-white border-2 ${cls} p-3 fade-in lift transition-opacity`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-sm font-semibold truncate">{s.student_name}</div>
                    <span className="mono text-[10px] tracking-widest uppercase">{s.status}</span>
                  </div>
                  <div className="aspect-video bg-slate-800 border border-slate-700 flex items-center justify-center relative overflow-hidden scan-overlay">
                    {snap ? (
                      <img src={snap} alt="" className="w-full h-full object-cover" />
                    ) : cls === "status-critical" ?
                      <AlertTriangle size={28} className="text-[var(--c-error)]" /> :
                      cls === "status-warning" ?
                      <EyeOff size={28} className="text-[var(--c-warning)]" /> :
                      <Eye size={28} className="text-[var(--c-success)]" />
                    }
                    <div className="absolute bottom-1 left-1 mono text-[9px] uppercase tracking-widest opacity-80 bg-black/50 px-1">
                      attn {s.attention_score}
                    </div>
                    {snap && (
                      <div className="absolute top-1 right-1 flex items-center gap-1 bg-black/50 px-1">
                        <div className="rec-dot" />
                        <span className="mono text-[9px] uppercase tracking-widest">live</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-2 space-y-1 min-h-[32px]">
                    {(s.recent_events || []).slice(0, 2).map((e, i) => (
                      <div key={e.id || i} className="flex items-center gap-1 text-[10px]">
                        <span className={`px-1 py-0.5 mono uppercase tracking-widest ${severityClass(e.severity)}`}>{e.severity[0]}</span>
                        <span className="truncate opacity-80">{e.type.replace(/_/g, " ")}</span>
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      <Dialog open={!!selected} onOpenChange={(o)=>{ if(!o){setSelected(null); setEvents([]);} }}>
        <DialogContent className="rounded-none max-w-3xl border-[var(--border-1)] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl tracking-tight">
              {selected?.student_name} <span className="mono text-xs text-[var(--text-secondary)] ml-2">{selected?.student_email}</span>
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div>
              <div className="grid grid-cols-3 gap-2 mb-4">
                <Stat label="Attention" value={selected.attention_score} color="var(--bg-dark)" />
                <Stat label="Severity" value={selected.severity_total} color="var(--c-warning)" />
                <Stat label="Status" value={selected.status} color="var(--c-info)" small />
              </div>
              <div className="flex items-center justify-between mb-2">
                <div className="mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">Event timeline</div>
                <Button data-testid={TID.downloadReport} onClick={() => downloadReport(selected.id)}
                  variant="outline" size="sm" className="rounded-none border-[var(--border-1)]">
                  <Download size={14} className="mr-1" /> PDF report
                </Button>
              </div>
              <div data-testid={TID.liveTimeline} className="border border-[var(--border-1)]">
                {events.length === 0 ? (
                  <div className="p-4 text-sm text-[var(--text-secondary)]">No events yet.</div>
                ) : events.map((e) => (
                  <div key={e.id} className="flex items-start gap-3 px-3 py-2 border-b border-[var(--border-1)] last:border-b-0">
                    <span className={`px-2 py-0.5 mono text-[10px] uppercase tracking-widest ${severityClass(e.severity)}`}>{e.severity}</span>
                    <div className="flex-1">
                      <div className="text-sm font-medium">{e.type.replace(/_/g, " ")}</div>
                      <div className="mono text-[10px] text-[var(--text-secondary)]">{e.ts.replace("T", " ").slice(0,19)}</div>
                      {e.details && Object.keys(e.details).length > 0 && (
                        <div className="mono text-[10px] text-[var(--text-muted)] mt-1">{JSON.stringify(e.details)}</div>
                      )}
                    </div>
                    {e.snapshot_b64 && (
                      <img src={e.snapshot_b64} alt="evidence" className="w-24 border border-[var(--border-1)]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Stat({ label, value, color, small }) {
  return (
    <div className="border border-[var(--border-1)] bg-white px-3 py-2">
      <div className="mono text-[9px] uppercase tracking-widest text-[var(--text-secondary)]">{label}</div>
      <div className={`${small ? "text-base" : "text-xl"} font-bold tracking-tight mt-0.5`} style={{ color }}>{value}</div>
    </div>
  );
}
