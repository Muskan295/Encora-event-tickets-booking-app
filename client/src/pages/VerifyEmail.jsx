import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import Ticket from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

export default function VerifyEmail() {
  usePageTitle("Confirm your email");
  const [params] = useSearchParams();
  const { user, setUser, loading } = useAuth();
  const [state, setState] = useState({ status: "working", msg: "" });
  const sent = useRef(false); // the link works once, so only send it once

  // Wait until the saved login has loaded, so it can't overwrite the result
  useEffect(() => {
    if (loading || sent.current) return;
    sent.current = true;
    api("/auth/verify-email", { method: "POST", body: { token: params.get("token") || "" } })
      .then(({ user: verified }) => {
        setState({ status: "ok" });
        // Same account logged in here? Update it so the banner goes away.
        setUser((u) => (u && u.id === verified.id ? verified : u));
      })
      .catch((err) => setState({ status: "error", msg: err.message }));
  }, [loading]);

  return (
    <div className="page auth-page auth-page-single">
      <Ticket vertical className="auth-card"
        stub={<p><Link to="/">Browse events</Link></p>}>
        {state.status === "working" && <><h2>Confirming your email…</h2><p className="muted small">One moment.</p></>}
        {state.status === "ok" && (
          <>
            <h2>Email confirmed</h2>
            <div className="alert alert-success" role="status">Thanks! You can book tickets now.</div>
            {!user && <Link to="/login" className="btn btn-dark btn-block">Log in</Link>}
          </>
        )}
        {state.status === "error" && (
          <>
            <h2>That link didn't work</h2>
            <div className="alert alert-error">{state.msg}</div>
            <p className="muted small">
              {user ? "Use the “Send a new link” button at the top of the page." : <>Log in and we'll offer to send a new link.</>}
            </p>
          </>
        )}
      </Ticket>
    </div>
  );
}
