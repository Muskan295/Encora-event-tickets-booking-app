// A ticket with a notched edge and a lit stub.
export default function Logo() {
  return (
    <svg className="logo" viewBox="0 0 34 22" aria-hidden="true">
      <path d="M2 2h30v6a3 3 0 0 0 0 6v6H2v-6a3 3 0 0 0 0-6Z" fill="currentColor" />
      <path className="logo-fill" d="M23 2h9v6a3 3 0 0 0 0 6v6h-9Z" />
      <path d="M23 4v14" stroke="var(--paper)" strokeWidth="1.4" strokeDasharray="2 2" />
    </svg>
  );
}
