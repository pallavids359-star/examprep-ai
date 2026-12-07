// Mock tests
const express = require("express");
const protect = require("../../middleware/auth");
const { listTests, startTest, generateMock, myMocks, createTest, listTestsAdmin, deleteTest } = require("./tests.controller");

// /api/tests/...  (students)
const student = express.Router();
student.use(protect);
student.get("/", listTests); //            GET  /api/tests?examId=...
student.post("/generate", generateMock); // POST /api/tests/generate  (student makes a mock test)
student.get("/mine", myMocks); //           GET  /api/tests/mine  (my mock tests)
student.post("/:id/start", startTest); //   POST /api/tests/:id/start

// /api/admin/tests...
const admin = express.Router();
admin.post("/tests", createTest);
admin.get("/tests", listTestsAdmin);
admin.delete("/tests/:id", deleteTest);

module.exports = { student, admin };
