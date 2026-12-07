// Head lecturer: the student list, one student's details, suspend / activate, set a new password.
const bcrypt = require("bcryptjs");
const User = require("../../models/User");
const TestAttempt = require("../../models/TestAttempt");
const Exam = require("../../models/Exam");
const { collegeList, collegeFilter } = require("../../shared/college");
const { handle, isValidId, userError } = require("../../shared/http");


// GET /api/admin/students?search=ravi
const listStudents = handle("listStudents", async (req, res) => {
    const filter = { role: "student" };
    const search = (req.query.search || "").trim();
    if (search) {
        const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // treat the search as plain text
        filter.$or = [{ name: { $regex: safe, $options: "i" } }, { email: { $regex: safe, $options: "i" } }];
    }
    // college=MBPU (or another), section=A..D
    const college = String(req.query.college || "").trim();
    if (college) filter.college = collegeFilter(college);
    if (["A", "B", "C", "D"].includes(req.query.section)) filter.section = req.query.section;
    const [students, colleges] = await Promise.all([
        User.find(filter)
        .sort({ createdAt: -1 })
        .limit(500)
        .select("name email college section status createdAt lastLoginAt")
        .lean(),
        User.distinct("college", { role: "student", college: { $nin: [null, ""] } }),
    ]);

    const counts = await TestAttempt.aggregate([
        { $match: { userId: { $in: students.map((s) => s._id) }, status: { $in: ["submitted", "auto_submitted"] } } },
        { $group: { _id: "$userId", tests: { $sum: 1 } } },
    ]);
    const testsById = new Map(counts.map((c) => [String(c._id), c.tests]));
    res.json({ colleges: collegeList(colleges), students: students.map((s) => ({ ...s, testsTaken: testsById.get(String(s._id)) || 0 })) });
});

// GET /api/admin/students/:id
// One student, plus how many finished tests they have in each exam (for the exam switcher)
const getStudent = handle("getStudent", async (req, res) => {
    if (!isValidId(req.params.id)) throw userError("Invalid student id");
    const student = await User.findOne({ _id: req.params.id, role: "student" })
        .select("name email college section status createdAt lastLoginAt")
        .lean();
    if (!student) throw userError("Student not found", 404);

    const [exams, counts] = await Promise.all([
        Exam.find().sort({ order: 1, code: 1 }).select("code name").lean(),
        TestAttempt.aggregate([
            { $match: { userId: student._id, status: { $in: ["submitted", "auto_submitted"] } } },
            { $group: { _id: "$examId", tests: { $sum: 1 }, last: { $max: "$submittedAt" } } },
        ]),
    ]);
    const byExam = new Map(counts.map((c) => [String(c._id), c]));
    res.json({
        student,
        exams: exams.map((e) => ({ ...e, tests: byExam.get(String(e._id))?.tests || 0, lastTestAt: byExam.get(String(e._id))?.last || null })),
    });
});

// PUT /api/admin/students/:id/status   { status: "active" | "suspended" }
const setStudentStatus = handle("setStudentStatus", async (req, res) => {
    const { status } = req.body;
    if (!isValidId(req.params.id)) throw userError("Invalid student id");
    if (!["active", "suspended"].includes(status)) throw userError("Status must be active or suspended");
    const student = await User.findOneAndUpdate(
        { _id: req.params.id, role: "student" },
        { status },
        { returnDocument: "after" }
    ).select("name email status");
    if (!student) throw userError("Student not found", 404);
    res.json({ message: `Student ${status === "active" ? "activated" : "suspended"}`, student });
});

// PUT /api/admin/students/:id/password   { password }
// For a student who forgot the password and can't get the email code (e.g. wrong email). Logs them out everywhere.
const setStudentPassword = handle("setStudentPassword", async (req, res) => {
    if (!isValidId(req.params.id)) throw userError("Invalid student id");
    const password = String(req.body.password || "");
    if (password.length < 6) throw userError("The new password must be at least 6 characters");
    if (password.length > 72) throw userError("The new password is too long");
    const student = await User.findOne({ _id: req.params.id, role: "student" });
    if (!student) throw userError("Student not found", 404);
    student.passwordHash = await bcrypt.hash(password, 10);
    student.passwordChangedAt = new Date(); // old logins stop working
    await student.save();
    res.json({ message: `New password set for ${student.name}. Give it to them; they can change it in Profile.` });
});

module.exports = { listStudents, getStudent, setStudentStatus, setStudentPassword };
