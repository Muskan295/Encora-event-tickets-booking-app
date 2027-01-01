const mongoose = require("mongoose");
const dns = require("dns");

// Fix for "querySrv ECONNREFUSED": some ISPs/routers can't resolve MongoDB SRV records,
// so use Google/Cloudflare DNS for lookups
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const connectDB = async () => {
  try {
    // Always use our own database, so other apps on the same cluster
    // (with their own "users" rules and indexes) can't interfere
    const dbName = process.env.DB_NAME || "ticketing";
    await mongoose.connect(process.env.MONGO_URI, { dbName });
    console.log(`MongoDB connected (database: ${dbName})`);
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
