import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import Icon from "../components/Icon.jsx";
import Ticket from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

export default function Login() {
  usePageTitle("Log in");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page auth-page">
      <div className="auth-side">
        <h1>Good to see you again</h1>
        <p>Log in to book seats and manage your tickets.</p>
        <ul>
          <li><Icon name="seat" /> Pick your exact seat on a live map</li>
          <li><Icon name="ticket" /> All your tickets in one place</li>
          <li><Icon name="check" /> Cancel any time before the event</li>
        </ul>
      </div>
      <Ticket as="form" vertical className="auth-card" onSubmit={submit}
        stub={<p>New here? <Link to="/register" state={location.state}>Create an account</Link></p>}>
        <h2>Log in</h2>
        <p className="muted small">Use the email you signed up with.</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          <span className="label-row">Password <Link to="/forgot-password" className="small">Forgot password?</Link></span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        <button className="btn btn-dark btn-block" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </button>
      </Ticket>
    </div>
  );
}
