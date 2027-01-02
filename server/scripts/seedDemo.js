// Fills the site with sample events so it doesn't look empty while you build it.
// The events belong to an organizer account you already have.
//
//   npm run seed-demo -- organizer@example.com           add the sample events
//   npm run seed-demo -- organizer@example.com --remove  take them away again
//
// Dates are set from today, so the events are always upcoming. Each event also
// starts partly sold ("sold" below) so the site looks lived-in: seats are marked
// taken and general tickets counted, without real bookings or payments, so the
// organizer's revenue and guest list stay empty for sample events. Running it again
// replaces the old sample events. Sample events that already have bookings are
// left alone when removing.
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Event = require("../models/Event");
const Seat = require("../models/Seat");
const Booking = require("../models/Booking");

const photo = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=70`;

// [days from today, time (IST), event]. Day -1 means "this Saturday", -2 "this Sunday".
const EVENTS = [
  [-1, "18:30", { title: "Monsoon Frequencies", sold: 0.62, category: "Music", seatingType: "general", capacity: 2500, price: 1499,
    venue: "Lakeview Open Grounds, Bengaluru", imageUrl: photo("1470229722913-7c0e2dbbafd3"),
    description: "Five indie and electronic acts on one open-air stage, from sunset until 11 pm.\n\nFood stalls and a covered bar on site. Gates open at 4:30 pm. Under-16s must come with an adult." }],
  [-1, "20:00", { title: "Neha Rao: Overthinking It", sold: 0.55, category: "Comedy", seatingType: "seated", rows: 8, seatsPerRow: 14, price: 599,
    venue: "The Courtyard Theatre, Pune", imageUrl: photo("1511671782779-c97d3d27a1d4"),
    description: "A new hour of stand-up about family WhatsApp groups, flat hunting and the joy of cancelled plans.\n\nRunning time 75 minutes. Language: English and Hindi. Ages 16 and up." }],
  [-2, "17:00", { title: "Indie Sundays: Lakeside Sessions", sold: 0.6, category: "Music", seatingType: "general", capacity: 400, price: 699,
    venue: "Lakeside Amphitheatre, Bengaluru", imageUrl: photo("1429962714451-bb934ecdc4ec"),
    description: "Three acoustic sets by the water as the sun goes down. Bring a mat; there's no seating." }],
  [4, "19:30", { title: "The Last Train to Shimla", sold: 0.84, category: "Theatre", seatingType: "seated", rows: 10, seatsPerRow: 16, price: 800,
    venue: "Rangmanch Auditorium, Mumbai", imageUrl: photo("1503095396549-807759245b35"),
    description: "Four strangers share a compartment on the final night of the old mountain line. A warm, funny play about leaving home.\n\nIn Hindi with English surtitles. Running time 1 hour 50 minutes with one interval." }],
  [6, "21:00", { title: "Brass and Blue: Jazz After Dark", sold: 0.7, category: "Music", seatingType: "seated", rows: 6, seatsPerRow: 12, price: 1200,
    venue: "The Blue Room, Kolkata", imageUrl: photo("1415201364774-f6f0bb35f28f"),
    description: "A six-piece band playing swing, bebop and Bollywood standards reworked as jazz. Table seating; food and drinks are ordered at your table." }],
  [8, "20:00", { title: "Open Mic Night", sold: 0.9, category: "Comedy", seatingType: "general", capacity: 120, price: 199,
    venue: "Half Pint Cafe, Hyderabad", imageUrl: photo("1516450360452-9312f5e86fc7"),
    description: "Ten new comics, seven minutes each. Some of it will be brilliant. Want to perform? Sign up at the bar from 7 pm." }],
  [11, "10:30", { title: "Block Printing for Beginners", sold: 0.5, category: "Workshop", seatingType: "seated", rows: 3, seatsPerRow: 8, price: 1800,
    venue: "Kala Studio, Jaipur", imageUrl: photo("1452860606245-08befc0ff44b"),
    description: "Carve your own wooden block and print a cotton tote and two napkins to take home. All materials included.\n\nThree hours, with a chai break. No experience needed." }],
  [13, "19:00", { title: "T20 Night: Mariners vs Dynamos", sold: 0.5, category: "Sports", seatingType: "general", capacity: 8000, price: 750,
    venue: "Riverside Cricket Ground, Ahmedabad", imageUrl: photo("1540747913346-19e32dc3e97e"),
    description: "The city league's biggest rivalry under the floodlights. Gates open two hours before the first ball. No outside food or bottles." }],
  [16, "16:00", { title: "Campus Riot 2027", sold: 0.4, category: "Festival", seatingType: "general", capacity: 5000, price: 299,
    venue: "University Sports Ground, Delhi", imageUrl: photo("1501386761578-eac5c94b800a"),
    description: "The big winter fest: a battle of the bands, a dance-off, food trucks and a headline set to close the night.\n\nStudents get in with this ticket and a valid college ID." }],
  [19, "19:30", { title: "Sufi Night Under the Stars", sold: 0.3, category: "Music", seatingType: "seated", rows: 10, seatsPerRow: 18, price: 999,
    venue: "Rose Garden Amphitheatre, Delhi", imageUrl: photo("1524368535928-5b5e00ddc76b"),
    description: "Qawwali and Sufi poetry set to music, performed in the open air. Cushioned seating; shawls recommended." }],
  [23, "18:00", { title: "Startup Stories: A Founders' Evening", sold: 0.2, category: "Workshop", seatingType: "seated", rows: 12, seatsPerRow: 20, price: 499,
    venue: "Innovation Hall, Chennai", imageUrl: photo("1531058020387-3be344556be6"),
    description: "Four founders on what went wrong before it went right, then open questions and time to meet other people building things." }],
  [27, "19:00", { title: "Hamlet, Retold", sold: 0.15, category: "Theatre", seatingType: "seated", rows: 9, seatsPerRow: 14, price: 650,
    venue: "Kalamandir Theatre, Bengaluru", imageUrl: photo("1585699324551-f6c309eedeca"),
    description: "Shakespeare's tragedy moved to a crumbling family business in 1990s Bengaluru. Performed in English and Kannada." }],
  [33, "15:00", { title: "Neon Nights Festival", sold: 0.35, category: "Festival", seatingType: "general", capacity: 6000, price: 2499,
    venue: "Sunset Beach Grounds, Goa", imageUrl: photo("1506157786151-b8491531f063"),
    description: "Twelve hours of house, techno and live electronic sets across two stages, ending at the beach at sunrise. Ages 18 and up; bring ID." }],
  [40, "20:00", { title: "Late Night Jam Session", sold: 0.1, category: "Music", seatingType: "general", capacity: 200, price: 0,
    venue: "The Garage, Pune", imageUrl: photo("1493225457124-a3eb161ffa5f"),
    description: "A free, open jam night. The house band plays first; bring your instrument if you want to sit in. You still need a ticket, so the venue knows how many to expect." }],
];

// YYYY-MM-DD of a date in India
const istDay = (d) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);

function dateFor(offset, time) {
  const now = new Date();
  const todayIst = new Date(`${istDay(now)}T00:00:00+05:30`);
  let day;
  if (offset < 0) {
    // This Saturday (-1) or Sunday (-2); next week's if that one has already begun
    const dow = new Date(todayIst.getTime() + 330 * 60000).getUTCDay(); // 0 = Sunday
    let toSat = (6 - dow + 7) % 7;
    if (dow === 0) toSat = 6;
    day = new Date(todayIst.getTime() + (toSat + (offset === -2 ? 1 : 0)) * 86400000);
  } else {
    day = new Date(todayIst.getTime() + offset * 86400000);
  }
  let when = new Date(`${istDay(day)}T${time}:00+05:30`);
  if (when <= now) when = new Date(when.getTime() + 7 * 86400000);
  return when;
}

// Seats for a sample event, with the best ones (front and centre) mostly taken
function sampleSeats(event, sold) {
  let x = [...event.title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rand = () => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const seats = [];
  for (let r = 0; r < event.rows; r++) {
    for (let n = 1; n <= event.seatsPerRow; n++) {
      const fromCentre = Math.abs(n - (event.seatsPerRow + 1) / 2) / event.seatsPerRow;
      seats.push({ seat: { event: event._id, row: String.fromCharCode(65 + r), number: n }, score: r / event.rows + fromCentre + rand() * 0.6 });
    }
  }
  const taken = Math.round(seats.length * sold);
  return seats
    .sort((a, b) => a.score - b.score)
    .map(({ seat }, i) => (i < taken ? { ...seat, status: "booked" } : seat));
}

async function removeDemo(organizerId) {
  const events = await Event.find({ organizer: organizerId, demo: true }).select("_id title").lean();
  let removed = 0;
  for (const ev of events) {
    if (await Booking.exists({ event: ev._id })) {
      console.log(`  kept "${ev.title}" (it has bookings)`);
      continue;
    }
    await Seat.deleteMany({ event: ev._id });
    await Event.deleteOne({ _id: ev._id });
    removed++;
  }
  return removed;
}

(async () => {
  const args = process.argv.slice(2);
  const email = (args.find((a) => !a.startsWith("--")) || "").trim().toLowerCase();
  const remove = args.includes("--remove");
  if (!email) {
    console.log("Usage: npm run seed-demo -- organizer@example.com [--remove]");
    process.exit(1);
  }
  await connectDB();
  try {
    const user = await User.findOne({ email });
    if (!user) throw new Error(`No account with email ${email}. Sign up on the website first.`);
    if (user.role !== "organizer") throw new Error(`${email} isn't an organizer yet. Approve their application in Admin first.`);

    const removed = await removeDemo(user._id);
    if (removed) console.log(`Removed ${removed} old sample events.`);
    if (remove) return;

    for (const [offset, time, { sold = 0, ...data }] of EVENTS) {
      const general = data.seatingType === "general";
      const event = await Event.create({
        ...data, date: dateFor(offset, time), organizer: user._id, demo: true,
        ...(general ? { ticketsSold: Math.round(data.capacity * sold) } : {}),
      });
      if (!general) await Seat.insertMany(sampleSeats(event, sold));
    }
    console.log(`Added ${EVENTS.length} sample events for ${user.name}. Remove them with --remove.`);
  } catch (err) {
    console.log(err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
