import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Role } from "@/lib/mock-data";

export interface Session {
  name: string;
  email: string;
  role: Role;
  /** Demo-only: shows the shape of an access/refresh token pair in the UI. */
  accessToken: string;
  refreshToken: string;
  issuedAt: number;
}

interface AuthValue {
  session: Session | null;
  ready: boolean;
  signIn: (email: string, role?: Role) => Session;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue>({
  session: null,
  ready: false,
  signIn: () => {
    throw new Error("AuthProvider missing");
  },
  signOut: () => {},
});

const STORAGE_KEY = "sentinel.session";

function fakeJwt(email: string, role: Role, ttlMinutes: number) {
  const enc = (o: unknown) =>
    typeof window === "undefined"
      ? "payload"
      : window.btoa(JSON.stringify(o)).replace(/=+$/, "");
  const header = enc({ alg: "HS256", typ: "JWT" });
  const body = enc({ sub: email, role, iat: Date.now(), exp: Date.now() + ttlMinutes * 60_000 });
  return `${header}.${body}.demo-signature`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setSession(JSON.parse(raw) as Session);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, []);

  const signIn = useCallback((email: string, role: Role = "admin") => {
    const next: Session = {
      name: email.split("@")[0]!.replace(/(^.)/, (c) => c.toUpperCase()),
      email,
      role,
      accessToken: fakeJwt(email, role, 15),
      refreshToken: fakeJwt(email, role, 60 * 24 * 7),
      issuedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
    return next;
  }, []);

  const signOut = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, ready, signIn, signOut }), [session, ready, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
