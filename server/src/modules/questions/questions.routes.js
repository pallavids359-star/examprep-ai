// /api/admin/questions...  the question bank (head lecturer)
const express = require("express");
const { createQuestion, listQuestions, getQuestion, updateQuestion, deleteQuestion, setQuestionsStatus } = require("./questions.controller");
const { bulkImport, bulkSyllabus } = require("./bulkImport.controller");
const { questionBreakdown, questionCounts, syllabusFilters } = require("./questionStats.controller");

const admin = express.Router();
admin.post("/questions", createQuestion);
admin.post("/questions/bulk", bulkImport);
admin.get("/questions/bulk/syllabus", bulkSyllabus);
admin.get("/questions", listQuestions);
admin.post("/questions/status", setQuestionsStatus);
admin.get("/questions/:id", getQuestion);
admin.put("/questions/:id", updateQuestion);
admin.delete("/questions/:id", deleteQuestion);

admin.get("/stats/questions", questionBreakdown);
admin.get("/question-counts", questionCounts);
admin.get("/syllabus-filters", syllabusFilters);

module.exports = { admin };
