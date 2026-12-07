// Assignments
const express = require("express");
const protect = require("../../middleware/auth");
const a = require("./assignments.controller");

// /api/lecturer/assignments...  (lecturers and the head lecturer)
const lecturer = express.Router();
lecturer.get("/assignments/options", a.options);
lecturer.get("/assignments/chapters", a.chapters);
lecturer.get("/assignments", a.listMine);
lecturer.post("/assignments", a.create);
lecturer.get("/assignments/:id", a.getOne);
lecturer.put("/assignments/:id", a.update);
lecturer.post("/assignments/:id/swap", a.swap);
lecturer.get("/assignments/:id/browse", a.browse);
lecturer.post("/assignments/:id/add", a.addQuestion);
lecturer.post("/assignments/:id/publish", a.publish);
lecturer.post("/assignments/:id/unpublish", a.unpublish);
lecturer.delete("/assignments/:id", a.remove);
lecturer.get("/assignments/:id/submissions", a.submissions);

// /api/assignments/...  (students)
const student = express.Router();
student.use(protect);
student.get("/", a.myAssignments);
student.post("/:id/start", a.startAssignment);

module.exports = { lecturer, student };
