import { useState } from "react";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import Ticket from "../components/Ticket.jsx";
import PasswordField, { passwordOk } from "../components/PasswordField.jsx";
import usePageTitle from "../usePageTitle.js";

export default function Account() {
  usePageTitle("Your account");
  const { user } = useAuth();
  return (
    <div className="page account-page">
      <header className="page-head">
        <h1>Your account</h1>
        <p className="muted">{user.email}{user.emailVerified ? " · confirmed" : " · not confirmed yet"}</p>
      </header>
      <div className="account-grid">
        <ProfileCard />
        <PasswordCard />
        <SessionsCard />
      </div>
    </div>
  );
}

function useSubmit() {
  const [state, setState] = useState({ busy: false, error: "", done: "" });
  const run = async (fn, doneMsg) => {
    setState({ busy: true, error: "", done: "" });
    try {
      await fn();
      setState({ busy: false, error: "", done: doneMsg });
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  };
  return [state, run];
}

function Status({ state }) {
  if (state.error) return <div className="alert alert-error">{state.error}</div>;
  if (state.done) return <div className="alert alert-success" role="status">{state.done}</div>;
  return null;
}

function ProfileCard() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [state, run] = useSubmit();
  const submit = (e) => {
    e.preventDefault();
    run(async () => setUser(await api("/auth/me", { method: "PATCH", body: { name } })), "Saved.");
  };
  return (
    <Ticket as="form" vertical className="account-card" onSubmit={submit}>
      <h2>Profile</h2>
      <Status state={state} />
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" />
      </label>
      <label>
        Email
        <input value={user.email} disabled />
        <span className="hint">Changing your email isn't possible yet.</span>
      </label>
      <button className="btn btn-dark" disabled={state.busy || name.trim() === user.name}>
        {state.busy ? "Saving…" : "Save"}
      </button>
    </Ticket>
  );
}

function PasswordCard() {
  const { user, acceptAuth } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [state, run] = useSubmit();
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (!passwordOk(next, user)) throw new Error("Please choose a new password that meets all the rules.");
      if (next !== again) throw new Error("The two new passwords don't match");
      acceptAuth(await api("/auth/change-password", { method: "POST", body: { currentPassword: current, newPassword: next } }));
      setCurrent(""); setNext(""); setAgain("");
    }, "Password changed. You've been logged out on every other device.");
  };
  return (
    <Ticket as="form" vertical className="account-card" onSubmit={submit}>
      <h2>Change password</h2>
      <Status state={state} />
      <PasswordField label="Current password" value={current} onChange={(e) => setCurrent(e.target.value)}
        checklist={false} autoComplete="current-password" />
      <PasswordField label="New password" value={next} onChange={(e) => setNext(e.target.value)} who={user} />
      <PasswordField label="Type the new one again" value={again} onChange={(e) => setAgain(e.target.value)} checklist={false} />
      <button className="btn btn-dark" disabled={state.busy}>
        {state.busy ? "Changing…" : "Change password"}
      </button>
    </Ticket>
  );
}

function SessionsCard() {
  const { acceptAuth } = useAuth();
  const [state, run] = useSubmit();
  const logoutAll = () =>
    run(async () => acceptAuth(await api("/auth/logout-all", { method: "POST" })),
      "Done. Every other phone or computer has been logged out. You're still logged in here.");
  return (
    <Ticket vertical className="account-card">
      <h2>Devices</h2>
      <p className="muted small">Logged in on a shared or lost device? This logs you out everywhere except here.</p>
      <Status state={state} />
      <button className="btn btn-ghost" onClick={logoutAll} disabled={state.busy}>
        {state.busy ? "Logging out…" : "Log out of all other devices"}
      </button>
    </Ticket>
  );
}
