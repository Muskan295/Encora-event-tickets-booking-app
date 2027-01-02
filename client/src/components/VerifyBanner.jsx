import { useState } from "react";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";

const HIDE_KEY = "verify-note-hidden";

// A one-line reminder for people who haven't clicked the link in their welcome
// email yet. It can be hidden for this visit; booking still asks for it.
export default function VerifyBanner() {
  const { user, refresh } = useAuth();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(HIDE_KEY) === "1");
  if (!user || user.emailVerified || hidden) return null;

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
  const hide = () => { sessionStorage.setItem(HIDE_KEY, "1"); setHidden(true); };

  return (
    <div className="verify-banner" role="status">
      <span>{note || <>Confirm your email to book tickets. We sent a link to <b>{user.email}</b>.</>}</span>
      <span className="verify-actions">
        <button className="link-btn" onClick={resend} disabled={busy}>{busy ? "Sending…" : "Send a new link"}</button>
        <span aria-hidden="true">or</span>
        <button className="link-btn" onClick={() => refresh().catch(() => {})}>I've confirmed it</button>
        <button className="dismiss" onClick={hide} aria-label="Hide this reminder">×</button>
      </span>
    </div>
  );
}
