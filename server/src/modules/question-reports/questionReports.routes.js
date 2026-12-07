// Questions students report as wrong (the flag on each question)
const express = require("express");
const { myFlags, flagQuestion, unflagQuestion, openCount, listReports, acceptReport, rejectReport } = require("./questionReports.controller");

// /api/attempts/:id/flags...  (students, inside the attempts router, after login)
const student = express.Router();
student.get("/:id/flags", myFlags);
student.post("/:id/flags", flagQuestion);
student.delete("/:id/flags/:questionId", unflagQuestion);

// /api/admin/question-reports...
const admin = express.Router();
admin.get("/question-reports/count", openCount);
admin.get("/question-reports", listReports);
admin.post("/question-reports/:questionId/accept", acceptReport);
admin.post("/question-reports/:questionId/reject", rejectReport);

module.exports = { student, admin };
