import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { ChartColumn, House, LogOut, Plus, UserRound, Wallet } from "lucide-react";
import Brand from "./Brand";
import ExpenseModal from "./ExpenseModal";
import VoiceAssistant from "./VoiceAssistant";
import { useAuth } from "../context/AuthContext";
import { useExpenses } from "../context/ExpensesContext";
import { useToast } from "./Toast";
import { authMessage } from "../lib/firebase";

const NAV = [
  { to: "/", label: "Home", icon: House, end: true },
  { to: "/expenses", label: "Expenses", icon: Wallet },
  { to: "/analytics", label: "Analytics", icon: ChartColumn },
  { to: "/account", label: "Account", icon: UserRound },
];

const dismissKey = (uid) => `verifyBannerDismissed:${uid}`;

function wasDismissed(uid) {
  try {
    return localStorage.getItem(dismissKey(uid)) === "1";
  } catch {
    return false;
  }
}

function VerifyBanner() {
  const { user, resendVerification, refreshUser, syncVerification, verifyCooldown } = useAuth();
  const { reload } = useExpenses();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(() => wasDismissed(user.uid));

  // Pick up verification done in another tab or on another device without a manual click.
  useEffect(() => {
    if (user.emailVerified) return undefined;

    async function check() {
      try {
        if (await syncVerification()) {
          notify("Email verified.");
          reload();
        }
      } catch {
        // A network hiccup is fine; the next check tries again.
      }
    }
    function onVisible() {
      if (document.visibilityState === "visible") check();
    }

    const timer = setInterval(check, 10000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user.emailVerified, syncVerification, notify, reload]);

  if (user.emailVerified || hidden) return null;

  function dismiss() {
    try {
      localStorage.setItem(dismissKey(user.uid), "1");
    } catch {
      // Dismissal then lasts until the page reloads.
    }
    setHidden(true);
  }

  async function resend() {
    setBusy(true);
    try {
      await resendVerification();
      notify("Verification email sent. Check your inbox and spam folder.");
    } catch (err) {
      notify(authMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    setBusy(true);
    try {
      const next = await refreshUser();
      if (next.emailVerified) {
        notify("Email verified.");
        reload();
      } else {
        notify("Your email is not verified yet. Open the link in the email first.", "error");
      }
    } catch (err) {
      notify(authMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="banner" role="status">
      <p className="banner-text">
        Verify <strong>{user.email}</strong> to secure your account. Check your spam folder if the email has not arrived.
      </p>
      <div className="banner-actions">
        <button type="button" className="btn btn-sm" onClick={resend} disabled={busy || verifyCooldown > 0}>
          {verifyCooldown > 0 ? `Resend in ${verifyCooldown}s` : "Resend email"}
        </button>
        <button type="button" className="btn btn-sm" onClick={check} disabled={busy}>
          I have verified
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={dismiss}>
          Dismiss
        </button>
      </div>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { openEditor } = useExpenses();
  const { pathname } = useLocation();
  const initial = (user.name || user.email || "?").charAt(0).toUpperCase();
  const title = (NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to))) || NAV[0]).label;

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar">
        <Brand />
        <button type="button" className="btn btn-accent btn-block sidebar-add" onClick={() => openEditor()}>
          <Plus size={18} aria-hidden="true" />
          Add expense
        </button>
        <nav className="sidebar-nav" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link">
              <Icon size={19} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">
            {initial}
          </span>
          <div className="sidebar-user-text">
            <span className="sidebar-user-name">{user.name || "Account"}</span>
            <span className="sidebar-user-email">{user.email}</span>
          </div>
          <button type="button" className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out">
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <NavLink to="/account" className="avatar avatar-link" aria-label="Account">
            {initial}
          </NavLink>
          <span className="topbar-title">{title}</span>
          <span className="topbar-spacer" aria-hidden="true" />
        </header>
        <VerifyBanner />
        <main id="main" className="content">
          <Outlet />
        </main>
      </div>

      <nav className="tabbar" aria-label="Main">
        {NAV.slice(0, 2).map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="tab">
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button type="button" className="tab-add" onClick={() => openEditor()} aria-label="Add expense">
          <Plus size={26} aria-hidden="true" />
        </button>
        {NAV.slice(2).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className="tab">
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <ExpenseModal />
      <VoiceAssistant />
    </div>
  );
}
