// A square mark with a poster-style "E", the same shape as the favicon.
export default function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path className="logo-fill" d="M9 8h14v4H13.5v2.2H21v3.6h-7.5V20H23v4H9Z" />
    </svg>
  );
}
