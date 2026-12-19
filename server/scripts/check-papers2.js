require("dotenv").config();
require("dns").setServers(["8.8.8.8", "1.1.1.1"]);
const mongoose = require("mongoose");
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const Q = mongoose.connection.db.collection("questions");
  const rows = await Q.aggregate([
    { $match: { "source.year": { $gt: 1990 }, "external.source": "jee-pyq" } },
    { $group: { _id: { year: "$source.year", kind: "$source.kind", paper: "$source.paper", shift: "$source.shift", status: "$status" }, n: { $sum: 1 } } },
    { $sort: { "_id.year": -1, "_id.shift": 1 } }
  ]).toArray();
  console.table(rows.map((r) => ({ year: r._id.year, kind: r._id.kind, paper: r._id.paper || "-", shift: r._id.shift || "(none)", status: r._id.status, questions: r.n })));
  const synced = await Q.aggregate([{ $match: { "external.source": "jee-pyq" } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d %H:%M", date: "$external.syncedAt", timezone: "+05:30" } }, n: { $sum: 1 } } }, { $sort: { _id: -1 } }]).toArray();
  console.log("\nLast synced at:"); console.table(synced.map((s) => ({ time: s._id, questions: s.n })));
  await mongoose.disconnect();
})().catch((e) => { console.log("Error:", e.message); process.exit(1); });
