// Previous year questions (PYQ), listed as the real papers:
// exam → year → paper (e.g. "JEE Main 2026 · 24 Jan Morning"). A student practises a whole paper
// (or one subject of it) in full screen, like a mock test.
// The paper comes from the question bank: source.paper ("JEE MAINS") + source.shift ("24 Jan Morning").
// Questions with a year but no shift are one big pool for that year; then each attempt takes a fresh
// set in the real pattern.
const Test = require("../../models/Test");
const Question = require("../../models/Question");
const Exam = require("../../models/Exam");
const Subject = require("../../models/Subject");
const TestAttempt = require("../../models/TestAttempt");
const { finalizeAttempt, isExpired } = require("../attempts/finalizeAttempt");
const { handle, isValidId, userError } = require("../../shared/http");
const { PATTERNS, subjectKey, NUMERICAL_PER_SUBJECT } = require("./tests.controller");

const EXAM_NAMES = { JEE: "JEE Main", NEET: "NEET", KCET: "KCET" };
const SUBJECT_MINUTES = { JEE: 60, NEET: 60, KCET: 80 }; // one subject of the real paper
const MAX_EXACT = 150; // more questions than this in one "paper" = a pool, not a real paper

const fullPattern = (code) => (code === "KCET" ? PATTERNS.KCET_PCMB : PATTERNS[code]);
const perSubject = (code, subject) => fullPattern(code)?.sections.find(([k]) => k === subjectKey(subject))?.[1] || 30;
const subjectOrder = (code, name) => {
    const i = fullPattern(code)?.sections.findIndex(([k]) => k === subjectKey(name));
    return i === undefined || i < 0 ? 9 : i;
};
const minutesFor = (base, questions, real) => Math.max(5, Math.round((base * questions) / Math.max(1, real)));
const clean = (v) => String(v || "").trim();
const paperKey = (src) => `${clean(src?.paper)}|${clean(src?.shift)}`;

// "24 Jan Morning" → a number to sort papers in exam order
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const shiftRank = (shift) => {
    const s = clean(shift).toLowerCase();
    const day = Number((s.match(/\b(\d{1,2})\b/) || [])[1]) || 0;
    const month = MONTHS.findIndex((m) => s.includes(m));
    const part = /evening|shift\s*2|afternoon/.test(s) ? 1 : 0;
    return (month < 0 ? 99 : month) * 1000 + day * 10 + part;
};
const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

// Published previous year questions (Grand Test papers are separate)
const pyqRows = async (extra = {}) =>
    (
        await Question.find({ status: "published", "source.year": { $gt: 1990 }, ...extra })
            .select("examId subjectId chapterId topicId type source")
            .sort({ _id: 1 })
            .lean()
    ).filter((q) => q.source?.kind !== "grand_test");

// The list changes only when questions are synced, so keep it for a few minutes
let cache = { at: 0, data: null };
const summary = async () => {
    if (cache.data && Date.now() - cache.at < 5 * 60 * 1000) return cache.data;
    const rows = await pyqRows();
    const exams = await Exam.find({ _id: { $in: [...new Set(rows.map((r) => String(r.examId)))] } }).select("code name").lean();
    const subjects = await Subject.find({ _id: { $in: [...new Set(rows.map((r) => String(r.subjectId)))] } }).select("name").lean();
    const subjectName = new Map(subjects.map((s) => [String(s._id), s.name]));

    const out = exams.map((e) => {
        const mine = rows.filter((r) => String(r.examId) === String(e._id));
        const years = [...new Set(mine.map((r) => r.source.year))]
            .sort((a, b) => b - a)
            .map((year) => {
                const inYear = mine.filter((r) => r.source.year === year);
                const papers = [...new Set(inYear.map((r) => paperKey(r.source)))].map((key) => {
                    const qs = inYear.filter((r) => paperKey(r.source) === key);
                    const exact = Boolean(clean(qs[0].source.shift)) && qs.length <= MAX_EXACT;
                    const subs = [...new Set(qs.map((q) => String(q.subjectId)))]
                        .map((id) => {
                            const name = subjectName.get(id) || "Subject";
                            const count = qs.filter((q) => String(q.subjectId) === id).length;
                            const n = exact ? count : Math.min(count, perSubject(e.code, name));
                            return { _id: id, name, count, questions: n, minutes: minutesFor(SUBJECT_MINUTES[e.code] || 60, n, perSubject(e.code, name)) };
                        })
                        .sort((a, b) => subjectOrder(e.code, a.name) - subjectOrder(e.code, b.name));
                    const questions = subs.reduce((n, s) => n + s.questions, 0);
                    const real = subs.reduce((n, s) => n + perSubject(e.code, s.name), 0);
                    return {
                        key,
                        name: clean(qs[0].source.shift) || `${EXAM_NAMES[e.code] || e.code} ${year} questions`,
                        coverage: clean(qs.find((q) => q.source.coverage)?.source.coverage),
                        exact,
                        total: qs.length,
                        subjects: subs,
                        full: { questions, minutes: minutesFor(fullPattern(e.code)?.minutes || 180, questions, real) },
                    };
                });
                papers.sort((a, b) => shiftRank(a.name) - shiftRank(b.name) || a.name.localeCompare(b.name));
                return { year, total: inYear.length, papers };
            });
        return { examId: e._id, code: e.code, name: EXAM_NAMES[e.code] || e.name || e.code, total: mine.length, years };
    });
    const data = out.filter((e) => e.total > 0).sort((a, b) => ["NEET", "JEE", "KCET"].indexOf(a.code) - ["NEET", "JEE", "KCET"].indexOf(b.code));
    cache = { at: Date.now(), data };
    return data;
};

// GET /api/tests/pyq   exams → years → papers
const list = handle("pyqList", async (req, res) => {
    res.json({ exams: await summary() });
});

// POST /api/tests/pyq/start   { examId, year, paper (key from the list), subjectId? }   no subjectId = the whole paper
const start = handle("pyqStart", async (req, res) => {
    const { examId, subjectId } = req.body;
    const year = parseInt(req.body.year);
    const key = String(req.body.paper ?? "|");
    if (!isValidId(examId)) throw userError("Choose an exam");
    if (!year) throw userError("Choose a year");
    if (subjectId && !isValidId(subjectId)) throw userError("Invalid subject");
    const exam = await Exam.findById(examId);
    if (!exam) throw userError("Exam not found", 404);

    // One test at a time: carry on with the unfinished one
    const open = await TestAttempt.findOne({ userId: req.user._id, mode: "mock", status: "in_progress" });
    if (open) {
        if (!isExpired(open)) return res.json({ attemptId: open._id, resumed: true });
        await finalizeAttempt(open, null, true);
    }

    const paperQs = (await pyqRows({ examId: exam._id, "source.year": year })).filter((q) => paperKey(q.source) === key);
    if (!paperQs.length) throw userError("This paper has no questions yet");
    const exact = Boolean(clean(paperQs[0].source.shift)) && paperQs.length <= MAX_EXACT;
    const subjects = await Subject.find({ _id: { $in: [...new Set(paperQs.map((q) => String(q.subjectId)))] } }).select("name").lean();
    const chosen = subjects.filter((s) => !subjectId || String(s._id) === String(subjectId)).sort((a, b) => subjectOrder(exam.code, a.name) - subjectOrder(exam.code, b.name));
    if (!chosen.length) throw userError("This paper has no questions for that subject");

    // Each subject: MCQs, then numericals (the JEE Main order). A pool: a fresh set in the real pattern.
    const sections = chosen.map((s) => {
        let qs = paperQs.filter((q) => String(q.subjectId) === String(s._id));
        if (!exact) {
            const want = perSubject(exam.code, s.name);
            const nums = shuffle(qs.filter((q) => q.type === "numerical")).slice(0, Math.min(NUMERICAL_PER_SUBJECT[exam.code] || 0, want));
            const mcqs = shuffle(qs.filter((q) => q.type !== "numerical")).slice(0, want - nums.length);
            qs = [...mcqs, ...nums];
        } else {
            qs = [...qs.filter((q) => q.type !== "numerical"), ...qs.filter((q) => q.type === "numerical")];
        }
        return { name: s.name, subjectId: s._id, picked: qs };
    });
    const questions = sections.flatMap((s) => s.picked);
    const real = sections.reduce((n, s) => n + perSubject(exam.code, s.name), 0);
    const minutes = minutesFor(subjectId ? SUBJECT_MINUTES[exam.code] || 60 : fullPattern(exam.code)?.minutes || 180, questions.length, real);

    const shift = clean(paperQs[0].source.shift);
    const label = `${EXAM_NAMES[exam.code] || exam.code} ${year}${shift ? ` · ${shift}` : ""}`;
    const markingScheme = { correct: exam.markingScheme.correct, incorrect: exam.markingScheme.incorrect, unanswered: exam.markingScheme.unanswered };
    const test = await Test.create({
        title: `${label} · ${subjectId ? chosen[0].name : "Full paper"} (previous year)`,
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
