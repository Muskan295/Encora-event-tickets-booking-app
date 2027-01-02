import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import Icon from "../components/Icon.jsx";
import Ticket from "../components/Ticket.jsx";
import OrganizerFields, { emptyApplication } from "../components/OrganizerFields.jsx";
import PasswordField, { passwordOk } from "../components/PasswordField.jsx";
import usePageTitle from "../usePageTitle.js";

export default function Register() {
  usePageTitle("Create an account");
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [application, setApplication] = useState(emptyApplication);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!passwordOk(form.password, form)) return setError("Please choose a password that meets all the rules below it.");
    setBusy(true);
    try {
      const body = isOrganizer ? { ...form, ...application, applyAsOrganizer: true } : form;
      await register(body);
      navigate(isOrganizer ? "/become-organizer" : location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page auth-page">
      <div className="auth-side">
        <h1>Your next night out starts here</h1>
        <p>Create a free account to book tickets, or apply to host your own events.</p>
        <ul>
          <li><Icon name="seat" /> Pick your exact seat on a live map</li>
          <li><Icon name="ticket" /> All your tickets in one place</li>
          <li><Icon name="check" /> Cancel any time before the event</li>
        </ul>
      </div>
      <Ticket as="form" vertical className="auth-card" onSubmit={submit}
        stub={<p>Already have an account? <Link to="/login" state={location.state}>Log in</Link></p>}>
        <h2>Create an account</h2>
        <p className="muted small">It takes less than a minute.</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label>
          Name
          <input value={form.name} onChange={set("name")} required autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
        </label>
        <PasswordField value={form.password} onChange={set("password")} who={form} />

        <div className="role-toggle" role="radiogroup" aria-label="Account type">
          {[[false, "Book tickets", "Find events and book seats"], [true, "Host events", "Apply to sell tickets"]].map(([value, label, sub]) => (
            <button
              type="button"
              key={label}
              role="radio"
              aria-checked={isOrganizer === value}
              className={isOrganizer === value ? "active" : ""}
              onClick={() => setIsOrganizer(value)}
            >
              <strong>{label}</strong>
              <span className="tiny">{sub}</span>
            </button>
          ))}
        </div>

        {isOrganizer && (
          <>
            <p className="hint apply-note">
              Your organizer application goes to the site admin. You can book tickets right away,
              and you'll be able to create events once you're approved.
            </p>
            <OrganizerFields value={application} onChange={setApplication} />
          </>
        )}

        <button className="btn btn-dark btn-block" disabled={busy}>
          {busy ? "Creating account…" : isOrganizer ? "Sign up and apply" : "Sign up"}
        </button>
      </Ticket>
    </div>
  );
}
