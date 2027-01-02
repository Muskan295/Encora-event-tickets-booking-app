import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import Ticket from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

export default function ForgotPassword() {
  usePageTitle("Reset your password");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { msg } = await api("/auth/forgot-password", { method: "POST", body: { email } });
      setSent(msg);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page auth-page auth-page-single">
      <Ticket as="form" vertical className="auth-card" onSubmit={submit}
        stub={<p>Remembered it? <Link to="/login">Log in</Link></p>}>
        <h2>Forgot your password?</h2>
        <p className="muted small">Enter the email you signed up with and we'll send you a link to choose a new one.</p>
        {error && <div className="alert alert-error">{error}</div>}
        {sent ? (
          <div className="alert alert-success" role="status">
            {sent} The link works for 30 minutes. Check your spam folder if you don't see it.
          </div>
        ) : (
          <>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <button className="btn btn-dark btn-block" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </>
        )}
      </Ticket>
    </div>
  );
}
