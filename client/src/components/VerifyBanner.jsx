import { useState } from "react";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";

// Shown to logged-in people who haven't clicked the link in their welcome email yet
export default function VerifyBanner() {
  const { user, refresh } = useAuth();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user || user.emailVerified) return null;

  const resend = async () => {
    setBusy(true);
    try {
      const { msg } = await api("/auth/resend-verification", { method: "POST" });
      setNote(msg);
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="verify-banner" role="status">
      <span>
        <b>Confirm your email to start booking.</b>{" "}
        {note || <>We sent a link to {user.email}.</>}
      </span>
      <span className="verify-actions">
        <button className="btn btn-sm btn-dark" onClick={resend} disabled={busy}>
          {busy ? "Sending…" : "Send a new link"}
        </button>
        <button className="btn btn-sm btn-ghost" onClick={() => refresh().catch(() => {})}>
          I've confirmed it
        </button>
      </span>
    </div>
  );
}
