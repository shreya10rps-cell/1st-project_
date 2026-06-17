import axios from "axios";

// Pick a backend base URL. Priority:
// 1. Runtime override: window.__BACKEND_URL__ (set via index.html or a test)
// 2. URL query param ?api=<host> (saved to localStorage for the session)
// 3. localStorage 'pl_api_override' (sticky test override)
// 4. process.env.REACT_APP_BACKEND_URL — ONLY if it matches the current
//    origin (same-host). When the app is loaded from a different preview
//    alias than the one in the env var, calling that env var cross-origin
//    causes CORS/CDN cache issues, so we fall back to same-origin /api.
// 5. Empty -> calls relative /api on the same origin
function pickBackend() {
  if (typeof window === "undefined") return process.env.REACT_APP_BACKEND_URL || "";
  if (window.__BACKEND_URL__) return window.__BACKEND_URL__;
  try {
    const sp = new URLSearchParams(window.location.search);
    const q = sp.get("api");
    if (q) { localStorage.setItem("pl_api_override", q); return q; }
    const stored = localStorage.getItem("pl_api_override");
    if (stored) return stored;
  } catch (err) { /* ignore */ }
  const envUrl = process.env.REACT_APP_BACKEND_URL || "";
  if (envUrl) {
    try {
      const envOrigin = new URL(envUrl).origin;
      if (envOrigin === window.location.origin) return envUrl;
      // Different host — prefer same-origin to avoid CORS / stale-CDN issues.
      return window.location.origin;
    } catch { /* fallthrough */ }
  }
  return envUrl;
}

const BACKEND_URL = pickBackend();
export const API = `${BACKEND_URL}/api`;

const TOKEN_KEY = "pl_access_token";

export const tokenStore = {
  get: () => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (t) => {
    try { if (t) localStorage.setItem(TOKEN_KEY, t); } catch {}
  },
  clear: () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch {}
  },
};

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Attach bearer token on every request as a fallback to cookies
api.interceptors.request.use((config) => {
  const t = tokenStore.get();
  if (t) {
    config.headers = config.headers || {};
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${t}`;
    }
  }
  return config;
});

export function formatApiError(e) {
  const detail = e?.response?.data?.detail;
  if (detail == null) return e?.message || "Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((x) => (x?.msg ? x.msg : JSON.stringify(x))).join(" ");
  if (detail?.msg) return detail.msg;
  return String(detail);
}
