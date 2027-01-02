// Password rules. The client shows the same rules (client/src/components/PasswordField.jsx).
// Existing passwords that don't meet them still work for logging in; the rules
// apply when a password is set (sign-up, reset, change).
const MIN = 8;
const MAX = 128; // bcrypt only looks at the first 72 bytes, and huge inputs are slow

// The passwords people pick most, which are tried first by anyone guessing
const COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "12345678", "123456789", "1234567890",
  "qwerty123", "qwertyuiop", "1q2w3e4r", "1qaz2wsx", "abc12345", "abcd1234", "iloveyou1", "welcome1",
  "welcome123", "admin123", "letmein1", "monkey123", "dragon123", "football1", "baseball1", "sunshine1",
  "princess1", "trustno1", "superman1", "india123", "india@123", "qwerty12", "asdf1234", "zxcvbnm1",
  "11111111", "00000000", "87654321", "secret123", "test1234", "hello123", "computer1", "internet1",
  "encora123", "tickets123", "ticket123",
]);

// Returns a message saying what's wrong, or null if the password is fine
function passwordProblem(password, { name = "", email = "" } = {}) {
  if (typeof password !== "string" || password.length < MIN) return `Password must be at least ${MIN} characters`;
  if (password.length > MAX) return `Password can be at most ${MAX} characters`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password needs at least one letter and one number";
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "That password is too common. Please pick something harder to guess";
  if (/^(.)\1+$/.test(password)) return "That password is too easy to guess";
  const emailName = String(email).split("@")[0].toLowerCase();
  if (emailName.length >= 4 && lower.includes(emailName)) return "Password shouldn't contain your email address";
  const firstName = String(name).trim().split(/\s+/)[0]?.toLowerCase() || "";
  if (firstName.length >= 4 && lower.includes(firstName)) return "Password shouldn't contain your name";
  return null;
}

module.exports = { passwordProblem, PASSWORD_MIN: MIN, PASSWORD_MAX: MAX };
