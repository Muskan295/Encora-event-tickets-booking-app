import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api, bookingCode, formatDay, formatPrice, formatTime } from "../api.js";
import Cover from "../components/Cover.jsx";
import Icon from "../components/Icon.jsx";
import { Skeletons } from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

const seatSort = (a, b) => a.localeCompare(b, undefined, { numeric: true });

export default function TicketView() {
  usePageTitle("Your ticket");
  const { id } = useParams();
  const [params] = useSearchParams();
  const [b, setB] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/bookings/${id}`).then(setB).catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="page narrow">
        <div className="empty"><h3>{error}</h3><Link to="/bookings" className="btn btn-dark">Go to my tickets</Link></div>
      </div>
    );
  }
  if (!b) return <div className="page narrow"><Skeletons count={1} tall /></div>;

  const ev = b.event;
  const seats = b.seats.map((s) => `${s.row}${s.number}`).sort(seatSort);
  const valid = b.status === "confirmed";

  return (
    <div className="page ticket-page">
      <Link to="/bookings" className="back no-print"><Icon name="back" /> My tickets</Link>

      {params.get("new") && valid && (
        <div className="going no-print" role="status">
          <span className="check"><Icon name="check" /></span>
          <div>
            <h2>You're going</h2>
            <p className="muted">Show this QR code at the entrance. It's also saved under My tickets.</p>
          </div>
        </div>
      )}

      <article className="e-ticket">
        <div className="e-ticket-main">
          {ev && <Cover ev={ev} className="e-cover" />}
          <div className="e-body">
            <h1>{ev?.title || "Event removed"}</h1>
            {ev && (
              <dl className="e-facts">
                <div><dt>Date</dt><dd>{formatDay(ev.date)}</dd></div>
                <div><dt>Time</dt><dd>{formatTime(ev.date)}</dd></div>
                <div className="wide"><dt>Venue</dt><dd>{ev.venue}</dd></div>
                <div><dt>Name</dt><dd>{b.attendee?.name || "—"}</dd></div>
                <div>
                  <dt>{b.payment?.status === "refunded" ? "Refunded" : b.payment?.status === "paid" ? "Paid" : "Price"}</dt>
                  <dd>{b.payment?.status === "free" ? "Free" : formatPrice(b.total)}</dd>
                </div>
                <div className="wide">
                  <dt>{seats.length ? (seats.length === 1 ? "Seat" : "Seats") : "Admission"}</dt>
                  <dd>{seats.length ? seats.join(", ") : `${b.quantity} × General admission`}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
        <div className="e-ticket-stub">
          {valid ? (
            <>
              <div className="qr"><QRCodeSVG value={b.ticketToken} size={168} level="M" marginSize={0} /></div>
              <p className="code">{bookingCode(b._id)}</p>
              <p className="tiny muted">
                {b.checkedInAt ? `Used at the entrance, ${formatTime(b.checkedInAt)}` : `Admits ${b.quantity}`}
              </p>
            </>
          ) : (
            <>
              <span className="stamp static">{b.status === "cancelled" ? "Cancelled" : "Not valid"}</span>
              <p className="code">{bookingCode(b._id)}</p>
            </>
          )}
        </div>
      </article>

      <div className="ticket-actions no-print">
        {valid && <button className="btn btn-dark" onClick={() => window.print()}>Print or save as PDF</button>}
        {ev && <Link to={`/events/${ev._id}`} className="btn btn-ghost">Event details</Link>}
      </div>
    </div>
  );
}
