import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [availableModels, setAvailableModels] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSession = async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.me();
      setUser(res.user);
      setAvailableModels(res.available_models || []);
    } catch {
      setToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    setToken(res.access_token);
    setUser(res.user);
    const meRes = await api.me();
    setAvailableModels(meRes.available_models || []);
    return res.user;
  };

  const register = async (fullName, email, password, role) => {
    const res = await api.register({ full_name: fullName, email, password, role });
    setToken(res.access_token);
    setUser(res.user);
    const meRes = await api.me();
    setAvailableModels(meRes.available_models || []);
    return res.user;
  };

  const updateSettings = async (payload) => {
    const res = await api.updateSettings(payload);
    setUser(res.user);
    return res;
  };

  const logout = () => {
    setToken('');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, availableModels, loading, login, register, updateSettings, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
