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
import type { ReminderChoice } from "../../shared/lib/reminder";
import { forgetAccount } from "./localData";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  setReminder: (reminder: ReminderChoice) => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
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

  const setReminder = useCallback(async (reminder: ReminderChoice) => {
    setUser(await authApi.updateProfile({ reminder }));
  }, []);

  const userId = user?.id;
  const deleteAccount = useCallback(
    async (password: string) => {
      await authApi.deleteAccount({ password });
      if (userId) forgetAccount(userId);
      setUser(null);
    },
    [userId],
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateName, setReminder, deleteAccount }}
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
