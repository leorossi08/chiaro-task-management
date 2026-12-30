import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import * as authApi from "./api";
import type { User } from "./api";
import { forgetAccount } from "./localData";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  /** Rejects with `mfa_required` and a challenge when a code is also needed. */
  login: (email: string, password: string) => Promise<void>;
  verifyLogin: (challenge: string, code: string, trustBrowser: boolean) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  setReminders: (reminders: number[]) => Promise<void>;
  deleteAccount: (password: string, code?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authApi
      .getMe()
      .then((current) => {
        if (active) setUser(current);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const logged = await authApi.login({ email, password });
    setUser(logged);
  }, []);

  const verifyLogin = useCallback(
    async (challenge: string, code: string, trustBrowser: boolean) => {
      setUser(await authApi.verifyLogin({ challenge, code, trust_browser: trustBrowser }));
    },
    [],
  );

  const register = useCallback(async (name: string, email: string, password: string) => {
    const created = await authApi.register({ name, email, password });
    setUser(created);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const updateName = useCallback(async (name: string) => {
    const updated = await authApi.updateProfile({ name });
    setUser(updated);
  }, []);

  const setReminders = useCallback(async (reminders: number[]) => {
    setUser(await authApi.updateProfile({ reminders }));
  }, []);

  const userId = user?.id;
  const deleteAccount = useCallback(
    async (password: string, code?: string) => {
      await authApi.deleteAccount({ password, code });
      if (userId) forgetAccount(userId);
      setUser(null);
    },
    [userId],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        verifyLogin,
        register,
        logout,
        updateName,
        setReminders,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
