import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { getMe, logout } from './api';
import BrandMark from './components/layout/BrandMark';
import Login from './pages/Login';
import Dashboards from './pages/Dashboards';
import Dashboard from './pages/Dashboard';
import Explorer from './pages/Explorer';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    getMe()
      .then((data) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    await logout();
    setUser(null);
  }

  if (checking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas ambient-wash">
        <BrandMark className="animate-fade-in" />
        <div className="h-1 w-28 overflow-hidden rounded-full bg-surface-raised">
          <div className="skeleton-sweep h-full w-full bg-accent/25" />
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <Login />}
        />
        <Route
          path="/"
          element={
            user ? (
              <Dashboards user={user} onSignOut={handleSignOut} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/d/:dashboardId"
          element={
            user ? (
              <Dashboard user={user} onSignOut={handleSignOut} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/d/:dashboardId/add"
          element={
            user ? (
              <Explorer user={user} onSignOut={handleSignOut} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
