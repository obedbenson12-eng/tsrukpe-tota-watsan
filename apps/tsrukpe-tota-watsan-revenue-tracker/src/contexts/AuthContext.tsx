import { createContext, useContext, useState, ReactNode } from 'react';

const WORKER_URL =
  'https://watsan-backend.obedbenson12.workers.dev';

const SESSION_KEY = 'watsan_auth';
const SESSION_USER_KEY = 'watsan_user';
const SESSION_TOKEN_KEY = 'watsan_token';

type LoginResult = {
  success: boolean;
  expired?: boolean;
  error?: string;
};

type AuthContextType = {
  isAuthenticated: boolean;
  isExpired: boolean;
  expiredUsername: string;
  daysUntilExpiry: number | null;
  login: (username: string, password: string) => Promise<LoginResult>;
  logout: () => void;
  clearExpired: () => void;
};

function getValidToken(): string | null {
  try {
    const token = sessionStorage.getItem(SESSION_TOKEN_KEY);

    if (!token) return null;

    const payloadPart = token.split('.')[0];

    const base64 = payloadPart
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const payload = JSON.parse(
      atob(base64)
    );

    if (!payload.exp || payload.exp * 1000 <= Date.now()) {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_USER_KEY);
      return null;
    }

    return token;
  } catch {
    return null;
  }
}

// Use this when making authenticated Worker requests.
export function getWatsanSessionToken(): string | null {
  return getValidToken();
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isExpired: false,
  expiredUsername: '',
  daysUntilExpiry: null,
  login: async () => ({ success: false }),
  logout: () => {},
  clearExpired: () => {},
});

export function AuthProvider({
  children
}: {
  children: ReactNode;
}) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return getValidToken() !== null;
  });

  const [isExpired, setIsExpired] = useState(false);
  const [expiredUsername, setExpiredUsername] = useState('');
  const [daysUntilExpiry, setDaysUntilExpiry] =
    useState<number | null>(null);

  const login = async (
    username: string,
    password: string
  ): Promise<LoginResult> => {
    try {
      const response = await fetch(
        `${WORKER_URL}/staff-login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            username,
            password
          })
        }
      );

      const res = await response.json();

      if (res.expired) {
        setIsExpired(true);
        setExpiredUsername(username);

        return {
          success: false,
          expired: true,
          error: res.error
        };
      }

      if (!response.ok || !res.success || !res.token) {
        return {
          success: false,
          error: res.error || 'Login failed. Please try again.'
        };
      }

      // Save signed session token
      sessionStorage.setItem(SESSION_TOKEN_KEY, res.token);
      sessionStorage.setItem(SESSION_KEY, 'true');
      sessionStorage.setItem(SESSION_USER_KEY, username);

      setIsAuthenticated(true);
      setIsExpired(false);
      setExpiredUsername('');
      setDaysUntilExpiry(res.daysUntilExpiry ?? null);

      return { success: true };

    } catch {
      return {
        success: false,
        error: 'Network error. Please try again.'
      };
    }
  };

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
    sessionStorage.removeItem(SESSION_TOKEN_KEY);

    setIsAuthenticated(false);
    setDaysUntilExpiry(null);
  };

  const clearExpired = () => {
    setIsExpired(false);
    setExpiredUsername('');
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isExpired,
        expiredUsername,
        daysUntilExpiry,
        login,
        logout,
        clearExpired
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
          }
