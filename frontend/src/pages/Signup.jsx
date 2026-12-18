import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import PasswordField from "../components/PasswordField";
import { useAuth } from "../context/AuthContext";
import { authMessage } from "../lib/firebase";

export default function Signup() {
  const { signup } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    if (!form.name.trim()) return setError("Enter your name.");
    if (!form.email.trim()) return setError("Enter your email address.");
    if (form.password.length < 8) return setError("Use a password with at least 8 characters.");
    if (form.password !== form.confirm) return setError("Passwords do not match.");

    setError("");
    setBusy(true);
    try {
      // The route guard redirects to the app once Firebase reports the user.
      await signup(form.name, form.email, form.password);
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Record spending and see where your money goes."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="name">Name</label>
          <input
            id="name"
            className="input"
            type="text"
            value={form.name}
            onChange={(e) => set("name")(e.target.value)}
            autoComplete="name"
            autoFocus
          />
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            type="email"
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            autoComplete="email"
          />
        </div>

        <PasswordField
          id="password"
          label="Password"
          value={form.password}
          onChange={set("password")}
          autoComplete="new-password"
          hint="At least 8 characters."
        />

        <PasswordField
          id="confirm"
          label="Confirm password"
          value={form.confirm}
          onChange={set("confirm")}
          autoComplete="new-password"
        />

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Creating account" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}
