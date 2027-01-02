import { useEffect } from "react";
import { BRAND } from "./brand.js";

const HOME = `${BRAND}: tickets for gigs, comedy, theatre and fests`;

// Sets the browser tab title, e.g. "Sunburn Arena | Encora". null = the home title.
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${BRAND}` : HOME;
  }, [title]);
}
