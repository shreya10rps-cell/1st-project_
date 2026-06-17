import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, formatApiError, tokenStore } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // null = checking, false = unauth, object = authed
  const [user, setUser] = useState(null);

  useEffect(() => {
    (async () => {
      // If we have neither a token nor any cookie state, skip the call
      try {
        const { data } = await api.get("/auth/me");
        setUser(data);
      } catch (err) {
        if (err?.response && err.response.status !== 401) {
          console.error("[AuthContext] /auth/me failed:", err);
        }
        // Token is stale; remove it
        tokenStore.clear();
        setUser(false);
      }
    })();
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    if (data?.access_token) tokenStore.set(data.access_token);
    setUser(data);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    if (data?.access_token) tokenStore.set(data.access_token);
    setUser(data);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post("/auth/logout"); } catch (err) { console.warn("[AuthContext] logout failed:", err); }
    tokenStore.clear();
    setUser(false);
  }, []);

  const value = useMemo(
    () => ({ user, setUser, login, register, logout, formatApiError }),
    [user, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
