// The emails the app sends. Call these without awaiting: they load what they
// need, send in the background and only log if something goes wrong.
const QRCode = require("qrcode");
const Booking = require("../models/Booking");
const User = require("../models/User");
const { sendMail } = require("./index");
const t = require("./templates");

const clientUrl = (path) => `${(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "")}${path}`;

const background = (name, fn) => (...args) => {
  Promise.resolve()
    .then(() => fn(...args))
    .catch((err) => console.error(`[mail] ${name} failed:`, err.message));
};

// Send to the attendee and, if different, the account holder who booked
async function recipients(booking) {
  const user = await User.findById(booking.user).select("email").lean();
  const list = [booking.attendee?.email, user?.email].filter(Boolean).map((e) => e.toLowerCase());
  return [...new Set(list)].join(", ");
}

async function loadBooking(id) {
  return Booking.findById(id).populate("event", "title venue date").populate("seats", "row number").lean();
}

exports.bookingConfirmed = background("bookingConfirmed", async (bookingId, ticketToken) => {
  const booking = await loadBooking(bookingId);
  if (!booking || booking.status !== "confirmed" || !booking.event) return;
  booking.quantity = booking.quantity || booking.seats.length;
  const png = await QRCode.toBuffer(ticketToken, { width: 400, margin: 1 });
  const qrCid = `ticket-${booking._id}@encora`;
  const mail = t.bookingConfirmed({ booking, event: booking.event, ticketUrl: clientUrl(`/tickets/${booking._id}`), qrCid });
  await sendMail({
    to: await recipients(booking),
    ...mail,
    attachments: [
      { filename: "ticket-qr.png", content: png, cid: qrCid },
    ],
  });
});

exports.bookingCancelled = background("bookingCancelled", async (bookingId, refund) => {
  const booking = await loadBooking(bookingId);
  if (!booking || !booking.event) return;
  booking.quantity = booking.quantity || booking.seats.length;
  await sendMail({ to: await recipients(booking), ...t.bookingCancelled({ booking, event: booking.event, refund }) });
});

exports.eventChanged = background("eventChanged", async (bookingId, changes) => {
  const booking = await loadBooking(bookingId);
  if (!booking || booking.status !== "confirmed" || !booking.event) return;
  booking.quantity = booking.quantity || booking.seats.length;
  await sendMail({
    to: await recipients(booking),
    ...t.eventChanged({ booking, event: booking.event, changes, ticketUrl: clientUrl(`/tickets/${booking._id}`) }),
  });
});

exports.eventCancelled = background("eventCancelled", async (bookingId, refund, reason) => {
  const booking = await loadBooking(bookingId);
  if (!booking || !booking.event) return;
  booking.quantity = booking.quantity || booking.seats.length;
  await sendMail({ to: await recipients(booking), ...t.eventCancelled({ booking, event: booking.event, refund, reason }) });
});

exports.verifyEmail = background("verifyEmail", async (user, token) => {
  const link = clientUrl(`/verify-email?token=${token}`);
  await sendMail({ to: user.email, ...t.verifyEmail({ name: user.name, link }) });
});

exports.passwordReset = background("passwordReset", async (user, token) => {
  const link = clientUrl(`/reset-password?token=${token}`);
  await sendMail({ to: user.email, ...t.passwordReset({ name: user.name, link }) });
});

exports.passwordChanged = background("passwordChanged", async (user) => {
  await sendMail({ to: user.email, ...t.passwordChanged({ name: user.name }) });
});

exports.accountLocked = background("accountLocked", async (user, minutes) => {
  await sendMail({ to: user.email, ...t.accountLocked({ name: user.name, minutes, link: clientUrl("/forgot-password") }) });
});

exports.organizerDecision = background("organizerDecision", async (user, approved) => {
  const link = clientUrl(approved ? "/organizer" : "/become-organizer");
  await sendMail({
    to: user.email,
    ...t.organizerDecision({ name: user.name, approved, note: user.organizerRequest?.reviewNote, link }),
  });
});
