import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, CATEGORIES, formatDay, formatPrice, formatTime } from "../api.js";
import Cover from "../components/Cover.jsx";
import Icon from "../components/Icon.jsx";
import { Skeletons } from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

const empty = {
  title: "", description: "", venue: "", date: "", price: "", category: "Music", imageUrl: "",
  seatingType: "seated", rows: 5, seatsPerRow: 10, capacity: 500,
};

export default function Organizer() {
  usePageTitle("Organizer dashboard");
  const [events, setEvents] = useState(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/events/organizer/mine").then(setEvents).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const seated = form.seatingType === "seated";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const body = {
        title: form.title,
        description: form.description,
        venue: form.venue,
        category: form.category,
        imageUrl: form.imageUrl.trim(),
        date: new Date(form.date).toISOString(),
        price: Number(form.price),
        seatingType: form.seatingType,
        ...(seated
          ? { rows: Number(form.rows), seatsPerRow: Number(form.seatsPerRow) }
          : { capacity: Number(form.capacity) }),
      };
      const res = await api("/events", { method: "POST", body });
      setSuccess(
        `"${res.event.title}" created with ${res.totalTickets.toLocaleString()} ${seated ? "seats" : "tickets"}.`
      );
      setForm(empty);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const stats = (events || []).reduce(
    (a, ev) => ev.status === "cancelled" ? a : ({
      upcoming: a.upcoming + (new Date(ev.date) >= new Date() ? 1 : 0),
      sold: a.sold + (ev.confirmedTickets || 0),
      revenue: a.revenue + (ev.revenue || 0),
      cap: a.cap + ev.totalTickets,
    }),
    { upcoming: 0, sold: 0, revenue: 0, cap: 0 }
  );
  stats.fill = stats.cap ? Math.round((stats.sold / stats.cap) * 100) : 0;

  const total = seated ? Number(form.rows || 0) * Number(form.seatsPerRow || 0) : Number(form.capacity || 0);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Organizer dashboard</h1>
        <p className="muted">Create events and keep an eye on ticket sales. Open an event to edit it, pause sales, see who's coming or cancel it.</p>
        <Link to="/organizer/check-in" className="btn btn-dark"><Icon name="ticket" /> Check in guests</Link>
      </div>

      {events?.length > 0 && (
        <div className="stats">
          <div className="stat"><div className="stat-value num">{stats.upcoming}</div><p className="stat-label">Upcoming events</p></div>
          <div className="stat"><div className="stat-value num">{stats.sold.toLocaleString()}</div><p className="stat-label">Tickets sold</p></div>
          <div className="stat"><div className="stat-value num">{formatPrice(stats.revenue)}</div><p className="stat-label">Total sales</p></div>
          <div className="stat"><div className="stat-value num">{stats.fill}%</div><p className="stat-label">Average seats filled</p></div>
        </div>
      )}

      <div className="org-layout">
        <form className="card form-card" onSubmit={submit}>
          <h2>Create an event</h2>
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}
          <label>Title<input value={form.title} onChange={set("title")} required /></label>
          <label>Description<textarea rows={3} value={form.description} onChange={set("description")} /></label>
          <div className="two-col">
            <label>Venue<input value={form.venue} onChange={set("venue")} required /></label>
            <label>
              Category
              <select value={form.category} onChange={set("category")}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label>
            Cover image link <span className="hint">Optional. Paste a public https link to a wide picture.</span>
            <input type="url" value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://…" />
          </label>
          <Cover ev={{ imageUrl: form.imageUrl.trim(), category: form.category }} className="form-cover" />
          <div className="two-col">
            <label>Date & time<input type="datetime-local" value={form.date} onChange={set("date")} required /></label>
            <label>Ticket price (₹)<input type="number" min="0" value={form.price} onChange={set("price")} required /></label>
          </div>

          <span className="field-label">Tickets</span>
          <div className="role-toggle" role="radiogroup" aria-label="Seating type">
            {[
              ["seated", "Seat map", "People pick exact seats (theatre, hall)"],
              ["general", "Capacity only", "No seats, just a ticket limit (concert, standing)"],
            ].map(([value, label, sub]) => (
              <button
                type="button"
                key={value}
                role="radio"
                aria-checked={form.seatingType === value}
                className={form.seatingType === value ? "active" : ""}
                onClick={() => setForm({ ...form, seatingType: value })}
              >
                <strong>{label}</strong>
                <span className="tiny">{sub}</span>
              </button>
            ))}
          </div>

          {seated ? (
            <div className="two-col">
              <label>Rows (1–26)<input type="number" min="1" max="26" value={form.rows} onChange={set("rows")} required /></label>
              <label>Seats per row (1–50)<input type="number" min="1" max="50" value={form.seatsPerRow} onChange={set("seatsPerRow")} required /></label>
            </div>
          ) : (
            <label>
              Venue capacity (total tickets)
              <input type="number" min="1" max="100000" value={form.capacity} onChange={set("capacity")} required />
            </label>
          )}
          <p className="hint">
            {total > 0 ? `${total.toLocaleString()} ${seated ? "seats" : "tickets"} will be available.` : ""}
          </p>
          <button className="btn btn-dark btn-block" disabled={busy}>{busy ? "Publishing…" : "Publish event"}</button>
        </form>

        <div className="org-events">
          <h2>Your events</h2>
          {events?.length === 0 && (
            <div className="empty">
              <h3>No events yet</h3>
              <p>Fill in the form to publish your first event. It goes live straight away.</p>
            </div>
          )}
          <div className="ticket-list">
            {!events && !error && <Skeletons count={2} />}
            {events?.map((ev) => {
              const pct = ev.totalTickets ? Math.round((ev.soldTickets / ev.totalTickets) * 100) : 0;
              const past = new Date(ev.date) < new Date();
              return (
                <Link to={`/organizer/events/${ev._id}`} key={ev._id} className={`card org-event ${ev.status === "cancelled" ? "org-event-cancelled" : ""}`}>
                  <Cover ev={ev} className="org-cover" />
                  <div className="org-event-top">
                    <h4>{ev.title}</h4>
                    <span className="tags">
                      <span className="badge badge-muted">{ev.seatingType === "general" ? "Capacity" : "Seat map"}</span>
                      {ev.status === "cancelled" ? <span className="badge badge-cancelled">Cancelled</span>
                        : past ? <span className="badge badge-muted">Past</span>
                        : ev.salesOpen === false ? <span className="badge badge-held">Sales paused</span> : null}
                    </span>
                  </div>
                  <ul className="meta">
                    <li><Icon name="calendar" /><span>{formatDay(ev.date)}, {formatTime(ev.date)}</span></li>
                    <li><Icon name="pin" /><span>{ev.venue}</span></li>
                  </ul>
                  <div className="progress"><div style={{ width: `${pct}%` }} /></div>
                  <div className="summary-row small">
                    <span>{ev.soldTickets.toLocaleString()} / {ev.totalTickets.toLocaleString()} sold ({pct}%)</span>
                    <strong>{formatPrice(ev.revenue || 0)}</strong>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
