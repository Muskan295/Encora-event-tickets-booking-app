import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatPrice } from "../api.js";
import Cover from "./Cover.jsx";

const LIVE_MS = 8000; // how often the live seat panel checks for new bookings

const shortDay = (d) => new Date(d).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const city = (venue = "") => venue.split(",").pop().trim();

// The top of the home page: the coming events set as a gig lineup poster,
// beside a seat map that fills in as people book.
export default function HomeHero({ events }) {
  const lineup = useMemo(() => events
    .filter((e) => e.available > 0 && e.salesOpen !== false)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 6), [events]);

  // The seated event selling fastest gets the live panel
  const live = useMemo(() => events
    .filter((e) => e.seatingType === "seated" && e.available > 0 && e.salesOpen !== false)
    .sort((a, b) => b.soldTickets / b.totalTickets - a.soldTickets / a.totalTickets || new Date(a.date) - new Date(b.date))[0],
  [events]);

  const [active, setActive] = useState(0);
  if (!lineup.length) return null;

  return (
    <section className="lineup-hero" aria-labelledby="lineup-h">
      <div className="lineup-bg" aria-hidden="true">
        {lineup.map((ev, i) => (
          <div key={ev._id} className={`lineup-bg-img ${i === active ? "on" : ""}`}>
            <Cover ev={ev} showTitle={false} />
          </div>
        ))}
      </div>
      <div className="lineup-inner">
        <div className="lineup">
          <h1 id="lineup-h" className="lineup-lede">Coming up. Pick a night, then pick your seat.</h1>
          <ol className="lineup-list">
            {lineup.map((ev, i) => (
              <li key={ev._id} className={`tier-${i === 0 ? 1 : i < 3 ? 2 : 3}`}>
                <Link to={`/events/${ev._id}`} className={i === active ? "on" : ""}
                  onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>
                  <span className="lineup-name">{ev.title}</span>
                  <span className="lineup-when">{shortDay(ev.date)}, {city(ev.venue)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
        {live && <LiveSeats ev={live} />}
      </div>
    </section>
  );
}

// A small, read-only seat map that refreshes itself. Seats booked since the
// last check flash pink, so you can watch a show sell.
function LiveSeats({ ev }) {
  const [data, setData] = useState(null);
  const [fresh, setFresh] = useState(() => new Set());
  const seen = useRef(null);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const d = await api(`/events/${ev._id}`);
        if (stop) return;
        const booked = new Set(d.seats.filter((s) => s.status === "booked").map((s) => s._id));
        if (seen.current) setFresh(new Set([...booked].filter((id) => !seen.current.has(id))));
        seen.current = booked;
        setData(d);
      } catch { /* keep the last map we had */ }
    };
    load();
    const t = setInterval(load, LIVE_MS);
    return () => { stop = true; clearInterval(t); };
  }, [ev._id]);

  const e = data?.event || ev;
  const seats = data?.seats || [];
  const grid = useMemo(() => {
    const at = Object.fromEntries(seats.map((s) => [`${s.row}${s.number}`, s]));
    const out = [];
    for (let r = 0; r < e.rows; r++) {
      for (let n = 1; n <= e.seatsPerRow; n++) out.push(at[`${String.fromCharCode(65 + r)}${n}`]);
    }
    return out;
  }, [seats, e.rows, e.seatsPerRow]);

  return (
    <aside className="live-seats" aria-label={`Seats selling now for ${e.title}`}>
      <p className="live-status"><span className="live-dot" aria-hidden="true" />Selling now</p>
      <h2 className="live-title">{e.title}</h2>
      <p className="live-venue">{e.venue}, {shortDay(e.date)}</p>
      <div className="live-stage" aria-hidden="true">Stage</div>
      <div className="live-map" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${e.seatsPerRow}, 1fr)` }}>
        {grid.map((s, i) => (
          <span key={s?._id || i}
            className={!s ? "gap" : s.status === "booked" ? (fresh.has(s._id) ? "taken fresh" : "taken") : ""} />
        ))}
      </div>
      <p className="live-left" aria-live="polite">
        <strong className="num">{e.available.toLocaleString()}</strong> of {e.totalTickets.toLocaleString()} seats left
      </p>
      <Link to={`/events/${e._id}`} className="btn btn-primary btn-block">Choose your seats{e.price > 0 ? `, ${formatPrice(e.price)}` : ""}</Link>
    </aside>
  );
}
