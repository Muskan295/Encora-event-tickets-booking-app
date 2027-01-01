import { Link } from "react-router-dom";
import { BRAND, TAGLINE } from "../brand.js";
import Logo from "./Logo.jsx";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Link to="/" className="brand"><Logo /><span className="brand-word">{BRAND}</span></Link>
          <p>{TAGLINE}</p>
        </div>
        <div>
          <h4>Go out</h4>
          <ul>
            <li><Link to="/">All events</Link></li>
            <li><Link to="/bookings">My tickets</Link></li>
          </ul>
        </div>
        <div>
          <h4>Host an event</h4>
          <ul>
            <li><Link to="/become-organizer">Become an organizer</Link></li>
            <li><Link to="/organizer">Organizer dashboard</Link></li>
          </ul>
        </div>
        <div className="footer-base">© {new Date().getFullYear()} {BRAND}.</div>
      </div>
    </footer>
  );
}
