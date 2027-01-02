import { useState } from "react";

// Same rules as server/utils/password.js (the server also rejects very common passwords)
export function passwordChecks(password, { name = "", email = "" } = {}) {
  const lower = password.toLowerCase();
  const emailName = email.split("@")[0].toLowerCase();
  const firstName = name.trim().split(/\s+/)[0]?.toLowerCase() || "";
  return [
    { ok: password.length >= 8, label: "At least 8 characters" },
    { ok: /[A-Za-z]/.test(password) && /\d/.test(password), label: "A letter and a number" },
    {
      ok: !!password && !(emailName.length >= 4 && lower.includes(emailName)) && !(firstName.length >= 4 && lower.includes(firstName)),
      label: "Not your name or email",
    },
  ];
}
export const passwordOk = (password, who) => passwordChecks(password, who).every((c) => c.ok);

// Password input with a show/hide button and a live checklist of the rules
export default function PasswordField({ label = "Password", value, onChange, who, checklist = true, autoComplete = "new-password" }) {
  const [show, setShow] = useState(false);
  const checks = passwordChecks(value, who);
  return (
    <label>
      {label}
      <span className="pw-wrap">
        <input type={show ? "text" : "password"} value={value} onChange={onChange} required
          maxLength={128} autoComplete={autoComplete} />
        <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
          {show ? "Hide" : "Show"}
        </button>
      </span>
      {checklist && (
        <ul className="pw-checks" aria-live="polite">
          {checks.map((c) => (
            <li key={c.label} className={c.ok ? "ok" : ""}>
              <span aria-hidden="true">{c.ok ? "✓" : "•"}</span> {c.label}
            </li>
          ))}
        </ul>
      )}
    </label>
  );
}
