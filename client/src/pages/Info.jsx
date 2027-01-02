import { Link } from "react-router-dom";
import { BRAND, SUPPORT_EMAIL } from "../brand.js";
import usePageTitle from "../usePageTitle.js";

// About, contact, help and policy pages, linked from the footer.
// The Terms, Privacy and Refunds text is a plain-language starting point:
// have it checked before you take real payments.
const UPDATED = "2 January 2027";
const Mail = () => <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

function InfoPage({ title, lede, children, updated }) {
  usePageTitle(title);
  return (
    <div className="page info-page">
      <h1>{title}</h1>
      {lede && <p className="info-lede">{lede}</p>}
      {updated && <p className="info-updated">Last updated {UPDATED}</p>}
      {children}
    </div>
  );
}

export function About() {
  return (
    <InfoPage title={`About ${BRAND}`}
      lede={`${BRAND} sells tickets for gigs, stand-up, theatre, workshops and college fests, and lets you pick the exact seat you want.`}>
      <h2>For people going out</h2>
      <p>Every seated event has a live seat map, so the seat you see as free really is free. We hold your seats for 10 minutes while you pay, email your ticket with a QR code, and you can cancel for a full refund right up until the event starts.</p>
      <h2>For organizers</h2>
      <p>Anyone running an event can apply to sell tickets. Once approved, you can publish an event with a seat map or a simple ticket limit, take payments online, see sales day by day, download your guest list and scan tickets at the door from your phone.</p>
      <p><Link to="/become-organizer" className="btn btn-dark">Apply to sell tickets</Link></p>
    </InfoPage>
  );
}

export function Contact() {
  return (
    <InfoPage title="Contact us" lede="Questions about a booking, a refund or selling tickets? Write to us and we'll reply within two working days.">
      <div className="contact-grid">
        <div className="card">
          <h3>Bookings and refunds</h3>
          <p>Include your booking code (it starts with #) so we can find it quickly.</p>
          <p style={{ marginTop: 10 }}><Mail /></p>
        </div>
        <div className="card">
          <h3>Selling tickets</h3>
          <p>For help with your organizer account, an event or payouts.</p>
          <p style={{ marginTop: 10 }}><Mail /></p>
        </div>
      </div>
      <h2>On the day of the event</h2>
      <p>For questions about entry times, parking or the venue itself, contact the organizer. Their details are on your ticket email.</p>
    </InfoPage>
  );
}

const FAQS = [
  ["How do I pick my seat?", "Open a seated event and tap free seats on the map. Seats turn yellow when you've picked them. You can pick up to 10 per booking."],
  ["What does general admission mean?", "There are no fixed seats. You choose how many tickets you need, and places at the venue are first come, first served."],
  ["How long are my seats held?", "For 10 minutes from when you press Continue. If you don't finish paying in that time, the seats are released for others."],
  ["Where is my ticket?", "We email it to you as soon as you've paid. It's also under My tickets, where you can show the QR code at the entrance or print it."],
  ["Can I cancel?", "Yes, from My tickets, any time before the event starts, as long as the ticket hasn't been scanned. You get a full refund to the way you paid."],
  ["What if the organizer cancels the event?", "Everyone who booked gets a full refund automatically and an email telling them, so you don't need to do anything."],
  ["What if the date or venue changes?", "We email everyone who has a ticket. If the new time doesn't work for you, you can cancel for a full refund."],
  ["Why do I need to confirm my email?", "So your tickets and refund notices reach you. Use the link in the welcome email, or ask for a new one from the note at the top of the page."],
  ["How do I sell tickets for my event?", "Apply from Sell tickets. Tell us a little about what you run, and once an admin approves you, you can publish events straight away."],
];

export function Faq() {
  return (
    <InfoPage title="Help and FAQ" lede={<>Can't find your answer here? Write to <Mail />.</>}>
      <div className="faq">
        {FAQS.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </InfoPage>
  );
}

export function Terms() {
  return (
    <InfoPage title="Terms of use" updated>
      <p>These terms apply when you use {BRAND} to browse, book or sell tickets. By creating an account you agree to them.</p>
      <h2>Your account</h2>
      <ul>
        <li>Give your real name and an email address you can read. Keep your password to yourself.</li>
        <li>You are responsible for bookings made from your account. If you think someone else has used it, change your password and log out of all devices from Settings.</li>
      </ul>
      <h2>Buying tickets</h2>
      <ul>
        <li>{BRAND} sells tickets on behalf of the organizer. The organizer runs the event and is responsible for it.</li>
        <li>A booking is confirmed only once payment succeeds and you see your ticket. Prices shown include all taxes and fees.</li>
        <li>Each ticket admits one person once. Don't copy or resell tickets; a ticket scanned once can't be used again.</li>
        <li>Cancellations and refunds follow our <Link to="/refunds">refund policy</Link>.</li>
      </ul>
      <h2>Selling tickets</h2>
      <ul>
        <li>Organizers must describe their event accurately, hold any permissions the event needs, and honour every ticket sold.</li>
        <li>If you cancel an event, every ticket holder is refunded in full.</li>
        <li>We may pause or remove an event, or close an organizer account, if an event is misleading, unsafe or unlawful.</li>
      </ul>
      <h2>Things you must not do</h2>
      <ul>
        <li>Use bots or scripts to book tickets, hold seats you don't intend to buy, or get around booking limits.</li>
        <li>Try to break into accounts or interfere with how the site works.</li>
      </ul>
      <h2>Changes and contact</h2>
      <p>We may update these terms and will change the date above when we do. Questions: <Mail />.</p>
    </InfoPage>
  );
}

export function Privacy() {
  return (
    <InfoPage title="Privacy policy" updated>
      <p>This explains what we collect when you use {BRAND}, why, and what you can do about it.</p>
      <h2>What we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, email address and a scrambled (hashed) copy of your password. We never store your password itself. If you add them in Settings, also your phone number and home city.</li>
        <li><b>Bookings:</b> which events you booked, your seats, and the attendee name, email and phone you enter at checkout.</li>
        <li><b>Payments:</b> the amount and a payment reference from our payment provider. Card and bank details go straight to the provider; we never see or store them.</li>
        <li><b>Organizer applications:</b> what you tell us about the events you run.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To issue tickets, send booking, change and refund emails, and keep your account secure (for example, warning you about repeated wrong passwords).</li>
        <li>To share attendee names and contact details with the organizer of an event you booked, so they can check you in and reach you about the event.</li>
      </ul>
      <p>We don't sell your data or use it for advertising.</p>
      <h2>Cookies and storage</h2>
      <p>We store a login token in your browser so you stay logged in. We don't use tracking or advertising cookies.</p>
      <h2>Your choices</h2>
      <p>You can change your name, phone, city and password from Settings. To get a copy of your data or have your account deleted, write to <Mail />.</p>
    </InfoPage>
  );
}

export function Refunds() {
  return (
    <InfoPage title="Refunds and cancellations" updated
      lede="You can cancel any ticket for a full refund until the event starts.">
      <h2>If you cancel</h2>
      <ul>
        <li>Cancel from My tickets any time before the event's start time, as long as the ticket hasn't been scanned at the entrance.</li>
        <li>You get back the full amount you paid, to the same card, UPI or account you paid with. You'll get an email confirming it.</li>
        <li>Refunds usually reach you in 5 to 7 working days, depending on your bank.</li>
        <li>Tickets can't be cancelled once the event has started or after they've been scanned.</li>
      </ul>
      <h2>If the organizer cancels</h2>
      <p>Everyone who booked is refunded in full automatically and gets an email. You don't need to do anything.</p>
      <h2>If the date, time or venue changes</h2>
      <p>We email every ticket holder with the new details. Your ticket stays valid; if the change doesn't work for you, cancel for a full refund before the event starts.</p>
      <h2>If a payment goes wrong</h2>
      <p>If money left your account but you didn't get a ticket (for example, your seat hold ran out while you were paying), we refund it automatically. If you don't see it within 7 working days, write to <Mail /> with the payment details.</p>
    </InfoPage>
  );
}
