import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { refreshSession, startSession, clearSession, logoutSession, sessionGeneration } from '../api/axios';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const started = sessionGeneration();
    try {
      if (!localStorage.getItem('token')) await refreshSession();
      if (sessionGeneration() !== started) return;
      const res = await api.get('/api/auth/me');
      if (sessionGeneration() === started) setUser(res.data);
    } catch (err) {
      if (sessionGeneration() === started) {
        if (err.response?.status === 401 || err.code === 'ERR_NETWORK') clearSession();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = (userData, token) => {
    startSession(token);
    setUser(userData);
  };

  const logout = async () => {
    try {
      await logoutSession();
    } catch (err) {
      console.warn('Unable to confirm server-side logout:', err.message);
      window.alert('Signed out locally. Server session revocation could not be confirmed.');
    } finally {
      setUser(null);
      window.location.href = '/login';
    }
  };

  const toggleBookmark = async (hospitalId) => {
    try {
      const res = await api.post(`/api/user/saved/${hospitalId}`);
      setUser((prev) => ({
        ...prev,
        savedHospitals: res.data.savedHospitals,
      }));
      return res.data.saved;
    } catch (err) {
      console.error('Failed to toggle bookmark', err);
      return null;
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, login, logout, loading, fetchMe, toggleBookmark }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};
