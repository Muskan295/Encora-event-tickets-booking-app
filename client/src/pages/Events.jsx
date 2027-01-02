import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, CATEGORIES } from "../api.js";
import { BRAND } from "../brand.js";
import EventTicket from "../components/EventTicket.jsx";
import HomeHero from "../components/HomeHero.jsx";
import Icon from "../components/Icon.jsx";
import { Skeletons } from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";
import { useAuth } from "../auth.jsx";
import { inCity } from "../cities.js";

const WHEN = [
  ["any", "Any date"],
  ["weekend", "This weekend"],
  ["week", "Next 7 days"],
  ["month", "Next 30 days"],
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
  usePageTitle(null);
  const { user } = useAuth();
  const city = user?.city || "";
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

  const local = useMemo(() => (city ? (events || []).filter((e) => inCity(e.venue, city)) : [])
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [events, city]);

  const weekend = useMemo(() => (events || []).filter((e) => matchesWhen(e.date, "weekend"))
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [events]);

  const filtered = query || when !== "any" || kind !== "all" || category !== "all";
  const reset = () => { setQuery(""); setWhen("any"); setKind("all"); setCategory("all"); };
  const usedCategories = CATEGORIES.filter((c) => events?.some((e) => (e.category || "Other") === c));

  return (
    <>
      {events ? <HomeHero events={events} /> : !error && <div className="hero-skeleton" />}

      <div className="page home">
        <div className="finder">
          <div className="search-box" role="search">
            <Icon name="search" />
            <label className="visually-hidden" htmlFor="search">Search events</label>
            <input id="search" type="search" placeholder="Search events, artists or venues"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {usedCategories.length > 1 && (
            <nav className="categories" aria-label="Categories">
              {[["all", "All events"], ...usedCategories.map((c) => [c, c])].map(([v, l]) => (
                <button key={v} className="category" aria-pressed={category === v} onClick={() => setCategory(v)}>{l}</button>
              ))}
            </nav>
          )}
        </div>

        {!filtered && city && events && (local.length ? (
          <section className="rail" aria-labelledby="local-h">
            <div className="section-title">
              <h2 id="local-h">Coming up in {city}</h2>
              <Link to="/settings" className="link-btn">Change city</Link>
            </div>
            <div className="rail-track">
              {local.slice(0, 8).map((ev) => <EventTicket key={ev._id} ev={ev} size="poster-sm" />)}
            </div>
          </section>
        ) : (
          <p className="city-note">
            Nothing coming up in {city} yet, so here's everything else. <Link to="/settings">Change city</Link>
          </p>
        ))}

        {!filtered && weekend.length >= 2 && (
          <section className="rail" aria-labelledby="weekend-h">
            <div className="section-title">
              <h2 id="weekend-h">This weekend</h2>
              <button className="link-btn" onClick={() => setWhen("weekend")}>See all {weekend.length}</button>
            </div>
            <div className="rail-track">
              {weekend.slice(0, 8).map((ev) => <EventTicket key={ev._id} ev={ev} size="poster-sm" />)}
            </div>
          </section>
        )}

        <section aria-labelledby="all-h">
          <div className="section-title">
            <h2 id="all-h">
              {category !== "all" ? category : "All events"}
              {shown && <span className="count num">{shown.length}</span>}
            </h2>
            <div className="filters">
              <div className="pill-group" role="group" aria-label="When">
                {WHEN.map(([v, l]) => (
                  <button key={v} className="pill" aria-pressed={when === v} onClick={() => setWhen(v)}>{l}</button>
                ))}
              </div>
              <label className="visually-hidden" htmlFor="kind">Ticket type</label>
              <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="all">Any seating</option>
                <option value="seated">Pick your seat</option>
                <option value="general">General admission</option>
              </select>
              <label className="visually-hidden" htmlFor="sort">Sort events</label>
              <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="soonest">Soonest first</option>
                <option value="cheapest">Lowest price</option>
                <option value="popular">Selling fast</option>
              </select>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          {shown && shown.length === 0 ? (
            <div className="empty">
              {filtered ? (
                <>
                  <h3>Nothing matches that</h3>
                  <p>Try another date or category, or clear your search.</p>
                  <button className="btn btn-ghost" onClick={reset}>Clear filters</button>
                </>
              ) : (
                <>
                  <h3>No upcoming events yet</h3>
                  <p>New shows are added all the time. Running one yourself?</p>
                  <Link to="/become-organizer" className="btn btn-dark">Sell tickets on {BRAND}</Link>
                </>
              )}
            </div>
          ) : (
            <div className="grid" aria-busy={!events && !error}>
              {shown ? shown.map((ev) => <EventTicket key={ev._id} ev={ev} />) : !error && <Skeletons count={8} />}
            </div>
          )}
        </section>

        <section className="host-band">
          <div>
            <h2>Running a show, a gig or a college fest?</h2>
            <p>Publish it in minutes with a seat map or a simple ticket limit. Get paid online, scan tickets at the door, and see who's coming.</p>
          </div>
          <Link to="/become-organizer" className="btn btn-primary btn-lg">Sell tickets on {BRAND}</Link>
        </section>
      </div>
    </>
  );
}
