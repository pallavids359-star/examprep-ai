// Live tests: head lecturer (admin), lecturers and students
const express = require("express");
const protect = require("../../middleware/auth");
const head = require("./liveAdmin.controller");
const lecturer = require("./liveLecturer.controller");
const student = require("./liveStudent.controller");

// /api/admin/...  lecturer accounts and live tests (head lecturer)
const admin = express.Router();
admin.get("/lecturers", head.listLecturers);
admin.post("/lecturers", head.createLecturer);
admin.put("/lecturers/:id", head.updateLecturer);
admin.get("/live-tests/pattern", head.getPattern);
admin.get("/live-tests/:id/report/:userId", student.studentReportForAdmin);
admin.get("/live-tests", head.listLiveTests);
admin.post("/live-tests", head.createLiveTest);
admin.get("/live-tests/:id", head.getLiveTest);
admin.put("/live-tests/:id", head.updateLiveTest);
admin.delete("/live-tests/:id", head.deleteLiveTest);
admin.post("/live-tests/:id/publish", head.publishLiveTest);
admin.post("/live-tests/:id/unpublish", head.unpublishLiveTest);
admin.post("/live-tests/:id/sections/:key/reopen", head.reopenSection);
admin.post("/live-tests/:id/sections/:key/accept", head.acceptSection);
admin.put("/live-tests/:id/sections/:key/lecturer", head.changeSectionLecturer);
admin.get("/live-tests/:id/results", head.liveResults);

// /api/lecturer/...  picking questions for the subjects given to me
const lecturerRouter = express.Router();
lecturerRouter.get("/sections", lecturer.mySections);
lecturerRouter.get("/live-tests/:id/sections/:key", lecturer.getSection);
lecturerRouter.get("/live-tests/:id/sections/:key/questions", lecturer.browseQuestions);
lecturerRouter.put("/live-tests/:id/sections/:key", lecturer.savePicks);
lecturerRouter.post("/live-tests/:id/sections/:key/submit", lecturer.submitSection);
lecturerRouter.post("/live-tests/:id/sections/:key/autopick", lecturer.autoPickSection);
lecturerRouter.post("/live-tests/:id/sections/:key/swap", lecturer.swapQuestion);
lecturerRouter.post("/live-tests/:id/sections/:key/unsubmit", lecturer.unsubmitSection);

// /api/live-tests/...  (students)
const studentRouter = express.Router();
studentRouter.use(protect);
studentRouter.get("/", student.listLive);
studentRouter.get("/my-results", student.myResults);
studentRouter.post("/:id/start", student.startLive);
studentRouter.get("/:id/report", student.liveReport);

module.exports = { admin, lecturer: lecturerRouter, student: studentRouter };
