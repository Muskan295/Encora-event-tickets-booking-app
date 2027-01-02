import { Link } from "react-router-dom";
import { formatPrice } from "../api.js";
import Cover from "./Cover.jsx";

// One event in the listing: a portrait poster with a date tab, then the details.
export default function EventTicket({ ev, size = "" }) {
  const d = new Date(ev.date);
  const soldOut = ev.available <= 0;
  const paused = ev.salesOpen === false;
  const low = !soldOut && ev.totalTickets && ev.available / ev.totalTickets <= 0.15;

  return (
    <Link to={`/events/${ev._id}`} className={`poster-card ${size} ${soldOut ? "is-soldout" : ""}`}>
      <div className="poster-frame">
        <Cover ev={ev} className="poster-img" />
        <span className="date-tab">
          <span className="date-day num">{d.getDate()}</span>
          <span className="date-month">{d.toLocaleString("en-IN", { month: "short" })}</span>
        </span>
        {soldOut ? <span className="flag flag-out">Sold out</span>
          : paused ? <span className="flag">Sales paused</span>
          : low ? <span className="flag flag-low">{ev.available} left</span> : null}
      </div>
      <h3 className="poster-name">{ev.title}</h3>
      <p className="poster-meta">
        {d.toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit" })}, {ev.venue}
      </p>
      <p className="poster-price">{ev.price > 0 ? formatPrice(ev.price) : "Free entry"}</p>
    </Link>
  );
}
