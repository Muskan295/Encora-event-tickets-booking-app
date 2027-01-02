const nodemailer = require("nodemailer");

// Where emails go:
//   SMTP_HOST set                -> a real email service (Brevo, Resend, Gmail...)
//   otherwise, while developing  -> Ethereal, a fake inbox. Nothing is delivered;
//                                   the server prints a link to view each email.
//   MAIL_TRANSPORT=console, or Ethereal unreachable -> the email is printed here
const APP_NAME = process.env.APP_NAME || "Encora";
const FROM = process.env.MAIL_FROM || `"${APP_NAME}" <no-reply@encora.local>`;

let mode = "console";
let transportPromise = null;

async function makeTransport() {
  if (process.env.SMTP_HOST) {
    mode = "smtp";
    const port = Number(process.env.SMTP_PORT) || 587;
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  if (process.env.NODE_ENV === "production") {
    console.warn("[mail] SMTP_HOST is not set, so emails are only printed to the log.");
  } else if (process.env.MAIL_TRANSPORT !== "console") {
    try {
      const acct = await nodemailer.createTestAccount();
      mode = "ethereal";
      console.log("[mail] Emails go to a test inbox (Ethereal). A preview link is printed for each one.");
      return nodemailer.createTransport({
        host: acct.smtp.host, port: acct.smtp.port, secure: acct.smtp.secure,
        auth: { user: acct.user, pass: acct.pass },
      });
    } catch (err) {
      console.warn("[mail] Couldn't open an Ethereal test inbox, printing emails here instead:", err.message);
    }
  }
  mode = "console";
  return nodemailer.createTransport({ jsonTransport: true });
}

const transport = () => (transportPromise ||= makeTransport());

// Sends one email. Never throws: a failed email must not break a booking or sign-up.
async function sendMail({ to, subject, html, text, attachments }) {
  try {
    const t = await transport();
    const info = await t.sendMail({ from: FROM, to, subject, html, text, attachments });
    if (mode === "ethereal") {
      console.log(`[mail] "${subject}" to ${to}: ${nodemailer.getTestMessageUrl(info)}`);
    } else if (mode === "console") {
      console.log(`[mail] to=${to} subject="${subject}" attachments=${attachments?.length || 0}\n${text}\n[mail] end`);
    }
    return true;
  } catch (err) {
    console.error(`[mail] Couldn't send "${subject}" to ${to}:`, err.message);
    return false;
  }
}

module.exports = { sendMail, APP_NAME };
