import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { BRAND } from "../brand.js";
import Logo from "./Logo.jsx";
import Icon from "./Icon.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]); // close the mobile menu after navigating

  const initials = user?.name?.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand" aria-label={`${BRAND} home`}>
          <Logo /><span className="brand-word">{BRAND}</span>
        </Link>
        <button className="nav-toggle" aria-expanded={open} aria-controls="nav-links"
          aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? "close" : "menu"} />
        </button>
        <nav id="nav-links" className={`nav-links ${open ? "open" : ""}`}>
          <NavLink to="/" end>Events</NavLink>
          {user && <NavLink to="/bookings">My tickets</NavLink>}
          {user?.role === "organizer" && <NavLink to="/organizer">Dashboard</NavLink>}
          {user?.role === "user" && (
            <NavLink to="/become-organizer">
              {user.organizerRequest?.status === "pending" ? "Application pending" : "Host an event"}
            </NavLink>
          )}
          {user?.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
          {user ? (
            <>
              <NavLink to="/account" className="nav-user" title={`${user.email}: account settings`}>
                <span className="avatar" aria-hidden="true">{initials}</span>
                {user.name.split(" ")[0]}
              </NavLink>
              <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate("/"); }}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/register" className="btn btn-dark btn-sm">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
