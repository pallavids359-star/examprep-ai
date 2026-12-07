// Where a live test is right now: draft, scheduled (published, not started), open, closed or archived
const phase = (test, now = new Date()) => {
    if (test.status === "draft") return "draft";
    if (test.status === "archived") return "archived";
    if (now < new Date(test.availability.startsAt)) return "scheduled";
    if (now <= new Date(test.availability.endsAt)) return "open";
    return "closed";
};

module.exports = { phase };
