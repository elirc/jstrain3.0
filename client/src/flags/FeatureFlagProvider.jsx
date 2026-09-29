import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const FlagContext = createContext(null);

export function FeatureFlagProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [flags, setFlags] = useState({});
  const [loading, setLoading] = useState(true);

  const fetchFlags = useCallback(async () => {
    try {
      const data = await api.get('/flags/evaluate');
      setFlags(data);
    } catch {
      setFlags({});
    } finally {
      setLoading(false);
    }
  }, []);

  // Re-fetch flags when user changes
  useEffect(() => {
    if (!authLoading) {
      fetchFlags();
    }
  }, [user, authLoading, fetchFlags]);

  function getFlag(key) {
    const flag = flags[key];
    return flag ? flag.enabled : false;
  }

  function getFlagDetail(key) {
    return flags[key] || { enabled: false, reason: 'not_loaded' };
  }

  return (
    <FlagContext.Provider value={{ flags, loading, getFlag, getFlagDetail, refreshFlags: fetchFlags }}>
      {children}
    </FlagContext.Provider>
  );
}

export function useFlags() {
  const ctx = useContext(FlagContext);
  if (!ctx) throw new Error('useFlags must be used within FeatureFlagProvider');
  return ctx;
}
