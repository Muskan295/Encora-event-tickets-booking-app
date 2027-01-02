import { useState } from "react";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import Ticket from "../components/Ticket.jsx";
import PasswordField, { passwordOk } from "../components/PasswordField.jsx";
import usePageTitle from "../usePageTitle.js";
import { CITY_SUGGESTIONS } from "../cities.js";

export default function Account() {
  usePageTitle("Settings");
  const { user } = useAuth();
  return (
    <div className="page account-page">
      <header className="page-head">
        <h1>Settings</h1>
        <p className="muted">
          Logged in as {user.email}. {user.emailVerified ? "Your email is confirmed." : "Your email isn't confirmed yet."}
        </p>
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
  const [form, setForm] = useState({ name: user.name, phone: user.phone || "", city: user.city || "" });
  const [state, run] = useSubmit();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const changed = ["name", "phone", "city"].some((k) => form[k].trim() !== (user[k] || ""));
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const saved = await api("/auth/me", { method: "PATCH", body: form });
      setUser(saved);
      setForm({ name: saved.name, phone: saved.phone, city: saved.city });
    }, "Saved.");
  };
  return (
    <Ticket as="form" vertical className="account-card" onSubmit={submit}>
      <h2>Profile</h2>
      <p className="muted small">We fill these in for you at checkout, so booking takes seconds.</p>
      <Status state={state} />
      <label>
        Name
        <input value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" />
      </label>
      <label>
        Phone
        <input type="tel" value={form.phone} onChange={set("phone")} maxLength={30} autoComplete="tel"
          placeholder="e.g. 98765 43210" />
        <span className="hint">Optional. Organizers may use it to reach you about an event you've booked.</span>
      </label>
      <label>
        Home city
        <input value={form.city} onChange={set("city")} maxLength={60} list="city-list" autoComplete="address-level2"
          placeholder="e.g. Pune" />
        <datalist id="city-list">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
        <span className="hint">Optional. Events in your city show first on the home page.</span>
      </label>
      <label>
        Email
        <input value={user.email} disabled />
        <span className="hint">Changing your email isn't possible yet.</span>
      </label>
      <button className="btn btn-dark" disabled={state.busy || !changed}>
        {state.busy ? "Saving…" : "Save changes"}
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
