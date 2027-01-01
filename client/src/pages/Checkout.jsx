import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, formatDay, formatPrice, formatTime } from "../api.js";
import { useAuth } from "../auth.jsx";
import Cover from "../components/Cover.jsx";
import Icon from "../components/Icon.jsx";
import Ticket, { Skeletons } from "../components/Ticket.jsx";

const seatSort = (a, b) => a.localeCompare(b, undefined, { numeric: true });

export default function Checkout() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: user?.name || "", email: user?.email || "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(null); // ms until the hold runs out
  const offset = useRef(0);                // server clock minus our clock

  useEffect(() => {
    api(`/bookings/${id}`)
      .then((b) => {
        offset.current = new Date(b.serverNow) - Date.now();
        setBooking(b);
        if (b.status === "confirmed") navigate(`/tickets/${b._id}`, { replace: true });
      })
      .catch((e) => setError(e.message));
  }, [id, navigate]);

  // Countdown
  useEffect(() => {
    if (booking?.status !== "held") return;
    const tick = () => setLeft(Math.max(0, new Date(booking.expiresAt) - (Date.now() + offset.current)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [booking]);

  const expired = booking && (booking.status === "expired" || (booking.status === "held" && left === 0));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const confirm = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const done = await api(`/bookings/${id}/confirm`, { method: "POST", body: form });
      navigate(`/tickets/${done._id}?new=1`, { replace: true });
    } catch (err) {
      if (err.status === 410) setBooking((b) => ({ ...b, status: "expired" }));
      else setError(err.message);
      setBusy(false);
    }
  };

  const changeSeats = async () => {
    await api(`/bookings/${id}/release`, { method: "PATCH" }).catch(() => {});
    navigate(`/events/${booking.event._id}`);
  };

  if (error && !booking) {
    return (
      <div className="page narrow">
        <div className="empty"><h3>{error}</h3><Link to="/bookings" className="btn btn-dark">Go to my tickets</Link></div>
      </div>
    );
  }
  if (!booking) return <div className="page"><Skeletons count={2} /></div>;

  const ev = booking.event;
  const seats = booking.seats.map((s) => `${s.row}${s.number}`).sort(seatSort);

  if (expired) {
    return (
      <div className="page narrow">
        <div className="card status-card">
          <div className="status-icon wait"><Icon name="hourglass" /></div>
          <h1>Your hold ran out</h1>
          <p className="muted">
            We kept your {booking.quantity === 1 ? "ticket" : "tickets"} for 10 minutes, then put them back on sale
            so others could book. They may still be free.
          </p>
          {ev && <Link to={`/events/${ev._id}`} className="btn btn-dark">Pick seats again</Link>}
        </div>
      </div>
    );
  }
  if (booking.status !== "held") {
    return (
      <div className="page narrow">
        <div className="empty"><h3>This checkout is closed</h3><Link to="/bookings" className="btn btn-dark">Go to my tickets</Link></div>
      </div>
    );
  }

  const mins = Math.floor((left ?? 0) / 60000);
  const secs = Math.floor(((left ?? 0) % 60000) / 1000);
  const urgent = left !== null && left < 120000;

  return (
    <div className="page">
      <div className={`hold-bar ${urgent ? "urgent" : ""}`} role="timer" aria-live={urgent ? "polite" : "off"}>
        <Icon name="clock" />
        <span>
          {left === null ? "Holding your tickets…" : (
            <>Your {booking.quantity === 1 ? "ticket is" : "tickets are"} held for <strong className="num">{mins}:{String(secs).padStart(2, "0")}</strong></>
          )}
        </span>
      </div>

      <div className="checkout">
        <form className="card checkout-form" onSubmit={confirm}>
          <h1>Checkout</h1>
          <p className="muted">Who's going? We'll put this name on the ticket.</p>
          {error && <div className="alert alert-error">{error}</div>}
          <label>Full name<input value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" /></label>
          <div className="two-col">
            <label>Email<input type="email" value={form.email} onChange={set("email")} required autoComplete="email" /></label>
            <label>Phone (optional)<input type="tel" value={form.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" /></label>
          </div>
          <div className="pay-note">
            <Icon name="ticket" />
            <p>Online payment isn't switched on yet. Confirming reserves your tickets, and you pay {formatPrice(booking.total)} at the venue.</p>
          </div>
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? "Confirming…" : `Confirm booking`}
          </button>
          <button type="button" className="btn btn-ghost btn-block btn-sm" onClick={changeSeats} disabled={busy}>
            {seats.length ? "Change seats" : "Change tickets"}
          </button>
        </form>

        <Ticket
          as="aside"
          vertical
          className="order"
          aria-label="Order summary"
          stub={
            <div className="summary-row">
              <span className="muted small">Total</span>
              <span className="summary-total num">{formatPrice(booking.total)}</span>
            </div>
          }
        >
          {ev && <Cover ev={ev} className="order-cover" />}
          <h3>{ev?.title}</h3>
          {ev && (
            <ul className="meta">
              <li><Icon name="calendar" /><span>{formatDay(ev.date)}, {formatTime(ev.date)}</span></li>
              <li><Icon name="pin" /><span>{ev.venue}</span></li>
            </ul>
          )}
          <div className="order-line">
            <span>{booking.quantity} × {formatPrice(ev?.price ?? booking.total / booking.quantity)}</span>
          </div>
          <div className="chips">
            {seats.length
              ? seats.map((l) => <span className="chip" key={l}>{l}</span>)
              : <span className="chip">General admission</span>}
          </div>
        </Ticket>
      </div>
    </div>
  );
}
