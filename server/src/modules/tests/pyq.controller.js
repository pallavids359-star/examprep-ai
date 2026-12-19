// Previous year questions (PYQ), listed as the real papers:
// exam → year → paper (e.g. "JEE Main 2026 · 24 Jan Morning"). A student practises a whole paper
// (or one subject of it) in full screen, like a mock test.
// The paper comes from the question bank: source.paper ("JEE MAINS") + source.shift ("24 Jan Morning").
// Questions with a year but no session become numbered papers ("Paper 1", "Paper 2"…) in the real pattern.
const Test = require("../../models/Test");
const Question = require("../../models/Question");
const Exam = require("../../models/Exam");
const Subject = require("../../models/Subject");
const TestAttempt = require("../../models/TestAttempt");
const { finalizeAttempt, isExpired } = require("../attempts/finalizeAttempt");
const { handle, isValidId, userError } = require("../../shared/http");
const { PATTERNS, subjectKey } = require("./tests.controller");

const EXAM_NAMES = { JEE: "JEE Main", NEET: "NEET", KCET: "KCET" };
const SUBJECT_MINUTES = { JEE: 60, NEET: 60, KCET: 80 }; // one subject of the real paper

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

// Questions with no session are split into numbered papers in the real pattern
// (e.g. JEE Main: 25 Physics + 25 Chemistry + 25 Maths each), in the order they were added.
const POOL = "#"; // key of a numbered paper: "<paper>|#<n>"
const chunkPool = (code, qs, subjectNames) => {
    const bySubject = new Map();
    for (const q of qs) {
        const k = String(q.subjectId);
        if (!bySubject.has(k)) bySubject.set(k, []);
        bySubject.get(k).push(q);
    }
    let n = 0;
    for (const [k, list] of bySubject) n = Math.max(n, Math.ceil(list.length / perSubject(code, subjectNames.get(k))));
    return Array.from({ length: n }, (_, i) =>
        [...bySubject.entries()].flatMap(([k, list]) => {
            const per = perSubject(code, subjectNames.get(k));
            return list.slice(i * per, (i + 1) * per);
        })
    );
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
                // Real papers (with a session), then the rest as numbered papers
                const groups = [];
                for (const key of new Set(inYear.filter((r) => clean(r.source.shift)).map((r) => paperKey(r.source)))) {
                    groups.push({ key, name: clean(inYear.find((r) => paperKey(r.source) === key).source.shift), qs: inYear.filter((r) => paperKey(r.source) === key) });
                }
                const pool = inYear.filter((r) => !clean(r.source.shift));
                chunkPool(e.code, pool, subjectName).forEach((qs, i) => groups.push({ key: `${clean(pool[0]?.source.paper)}|${POOL}${i + 1}`, name: `Paper ${i + 1}`, number: i + 1, qs }));
                const papers = groups.map(({ key, name, number, qs }) => {
                    const subs = [...new Set(qs.map((q) => String(q.subjectId)))]
                        .map((id) => {
                            const sname = subjectName.get(id) || "Subject";
                            const count = qs.filter((q) => String(q.subjectId) === id).length;
                            return { _id: id, name: sname, count, questions: count, minutes: minutesFor(SUBJECT_MINUTES[e.code] || 60, count, perSubject(e.code, sname)) };
                        })
                        .sort((a, b) => subjectOrder(e.code, a.name) - subjectOrder(e.code, b.name));
                    const questions = subs.reduce((n, x) => n + x.questions, 0);
                    const real = subs.reduce((n, x) => n + perSubject(e.code, x.name), 0);
                    return {
                        key,
                        name,
                        number: number || 0,
                        coverage: clean(qs.find((q) => q.source.coverage)?.source.coverage),
                        exact: true,
                        total: qs.length,
                        subjects: subs,
                        full: { questions, minutes: minutesFor(fullPattern(e.code)?.minutes || 180, questions, real) },
                    };
                });
                papers.sort((a, b) => (a.number ? 1e6 + a.number : shiftRank(a.name)) - (b.number ? 1e6 + b.number : shiftRank(b.name)) || a.name.localeCompare(b.name));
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

    const yearQs = await pyqRows({ examId: exam._id, "source.year": year });
    let paperQs;
    const numbered = key.match(/\|#(\d+)$/);
    if (numbered) {
        const names = new Map((await Subject.find({ _id: { $in: [...new Set(yearQs.map((q) => String(q.subjectId)))] } }).select("name").lean()).map((x) => [String(x._id), x.name]));
        paperQs = chunkPool(exam.code, yearQs.filter((q) => !clean(q.source.shift)), names)[Number(numbered[1]) - 1] || [];
    } else {
        paperQs = yearQs.filter((q) => clean(q.source.shift) && paperKey(q.source) === key);
    }
    if (!paperQs.length) throw userError("This paper has no questions yet");
    const subjects = await Subject.find({ _id: { $in: [...new Set(paperQs.map((q) => String(q.subjectId)))] } }).select("name").lean();
    const chosen = subjects.filter((x) => !subjectId || String(x._id) === String(subjectId)).sort((a, b) => subjectOrder(exam.code, a.name) - subjectOrder(exam.code, b.name));
    if (!chosen.length) throw userError("This paper has no questions for that subject");

    // Each subject: MCQs, then numericals (the JEE Main order). A pool: a fresh set in the real pattern.
    const sections = chosen.map((sub) => {
        const qs = paperQs.filter((q) => String(q.subjectId) === String(sub._id));
        return { name: sub.name, subjectId: sub._id, picked: [...qs.filter((q) => q.type !== "numerical"), ...qs.filter((q) => q.type === "numerical")] };
    });
    const questions = sections.flatMap((s) => s.picked);
    const real = sections.reduce((n, s) => n + perSubject(exam.code, s.name), 0);
    const minutes = minutesFor(subjectId ? SUBJECT_MINUTES[exam.code] || 60 : fullPattern(exam.code)?.minutes || 180, questions.length, real);

    const shift = numbered ? `Paper ${numbered[1]}` : clean(paperQs[0].source.shift);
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
