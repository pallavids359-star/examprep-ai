// Exams, subjects, chapters and concepts (topics)
const express = require("express");
const protect = require("../../middleware/auth");
const { getExams, getSubjects, getChapters, getTopics } = require("./syllabus.controller");
const { createChapter, updateChapter, deleteChapter, createTopic, deleteTopic } = require("./syllabusAdmin.controller");

// /api/...  (any logged-in user)
const user = express.Router();
user.get("/exams", protect, getExams);
user.get("/exams/:examId/subjects", protect, getSubjects);
user.get("/subjects/:subjectId/chapters", protect, getChapters);
user.get("/chapters/:chapterId/topics", protect, getTopics);

// /api/admin/...
const admin = express.Router();
admin.post("/chapters", createChapter);
admin.put("/chapters/:id", updateChapter);
admin.delete("/chapters/:id", deleteChapter);
admin.post("/topics", createTopic);
admin.delete("/topics/:id", deleteTopic);

module.exports = { user, admin };
