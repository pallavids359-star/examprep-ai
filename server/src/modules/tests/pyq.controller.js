// Previous year questions (PYQ): practice sets made from one exam year's real questions.
// The question bank does not say which shift or paper a question came from, so a set is
// "JEE Main 2026 questions" (a full paper in the real pattern, or one subject), never a named shift.
// A question counts as a previous year question when it has a year (source.year).
const Test = require("../../models/Test");
const Question = require("../../models/Question");
const Exam = require("../../models/Exam");
const Subject = require("../../models/Subject");
const TestAttempt = require("../../models/TestAttempt");
const { finalizeAttempt, isExpired } = require("../attempts/finalizeAttempt");
const { handle, isValidId, userError } = require("../../shared/http");
const { PATTERNS, subjectKey, NUMERICAL_PER_SUBJECT, pickSection } = require("./tests.controller");

const EXAM_NAMES = { JEE: "JEE Main", NEET: "NEET", KCET: "KCET" };
// A subject set: the same number of questions as that subject has in the real paper
const SUBJECT_MINUTES = { JEE: 60, NEET: 60, KCET: 80 };

// Which pattern a full paper follows (KCET: physics, chemistry, maths, biology as available)
const fullPattern = (code) => (code === "KCET" ? PATTERNS.KCET_PCMB : PATTERNS[code]);
const perSubject = (code, subject) => fullPattern(code)?.sections.find(([k]) => k === subjectKey(subject))?.[1] || 30;

// Fewer questions than the real paper: less time, in the same proportion
const minutesFor = (base, questions, real) => Math.max(5, Math.round((base * questions) / Math.max(1, real)));

// The summary changes only when questions are synced, so keep it for a few minutes
let cache = { at: 0, data: null };
const summary = async () => {
    if (cache.data && Date.now() - cache.at < 5 * 60 * 1000) return cache.data;
    const rows = await Question.find({ status: "published", "source.year": { $gt: 1990 } }).select("examId subjectId source.year").lean();
    const exams = await Exam.find({ _id: { $in: [...new Set(rows.map((r) => String(r.examId)))] } }).select("code name").lean();
    const subjects = await Subject.find({ _id: { $in: [...new Set(rows.map((r) => String(r.subjectId)))] } }).select("name").lean();
    const out = exams
        .map((e) => {
            const mine = rows.filter((r) => String(r.examId) === String(e._id));
            const years = [...new Set(mine.map((r) => r.source.year))]
                .sort((a, b) => b - a)
                .map((year) => {
                    const inYear = mine.filter((r) => r.source.year === year);
                    const subs = subjects
                        .filter((s) => inYear.some((r) => String(r.subjectId) === String(s._id)))
                        .map((s) => ({ _id: s._id, name: s.name, count: inYear.filter((r) => String(r.subjectId) === String(s._id)).length, perSet: perSubject(e.code, s.name), minutes: SUBJECT_MINUTES[e.code] || 60 }))
                        .sort((a, b) => (fullPattern(e.code)?.sections.findIndex(([k]) => k === subjectKey(a.name)) ?? 9) - (fullPattern(e.code)?.sections.findIndex(([k]) => k === subjectKey(b.name)) ?? 9));
                    const full = subs.reduce((n, s) => n + Math.min(s.count, s.perSet), 0);
                    const real = subs.reduce((n, s) => n + s.perSet, 0);
                    return { year, total: inYear.length, subjects: subs, full: { questions: full, minutes: minutesFor(fullPattern(e.code)?.minutes || 180, full, real) } };
                });
            return { examId: e._id, code: e.code, name: EXAM_NAMES[e.code] || e.name || e.code, total: mine.length, years };
        })
        .filter((e) => e.total > 0)
        .sort((a, b) => ["NEET", "JEE", "KCET"].indexOf(a.code) - ["NEET", "JEE", "KCET"].indexOf(b.code));
    cache = { at: Date.now(), data: out };
    return out;
};

// GET /api/pyq   exams that have previous year questions, with their years and subjects
const list = handle("pyqList", async (req, res) => {
    res.json({ exams: await summary() });
});

// POST /api/pyq/start   { examId, year, subjectId? }   no subjectId = full paper
const start = handle("pyqStart", async (req, res) => {
    const { examId, subjectId } = req.body;
    const year = parseInt(req.body.year);
    if (!isValidId(examId)) throw userError("Choose an exam");
    if (!year) throw userError("Choose a year");
    if (subjectId !== undefined && subjectId !== null && subjectId !== "" && !isValidId(subjectId)) throw userError("Invalid subject");
    const exam = await Exam.findById(examId);
    if (!exam) throw userError("Exam not found", 404);

    // One mock at a time: carry on with the unfinished one
    const open = await TestAttempt.findOne({ userId: req.user._id, mode: "mock", status: "in_progress" });
    if (open) {
        if (!isExpired(open)) return res.json({ attemptId: open._id, resumed: true });
        await finalizeAttempt(open, null, true);
    }

    const all = await Subject.find({ examId: exam._id }).lean();
    const chosen = subjectId ? all.filter((s) => String(s._id) === String(subjectId)) : all;
    if (!chosen.length) throw userError("Subject not found", 404);
    const order = (s) => {
        const i = fullPattern(exam.code)?.sections.findIndex(([k]) => k === subjectKey(s.name));
        return i === undefined || i < 0 ? 9 : i;
    };
    chosen.sort((a, b) => order(a) - order(b));

    const sections = [];
    for (const subject of chosen) {
        const match = { examId: exam._id, subjectId: subject._id, status: "published", "source.year": year };
        const count = perSubject(exam.code, subject.name);
        const picked = await pickSection(match, count, NUMERICAL_PER_SUBJECT[exam.code] || 0, []);
        if (picked.length) sections.push({ name: subject.name, subjectId: subject._id, picked });
    }
    const questions = sections.flatMap((s) => s.picked);
    if (!questions.length) throw userError(`No ${EXAM_NAMES[exam.code] || exam.code} ${year} questions${subjectId ? " for this subject" : ""} yet`);

    const pattern = fullPattern(exam.code);
    const real = sections.reduce((n, sec) => n + perSubject(exam.code, sec.name), 0);
    const minutes = minutesFor(subjectId ? SUBJECT_MINUTES[exam.code] || 60 : pattern?.minutes || 180, questions.length, real);

    const markingScheme = { correct: exam.markingScheme.correct, incorrect: exam.markingScheme.incorrect, unanswered: exam.markingScheme.unanswered };
    const test = await Test.create({
        title: `${EXAM_NAMES[exam.code] || exam.code} ${year} · ${subjectId ? chosen[0].name : "Full paper"} (previous year questions)`,
        examId: exam._id,
        type: "pyq",
        sections: sections.map((s) => ({ name: s.name, subjectId: s.subjectId, questionIds: s.picked.map((q) => q._id) })),
        durationMinutes: minutes,
        markingScheme,
        totalQuestions: questions.length,
        totalMarks: questions.length * markingScheme.correct,
        instructions: "",
        status: "archived", // personal test: never listed for other students
        createdBy: req.user._id,
        ownerId: req.user._id,
    });
    const now = new Date();
    const attempt = await TestAttempt.create({
        userId: req.user._id,
        examId: exam._id,
        mode: "mock",
        testId: test._id,
        markingScheme,
        startedAt: now,
        expiresAt: new Date(now.getTime() + minutes * 60 * 1000),
        answers: questions.map((q) => ({ questionId: q._id, subjectId: q.subjectId, chapterId: q.chapterId, topicId: q.topicId })),
    });
    res.status(201).json({ attemptId: attempt._id, resumed: false, title: test.title, totalQuestions: questions.length, minutes });
});

const clearCache = () => (cache = { at: 0, data: null });
module.exports = { list, start, clearCache };
