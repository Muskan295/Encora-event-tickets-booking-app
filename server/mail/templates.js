// Email contents. Each one returns { subject, html, text }.
// Emails use inline styles and tables because many email apps ignore <style>.
const { APP_NAME } = require("./index");

const INK = "#1a1f3a";
const MUTED = "#5d6377";
const PAPER = "#eef3ee";
const MARQUEE = "#ffc83d";
const STAMP = "#c8323c";
const GO = "#217a52";

// Names, titles and notes come from users, so always escape them
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const when = (d) =>
  new Date(d).toLocaleString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
    timeZone: process.env.TZ_DISPLAY || "Asia/Kolkata",
  });
const code = (id) => `#${String(id).slice(-6).toUpperCase()}`;
const seatList = (b) =>
  b.seats?.length ? b.seats.map((s) => `${s.row}${s.number}`).join(", ") : `${b.quantity} ticket${b.quantity === 1 ? "" : "s"}`;

function layout({ preheader, heading, body, button, accent = MARQUEE }) {
  const btn = button
    ? `<p style="margin:28px 0 8px"><a href="${esc(button.href)}" style="background:${INK};color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block">${esc(button.label)}</a></p>
       <p style="font-size:12px;color:${MUTED};margin:8px 0 0">If the button doesn't work, copy this link:<br><span style="word-break:break-all">${esc(button.href)}</span></p>`
    : "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:${PAPER};font-family:'Segoe UI',Arial,sans-serif;color:${INK}">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:${accent};height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:800;letter-spacing:-0.3px">${esc(APP_NAME)}</td></tr>
<tr><td style="padding:0 28px 28px;font-size:15px;line-height:1.55">
<h1 style="font-size:22px;margin:12px 0 12px">${esc(heading)}</h1>
${body}${btn}
</td></tr></table>
<p style="font-size:12px;color:${MUTED};margin:16px 0 0">You're getting this because of your ${esc(APP_NAME)} account.</p>
</td></tr></table></body></html>`;
}

const row = (label, value) =>
  `<tr><td style="padding:6px 12px 6px 0;color:${MUTED};white-space:nowrap;vertical-align:top">${esc(label)}</td><td style="padding:6px 0;font-weight:600">${esc(value)}</td></tr>`;

// --------------------------------------------------------------------------
exports.bookingConfirmed = ({ booking, event, ticketUrl, qrCid }) => {
  const paid = booking.payment?.status === "paid" ? `${rupees(booking.total)} paid` : "Free";
  return {
    subject: `Your tickets for ${event.title}`,
    html: layout({
      preheader: `${event.title}, ${when(event.date)}`,
      heading: "You're going!",
      accent: GO,
      body: `<p style="margin:0 0 16px">Hi ${esc(booking.attendee?.name || "there")}, your booking is confirmed. Show this QR code at the entrance.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;margin:0 0 16px">
${row("Event", event.title)}${row("When", when(event.date))}${row("Where", event.venue)}
${row(booking.seats?.length ? "Seats" : "Tickets", seatList(booking))}${row("Booking", code(booking._id))}${row("Payment", paid)}
</table>
<p style="text-align:center;margin:20px 0 4px"><img src="cid:${qrCid}" width="200" height="200" alt="Ticket QR code" style="border:8px solid ${PAPER};border-radius:12px"></p>
<p style="text-align:center;font-size:12px;color:${MUTED};margin:0">The QR code is also attached, and always on your ticket page.</p>`,
      button: { href: ticketUrl, label: "Open my ticket" },
    }),
    text: `You're going!\n\n${event.title}\nWhen: ${when(event.date)}\nWhere: ${event.venue}\n${booking.seats?.length ? "Seats" : "Tickets"}: ${seatList(booking)}\nBooking: ${code(booking._id)}\nPayment: ${paid}\n\nYour ticket: ${ticketUrl}\n`,
  };
};

exports.bookingCancelled = ({ booking, event, refund }) => {
  let money = "";
  if (refund?.ok) money = `We've refunded ${rupees(refund.amount)} to the way you paid. Banks usually take 5 to 7 working days to show it.`;
  else if (refund) money = `Your refund of ${rupees(refund.amount)} didn't go through automatically. We'll sort it out; reply to this email if you don't see it within a week.`;
  return {
    subject: `Booking cancelled: ${event.title}`,
    html: layout({
      preheader: `Booking ${code(booking._id)} is cancelled`,
      heading: "Your booking is cancelled",
      accent: STAMP,
      body: `<p style="margin:0 0 16px">Booking <b>${code(booking._id)}</b> for <b>${esc(event.title)}</b> on ${esc(when(event.date))} (${esc(seatList(booking))}) is cancelled and the ticket no longer works.</p>
${money ? `<p style="margin:0">${esc(money)}</p>` : ""}`,
    }),
    text: `Your booking ${code(booking._id)} for ${event.title} on ${when(event.date)} (${seatList(booking)}) is cancelled.\n${money}\n`,
  };
};

exports.eventChanged = ({ booking, event, changes, ticketUrl }) => {
  const show = (c, v) => (c.isDate ? when(v) : v);
  const rowsHtml = changes.map((c) =>
    `<tr><td style="padding:6px 12px 6px 0;color:${MUTED};vertical-align:top">${esc(c.what)}</td>
<td style="padding:6px 0"><span style="text-decoration:line-through;color:${MUTED}">${esc(show(c, c.from))}</span><br><b>${esc(show(c, c.to))}</b></td></tr>`).join("");
  const rowsText = changes.map((c) => `${c.what}: ${show(c, c.to)} (was ${show(c, c.from)})`).join("\n");
  return {
    subject: `Change to ${event.title}: please check the new details`,
    html: layout({
      preheader: changes.map((c) => `${c.what}: ${show(c, c.to)}`).join(", "),
      heading: "The event details have changed",
      body: `<p style="margin:0 0 16px">Hi ${esc(booking.attendee?.name || "there")}, the organizer of <b>${esc(event.title)}</b> changed these details. Your ticket (${esc(seatList(booking))}) still works.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;margin:0 0 16px">${rowsHtml}</table>
<p style="margin:0">Can't make it now? You can cancel from My tickets for a full refund.</p>`,
      button: { href: ticketUrl, label: "Open my ticket" },
    }),
    text: `The details of ${event.title} have changed:\n${rowsText}\n\nYour ticket still works: ${ticketUrl}\nCan't make it? Cancel from My tickets for a full refund.\n`,
  };
};

exports.eventCancelled = ({ booking, event, refund, reason }) => {
  let money = "";
  if (refund?.ok) money = `We've refunded ${rupees(refund.amount)} to the way you paid. Banks usually take 5 to 7 working days to show it.`;
  else if (refund) money = `Your refund of ${rupees(refund.amount)} didn't go through automatically. We'll sort it out; reply to this email if you don't see it within a week.`;
  return {
    subject: `Cancelled: ${event.title}`,
    html: layout({
      preheader: `${event.title} on ${when(event.date)} won't go ahead`,
      heading: "This event has been cancelled",
      accent: STAMP,
      body: `<p style="margin:0 0 16px">Hi ${esc(booking.attendee?.name || "there")}, we're sorry: the organizer has cancelled <b>${esc(event.title)}</b> on ${esc(when(event.date))}. Your booking <b>${code(booking._id)}</b> (${esc(seatList(booking))}) is cancelled.</p>
${reason ? `<p style="margin:0 0 16px;padding:12px 14px;background:${PAPER};border-radius:10px"><b>From the organizer:</b><br>${esc(reason)}</p>` : ""}
${money ? `<p style="margin:0">${esc(money)}</p>` : ""}`,
    }),
    text: `${event.title} on ${when(event.date)} has been cancelled by the organizer. Your booking ${code(booking._id)} (${seatList(booking)}) is cancelled.\n${reason ? `From the organizer: ${reason}\n` : ""}${money}\n`,
  };
};

exports.verifyEmail = ({ name, link }) => ({
  subject: `Confirm your email for ${APP_NAME}`,
  html: layout({
    preheader: "One click and you can start booking",
    heading: `Welcome, ${name}!`,
    body: `<p style="margin:0">Please confirm this is your email address. After that you can book tickets. The link works for 24 hours.</p>`,
    button: { href: link, label: "Confirm my email" },
  }),
  text: `Welcome, ${name}!\n\nConfirm your email (link works for 24 hours):\n${link}\n\nIf you didn't sign up, ignore this email.\n`,
});

exports.passwordReset = ({ name, link }) => ({
  subject: `Reset your ${APP_NAME} password`,
  html: layout({
    preheader: "The link works for 30 minutes",
    heading: "Reset your password",
    body: `<p style="margin:0">Hi ${esc(name)}, someone asked to reset the password for this account. If it was you, choose a new one below. The link works once, for 30 minutes.</p>
<p style="margin:12px 0 0;color:${MUTED}">If it wasn't you, ignore this email. Your password stays the same.</p>`,
    button: { href: link, label: "Choose a new password" },
  }),
  text: `Hi ${name},\n\nReset your password (works once, for 30 minutes):\n${link}\n\nIf you didn't ask for this, ignore this email.\n`,
});

exports.passwordChanged = ({ name }) => ({
  subject: `Your ${APP_NAME} password was changed`,
  html: layout({
    preheader: "If this wasn't you, reset it now",
    heading: "Your password was changed",
    body: `<p style="margin:0">Hi ${esc(name)}, the password for your account was just changed, and every other device was logged out. If this wasn't you, use "Forgot password" on the login page straight away.</p>`,
  }),
  text: `Hi ${name}, your password was just changed and other devices were logged out. If this wasn't you, use "Forgot password" on the login page.\n`,
});

exports.accountLocked = ({ name, minutes, link }) => ({
  subject: `Someone kept entering the wrong password on your ${APP_NAME} account`,
  html: layout({
    preheader: `Your account is locked for ${minutes} minutes`,
    heading: "We locked your account for a bit",
    accent: STAMP,
    body: `<p style="margin:0">Hi ${esc(name)}, there were several wrong password attempts on your account, so we've blocked logins for ${minutes} minutes.</p>
<p style="margin:12px 0 0">If that was you, just wait and try again, or reset your password to get in now. If it wasn't you, resetting your password is the safest thing to do.</p>`,
    button: { href: link, label: "Reset my password" },
  }),
  text: `Hi ${name}, there were several wrong password attempts on your account, so logins are blocked for ${minutes} minutes.\nIf it wasn't you, reset your password: ${link}\n`,
});

exports.organizerDecision = ({ name, approved, note, link }) => ({
  subject: approved ? `You can now host events on ${APP_NAME}` : `Your organizer application on ${APP_NAME}`,
  html: layout({
    preheader: approved ? "Your application was approved" : "An update on your application",
    heading: approved ? "You're approved!" : "Your application wasn't approved",
    accent: approved ? GO : STAMP,
    body: `<p style="margin:0">Hi ${esc(name)}, ${approved
      ? "your organizer application was approved. You can create events and sell tickets now."
      : "we've looked at your organizer application and can't approve it right now. You can apply again with more details."}</p>
${note ? `<p style="margin:16px 0 0;padding:12px 14px;background:${PAPER};border-radius:10px"><b>Note from the team:</b><br>${esc(note)}</p>` : ""}`,
    button: { href: link, label: approved ? "Create an event" : "See my application" },
  }),
  text: `Hi ${name}, your organizer application was ${approved ? "approved" : "not approved"}.${note ? `\nNote: ${note}` : ""}\n${link}\n`,
});
