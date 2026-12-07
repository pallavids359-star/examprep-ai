// Head lecturer home page: the headline numbers.
const Question = require("../../models/Question");
const Test = require("../../models/Test");
const User = require("../../models/User");
const TestAttempt = require("../../models/TestAttempt");
const { handle } = require("../../shared/http");

// GET /api/admin/overview   (numbers for the admin home page)
const getOverview = handle("getOverview", async (req, res) => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const [students, questions, drafts, tests, attemptsToday] = await Promise.all([
        User.countDocuments({ role: "student" }),
        Question.countDocuments({ status: "published" }),
        Question.countDocuments({ status: "draft" }),
        Test.countDocuments({ status: "published" }),
        TestAttempt.countDocuments({ submittedAt: { $gte: startOfToday } }),
    ]);
    res.json({ students, questions, drafts, tests, attemptsToday });
});

module.exports = { getOverview };
