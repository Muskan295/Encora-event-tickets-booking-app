import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, bookingCode, formatDay, formatPrice, formatTime } from "../api.js";
import Icon from "../components/Icon.jsx";
import Ticket, { Skeletons } from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

export default function MyBookings() {
  usePageTitle("My tickets");
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(null);
  const [notice, setNotice] = useState("");

  const load = () => api("/bookings/my").then(setBookings).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const cancel = async (b) => {
    const paidOnline = b.payment?.status === "paid";
    const question = `Cancel your booking for ${b.event?.title}? Your seats will go back on sale.` +
      (paidOnline ? ` ${formatPrice(b.total)} will be refunded to your original payment method.` : "");
    if (!window.confirm(question)) return;
    setCancelling(b._id);
    setError("");
    setNotice("");
    try {
      const res = await api(`/bookings/${b._id}/cancel`, { method: "PATCH" });
      if (res.refund) {
        setNotice(res.refund.ok
          ? `Booking cancelled. ${formatPrice(res.refund.amount)} has been refunded.`
          : "Booking cancelled. The refund didn't go through automatically; we'll process it manually.");
      }
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setCancelling(null);
    }
  };

  const upcoming = bookings?.filter((b) => b.status === "confirmed" && b.event && new Date(b.event.date) >= new Date()).length;

  return (
    <div className="page">
      <div className="page-head">
        <h1>My tickets</h1>
        {bookings?.length > 0 && (
          <p className="muted">{upcoming ? `${upcoming} upcoming ${upcoming === 1 ? "booking" : "bookings"}.` : "No upcoming bookings."} Open a ticket to show its QR code at the entrance.</p>
        )}
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {bookings?.length === 0 && (
        <div className="empty">
          <h3>No tickets yet</h3>
          <p>When you book an event, your tickets show up here.</p>
          <Link to="/" className="btn btn-dark">Find an event</Link>
        </div>
      )}

      <div className="ticket-list">
        {!bookings && !error && <Skeletons count={3} />}
        {bookings?.map((b) => {
          const past = b.event && new Date(b.event.date) < new Date();
          const cancelled = b.status === "cancelled";
          const held = b.status === "held";
          const seatLabels = b.seats
            .map((s) => `${s.row}${s.number}`)
            .sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
          return (
            <Ticket
              key={b._id}
              className={`booking-ticket ${cancelled ? "ticket-cancelled" : ""}`}
              stub={
                <>
                  <div>
                    <p className="stub-label">Booking code</p>
                    <span className="code">{bookingCode(b._id)}</span>
                  </div>
                  <span className="price num">{formatPrice(b.total)}</span>
                  {held ? (
                    <Link to={`/checkout/${b._id}`} className="btn btn-primary btn-sm">Finish checkout</Link>
                  ) : !cancelled && (
                    <Link to={`/tickets/${b._id}`} className="btn btn-dark btn-sm">View ticket</Link>
                  )}
                  {!cancelled && !held && !past && !b.checkedInAt && (
                    <button className="btn btn-danger btn-sm" disabled={cancelling === b._id} onClick={() => cancel(b)}>
                      {cancelling === b._id ? "Cancelling…" : "Cancel"}
                    </button>
                  )}
                </>
              }
            >
              {cancelled ? (
                <span className="stamp">{b.payment?.status === "refunded" ? "Cancelled · Refunded" : "Cancelled"}</span>
              ) : (
                <span className={`status badge badge-${held ? "held" : past || b.checkedInAt ? "past" : "ok"}`}>
                  {held ? "Not finished" : b.checkedInAt ? "Checked in" : past ? "Attended" : "Confirmed"}
                </span>
              )}
              <h3>
                {b.event ? <Link to={`/events/${b.event._id}`}>{b.event.title}</Link> : "Event removed"}
              </h3>
              {b.event && (
                <ul className="meta">
                  <li><Icon name="calendar" /><span>{formatDay(b.event.date)}, {formatTime(b.event.date)}</span></li>
                  <li><Icon name="pin" /><span>{b.event.venue}</span></li>
                </ul>
              )}
              {cancelled && b.cancelledBy === "organizer" && (
                <p className="small muted">
                  The organizer cancelled this event{b.payment?.status === "refunded" ? " and you were refunded in full" : ""}.
                  {b.cancelReason && <> “{b.cancelReason}”</>}
                </p>
              )}
              <div className="chips">
                {seatLabels.length > 0
                  ? seatLabels.map((l) => <span className="chip" key={l}>{l}</span>)
                  : <span className="chip">{b.quantity} × General admission</span>}
              </div>
            </Ticket>
          );
        })}
      </div>
    </div>
  );
}
