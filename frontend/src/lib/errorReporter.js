// Client-side error reporter: batches console.warn/error and ships to backend.
import { api } from "@/lib/api";

const queue = [];
let timer = null;

function flush() {
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  // Fire-and-forget; if it fails we just drop the batch (we don't want a loop).
  batch.forEach((item) => {
    api.post("/client-errors", item).catch(() => {});
  });
}

export function reportClient(level, message, context = {}) {
  try {
    queue.push({
      level,
      message: typeof message === "string" ? message : JSON.stringify(message),
      context,
      ua: navigator.userAgent,
      url: window.location.href,
    });
    if (!timer) {
      timer = setTimeout(() => { timer = null; flush(); }, 2000);
    }
  } catch (err) {
    // The reporter itself must never throw; surface in console only.
    try { console.warn("[errorReporter] failed to enqueue:", err); } catch (_) { /* noop */ }
  }
}

// Patch console.warn / console.error so existing warns auto-report.
let installed = false;
export function installClientErrorReporter() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const origWarn = console.warn.bind(console);
  const origErr = console.error.bind(console);
  console.warn = (...args) => {
    origWarn(...args);
    reportClient("warn", args.map(String).join(" "));
  };
  console.error = (...args) => {
    origErr(...args);
    reportClient("error", args.map(String).join(" "));
  };
  window.addEventListener("error", (e) => {
    reportClient("error", e.message || "window error",
      { src: e.filename, line: e.lineno, col: e.colno });
  });
  window.addEventListener("unhandledrejection", (e) => {
    reportClient("error", String(e.reason || "unhandled rejection"));
  });
}
