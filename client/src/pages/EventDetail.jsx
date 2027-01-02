import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { api, formatDay, formatPrice, formatTime } from "../api.js";
import Cover from "../components/Cover.jsx";
import Icon from "../components/Icon.jsx";
import Ticket, { Skeletons } from "../components/Ticket.jsx";
import { useAuth } from "../auth.jsx";
import SeatMap from "../components/SeatMap.jsx";
import usePageTitle from "../usePageTitle.js";

const MAX_TICKETS = 10;
const REFRESH_MS = 8000; // keep availability live while someone is looking at it

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [event, setEvent] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selected, setSelected] = useState([]); // seat ids (seated events)
  const [quantity, setQuantity] = useState(1);   // ticket count (general admission)
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  usePageTitle(event?.title || (error ? "Event not found" : "Event"));

  const load = useCallback(async () => {
    try {
      const data = await api(`/events/${id}`);
      setEvent(data.event);
      setSeats(data.seats);
      setError("");
      // Drop any selected seat that someone else just booked
      const bookedNow = new Set(data.seats.filter((s) => s.status === "booked").map((s) => s._id));
      setSelected((sel) => {
        const kept = sel.filter((sid) => !bookedNow.has(sid));
        if (kept.length < sel.length) setNotice("Some seats you picked were just booked by someone else.");
        return kept;
      });
    } catch (e) {
      setError(e.status === 404 ? "This event doesn't exist." : e.message);
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const seatById = useMemo(() => Object.fromEntries(seats.map((s) => [s._id, s])), [seats]);

  if (error) {
    return (
      <div className="page narrow">
        <div className="empty">
          <h3>{error}</h3>
          <p>It may have been removed by the organizer.</p>
          <Link to="/" className="btn btn-dark">See all events</Link>
        </div>
      </div>
    );
  }
  if (!event) return <><div className="hero-skeleton" /><div className="page"><Skeletons count={1} tall /></div></>;

  const general = event.seatingType === "general";
  const isPast = new Date(event.date) < new Date();
  const cancelled = event.status === "cancelled";
  const paused = !cancelled && event.salesOpen === false;
  const soldOut = event.available <= 0;
  const maxQty = Math.max(1, Math.min(MAX_TICKETS, event.available));
  const count = general ? Math.min(quantity, maxQty) : selected.length;

  const toggle = (seat) => {
    setNotice("");
    setSelected((sel) => {
      if (sel.includes(seat._id)) return sel.filter((x) => x !== seat._id);
      if (sel.length >= MAX_TICKETS) {
        setNotice(`You can book up to ${MAX_TICKETS} seats at a time.`);
        return sel;
      }
      return [...sel, seat._id];
    });
  };

  const book = async () => {
    if (!user) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const body = general ? { eventId: id, quantity: count } : { eventId: id, seatIds: selected };
      const hold = await api("/bookings", { method: "POST", body });
      navigate(`/checkout/${hold._id}`);
    } catch (e) {
      if (e.status === 409) {
        setNotice(general ? e.message : "Sorry, one of those seats was just taken. The map has been refreshed.");
      } else {
        setNotice(e.message);
      }
      setBusy(false);
      load();
    }
  };

  const selectedLabels = selected.map((sid) => label(seatById[sid])).filter(Boolean).sort(seatSort);

  const d = new Date(event.date);
  const soldPct = event.totalTickets ? Math.min(100, (event.soldTickets / event.totalTickets) * 100) : 0;
  const unit = general ? "tickets" : "seats";

  return (
    <>
      <section className="event-hero">
        <div className="event-hero-bg" aria-hidden="true"><Cover ev={event} showTitle={false} /></div>
        <div className="event-hero-inner">
          <Link to="/" className="back"><Icon name="back" /> All events</Link>
          <Cover ev={event} className="event-poster" />
          <div>
            {cancelled ? <span className="stamp">Cancelled</span> : soldOut && <span className="stamp">Sold out</span>}
            <h1 className="event-title">{event.title}</h1>
            <ul className="event-facts">
              <li><Icon name="calendar" />{formatDay(d)}, {formatTime(d)}</li>
              <li><Icon name="pin" />{event.venue}</li>
              <li><Icon name={general ? "users" : "seat"} />{general ? "General admission" : "Pick your seat"}</li>
            </ul>
            <div className="event-avail">
              <strong>{event.price > 0 ? formatPrice(event.price) : "Free"}</strong>
              <span>per ticket</span>
              {!soldOut && !cancelled && (
                <>
                  <div className="meter" aria-hidden="true"><div style={{ width: `${soldPct}%` }} /></div>
                  <span className="num">{event.available.toLocaleString()} of {event.totalTickets.toLocaleString()} {unit} left</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

    <div className="page">
      {cancelled && (
        <div className="alert alert-error">
          The organizer has cancelled this event. Everyone who booked has been refunded and emailed.
          {event.cancelReason && <> Their message: “{event.cancelReason}”</>}
        </div>
      )}
      {paused && <div className="alert alert-warn">Ticket sales are paused by the organizer right now. Check back soon.</div>}

      {event.description && (
        <section className="about">
          <h2>About this event</h2>
          <p>{event.description}</p>
        </section>
      )}

      <div className="detail-layout">
        {general ? (
          <div className="card ga-card">
            <span className="tag"><Icon name="users" /> General admission</span>
            <h2>No fixed seats</h2>
            <p className="muted">
              Entry is first come, first served at the venue. Choose how many tickets you need.
            </p>
            <div className="meter" aria-label={`${event.soldTickets} of ${event.totalTickets} sold`}>
              <div style={{ width: `${soldPct}%` }} />
            </div>
            <p className="small muted num">
              {event.soldTickets.toLocaleString()} sold of {event.totalTickets.toLocaleString()}
            </p>
          </div>
        ) : (
          <div className="card seatmap-card">
            <div className="seatmap-head">
              <h3>Choose your seats</h3>
              <span className="small muted">Updates live</span>
            </div>
            <SeatMap
              rows={event.rows}
              seatsPerRow={event.seatsPerRow}
              seats={seats}
              selected={selected}
              onToggle={toggle}
              disabled={isPast || cancelled || paused}
            />
          </div>
        )}

        <Ticket
          as="aside"
          vertical
          className="summary"
          aria-label="Your order"
          stub={
            <>
              <div className="summary-row">
                <span className="muted small num">{count} × {formatPrice(event.price)}</span>
                <span className="summary-total num">{formatPrice(count * event.price)}</span>
              </div>
              <button
                className="btn btn-primary btn-block btn-lg"
                disabled={isPast || cancelled || paused || soldOut || count === 0 || busy}
                onClick={book}
              >
                {busy ? "Holding your seats…" : !user ? "Log in to book" : count ? `Continue with ${count} ${count === 1 ? "ticket" : "tickets"}` : "Continue"}
              </button>
              {count > 0 && !isPast && !cancelled && !paused && !soldOut && (
                <p className="hint center" style={{ margin: "10px 0 0" }}>We hold your tickets for 10 minutes while you check out.</p>
              )}
              {!general && selected.length > 0 && (
                <button className="btn btn-ghost btn-block btn-sm" onClick={() => setSelected([])}>
                  Clear selection
                </button>
              )}
            </>
          }
        >
          <h3>{general ? "Tickets" : "Your seats"}</h3>
          {cancelled ? (
            <p className="muted">This event was cancelled.</p>
          ) : paused ? (
            <p className="muted">Sales are paused right now.</p>
          ) : isPast ? (
            <p className="muted">This event has already happened.</p>
          ) : soldOut ? (
            <p className="muted">Every ticket has been sold.</p>
          ) : general ? (
            <>
              <div className="qty">
                <button type="button" className="qty-btn" aria-label="One less ticket"
                  disabled={count <= 1} onClick={() => setQuantity(Math.max(1, count - 1))}>−</button>
                <span className="qty-value num" aria-live="polite">{count}</span>
                <button type="button" className="qty-btn" aria-label="One more ticket"
                  disabled={count >= maxQty} onClick={() => setQuantity(Math.min(maxQty, count + 1))}>+</button>
              </div>
              <p className="hint center">Up to {maxQty} per booking</p>
            </>
          ) : selected.length === 0 ? (
            <p className="muted small">Tap free seats on the map to pick them. You can book up to {MAX_TICKETS}.</p>
          ) : (
            <div className="chips">
              {selectedLabels.map((l) => <span className="chip" key={l}>{l}</span>)}
            </div>
          )}
          {notice && <div className="alert alert-warn">{notice}</div>}
        </Ticket>
      </div>
    </div>
    </>
  );
}

const label = (s) => (s ? `${s.row}${s.number}` : "");
const seatSort = (a, b) => a.localeCompare(b, undefined, { numeric: true });
