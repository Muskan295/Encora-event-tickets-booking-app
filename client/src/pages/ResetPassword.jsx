import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import Ticket from "../components/Ticket.jsx";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { acceptAuth } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) return setError("Password must be at least 6 characters");
    if (password !== again) return setError("The two passwords don't match");
    setBusy(true);
    try {
      const data = await api("/auth/reset-password", { method: "POST", body: { token, password } });
      acceptAuth(data);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="page auth-page auth-page-single">
      <Ticket as="form" vertical className="auth-card" onSubmit={submit}
        stub={<p>Link not working? <Link to="/forgot-password">Get a new one</Link></p>}>
        <h2>Choose a new password</h2>
        <p className="muted small">You'll be logged out on every other device.</p>
        {!token && <div className="alert alert-error">This link is missing its code. Please open the link from the email again.</div>}
        {error && <div className="alert alert-error">{error}</div>}
        <label>
          New password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            required minLength={6} autoComplete="new-password" />
        </label>
        <label>
          Type it again
          <input type="password" value={again} onChange={(e) => setAgain(e.target.value)}
            required minLength={6} autoComplete="new-password" />
        </label>
        <button className="btn btn-dark btn-block" disabled={busy || !token}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </Ticket>
    </div>
  );
}
