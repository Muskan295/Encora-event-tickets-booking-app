import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { Link } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import Ticket, { Skeletons } from "./components/Ticket.jsx";
import Events from "./pages/Events.jsx";
import EventDetail from "./pages/EventDetail.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import Organizer from "./pages/Organizer.jsx";
import BecomeOrganizer from "./pages/BecomeOrganizer.jsx";
import Admin from "./pages/Admin.jsx";
import Checkout from "./pages/Checkout.jsx";
import TicketView from "./pages/TicketView.jsx";
import CheckIn from "./pages/CheckIn.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import VerifyBanner from "./components/VerifyBanner.jsx";
import Account from "./pages/Account.jsx";
import OrganizerEvent from "./pages/OrganizerEvent.jsx";
import { About, Contact, Faq, Terms, Privacy, Refunds } from "./pages/Info.jsx";
import usePageTitle from "./usePageTitle.js";

// Sends logged-out users to /login and remembers where they were going.
// `role` limits a page to organizers or admins.
function RequireAuth({ children, role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page"><Skeletons count={2} /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role === "organizer" && user.role !== "organizer") return <Navigate to="/become-organizer" replace />;
  if (role === "admin" && user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

// Start each new page at the top
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Navbar />
      <VerifyBanner />
      <main>
        <Routes>
          <Route path="/" element={<Events />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/settings" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/account" element={<Navigate to="/settings" replace />} />
          <Route path="/bookings" element={<RequireAuth><MyBookings /></RequireAuth>} />
          <Route path="/checkout/:id" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/tickets/:id" element={<RequireAuth><TicketView /></RequireAuth>} />
          <Route path="/organizer/check-in" element={<RequireAuth role="organizer"><CheckIn /></RequireAuth>} />
          <Route path="/become-organizer" element={<RequireAuth><BecomeOrganizer /></RequireAuth>} />
          <Route path="/organizer/events/:id" element={<RequireAuth role="organizer"><OrganizerEvent /></RequireAuth>} />
          <Route path="/organizer" element={<RequireAuth role="organizer"><Organizer /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refunds" element={<Refunds />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="page not-found">
      <Ticket stub={<span className="stub-day">404</span>}>
        <h1>This page isn't on the programme</h1>
        <p className="muted">The link may be old, or the event may have been removed.</p>
      </Ticket>
      <Link to="/" className="btn btn-dark">See all events</Link>
    </div>
  );
}
