import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authLogin, authLogout, authMe, authRegister, demoLogin as apiDemoLogin } from '../services/alertsApi';

const AuthContext = createContext();

/**
 * Server-backed authentication. The role comes from the API (database), never
 * from what the browser selects. Officer accounts map to the existing
 * 'admin' view so the officer portal keeps working unchanged.
 *
 * `enterOffline` keeps the earlier frontend-only farmer entry for when the
 * backend cannot be reached. Such a session has no server identity, so it
 * cannot receive broadcast alerts and never grants officer access.
 */
export function toAppUser(u) {
  if (!u) return null;
  const base = { id: u.id, name: u.name, email: u.email, serverRole: u.role, isDemo: u.is_demo, offline: false };
  if (u.role === 'officer') {
    return { ...base, role: 'admin', designation: u.officer?.designation, jurisdiction: u.officer?.jurisdiction,
             verificationStatus: u.officer?.verification_status };
  }
  return { ...base, role: 'farmer', farm: u.farmer || null };
}

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [checking, setChecking] = useState(true);

  // Restore an existing server session (HttpOnly cookie) on load.
  useEffect(() => {
    let alive = true;
    authMe().then((r) => alive && setCurrentUser(toAppUser(r.user))).catch(() => {}).finally(() => alive && setChecking(false));
    return () => { alive = false; };
  }, []);

  const login = useCallback(async (email, password, expectedRole) => {
    const r = await authLogin(email, password);
    const user = toAppUser(r.user);
    if (expectedRole && expectedRole !== user.role) {
      await authLogout().catch(() => {});
      const err = new Error(user.role === 'admin'
        ? 'This is an officer account. Use the "Officer" tab to sign in.'
        : 'This is a farmer account. Officer access requires an officer account provisioned by an administrator.');
      err.code = 'ROLE_MISMATCH';
      throw err;
    }
    setCurrentUser(user);
    return user;
  }, []);

  const signup = useCallback(async ({ name, email, password, preferredLanguage }) => {
    const r = await authRegister({ name, email, password, preferred_language: preferredLanguage || 'en' });
    const user = toAppUser(r.user);
    setCurrentUser(user);
    return user;
  }, []);

  const demoLogin = useCallback(async (email) => {
    const user = toAppUser((await apiDemoLogin(email)).user);
    setCurrentUser(user);
    return user;
  }, []);

  const enterOffline = useCallback(() => {
    setCurrentUser({ id: null, name: 'Guest farmer (offline)', role: 'farmer', offline: true, farm: null });
  }, []);

  const refreshUser = useCallback(async () => {
    const r = await authMe();
    setCurrentUser(toAppUser(r.user));
  }, []);

  const logout = useCallback(async () => {
    const wasOffline = currentUser?.offline;
    setCurrentUser(null);  // clears all per-user UI state immediately (providers unmount)
    if (!wasOffline) await authLogout().catch(() => {});
  }, [currentUser]);

  return (
    <AuthContext.Provider value={{ currentUser, checking, login, signup, demoLogin, enterOffline, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
