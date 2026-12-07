// Taking a test: start practice, autosave answers, submit, see the result
const express = require("express");
const protect = require("../../middleware/auth");
const { startPractice, submitAttempt } = require("./attempt.controller");
const { saveAnswers, getAttempt } = require("./attemptSession.controller");
const { startWrongAnswerPractice, startBookmarkPractice } = require("./revision.controller");
const { myReport, adminReport } = require("./report.controller");
const questionReports = require("../question-reports/questionReports.routes");

// /api/attempts/...  (students)
const student = express.Router();
student.use(protect);
student.post("/practice", startPractice);
student.post("/wrong-answers", startWrongAnswerPractice);
student.post("/bookmarks", startBookmarkPractice);
student.put("/:id/answers", saveAnswers); // autosave
student.post("/:id/submit", submitAttempt);
student.use(questionReports.student); //   /:id/flags
student.get("/:id/report", myReport);
student.get("/:id", getAttempt); //        keep last: matches any id

// /api/admin/attempts/:id/report  (head lecturer: one student's full report)
const admin = express.Router();
admin.get("/attempts/:id/report", adminReport);

module.exports = { student, admin };
