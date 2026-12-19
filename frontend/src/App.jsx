import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useSearchParams,
} from 'react-router';
import { getMe, logout } from './api';
import { loginPath, ROUTES, sanitizeNextPath } from './lib/routes';
import BrandMark from './components/layout/BrandMark';
import Login from './pages/Login';
import Dashboards from './pages/Dashboards';
import Dashboard from './pages/Dashboard';
import Explorer from './pages/Explorer';
import NotFound from './pages/NotFound';

function RequireAuth({ user }) {
  const location = useLocation();
  if (!user) {
    return <Navigate to={loginPath(`${location.pathname}${location.search}`)} replace />;
  }
  return <Outlet />;
}

function LoginRoute({ user }) {
  const [searchParams] = useSearchParams();
  if (user) {
    const safeNext = sanitizeNextPath(searchParams.get('next')) || ROUTES.dashboards;
    return <Navigate to={safeNext} replace />;
  }
  return <Login />;
}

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
        <Route path={ROUTES.login} element={<LoginRoute user={user} />} />

        <Route element={<RequireAuth user={user} />}>
          <Route path={ROUTES.root} element={<Navigate to={ROUTES.dashboards} replace />} />
          <Route
            path={ROUTES.dashboards}
            element={<Dashboards user={user} onSignOut={handleSignOut} />}
          />
          <Route
            path={ROUTES.dashboard}
            element={<Dashboard user={user} onSignOut={handleSignOut} />}
          />
          <Route
            path={ROUTES.dashboardAdd}
            element={<Explorer user={user} onSignOut={handleSignOut} />}
          />
          <Route
            path={ROUTES.dashboardChartEdit}
            element={<Explorer user={user} onSignOut={handleSignOut} />}
          />
          <Route path="*" element={<NotFound user={user} onSignOut={handleSignOut} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
