import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ExpensesProvider } from "./context/ExpensesContext";
import { ToastProvider } from "./components/Toast";
import Layout from "./components/Layout";
import { isFirebaseConfigured } from "./lib/firebase";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import Expenses from "./pages/Expenses";
import Analytics from "./pages/Analytics";
import Account from "./pages/Account";

function FullPageLoader() {
  return (
    <div className="boot" role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

function RequireAuth() {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  return (
    <ExpensesProvider key={user.uid}>
      <Layout />
    </ExpensesProvider>
  );
}

function PublicOnly() {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <FullPageLoader />;
  if (user) return <Navigate to={location.state?.from?.pathname || "/"} replace />;

  return <Outlet />;
}

function ConfigError() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Firebase is not configured</h1>
        <p className="auth-subtitle">
          Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID in the
          frontend environment, then rebuild or restart the app.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  if (!isFirebaseConfigured) return <ConfigError />;

  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<PublicOnly />}>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route index element={<Dashboard />} />
              <Route path="/expenses" element={<Expenses />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/account" element={<Account />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
