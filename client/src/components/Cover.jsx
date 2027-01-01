import { useState } from "react";

// Event picture. Events without one (or with a broken link) get a printed
// poster panel with the category name, so every card has the same shape.
export default function Cover({ ev, className = "" }) {
  const [broken, setBroken] = useState(false);
  const category = ev.category || "Other";
  if (ev.imageUrl && !broken) {
    return (
      <div className={`cover ${className}`}>
        <img src={ev.imageUrl} alt="" loading="lazy" onError={() => setBroken(true)} />
      </div>
    );
  }
  return (
    <div className={`cover cover-poster cat-${category.toLowerCase()} ${className}`} aria-hidden="true">
      <span>{category === "Other" ? "Live" : category}</span>
    </div>
  );
}
