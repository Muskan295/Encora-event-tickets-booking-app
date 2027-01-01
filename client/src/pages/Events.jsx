import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, CATEGORIES } from "../api.js";
import EventTicket from "../components/EventTicket.jsx";
import Icon from "../components/Icon.jsx";
import Ticket, { Skeletons } from "../components/Ticket.jsx";

const WHEN = [
  ["any", "Any date"],
  ["week", "Next 7 days"],
  ["weekend", "This weekend"],
  ["month", "Next 30 days"],
];
const KIND = [
  ["all", "All"],
  ["seated", "Reserved seating"],
  ["general", "General admission"],
];

const DAY = 86400000;
function matchesWhen(date, when) {
  if (when === "any") return true;
  const now = new Date();
  const d = new Date(date);
  if (when === "week") return d - now <= 7 * DAY;
  if (when === "month") return d - now <= 30 * DAY;
  // weekend: the coming Saturday and Sunday (or today, if it already is the weekend)
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const toSat = (6 - start.getDay()) % 7;
  const sat = new Date(start.getTime() + (start.getDay() === 0 ? -1 : toSat) * DAY);
  const mon = new Date(sat.getTime() + 2 * DAY);
  return d >= sat && d < mon;
}

export default function Events() {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState("any");
  const [kind, setKind] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("soonest");

  useEffect(() => {
    api("/events").then(setEvents).catch((e) => setError(e.message));
  }, []);

  const shown = useMemo(() => {
    if (!events) return null;
    const q = query.trim().toLowerCase();
    const list = events.filter((e) =>
      (!q || [e.title, e.venue, e.description].some((v) => v?.toLowerCase().includes(q))) &&
      (kind === "all" || e.seatingType === kind) &&
      (category === "all" || (e.category || "Other") === category) &&
      matchesWhen(e.date, when)
    );
    const by = {
      soonest: (a, b) => new Date(a.date) - new Date(b.date),
      cheapest: (a, b) => a.price - b.price,
      popular: (a, b) => (b.soldTickets / b.totalTickets || 0) - (a.soldTickets / a.totalTickets || 0),
    }[sort];
    return [...list].sort(by);
  }, [events, query, when, kind, category, sort]);

  const next = events?.filter((e) => e.available > 0).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  const filtered = query || when !== "any" || kind !== "all" || category !== "all";
  const reset = () => { setQuery(""); setWhen("any"); setKind("all"); setCategory("all"); };
  // Only offer categories that have events
  const usedCategories = CATEGORIES.filter((c) => events?.some((e) => (e.category || "Other") === c));

  return (
    <div className="page">
      <Ticket
        className="hero"
        stub={
          next ? (
            <div>
              <p className="stub-label">Next up</p>
              <div className="stub-month">{new Date(next.date).toLocaleString(undefined, { month: "long" })}</div>
              <div className="stub-day num">{new Date(next.date).getDate()}</div>
              <p className="stub-title"><Link to={`/events/${next._id}`}>{next.title}</Link></p>
              <p className="stub-label">{next.venue}</p>
            </div>
          ) : (
            <div>
              <p className="stub-label">Admit one</p>
              <div className="stub-day">{events ? "Soon" : ""}</div>
            </div>
          )
        }
      >
        <h1>Pick an event. Pick your seat.</h1>
        <p className="hero-lede">
          Theatre, concerts and college fests. See the live seat map and choose exactly where you'll sit.
        </p>
        <div className="search-box" role="search">
          <Icon name="search" />
          <label className="visually-hidden" htmlFor="search">Search events</label>
          <input
            id="search"
            type="search"
            placeholder="Search by event, venue or artist"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </Ticket>

      {usedCategories.length > 1 && (
        <nav className="categories" aria-label="Categories">
          {[["all", "Everything"], ...usedCategories.map((c) => [c, c])].map(([v, l]) => (
            <button key={v} className="category" aria-pressed={category === v} onClick={() => setCategory(v)}>{l}</button>
          ))}
        </nav>
      )}

      <div className="filters">
        <div className="pill-group" role="group" aria-label="When">
          {WHEN.map(([v, l]) => (
            <button key={v} className="pill" aria-pressed={when === v} onClick={() => setWhen(v)}>{l}</button>
          ))}
        </div>
        <div className="pill-group" role="group" aria-label="Ticket type">
          {KIND.map(([v, l]) => (
            <button key={v} className="pill" aria-pressed={kind === v} onClick={() => setKind(v)}>{l}</button>
          ))}
        </div>
        <label className="visually-hidden" htmlFor="sort">Sort events</label>
        <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="soonest">Soonest first</option>
          <option value="cheapest">Lowest price</option>
          <option value="popular">Selling fast</option>
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {shown && shown.length === 0 ? (
        <div className="empty">
          {filtered ? (
            <>
              <h3>No events match these filters</h3>
              <p>Try a different date or clear your search.</p>
              <button className="btn btn-ghost" onClick={reset}>Clear filters</button>
            </>
          ) : (
            <>
              <h3>No upcoming events yet</h3>
              <p>Organizers are setting things up. Want to host one yourself?</p>
              <Link to="/become-organizer" className="btn btn-dark">Host an event</Link>
            </>
          )}
        </div>
      ) : (
        <div className="grid" aria-busy={!events && !error}>
          {shown ? shown.map((ev) => <EventTicket key={ev._id} ev={ev} />) : !error && <Skeletons />}
        </div>
      )}

      <section className="how" aria-label="How booking works">
        {[
          ["Find an event", "Search by name or venue, or filter by date and ticket type."],
          ["Choose your seats", "The seat map updates live, so a seat you see as free is really free."],
          ["Show your ticket", "Your tickets are saved under My tickets. Cancel any time before the event."],
        ].map(([t, d], i) => (
          <div key={t}>
            <h3><span className="how-num">{i + 1}</span>{t}</h3>
            <p>{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
