import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  api,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  onAuthFailure,
  setTokens,
} from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingModerationCount, setPendingModerationCount] = useState(0);
  const hydratedRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { showError } = useToast();

  const refreshModerationCount = useCallback(async (isStaffOverride) => {
    const isStaff =
      isStaffOverride !== undefined ? isStaffOverride : Boolean(user?.is_staff);
    if (!isStaff) {
      setPendingModerationCount(0);
      return;
    }
    try {
      const data = await api.get('/receitas/', {
        params: { status: 'em_analise' },
      });
      setPendingModerationCount(Number(data?.count || 0));
    } catch {
      // mantém contador anterior em falha silenciosa
    }
  }, [user?.is_staff]);

  const loadCurrentUser = useCallback(async () => {
    const hasToken = Boolean(getAccessToken() || getRefreshToken());
    if (!hasToken) {
      setUser(null);
      setPendingModerationCount(0);
      setLoading(false);
      return null;
    }

    try {
      const me = await api.get('/auth/eu/');
      setUser(me);
      if (me?.is_staff) {
        refreshModerationCount(true);
      } else {
        setPendingModerationCount(0);
      }
      return me;
    } catch {
      clearTokens();
      setUser(null);
      setPendingModerationCount(0);
      return null;
    } finally {
      hydratedRef.current = true;
      setLoading(false);
    }
  }, [refreshModerationCount]);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  useEffect(() => {
    return onAuthFailure(() => {
      setUser(null);
      setPendingModerationCount(0);
      if (
        hydratedRef.current &&
        location.pathname !== '/entrar' &&
        location.pathname !== '/cadastro'
      ) {
        showError('Sua sessão expirou. Faça login novamente.');
        navigate('/entrar', { replace: true, state: { from: location } });
      }
    });
  }, [location, navigate, showError]);

  const login = useCallback(
    async ({ email, password }) => {
      const tokens = await api.post(
        '/auth/login/',
        { username: email.trim(), password },
        { auth: false, retryOn401: false },
      );
      setTokens(tokens);
      const me = await api.get('/auth/eu/');
      setUser(me);
      if (me?.is_staff) {
        refreshModerationCount(true);
      } else {
        setPendingModerationCount(0);
      }
      return me;
    },
    [refreshModerationCount],
  );

  const register = useCallback(
    async ({ nome, email, senha }) => {
      await api.post(
        '/auth/cadastro/',
        { nome: nome.trim(), email: email.trim(), senha },
        { auth: false, retryOn401: false },
      );
      return login({ email, password: senha });
    },
    [login],
  );

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    setPendingModerationCount(0);
  }, []);

  const updateUserState = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: Boolean(user?.is_staff),
      pendingModerationCount,
      login,
      register,
      logout,
      refreshUser: loadCurrentUser,
      updateUserState,
      refreshModerationCount,
      setPendingModerationCount,
    }),
    [
      user,
      loading,
      pendingModerationCount,
      login,
      register,
      logout,
      loadCurrentUser,
      updateUserState,
      refreshModerationCount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
