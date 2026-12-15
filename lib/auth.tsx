import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { ApiError, endpoints, setAuthToken } from "@/lib/api";
import { readStoredToken, writeStoredToken } from "@/lib/session";
import type { AuthSession, DietFilter, User } from "@/lib/types";

type AuthValue = {
  user: User | null;
  ready: boolean;
  signIn: (email: string, password: string, remember: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  setRemember: (remember: boolean) => Promise<void>;
  updateUser: (patch: { name?: string; default_diet?: DietFilter }) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

async function applySession(session: AuthSession, remember: boolean) {
  setAuthToken(session.token);
  await writeStoredToken(remember ? session.token : null);
  return session.user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await readStoredToken();
      if (!stored) {
        if (active) setReady(true);
        return;
      }
      setAuthToken(stored);
      try {
        const me = await endpoints.me();
        if (active) setUser(me);
      } catch (error) {
        setAuthToken(null);
        await writeStoredToken(null);
        if (active && !(error instanceof ApiError)) setUser(null);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      async signIn(email, password, remember) {
        const session = await endpoints.login(email.trim(), password, remember);
        setUser(await applySession(session, remember));
      },
      async signOut() {
        try {
          await endpoints.logout();
        } catch {
          // Sunucu kapalı olsa da cihazdaki token silinir.
        }
        setAuthToken(null);
        await writeStoredToken(null);
        setUser(null);
      },
      async setRemember(remember) {
        const session = await endpoints.remember(remember);
        setUser(await applySession(session, remember));
      },
      async updateUser(patch) {
        setUser(await endpoints.updateMe(patch));
      },
    }),
    [ready, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth, AuthProvider dışında çağrılamaz");
  return value;
}
