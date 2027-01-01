import { Link } from "react-router-dom";
import { formatPrice, formatTime } from "../api.js";
import Cover from "./Cover.jsx";
import Icon from "./Icon.jsx";
import Ticket from "./Ticket.jsx";

// One event in the listing, printed as a ticket with a date stub.
export default function EventTicket({ ev }) {
  const d = new Date(ev.date);
  const soldOut = ev.available <= 0;
  const low = !soldOut && ev.totalTickets && ev.available / ev.totalTickets <= 0.15;
  const general = ev.seatingType === "general";

  return (
    <Ticket
      as={Link}
      to={`/events/${ev._id}`}
      className={`event-ticket ${soldOut ? "is-soldout" : ""}`}
      stub={
        <>
          <span className="stub-month">{d.toLocaleString(undefined, { month: "short" })}</span>
          <span className="stub-day num">{d.getDate()}</span>
          <span className="stub-weekday">{d.toLocaleString(undefined, { weekday: "long" })}</span>
        </>
      }
    >
      {soldOut && <span className="stamp">Sold out</span>}
      <Cover ev={ev} />
      <span className="tag">
        <Icon name={general ? "users" : "seat"} />
        {ev.category && ev.category !== "Other" ? `${ev.category}, ` : ""}{general ? "general admission" : "reserved seating"}
      </span>
      <h3>{ev.title}</h3>
      <ul className="meta">
        <li><Icon name="pin" /><span>{ev.venue}</span></li>
        <li><Icon name="clock" /><span>{formatTime(ev.date)}</span></li>
      </ul>
      <div className="event-foot">
        <span className="price">{ev.price > 0 ? formatPrice(ev.price) : "Free"} {ev.price > 0 && <small>per ticket</small>}</span>
        {!soldOut && (
          <span className={`avail ${low ? "low" : ""}`}>
            {low ? `Only ${ev.available} left` : `${ev.available.toLocaleString()} ${general ? "tickets" : "seats"} left`}
          </span>
        )}
      </div>
    </Ticket>
  );
}
