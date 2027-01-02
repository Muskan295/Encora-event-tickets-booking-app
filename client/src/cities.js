// Cities offered in Settings, and matching an event's venue to a saved city.

export const CITY_SUGGESTIONS = [
  "Ahmedabad", "Bengaluru", "Bhopal", "Chandigarh", "Chennai", "Delhi", "Goa", "Gurugram",
  "Guwahati", "Hyderabad", "Indore", "Jaipur", "Kochi", "Kolkata", "Lucknow", "Mumbai",
  "Nagpur", "Noida", "Pune", "Surat", "Thiruvananthapuram", "Visakhapatnam",
];

// Old and new names people use for the same place
const ALIASES = {
  bangalore: "bengaluru", bombay: "mumbai", calcutta: "kolkata", madras: "chennai",
  "new delhi": "delhi", gurgaon: "gurugram", trivandrum: "thiruvananthapuram",
  cochin: "kochi", vizag: "visakhapatnam", poona: "pune",
};
const norm = (c = "") => {
  const k = c.trim().toLowerCase().replace(/\s+/g, " ");
  return ALIASES[k] || k;
};

// The city is the last part of a venue, e.g. "The Garage, Pune" -> "Pune"
export const cityOf = (venue = "") => venue.split(",").pop().trim();

export const inCity = (venue, city) => Boolean(city) && norm(cityOf(venue)) === norm(city);
