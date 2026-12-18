import { useState } from "react";
import { LogOut } from "lucide-react";
import PageHeader from "../components/PageHeader";
import PasswordField from "../components/PasswordField";
import Modal from "../components/Modal";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { authMessage } from "../lib/firebase";

const WRONG_PASSWORD = ["auth/invalid-credential", "auth/wrong-password"];

function passwordError(err) {
  if (WRONG_PASSWORD.includes(err?.code)) return "Your current password is incorrect.";
  return err?.code ? authMessage(err) : err?.message || "Something went wrong. Try again.";
}

function ProfileCard() {
  const { user, updateName, resendVerification, verifyCooldown } = useAuth();
  const { notify } = useToast();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);

  async function onSave(e) {
    e.preventDefault();
    if (!name.trim()) return notify("Enter a name.", "error");
    setBusy(true);
    try {
      await updateName(name);
      notify("Name updated.");
    } catch (err) {
      notify(authMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    try {
      await resendVerification();
      notify("Verification email sent. Check your inbox and spam folder.");
    } catch (err) {
      notify(authMessage(err), "error");
    }
  }

  const since = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "";

  return (
    <section className="card">
      <h2 className="card-title">Profile</h2>
      <form onSubmit={onSave} className="form-narrow" noValidate>
        <div className="field">
          <label htmlFor="profile-name">Name</label>
          <input id="profile-name" className="input" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="profile-email">Email</label>
          <input id="profile-email" className="input" type="email" value={user.email} readOnly />
          <p className="hint">
            {user.emailVerified ? (
              "Verified."
            ) : (
              <>
                Not verified.{" "}
                <button type="button" className="link-btn" onClick={onResend} disabled={verifyCooldown > 0}>
                  {verifyCooldown > 0 ? `Resend in ${verifyCooldown}s` : "Resend verification email"}
                </button>
              </>
            )}
            {since && ` Member since ${since}.`}
          </p>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy || name.trim() === user.name}>
          {busy ? "Saving" : "Save name"}
        </button>
      </form>
    </section>
  );
}

function PasswordCard() {
  const { changePassword } = useAuth();
  const { notify } = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    if (!form.current) return setError("Enter your current password.");
    if (form.next.length < 8) return setError("Use a new password with at least 8 characters.");
    if (form.next !== form.confirm) return setError("New passwords do not match.");
    if (form.next === form.current) return setError("Choose a password different from the current one.");

    setError("");
    setBusy(true);
    try {
      await changePassword(form.current, form.next);
      setForm({ current: "", next: "", confirm: "" });
      notify("Password changed.");
    } catch (err) {
      setError(passwordError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">Change password</h2>
      <form onSubmit={onSubmit} className="form-narrow" noValidate>
        <PasswordField id="pw-current" label="Current password" value={form.current} onChange={set("current")} autoComplete="current-password" />
        <PasswordField id="pw-new" label="New password" value={form.next} onChange={set("next")} autoComplete="new-password" hint="At least 8 characters." />
        <PasswordField id="pw-confirm" label="Confirm new password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Updating" : "Update password"}
        </button>
      </form>
    </section>
  );
}

function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function close() {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError("");
  }

  async function onDelete(e) {
    e.preventDefault();
    if (!password) return setError("Enter your password to confirm.");
    setError("");
    setBusy(true);
    try {
      await deleteAccount(password);
      notify("Your account has been deleted.");
    } catch (err) {
      setError(passwordError(err));
      setBusy(false);
    }
  }

  return (
    <section className="card card-danger">
      <h2 className="card-title">Delete account</h2>
      <p className="muted">Permanently removes your account and every expense you have recorded. This cannot be undone.</p>
      <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
        Delete account
      </button>

      {open && (
        <Modal title="Delete account" size="sm" onClose={close}>
          <form onSubmit={onDelete} noValidate>
            <div className="dialog-body">
              <p className="dialog-text">Enter your password to permanently delete your account and all of your expenses.</p>
              <PasswordField id="delete-password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" autoFocus />
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
            </div>
            <div className="dialog-footer">
              <span className="spacer" />
              <button type="button" className="btn" onClick={close} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={busy}>
                {busy ? "Deleting" : "Delete account"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

export default function Account() {
  const { logout } = useAuth();

  return (
    <>
      <PageHeader
        title="Account"
        subtitle="Manage your profile and security."
        action={
          <button type="button" className="btn" onClick={logout}>
            <LogOut size={18} aria-hidden="true" />
            Sign out
          </button>
        }
      />
      <div className="stack">
        <ProfileCard />
        <PasswordCard />
        <DeleteAccount />
      </div>
    </>
  );
}
