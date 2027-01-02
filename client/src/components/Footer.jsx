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
            <li><Link to="/faq">Help and FAQ</Link></li>
          </ul>
        </div>
        <div>
          <h4>Sell tickets</h4>
          <ul>
            <li><Link to="/become-organizer">Become an organizer</Link></li>
            <li><Link to="/organizer">Organizer dashboard</Link></li>
            <li><Link to="/organizer/check-in">Scan tickets</Link></li>
          </ul>
        </div>
        <div>
          <h4>{BRAND}</h4>
          <ul>
            <li><Link to="/about">About us</Link></li>
            <li><Link to="/contact">Contact</Link></li>
          </ul>
        </div>
        <div className="footer-base">
          <span>© {new Date().getFullYear()} {BRAND}. Prices include all taxes.</span>
          <span>
            <Link to="/terms">Terms</Link> &nbsp; <Link to="/privacy">Privacy</Link> &nbsp; <Link to="/refunds">Refunds and cancellations</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
