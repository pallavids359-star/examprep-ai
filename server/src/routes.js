// Every API address in one place. Each feature folder in modules/ has its own *.routes.js;
// this file plugs them in under /api, with the login and role checks for each group.
//
//   /api/auth/...         log in, register, profile            (modules/auth)
//   /api/exams ...        exams, subjects, chapters, concepts  (modules/syllabus)
//   /api/tests/...        mock tests                           (modules/tests)
//   /api/attempts/...     taking a test, results, flags        (modules/attempts, modules/question-reports)
//   /api/progress/...     dashboard, analytics, history        (modules/progress)
//   /api/bookmarks/...    saved questions                      (modules/bookmarks)
//   /api/live-tests/...   live tests for students              (modules/live-tests)
//   /api/assignments/...  assignments for students             (modules/assignments)
//   /api/lecturer/...     lecturers: live-test picking, assignments
//   /api/admin/...        head lecturer: everything else
const express = require("express");
const protect = require("./middleware/auth");
const { isAdmin, isLecturer } = require("./middleware/roles");

const auth = require("./modules/auth/auth.routes");
const syllabus = require("./modules/syllabus/syllabus.routes");
const overview = require("./modules/overview/overview.routes");
const images = require("./modules/images/images.routes");
const questions = require("./modules/questions/questions.routes");
const questionReports = require("./modules/question-reports/questionReports.routes");
const tests = require("./modules/tests/tests.routes");
const attempts = require("./modules/attempts/attempts.routes");
const progress = require("./modules/progress/progress.routes");
const bookmarks = require("./modules/bookmarks/bookmarks.routes");
const students = require("./modules/students/students.routes");
const liveTests = require("./modules/live-tests/liveTests.routes");
const assignments = require("./modules/assignments/assignments.routes");
const appErrors = require("./modules/app-errors/appErrors.routes");
const sync = require("./modules/sync/sync.routes");

const api = express.Router();

// Anyone / any logged-in user
api.use("/auth", auth.public);
api.use("/", syllabus.user);

// Head lecturer: one login + role check for the whole /api/admin group
const admin = express.Router();
admin.use(protect, isAdmin);
admin.use(
    liveTests.admin,
    overview.admin,
    images.admin,
    questions.admin,
    syllabus.admin,
    tests.admin,
    students.admin,
    attempts.admin,
    sync.admin,
    appErrors.admin,
    questionReports.admin
);
api.use("/admin", admin);

// Lecturers (and the head lecturer)
const lecturer = express.Router();
lecturer.use(protect, isLecturer);
lecturer.use(liveTests.lecturer, assignments.lecturer);
api.use("/lecturer", lecturer);

// Students (each router checks the login itself)
api.use("/live-tests", liveTests.student);
api.use("/assignments", assignments.student);
api.use("/attempts", attempts.student);
api.use("/progress", progress.student);
api.use("/bookmarks", bookmarks.student);
api.use("/tests", tests.student);

// Mounted in app.js before the rate limits (see there)
const early = { images: images.public, sync: sync.public, appErrors: appErrors.public };

module.exports = { api, early };
