// Mock tests
const express = require("express");
const protect = require("../../middleware/auth");
const { listTests, startTest, generateMock, myMocks, listTestsAdmin, deleteTest } = require("./tests.controller");
const mock = require("./mockAdmin.controller");
const pyq = require("./pyq.controller");

// /api/tests/...  (students)
const student = express.Router();
student.use(protect);
student.get("/", listTests); //            GET  /api/tests?examId=...
student.post("/generate", generateMock); // POST /api/tests/generate  (student makes a mock test)
student.get("/mine", myMocks); //           GET  /api/tests/mine  (my mock tests)
student.get("/pyq", pyq.list); //          GET  /api/tests/pyq  (previous year questions: exams, years, subjects)
student.post("/pyq/start", pyq.start); //  POST /api/tests/pyq/start  { examId, year, subjectId? }
student.post("/:id/start", startTest); //   POST /api/tests/:id/start

// /api/admin/tests...
const admin = express.Router();
// Made like an assignment: choices → draft with questions → check → publish
admin.get("/tests/options", mock.options);
admin.get("/tests/chapters", mock.chapters);
admin.get("/tests", listTestsAdmin);
admin.post("/tests", mock.create);
admin.get("/tests/:id", mock.getOne);
admin.put("/tests/:id", mock.update);
admin.post("/tests/:id/swap", mock.swap);
admin.get("/tests/:id/browse", mock.browse);
admin.post("/tests/:id/add", mock.addQuestion);
admin.post("/tests/:id/publish", mock.publish);
admin.post("/tests/:id/unpublish", mock.unpublish);
admin.delete("/tests/:id", deleteTest);

module.exports = { student, admin };
