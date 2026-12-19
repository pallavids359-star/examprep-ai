// Publish only the previous year question drafts (questions with a year). Others are not touched.
//   node scripts/publishPyqDrafts.js        -> shows how many (nothing saved)
//   node scripts/publishPyqDrafts.js yes    -> publishes them
//   node scripts/publishPyqDrafts.js undo   -> back to draft (only the ones this script published)
require("dotenv").config();
require("dns").setServers(["8.8.8.8", "1.1.1.1"]);
const mongoose = require("mongoose");
(async () => {
  const mode = (process.argv[2] || "").toLowerCase();
  await mongoose.connect(process.env.MONGO_URI);
  const Q = mongoose.connection.db.collection("questions");
  if (mode === "undo") {
    const r = await Q.updateMany({ pyqPublishedAt: { $exists: true } }, { $set: { status: "draft" }, $unset: { pyqPublishedAt: "", "external.editedAt": "" } });
    console.log("Back to draft:", r.modifiedCount);
    return mongoose.disconnect();
  }
  const ok = [], bad = [], years = {};
  for await (const q of Q.find({ status: "draft", "source.year": { $gt: 1990 } }, { projection: { type: 1, options: 1, correctOptionIds: 1, numericalAnswer: 1, source: 1 } })) {
    const hasAnswer = q.type === "numerical" ? q.numericalAnswer?.value != null : (q.correctOptionIds || []).length > 0 && (q.options || []).length >= 2;
    if (!hasAnswer) { bad.push(q._id); continue; }
    ok.push(q._id);
    years[q.source.year] = (years[q.source.year] || 0) + 1;
  }
  console.table(Object.entries(years).map(([year, n]) => ({ year, "will publish": n })));
  console.log("Ready to publish:", ok.length, "  Skipped (no answer / too few options):", bad.length);
  if (mode === "yes" && ok.length) {
    const now = new Date();
    const r = await Q.updateMany({ _id: { $in: ok } }, { $set: { status: "published", pyqPublishedAt: now, "external.editedAt": now } });
    console.log("Published:", r.modifiedCount);
  } else if (mode !== "yes") console.log("Nothing saved. Run again with: node scripts/publishPyqDrafts.js yes");
  await mongoose.disconnect();
})().catch((e) => { console.log("Error:", e.message); process.exit(1); });
