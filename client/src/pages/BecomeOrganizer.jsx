import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatDate } from "../api.js";
import { useAuth } from "../auth.jsx";
import Icon from "../components/Icon.jsx";
import OrganizerFields, { emptyApplication } from "../components/OrganizerFields.jsx";
import usePageTitle from "../usePageTitle.js";

export default function BecomeOrganizer() {
  usePageTitle("Sell tickets");
  const { user, setUser, refresh } = useAuth();
  const [application, setApplication] = useState(emptyApplication);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Pick up an approval that happened since the page was loaded
  useEffect(() => { refresh().catch(() => {}); }, []);

  const req = user.organizerRequest || { status: "none" };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      setUser(await api("/auth/organizer-request", { method: "POST", body: application }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (user.role === "organizer") {
    return (
      <div className="page narrow">
        <div className="card status-card">
          <div className="status-icon ok"><Icon name="check" /></div>
          <h1>You're an organizer</h1>
          <p className="muted">Your application was approved. You can now create and manage events.</p>
          {req.reviewNote && <p className="note">Admin note: {req.reviewNote}</p>}
          <Link to="/organizer" className="btn btn-primary">Go to organizer dashboard</Link>
        </div>
      </div>
    );
  }

  if (user.role === "admin") {
    return (
      <div className="page narrow">
        <div className="card status-card">
          <h1>You're the admin</h1>
          <p className="muted">Review organizer applications on the admin page.</p>
          <Link to="/admin" className="btn btn-primary">Open admin page</Link>
        </div>
      </div>
    );
  }

  if (req.status === "pending") {
    return (
      <div className="page narrow">
        <div className="card status-card">
          <div className="status-icon wait"><Icon name="hourglass" /></div>
          <h1>Application under review</h1>
          <p className="muted">
            You applied on {formatDate(req.requestedAt)}. The admin will review it soon. You'll get
            organizer access as soon as it's approved, so check back here.
          </p>
          <dl className="details">
            <dt>Organization</dt><dd>{req.organization}</dd>
            <dt>Phone</dt><dd>{req.phone}</dd>
            <dt>About your events</dt><dd>{req.message}</dd>
          </dl>
          <button className="btn btn-ghost" onClick={() => refresh().catch(() => {})}>Check status</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page narrow">
      <form className="card" onSubmit={submit}>
        <h1>Host events on Encora</h1>
        {req.status === "rejected" ? (
          <div className="alert alert-error">
            Your last application was not approved.
            {req.reviewNote && <> Reason: <strong>{req.reviewNote}</strong></>} You can update your details and apply again.
          </div>
        ) : (
          <p className="muted">
            Tell us about you and your events. The site admin reviews every application before
            giving organizer access.
          </p>
        )}
        {error && <div className="alert alert-error">{error}</div>}
        <OrganizerFields value={application} onChange={setApplication} />
        <button className="btn btn-dark btn-block" disabled={busy}>
          {busy ? "Sending…" : "Send application"}
        </button>
      </form>
    </div>
  );
}
