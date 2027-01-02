# Ticketing App

Event ticket booking platform with a live seat map (MERN stack).

- `client/` – React (Vite)
- `server/` – Node + Express + MongoDB (uses its own database, `ticketing`)

## Features

- Browse and search upcoming events
- Two kinds of events:
  - **Seat map** (theatre, hall): people pick exact seats on a live map
  - **Capacity only** (concert, standing): no seats, people choose how many tickets
- Event cover images and categories (Music, Comedy, Theatre, Sports, Workshop, Festival); filter by category, date and ticket type
- Up to 10 tickets per booking; seats and capacity can never be oversold, even when many people book at once
- Checkout with a 10-minute hold: choosing seats reserves them while you fill in the attendee details.
  Unfinished checkouts expire and the seats go back on sale (the server sweeps every 15 seconds)
- E-tickets with a QR code, printable or saved as PDF. The code is signed with `JWT_SECRET`, so it can't be faked
- Check-in page for organizers: scan a ticket (phone camera, or any scanner that types the code) and each ticket gets in only once
- My tickets: see, open and cancel your bookings (seats/tickets go back on sale)
- Organizer dashboard: create events and track sales. Open an event to:
  - see tickets sold, sales, refunds, door check-ins and a 14-day sales chart
  - edit its details (ticket holders are emailed if the date, time or venue changes;
    price changes only affect new bookings; seat maps can't change once created)
  - pause and resume ticket sales
  - search the attendee list and download it as a CSV for Excel / Google Sheets
  - cancel it: every booking is cancelled and refunded, and everyone gets an email
- Online payment (currently a **demo gateway**, no real money; see "Payments" below). Free events skip payment.
  Cancelling a paid booking refunds it automatically; a payment that finishes after the 10-minute hold ran out is refunded too
- Organizer access is approved by the site admin (see below)
- Emails: ticket with QR code on booking, cancellation and refund notice, email confirmation at
  sign-up (needed before booking), forgot/reset password, organizer approved/rejected (see "Emails")

## Payments

`PAYMENT_PROVIDER` in `server/.env` picks the gateway. Right now only `mock` exists (the default):
a demo popup where you choose UPI / Card / Netbanking and click Pay, or "Simulate a failed payment".
It never asks for real card or UPI details.

The demo follows Razorpay's real flow, so switching later is small:

1. Server creates an **order** (amount in paise) for the held booking.
2. The buyer pays in the gateway popup, which returns `orderId`, `paymentId` and a **signature**.
3. Server checks the signature (HMAC of `orderId|paymentId`) and only then confirms the booking.
   Forged or made-up payments are rejected.

To switch to Razorpay: add `server/payments/razorpay.js` with `createOrder`, `verifySignature` and `refund`
(using the `razorpay` npm package), put `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in `.env`, set
`PAYMENT_PROVIDER=razorpay`, and open Razorpay's checkout popup in `Checkout.jsx` instead of `MockPaymentModal`.

## Emails

The server sends email with Nodemailer. Where it goes depends on `server/.env`:

- **`SMTP_HOST` empty (while developing):** emails go to a free [Ethereal](https://ethereal.email)
  test inbox. Nothing is really delivered. For each email the server prints a line like
  `[mail] "Confirm your email for Encora" to you@x.com: https://ethereal.email/message/...`;
  open that link to see the email and click its buttons.
- **`MAIL_TRANSPORT=console`:** no internet needed; the email text (with its links) is printed in the server terminal.
- **Live site:** sign up with an email service such as Brevo or Resend, and put its SMTP details in
  `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, plus `MAIL_FROM` and `CLIENT_URL`
  (the site's address, used for links in emails).

A failed email never breaks a booking or sign-up; it's only logged.

Accounts created before email confirmation existed count as confirmed, so nobody gets locked out.
Links in emails are single-use and expire (confirm: 24 hours, reset: 30 minutes); only a hash of each
link is stored. Resetting a password logs out every other device.

## Account safety

- **Passwords** need 8+ characters with a letter and a number, can't be a very common password,
  and can't contain your name or email. (Older, shorter passwords still log in; the rules apply
  when a password is set.)
- **Wrong passwords:** after 5 in a row the account is locked for 15 minutes and the owner gets an
  email. Resetting the password unlocks it straight away.
- **Rate limits** per visitor: 20 logins per 15 minutes, 10 sign-ups an hour, 5 reset requests per
  15 minutes, and 3 reset emails an hour to any one address. They're kept in memory, which is fine
  for one server.
- **Settings** (click your name, `/settings`): change your name, save a phone number and home
  city, change your password, or log out of every other device. The saved phone fills in checkout
  (and checkout can save a new one), and the home page shows "Coming up in <your city>" first. Changing or resetting the password also logs out every other device.
- Security headers (helmet). In production, only `CLIENT_URL` (or `CORS_ORIGIN`, comma-separated)
  may call the API from a browser, and the server refuses to start if `JWT_SECRET` is shorter than 32 characters.
- When hosting behind a proxy (Render, Railway...), set `TRUST_PROXY=1` so rate limits see each visitor's real IP.

## Roles

| Role | Can do |
| --- | --- |
| user | Book and cancel tickets. Can apply to become an organizer. |
| organizer | Everything a user can, plus create events. |
| admin | Approve or reject organizer applications. |

### How someone becomes an organizer

1. They sign up and choose **I organize events** (or later click **Become an organizer**),
   then fill in their organization, phone and what events they run.
2. The admin opens the **Admin** page, reviews the application and clicks **Approve**
   or **Reject** (with an optional note the applicant will see).
3. Once approved, the applicant gets the **Organizer** dashboard straight away.
   If rejected, they see the reason and can apply again.

### Making yourself the admin (one time)

Sign up on the website with your own email, then in the `server` folder run:

```
npm run make-admin -- you@example.com
```

Log out and back in (or refresh) and you'll see the **Admin** link.

### Sample events (optional)

To fill the site with 14 sample events (with photos, dates starting this weekend),
pick an organizer account and in the `server` folder run:

```
npm run seed-demo -- organizer@example.com
```

Run it again to refresh the dates. To take them away again:

```
npm run seed-demo -- organizer@example.com --remove
```

Sample events that already have bookings are kept when removing.

## Setup

1. Server config: copy `server/.env.example` to `server/.env` and fill in
   `MONGO_URI` and `JWT_SECRET`.
2. Install dependencies:

   ```
   cd server && npm install
   cd ../client && npm install
   ```

## Run (two terminals)

```
cd server
npm run dev        # API on http://localhost:5000
```

```
cd client
npm run dev        # app on http://localhost:5173
```

The client forwards `/api` requests to `http://localhost:5000`
(set `API_URL` to point it elsewhere).

## API

| Method | Path | Auth | What it does |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | – | Sign up (add `applyAsOrganizer`, `organization`, `phone`, `message` to apply) |
| POST | `/api/auth/login` | – | Log in, returns a JWT (`423` while locked after 5 wrong passwords) |
| GET | `/api/auth/me` | user | Current user, incl. `phone`, `city`, organizer application status and `emailVerified` |
| POST | `/api/auth/verify-email` | – | `{ token }` from the sign-up email; confirms the email |
| POST | `/api/auth/resend-verification` | user | Send a new confirmation link (at most one a minute) |
| POST | `/api/auth/forgot-password` | – | `{ email }`; emails a reset link (same answer whether or not the account exists) |
| POST | `/api/auth/reset-password` | – | `{ token, password }`; sets the new password, logs out other devices, unlocks the account, returns a JWT |
| PATCH | `/api/auth/me` | user | Any of `{ name, phone, city }`; an empty phone or city clears it |
| POST | `/api/auth/change-password` | user | `{ currentPassword, newPassword }`; logs out other devices, returns a new JWT |
| POST | `/api/auth/logout-all` | user | Logs out every other device, returns a new JWT for this one |
| POST | `/api/auth/organizer-request` | user | Apply to be an organizer `{ organization, phone, message }` |
| GET | `/api/admin/organizer-requests?status=pending` | admin | List applications (`pending`/`approved`/`rejected`) |
| PATCH | `/api/admin/organizer-requests/:userId` | admin | `{ action: "approve" \| "reject", note }` |
| GET | `/api/events` | – | Upcoming events with tickets left |
| GET | `/api/events/:id` | – | Event (+ all seats for a seat-map event) |
| POST | `/api/events` | organizer | Create event: `seatingType: "seated"` with `rows`, `seatsPerRow`, or `"general"` with `capacity`; optional `category`, `imageUrl` |
| GET | `/api/events/organizer/mine` | organizer | Your events with sales (`revenue` from confirmed bookings) |
| PATCH | `/api/events/:id` | organizer (own) | Edit `title`, `description`, `venue`, `date`, `price`, `category`, `imageUrl`, `capacity` (capacity events); returns `notified` |
| PATCH | `/api/events/:id/sales` | organizer (own) | `{ open: true \| false }`: pause or resume ticket sales |
| POST | `/api/events/:id/cancel` | organizer (own) | `{ reason }`: cancel the event, cancel + refund every booking, email everyone |
| GET | `/api/events/:id/stats` | organizer (own) | Sold, revenue, refunds, check-ins, tickets per day (last 14 days) |
| GET | `/api/events/:id/attendees` | organizer (own) | Confirmed and cancelled bookings with attendee details |
| GET | `/api/events/:id/attendees.csv` | organizer (own) | The same list as a CSV download |
| POST | `/api/bookings` | user (email confirmed) | Start checkout: holds `{ eventId, seatIds }` (seat map) or `{ eventId, quantity }` (capacity) for 10 minutes |
| GET | `/api/bookings/my` | user | Your bookings (confirmed, cancelled, and checkouts still in progress) |
| GET | `/api/bookings/:id` | user | One of your bookings; includes `ticketToken` (the QR code value) once confirmed |
| POST | `/api/bookings/:id/pay` | user | Attendee details `{ name, email, phone }` → payment order `{ provider, orderId, amount }`; free events are confirmed right away (`{ free: true }`); `410` if the hold ran out |
| POST | `/api/bookings/:id/pay/verify` | user | `{ orderId, paymentId, signature }` from the gateway → confirms the booking; `410` + automatic refund if the hold ran out first |
| POST | `/api/bookings/:id/pay/failed` | user | `{ orderId, reason }`: record a failed attempt (seats stay held) |
| POST | `/api/bookings/:id/confirm` | user | Free bookings only (`402` for paid ones) |
| POST | `/api/payments/mock/:orderId` | user | Demo gateway only: `{ outcome: "success" \| "fail", method }` |
| PATCH | `/api/bookings/:id/release` | user | Give up a hold (seats go back on sale) |
| PATCH | `/api/bookings/:id/cancel` | user | Cancel a confirmed booking; paid bookings are refunded (`refund` in the response) |
| POST | `/api/bookings/check-in` | organizer | Scan a ticket `{ token }`; each ticket checks in only once |
