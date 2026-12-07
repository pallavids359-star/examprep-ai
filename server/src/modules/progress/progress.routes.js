// /api/progress/...  the student's dashboard, analytics and result history
const express = require("express");
const protect = require("../../middleware/auth");
const { getDashboard } = require("./dashboard.controller");
const { getAnalytics } = require("./analytics.controller");
const { getHistory } = require("./history.controller");

const student = express.Router();
student.use(protect);
student.get("/dashboard", getDashboard);
student.get("/analytics", getAnalytics);
student.get("/history", getHistory); // practice / mock test results with subject and chapter marks

module.exports = { student };
