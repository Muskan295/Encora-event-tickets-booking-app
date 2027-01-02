import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  // Re-reads the user from the server (e.g. to see if an organizer application was approved)
  const refresh = () => api("/auth/me").then((u) => { setUser(u); return u; });

  // On page load, turn a saved token back into a user (or drop it if expired)
  useEffect(() => {
    if (!getToken()) return;
    refresh()
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const handleAuth = ({ token, user }) => {
    setToken(token);
    setUser(user);
    return user;
  };

  const login = (email, password) =>
    api("/auth/login", { method: "POST", body: { email, password } }).then(handleAuth);

  const register = (form) =>
    api("/auth/register", { method: "POST", body: form }).then(handleAuth);

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refresh, acceptAuth: handleAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
