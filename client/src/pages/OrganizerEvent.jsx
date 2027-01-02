import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, apiDownload, CATEGORIES, formatDay, formatPrice, formatTime } from "../api.js";
import Cover from "../components/Cover.jsx";
import Icon from "../components/Icon.jsx";
import { Skeletons } from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

// "2030-01-01T14:30:00Z" -> "2030-01-01T20:00" in the browser's time, for <input type="datetime-local">
const toLocalInput = (d) => {
  const date = new Date(d);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const PAYMENT_LABEL = { paid: "Paid", free: "Free", refunded: "Refunded", refund_failed: "Refund failed", unpaid: "Unpaid" };

// Manage one event: sales dashboard, edit, pause sales, attendee list, cancel
export default function OrganizerEvent() {
  usePageTitle("Manage event");
  const { id } = useParams();
  const [stats, setStats] = useState(null);
  const [attendees, setAttendees] = useState(null);
  const [error, setError] = useState("");

  const load = () =>
    Promise.all([api(`/events/${id}/stats`), api(`/events/${id}/attendees`)])
      .then(([s, a]) => { setStats(s); setAttendees(a); })
      .catch((e) => setError(e.status === 404 ? "This event doesn't exist, or isn't yours." : e.message));
  useEffect(() => { load(); }, [id]);

  if (error) {
    return (
      <div className="page narrow">
        <div className="empty"><h3>{error}</h3><Link to="/organizer" className="btn btn-dark">Back to dashboard</Link></div>
      </div>
    );
  }
  if (!stats) return <div className="page"><Skeletons count={3} /></div>;

  const ev = stats.event;
  const cancelled = ev.status === "cancelled";
  const past = new Date(ev.date) < new Date();
  const editable = !cancelled && !past;
  const pct = ev.totalTickets ? Math.round((stats.confirmedTickets / ev.totalTickets) * 100) : 0;

  return (
    <div className="page">
      <Link to="/organizer" className="back"><Icon name="back" /> Dashboard</Link>

      <div className="manage-head">
        <Cover ev={ev} className="manage-cover" />
        <div>
          <div className="tags">
            {cancelled ? <span className="badge badge-cancelled">Cancelled</span>
              : past ? <span className="badge badge-muted">Past</span>
              : ev.salesOpen === false ? <span className="badge badge-held">Sales paused</span>
              : <span className="badge badge-ok">On sale</span>}
            <span className="badge badge-muted">{ev.seatingType === "general" ? "Capacity" : "Seat map"}</span>
          </div>
          <h1>{ev.title}</h1>
          <ul className="meta">
            <li><Icon name="calendar" /><span>{formatDay(ev.date)}, {formatTime(ev.date)}</span></li>
            <li><Icon name="pin" /><span>{ev.venue}</span></li>
          </ul>
          <div className="manage-actions">
            <Link to={`/events/${ev._id}`} className="btn btn-ghost btn-sm">View public page</Link>
            <Link to="/organizer/check-in" className="btn btn-ghost btn-sm"><Icon name="ticket" /> Check in guests</Link>
          </div>
        </div>
      </div>

      {cancelled && (
        <div className="alert alert-error">
          You cancelled this event{ev.cancelledAt ? ` on ${formatDay(ev.cancelledAt)}` : ""}. Every booking was cancelled and refunded.
          {ev.cancelReason && <> Reason given: “{ev.cancelReason}”</>}
        </div>
      )}

      <div className="stats">
        <Stat value={`${stats.confirmedTickets.toLocaleString()} / ${ev.totalTickets.toLocaleString()}`} label={`Tickets sold (${pct}%)`} />
        <Stat value={formatPrice(stats.revenue)} label="Sales (after refunds)" />
        <Stat value={`${stats.checkedInTickets.toLocaleString()} / ${stats.confirmedTickets.toLocaleString()}`} label="Checked in at the door" />
        <Stat value={formatPrice(stats.refundedAmount)} label={`Refunded (${stats.refundCount} booking${stats.refundCount === 1 ? "" : "s"})`} />
      </div>

      <div className="manage-grid">
        <div className="card">
          <h2>Sales in the last 14 days</h2>
          <DailyChart days={stats.days} />
          {stats.heldTickets > 0 && (
            <p className="hint">{stats.heldTickets} more {stats.heldTickets === 1 ? "ticket is" : "tickets are"} in someone's checkout right now.</p>
          )}
        </div>
        {editable && <SalesCard ev={ev} onChange={load} />}
      </div>

      <AttendeeList ev={ev} attendees={attendees} />

      {editable && <EditForm ev={ev} onSaved={load} />}
      {editable && <CancelCard ev={ev} stats={stats} onCancelled={load} />}
    </div>
  );
}

function Stat({ value, label }) {
  return <div className="stat"><div className="stat-value num">{value}</div><p className="stat-label">{label}</p></div>;
}

function DailyChart({ days }) {
  const max = Math.max(1, ...days.map((d) => d.tickets));
  const total = days.reduce((a, d) => a + d.tickets, 0);
  if (!total) return <p className="muted small">No tickets sold in the last 14 days.</p>;
  return (
    <div className="bars" role="img" aria-label={`${total} tickets sold in the last 14 days`}>
      {days.map((d) => {
        const date = new Date(`${d.day}T12:00:00`);
        return (
          <div className="bar-col" key={d.day} title={`${formatDay(date)}: ${d.tickets} ticket${d.tickets === 1 ? "" : "s"}`}>
            <span className="bar-num">{d.tickets || ""}</span>
            <div className="bar" style={{ height: `${(d.tickets / max) * 100}%` }} />
            <span className="bar-day">{date.getDate()}</span>
          </div>
        );
      })}
    </div>
  );
}

function SalesCard({ ev, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = ev.salesOpen !== false;
  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/events/${ev._id}/sales`, { method: "PATCH", body: { open: !open } });
      await onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card">
      <h2>Ticket sales</h2>
      {error && <div className="alert alert-error">{error}</div>}
      <p className="muted small">
        {open
          ? "Tickets are on sale. Pausing stops new bookings; people who already booked keep their tickets."
          : "Sales are paused: nobody can book right now. Existing tickets still work."}
      </p>
      <button className={`btn ${open ? "btn-ghost" : "btn-dark"}`} onClick={toggle} disabled={busy}>
        {busy ? "Saving…" : open ? "Pause ticket sales" : "Resume ticket sales"}
      </button>
    </div>
  );
}

function AttendeeList({ ev, attendees }) {
  const [q, setQ] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (attendees || []).filter((a) =>
      (showCancelled || a.status === "confirmed") &&
      (!needle || [a.name, a.email, a.phone, a.code, a.seats.join(" ")].join(" ").toLowerCase().includes(needle)));
  }, [attendees, q, showCancelled]);

  const download = async () => {
    setDownloading(true);
    setError("");
    try {
      await apiDownload(`/events/${ev._id}/attendees.csv`);
    } catch (e) {
      setError(e.message);
    } finally {
      setDownloading(false);
    }
  };

  const cancelledCount = (attendees || []).filter((a) => a.status === "cancelled").length;

  return (
    <section className="card attendees">
      <div className="attendees-head">
        <h2>Attendees</h2>
        <button className="btn btn-dark btn-sm" onClick={download} disabled={downloading || !attendees?.length}>
          {downloading ? "Preparing…" : "Download CSV"}
        </button>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="attendees-tools">
        <input type="search" placeholder="Search name, email, phone, seat or booking code" value={q}
          onChange={(e) => setQ(e.target.value)} aria-label="Search attendees" />
        {cancelledCount > 0 && (
          <label className="check-label">
            <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
            Show cancelled ({cancelledCount})
          </label>
        )}
      </div>
      {!attendees?.length ? (
        <p className="muted small">Nobody has booked yet.</p>
      ) : rows.length === 0 ? (
        <p className="muted small">No one matches “{q}”.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Booking</th><th>Name</th><th>Contact</th><th>{ev.seatingType === "general" ? "Tickets" : "Seats"}</th><th className="num">Amount</th><th>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.bookingId} className={a.status === "cancelled" ? "row-cancelled" : ""}>
                  <td className="code">{a.code}</td>
                  <td>{a.name}</td>
                  <td className="small">{a.email}{a.phone && <><br />{a.phone}</>}</td>
                  <td>{a.seats.length ? a.seats.join(", ") : a.quantity}</td>
                  <td className="num">{formatPrice(a.total)}<br /><span className="tiny muted">{PAYMENT_LABEL[a.payment] || a.payment}</span></td>
                  <td>
                    {a.status === "cancelled" ? <span className="badge badge-cancelled">Cancelled</span>
                      : a.checkedInAt ? <span className="badge badge-ok">In · {formatTime(a.checkedInAt)}</span>
                      : <span className="badge badge-muted">Not yet</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && <p className="hint">{rows.length} booking{rows.length === 1 ? "" : "s"} shown</p>}
    </section>
  );
}

function EditForm({ ev, onSaved }) {
  const initial = () => ({
    title: ev.title, description: ev.description || "", venue: ev.venue, category: ev.category || "Other",
    imageUrl: ev.imageUrl || "", date: toLocalInput(ev.date), price: String(ev.price), capacity: String(ev.capacity || ""),
  });
  const [form, setForm] = useState(initial);
  const [state, setState] = useState({ busy: false, error: "", done: "" });
  useEffect(() => { setForm(initial()); }, [ev._id]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const general = ev.seatingType === "general";

  // The date box only shows minutes, so compare at that level (seconds would look like a change)
  const dateChanged = form.date !== toLocalInput(ev.date);
  const venueChanged = form.venue.trim() !== ev.venue;

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: "", done: "" });
    try {
      const body = {
        title: form.title, description: form.description, venue: form.venue, category: form.category,
        imageUrl: form.imageUrl.trim(), price: Number(form.price),
        ...(dateChanged ? { date: new Date(form.date).toISOString() } : {}),
        ...(general ? { capacity: Number(form.capacity) } : {}),
      };
      const res = await api(`/events/${ev._id}`, { method: "PATCH", body });
      setState({
        busy: false, error: "",
        done: res.notified ? `Saved. We emailed ${res.notified} ticket holder${res.notified === 1 ? "" : "s"} about the change.` : "Saved.",
      });
      onSaved();
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  };

  return (
    <form className="card form-card manage-edit" onSubmit={submit}>
      <h2>Edit event</h2>
      {state.error && <div className="alert alert-error">{state.error}</div>}
      {state.done && <div className="alert alert-success" role="status">{state.done}</div>}
      <label>Title<input value={form.title} onChange={set("title")} required maxLength={120} /></label>
      <label>Description<textarea rows={3} value={form.description} onChange={set("description")} maxLength={3000} /></label>
      <div className="two-col">
        <label>Venue<input value={form.venue} onChange={set("venue")} required maxLength={200} /></label>
        <label>
          Category
          <select value={form.category} onChange={set("category")}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label>
        Cover image link <span className="hint">Optional. A public https link to a wide picture.</span>
        <input type="url" value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://…" />
      </label>
      <div className="two-col">
        <label>Date & time<input type="datetime-local" value={form.date} onChange={set("date")} required /></label>
        <label>
          Ticket price (₹)
          <input type="number" min="0" value={form.price} onChange={set("price")} required />
          <span className="hint">Only changes the price for new bookings.</span>
        </label>
      </div>
      {general ? (
        <label>
          Capacity (total tickets)
          <input type="number" min="1" max="100000" value={form.capacity} onChange={set("capacity")} required />
          <span className="hint">Can't go below the {ev.soldTickets.toLocaleString()} already sold or being bought.</span>
        </label>
      ) : (
        <p className="hint">The seat map ({ev.rows} rows × {ev.seatsPerRow} seats) can't be changed, because people may already hold those seats.</p>
      )}
      {(dateChanged || venueChanged) && (
        <div className="alert alert-warn">Everyone with a ticket will get an email about the new {[dateChanged && "date and time", venueChanged && "venue"].filter(Boolean).join(" and ")}.</div>
      )}
      <button className="btn btn-dark" disabled={state.busy}>{state.busy ? "Saving…" : "Save changes"}</button>
    </form>
  );
}

function CancelCard({ ev, stats, onCancelled }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState({ busy: false, error: "", done: "" });

  const cancel = async () => {
    setState({ busy: true, error: "", done: "" });
    try {
      const r = await api(`/events/${ev._id}/cancel`, { method: "POST", body: { reason } });
      setState({
        busy: false, error: "",
        done: `Event cancelled. ${r.bookings} booking${r.bookings === 1 ? "" : "s"} cancelled, ${formatPrice(r.refundedAmount)} refunded` +
          (r.refundFailed ? `, ${r.refundFailed} refund${r.refundFailed === 1 ? "" : "s"} need manual follow-up.` : "."),
      });
      onCancelled();
    } catch (e) {
      setState({ busy: false, error: e.message, done: "" });
    }
  };

  return (
    <section className="card danger-zone">
      <h2>Cancel this event</h2>
      {state.done && <div className="alert alert-success" role="status">{state.done}</div>}
      {state.error && <div className="alert alert-error">{state.error}</div>}
      {!open ? (
        <>
          <p className="muted small">The event disappears from the site, every booking is cancelled and refunded, and everyone who booked gets an email. This can't be undone.</p>
          <button className="btn btn-danger" onClick={() => setOpen(true)}>Cancel event…</button>
        </>
      ) : (
        <>
          <p className="small">
            <b>{stats.confirmedBookings} booking{stats.confirmedBookings === 1 ? "" : "s"}</b> ({stats.confirmedTickets} ticket{stats.confirmedTickets === 1 ? "" : "s"}) will be cancelled
            {stats.revenue > 0 ? <> and <b>{formatPrice(stats.revenue)}</b> refunded</> : ""}.
          </p>
          <label>
            Message to ticket holders <span className="hint">Optional. Included in the cancellation email.</span>
            <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500}
              placeholder="e.g. The artist is unwell. We're sorry, and hope to see you at the next show." />
          </label>
          <div className="manage-actions">
            <button className="btn btn-danger-solid" onClick={cancel} disabled={state.busy}>
              {state.busy ? "Cancelling and refunding…" : "Yes, cancel the event and refund everyone"}
            </button>
            <button className="btn btn-ghost" onClick={() => setOpen(false)} disabled={state.busy}>Keep the event</button>
          </div>
        </>
      )}
    </section>
  );
}
