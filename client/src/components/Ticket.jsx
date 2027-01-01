// The ticket shape used all over the site: a body and a tear-off stub.
// `vertical` puts the stub under the body instead of to its right.
export default function Ticket({ as: Tag = "div", stub, vertical = false, className = "", children, ...rest }) {
  return (
    <Tag className={`ticket ${vertical ? "ticket-v" : "ticket-h"} ${className}`} {...rest}>
      <div className="ticket-body">{children}</div>
      {stub && <div className="ticket-stub">{stub}</div>}
    </Tag>
  );
}

export function Skeletons({ count = 6, tall = false }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className={`skeleton ${tall ? "tall" : ""}`} aria-hidden="true" />
  ));
}
