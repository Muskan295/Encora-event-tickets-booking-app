// Makes an existing account the site admin (the person who approves organizers).
// Usage (from the server folder):  npm run make-admin -- you@example.com
require("dotenv").config();
const connectDB = require("../config/db");
const mongoose = require("mongoose");
const User = require("../models/User");

(async () => {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!email) {
    console.log("Usage: npm run make-admin -- you@example.com");
    process.exit(1);
  }
  await connectDB();
  const user = await User.findOneAndUpdate({ email }, { role: "admin" }, { returnDocument: "after" });
  if (!user) {
    console.log(`No account with email ${email}. Sign up on the website first, then run this again.`);
  } else {
    console.log(`${user.name} (${user.email}) is now an admin.`);
  }
  await mongoose.disconnect();
})();
