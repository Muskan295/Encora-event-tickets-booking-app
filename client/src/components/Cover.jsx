import { useState } from "react";

// Poster colourways for events without a picture: [background, shape, text].
// Picked from the title, so the same event always gets the same poster.
const WAYS = [
  ["#16132e", "#d9156e", "#ffb627"],
  ["#d9156e", "#ffb627", "#16132e"],
  ["#ffb627", "#16132e", "#16132e"],
  ["#0f5f4a", "#ffb627", "#f5f6fa"],
  ["#3b1c6e", "#ff7a59", "#f5f6fa"],
  ["#f5f6fa", "#d9156e", "#16132e"],
];
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Event picture. Events without one (or with a broken link) get a printed
// poster made from their title, so the listing never shows empty boxes.
export default function Cover({ ev, className = "", showTitle = true }) {
  const [broken, setBroken] = useState(false);
  if (ev.imageUrl && !broken) {
    return (
      <div className={`cover ${className}`}>
        <img src={ev.imageUrl} alt="" loading="lazy" onError={() => setBroken(true)} />
      </div>
    );
  }
  const h = hash(ev.title || ev.category || "Encora");
  const [bg, shape, ink] = WAYS[h % WAYS.length];
  const variant = (h >> 3) % 3; // which shape sits behind the title
  const category = ev.category && ev.category !== "Other" ? ev.category : "Live";
  return (
    <div className={`cover cover-poster poster-v${variant} ${className}`} aria-hidden="true"
      style={{ "--p-bg": bg, "--p-shape": shape, "--p-ink": ink }}>
      <span className="poster-shape" />
      <span className="poster-cat">{category}</span>
      {showTitle && <span className="poster-title">{ev.title || category}</span>}
    </div>
  );
}
