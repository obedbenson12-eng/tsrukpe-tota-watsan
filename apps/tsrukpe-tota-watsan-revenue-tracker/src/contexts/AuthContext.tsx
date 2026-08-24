import { createContext, useContext, useState, ReactNode } from 'react';
import { trackLoginEvent } from '../hooks/useVisitorTracking';
import { staffLogin } from 'zitejs/api';

const SESSION_KEY = 'watsan_auth';
const SESSION_USER_KEY = 'watsan_user';

type AuthContextType = {
  isAuthenticated: boolean;
  isExpired: boolean;
  expiredUsername: string;
  daysUntilExpiry: number | null;
  login: (username: string, password: string) => Promise<{ success: boolean; expired?: boolean; error?: string }>;
  logout: () => void;
  clearExpired: () => void;
};

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isExpired: false,
  expiredUsername: '',
  daysUntilExpiry: null,
  login: async () => ({ success: false }),
  logout: () => {},
  clearExpired: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem(SESSION_KEY) === 'true';
  });
  const [isExpired, setIsExpired] = useState(false);
  const [expiredUsername, setExpiredUsername] = useState('');
  const [daysUntilExpiry, setDaysUntilExpiry] = useState<number | null>(null);

  const login = async (username: string, password: string): Promise<{ success: boolean; expired?: boolean; error?: string }> => {
    try {
      const res = await staffLogin({ username, password });

      if (res.expired) {
        setIsExpired(true);
        setExpiredUsername(username);
        return { success: false, expired: true, error: res.error };
      }

      if (!res.success) {
        return { success: false, error: res.error };
      }

      // Successful login
      sessionStorage.setItem(SESSION_KEY, 'true');
      sessionStorage.setItem(SESSION_USER_KEY, username);
      setIsAuthenticated(true);
      setDaysUntilExpiry(res.daysUntilExpiry ?? null);

      // Fire login tracking (non-blocking)
      trackLoginEvent(username).catch(() => {});

      return { success: true };
    } catch {
      return { success: false, error: 'Network error. Please try again.' };
    }
  };

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
    setIsAuthenticated(false);
    setDaysUntilExpiry(null);
  };

  const clearExpired = () => {
    setIsExpired(false);
    setExpiredUsername('');
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isExpired, expiredUsername, daysUntilExpiry, login, logout, clearExpired }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
