// /api/admin/students...  (head lecturer)
const express = require("express");
const { listStudents, getStudent, setStudentStatus, setStudentPassword } = require("./students.controller");
const { listStudentAttempts, studentLiveResults, getAttemptDetail } = require("./studentAttempts.controller");
const { getStudentHistory } = require("../progress/history.controller");

const admin = express.Router();
admin.get("/students", listStudents);
admin.get("/students/:id", getStudent);
admin.get("/students/:id/history", getStudentHistory);
admin.get("/students/:id/attempts", listStudentAttempts);
admin.get("/students/:id/live-results", studentLiveResults);
admin.get("/attempts/:id", getAttemptDetail);
admin.put("/students/:id/status", setStudentStatus);
admin.put("/students/:id/password", setStudentPassword);

module.exports = { admin };
