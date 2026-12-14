import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { sovereign, supabase } from '@/api/sovereignClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings] = useState({ id: 'back-that-app-up', public_settings: {} });

  const checkUserAuth = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (!data?.session) {
        setUser(null); setIsAuthenticated(false);
      } else {
        const currentUser = await sovereign.auth.me();
        setUser(currentUser); setIsAuthenticated(true);
      }
      setAuthError(null);
    } catch (error) {
      console.error('User auth check failed:', error);
      setUser(null); setIsAuthenticated(false);
    } finally {
      setIsLoadingAuth(false); setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkUserAuth();
    const { data: sub } = supabase.auth.onAuthStateChange(() => { checkUserAuth(); });
    return () => sub?.subscription?.unsubscribe();
  }, [checkUserAuth]);

  const logout = (shouldRedirect = true) => {
    setUser(null); setIsAuthenticated(false);
    if (shouldRedirect) sovereign.auth.logout(window.location.href);
    else sovereign.auth.logout();
  };
  const navigateToLogin = () => sovereign.auth.redirectToLogin(window.location.href);

  return (
    <AuthContext.Provider value={{
      user, isAuthenticated, isLoadingAuth, isLoadingPublicSettings,
      authError, appPublicSettings, authChecked, logout, navigateToLogin,
      checkUserAuth, checkAppState: checkUserAuth,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
