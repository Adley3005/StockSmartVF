import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut as fbSignOut, User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase';
import { LoginScreen } from './LoginScreen';
import { LoadingScreen } from './LoadingScreen';

interface AuthContextValue {
  /** Usuario con sesión, o null en modo local (sin Firebase configurado). */
  user: User | null;
  /** true si los datos se guardan en la nube (hay Firebase y sesión). */
  cloud: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({ user: null, cloud: false, signOut: async () => {} });
export const useAuth = () => useContext(AuthContext);

/**
 * Puerta de entrada:
 * - Sin Firebase configurado → la app funciona solo con los datos del equipo.
 * - Con Firebase → pide iniciar sesión; la sesión se recuerda (también sin internet).
 */
export const AuthGate: React.FC<{ children: (uid: string | undefined, displayName?: string) => React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setChecking(false);
    });
  }, []);

  if (!isFirebaseConfigured || !auth) {
    return (
      <AuthContext.Provider value={{ user: null, cloud: false, signOut: async () => {} }}>
        {children(undefined)}
      </AuthContext.Provider>
    );
  }

  if (checking) return <LoadingScreen message="Abriendo StockSmart…" />;
  if (!user) return <LoginScreen />;

  return (
    <AuthContext.Provider value={{ user, cloud: true, signOut: () => fbSignOut(auth!) }}>
      {/* key: al cambiar de cuenta se arma todo de nuevo, sin mezclar datos */}
      <React.Fragment key={user.uid}>{children(user.uid, user.displayName ?? undefined)}</React.Fragment>
    </AuthContext.Provider>
  );
};
