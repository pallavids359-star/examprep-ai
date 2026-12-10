// Admin mock tests, made the same way as an assignment:
// exam, subjects and class → chapters → concepts → questions (auto or by hand) → name and time.
// GenPrep picks the questions into a draft. The admin checks them (swap, remove, add by hand)
// and publishes. Published tests are listed for every student of that exam.
const Test = require("../../models/Test");
const Question = require("../../models/Question");
const Exam = require("../../models/Exam");
const Subject = require("../../models/Subject");
const Chapter = require("../../models/Chapter");
const Topic = require("../../models/Topic");
const TestAttempt = require("../../models/TestAttempt");
const { shape, namesFor, FULL_FIELDS } = require("../../shared/questionShape");
const { swapMatch } = require("../../shared/swapChoices");
const { JEE_ONLY, LEVELS, formatsFor, sample, pickQuestions } = require("../../shared/pickQuestions");
const { handle, isValidId, toId, userError } = require("../../shared/http");

const MAX_QUESTIONS = 300;
const MAX_PER_SUBJECT = 200;
const ids = (list) => [...new Set((list || []).filter(isValidId).map(String))];
const flat = (t) => t.sections.flatMap((s) => s.questionIds);

// ---------- Choices ----------

// GET /api/admin/tests/options?examId=   exams, the exam's subjects and question types
const options = handle("mockOptions", async (req, res) => {
    const exams = await Exam.find().select("code name").sort({ code: 1 }).lean();
    const examId = isValidId(req.query.examId) ? req.query.examId : exams.find((e) => e.code === "NEET")?._id || exams[0]?._id;
    const subjects = await Subject.find({ examId }).select("name").sort({ name: 1 }).lean();
    const exam = exams.find((e) => String(e._id) === String(examId));
    res.json({ exams, examId, subjects, formats: formatsFor(exam?.code) });
});

// GET /api/admin/tests/chapters?subjectIds=a,b   chapters of those subjects, with their concepts
const chapters = handle("mockChapters", async (req, res) => {
    const subjectIds = ids(String(req.query.subjectIds || "").split(","));
    if (!subjectIds.length) throw userError("Choose a subject");
    const list = await Chapter.find({ subjectId: { $in: subjectIds.map(toId) } }).select("name classLevel order subjectId").sort({ classLevel: 1, order: 1, name: 1 }).lean();
    const topics = await Topic.find({ chapterId: { $in: list.map((c) => c._id) } }).select("name chapterId order").sort({ order: 1, name: 1 }).lean();
    res.json({ chapters: list.map((c) => ({ ...c, topics: topics.filter((t) => String(t.chapterId) === String(c._id)).map((t) => ({ _id: t._id, name: t.name })) })) });
});

// Read and check the admin's choices
const readSettings = async (body) => {
    if (!isValidId(body.examId)) throw userError("Choose the exam");
    const exam = await Exam.findById(body.examId).select("code markingScheme").lean();
    if (!exam) throw userError("Exam not found", 404);
    const subjectIds = ids(body.subjectIds);
    if (!subjectIds.length) throw userError("Choose at least one subject");
    const subjects = await Subject.find({ _id: { $in: subjectIds.map(toId) }, examId: exam._id }).select("name").lean();
    if (subjects.length !== subjectIds.length) throw userError("Some subjects are not part of this exam");
    // keep the order the admin chose
    const orderedSubjects = subjectIds.map((id) => subjects.find((s) => String(s._id) === id));

    const classLevel = ["11", "12", "both"].includes(body.classLevel) ? body.classLevel : "both";
    const chapterIds = ids(body.chapterIds);
    if (!chapterIds.length) throw userError("Tick at least one chapter");
    const chapterDocs = await Chapter.find({ _id: { $in: chapterIds.map(toId) }, subjectId: { $in: subjectIds.map(toId) } }).select("_id subjectId").lean();
    if (chapterDocs.length !== chapterIds.length) throw userError("Some chapters are not part of the chosen subjects");
    const subjectOf = new Map(chapterDocs.map((c) => [String(c._id), String(c.subjectId)]));
    const empty = orderedSubjects.find((s) => !chapterDocs.some((c) => String(c.subjectId) === String(s._id)));
    if (empty) throw userError(`Tick at least one ${empty.name} chapter, or untick ${empty.name}`);

    const pickMode = body.pickMode === "manual" ? "manual" : "auto";
    const allowed = formatsFor(exam.code);
    const formats = (body.formats || []).filter((f) => allowed.includes(f));
    const formatCounts = {};
    for (const f of formats) {
        const n = Math.max(0, Math.min(MAX_PER_SUBJECT, parseInt(body.formatCounts?.[f]) || 0));
        if (n) formatCounts[f] = n;
    }
    const topicIds = ids(body.topicIds);

    const durationMinutes = parseInt(body.durationMinutes);
    if (!durationMinutes || durationMinutes < 1 || durationMinutes > 360) throw userError("Time must be between 1 and 360 minutes");
    const maxAttempts = Math.max(0, Math.min(50, parseInt(body.maxAttempts) || 0));
    const base = { exam, subjects: orderedSubjects, classLevel, chapterIds, topicIds, formats, formatCounts, pickMode, durationMinutes, maxAttempts };
    if (pickMode === "manual") return { ...base, perChapter: [], difficulty: { mode: "any" }, total: 0 };

    // How many questions: per subject (shared out between its chapters) or per chapter
    let perChapter;
    if (body.countMode === "per_chapter") {
        perChapter = chapterIds.map((id) => ({ chapterId: id, count: Math.max(0, Math.min(100, parseInt(body.perChapter?.[id]) || 0)) })).filter((p) => p.count > 0);
        if (!perChapter.length) throw userError("Give at least one chapter a question count");
    } else {
        perChapter = [];
        for (const s of orderedSubjects) {
            const n = parseInt(body.perSubject?.[s._id]) || 0;
            if (n < 1) throw userError(`Enter how many ${s.name} questions`);
            if (n > MAX_PER_SUBJECT) throw userError(`At most ${MAX_PER_SUBJECT} ${s.name} questions`);
            const mine = chapterIds.filter((id) => subjectOf.get(id) === String(s._id));
            const each = Math.floor(n / mine.length);
            let extra = n - each * mine.length;
            mine.forEach((id) => perChapter.push({ chapterId: id, count: each + (extra-- > 0 ? 1 : 0) }));
        }
        perChapter = perChapter.filter((p) => p.count > 0);
    }
    const total = perChapter.reduce((a, p) => a + p.count, 0);
    if (total > MAX_QUESTIONS) throw userError(`A mock test can have at most ${MAX_QUESTIONS} questions`);

    const mode = ["any", "equal", "custom"].includes(body.difficulty?.mode) ? body.difficulty.mode : "equal";
    const difficulty = { mode };
    if (mode === "custom") {
        LEVELS.forEach((l) => (difficulty[l] = Math.max(0, Math.min(100, Number(body.difficulty?.[l]) || 0))));
        if (difficulty.easy + difficulty.medium + difficulty.hard !== 100) throw userError("Easy + medium + hard must add up to 100%");
    }
    return { ...base, perChapter, difficulty, total, subjectOf };
};

// Puts the questions into one section per subject, in the subjects' order
const setQuestions = async (test, list) => {
    const qids = ids(list);
    const docs = await Question.find({ _id: { $in: qids.map(toId) } }).select("subjectId").lean();
    const subjectOf = new Map(docs.map((q) => [String(q._id), String(q.subjectId)]));
    const allowed = (test.settings?.subjectIds || []).map(String);
    const bad = qids.find((id) => !subjectOf.has(id) || (allowed.length && !allowed.includes(subjectOf.get(id))));
    if (bad) throw userError("Some questions are not from this test's subjects");
    const order = [...allowed, ...new Set(qids.map((id) => subjectOf.get(id)).filter((s) => !allowed.includes(s)))];
    const subjects = await Subject.find({ _id: { $in: order.map(toId) } }).select("name").lean();
    test.sections = order
        .map((sid) => ({ name: subjects.find((s) => String(s._id) === sid)?.name || "Section", subjectId: toId(sid), questionIds: qids.filter((id) => subjectOf.get(id) === sid).map(toId) }))
        .filter((s) => s.questionIds.length);
    test.totalQuestions = qids.length;
    test.totalMarks = qids.length * (test.markingScheme?.correct ?? 4);
};

const loadTest = async (req) => {
    if (!isValidId(req.params.id)) throw userError("Invalid test id");
    const t = await Test.findById(req.params.id);
    if (!t || t.type === "live" || t.ownerId || t.status === "archived") throw userError("Mock test not found", 404);
    return t;
};
const started = (t) => TestAttempt.exists({ testId: t._id });
const lockedMsg = "Students have started this test, so its questions can't change";

const info = async (t) => {
    const exam = await Exam.findById(t.examId).select("code").lean();
    return {
        _id: t._id,
        title: t.title,
        exam: exam?.code || "",
        examId: t.examId,
        type: t.type,
        status: t.status,
        subjects: t.sections.map((s) => s.name),
        durationMinutes: t.durationMinutes,
        maxAttempts: t.maxAttempts,
        instructions: t.instructions || "",
        totalQuestions: t.totalQuestions,
        totalMarks: t.totalMarks,
        markingScheme: t.markingScheme,
        attempts: t.stats?.attempts || 0,
        settings: t.settings,
        createdAt: t.createdAt,
    };
};
const fullQuestions = async (list) => {
    const qs = await Question.find({ _id: { $in: list } }).select(FULL_FIELDS).lean();
    const [chaptersById, topicsById] = await namesFor(qs);
    const subjects = await Subject.find({ _id: { $in: [...new Set(qs.map((q) => String(q.subjectId)))].map(toId) } }).select("name").lean();
    const byId = new Map(qs.map((q) => [String(q._id), q]));
    return list
        .map((id) => byId.get(String(id)))
        .filter(Boolean)
        .map((q) => ({ ...shape(q, chaptersById, topicsById), subjectId: q.subjectId, subject: subjects.find((s) => String(s._id) === String(q.subjectId))?.name || "" }));
};

// ---------- Create, view, change ----------

// POST /api/admin/tests   a draft with the picked questions (or none, to pick by hand)
const create = handle("createMockTest", async (req, res) => {
    const s = await readSettings(req.body);
    let all = [];
    let shortages = [];
    if (s.pickMode === "auto") {
        for (const subject of s.subjects) {
            const mine = s.perChapter.filter((p) => s.subjectOf.get(String(p.chapterId)) === String(subject._id));
            if (!mine.length) continue;
            const got = await pickQuestions({ examId: s.exam._id, subjectId: subject._id, perChapter: mine, topicIds: s.topicIds, difficulty: s.difficulty, formats: s.formats, formatCounts: s.formatCounts, examCode: s.exam.code });
            all.push(...got.ids.map(String));
            shortages.push(...got.shortages.map((x) => ({ ...x, chapter: s.subjects.length > 1 ? `${subject.name}: ${x.chapter}` : x.chapter })));
        }
        if (!all.length) throw userError("No questions match these choices. Try more chapters, any difficulty or more question types.");
    }
    const names = s.subjects.map((x) => x.name).join(", ");
    const title = String(req.body.title || "").trim().slice(0, 140) || `${s.exam.code} ${s.subjects.length > 1 ? "Mock" : names + " mock"} test – ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
    const draft = {
        title,
        examId: s.exam._id,
        type: s.chapterIds.length === 1 ? "chapter" : s.subjects.length === 1 ? "subject" : "full_syllabus",
        durationMinutes: s.durationMinutes,
        maxAttempts: s.maxAttempts,
        instructions: String(req.body.instructions || "").slice(0, 2000),
        markingScheme: { correct: s.exam.markingScheme?.correct ?? 4, incorrect: s.exam.markingScheme?.incorrect ?? -1, unanswered: s.exam.markingScheme?.unanswered ?? 0 },
        status: "draft",
        createdBy: req.user._id,
        settings: { pickMode: s.pickMode, classLevel: s.classLevel, subjectIds: s.subjects.map((x) => x._id), chapterIds: s.chapterIds, topicIds: s.topicIds, perChapter: s.perChapter, difficulty: s.difficulty, formats: s.formats, formatCounts: s.formatCounts },
    };
    await setQuestions(draft, all);
    const test = await Test.create(draft);
    res.status(201).json({ test: await info(test), wanted: s.total, got: all.length, shortages });
});

// GET /api/admin/tests/:id   with every question (answers and solutions)
const getOne = handle("getMockTest", async (req, res) => {
    const t = await loadTest(req);
    res.json({ test: { ...(await info(t)), editable: !(await started(t)) }, questions: await fullQuestions(flat(t)) });
});

// PUT /api/admin/tests/:id   { title?, instructions?, durationMinutes?, maxAttempts?, questionIds? }
const update = handle("updateMockTest", async (req, res) => {
    const t = await loadTest(req);
    if (req.body.title !== undefined) t.title = String(req.body.title).trim().slice(0, 140) || t.title;
    if (req.body.instructions !== undefined) t.instructions = String(req.body.instructions).slice(0, 2000);
    if (req.body.durationMinutes !== undefined) {
        const m = parseInt(req.body.durationMinutes);
        if (!m || m < 1 || m > 360) throw userError("Time must be between 1 and 360 minutes");
        t.durationMinutes = m;
    }
    if (req.body.maxAttempts !== undefined) t.maxAttempts = Math.max(0, Math.min(50, parseInt(req.body.maxAttempts) || 0));
    if (req.body.questionIds !== undefined) {
        if (await started(t)) throw userError(lockedMsg);
        if (!ids(req.body.questionIds).length && t.status === "published") throw userError("A published test needs at least one question");
        await setQuestions(t, req.body.questionIds);
    }
    await t.save();
    res.json({ message: "Saved" });
});

// POST /api/admin/tests/:id/swap   { questionId, choices? | newQuestionId? }   a similar question takes its place
const swap = handle("swapMockQuestion", async (req, res) => {
    const t = await loadTest(req);
    if (await started(t)) throw userError(lockedMsg);
    const list = flat(t).map(String);
    const pos = list.indexOf(String(req.body.questionId));
    if (pos === -1) throw userError("That question is not in this test");
    const old = await Question.findById(req.body.questionId).select("subjectId chapterId topicId difficulty format type").lean();
    const subjectIds = (t.settings?.subjectIds?.length ? t.settings.subjectIds : t.sections.map((s) => s.subjectId)).map(String);
    const taken = list.map(toId);
    let next = null;

    if (req.body.newQuestionId) {
        if (!isValidId(req.body.newQuestionId)) throw userError("Invalid question");
        if (list.includes(String(req.body.newQuestionId))) throw userError("That question is already in this test");
        next = await Question.findOne({ _id: req.body.newQuestionId, subjectId: { $in: subjectIds.map(toId) }, status: "published" }).select("_id").lean();
        if (!next) throw userError("That question is not from this test's subjects");
    } else {
        const chosen = await swapMatch(req.body.choices, { Chapter, subjectId: old?.subjectId });
        if (chosen) {
            const where = chosen.chapterId && chosen.chapterId.$in === undefined ? { $in: subjectIds.map(toId) } : old?.subjectId;
            [next] = await sample({ subjectId: where, status: "published", ...chosen, _id: { $nin: taken } }, 1);
            if (!next) throw userError("No other question matches these choices. Choose a wider chapter or any difficulty.");
        } else {
            const tries = [
                { chapterId: old?.chapterId, topicId: old?.topicId, difficulty: old?.difficulty, format: old?.format },
                { chapterId: old?.chapterId, difficulty: old?.difficulty, format: old?.format },
                { chapterId: old?.chapterId, format: old?.format },
                { chapterId: old?.chapterId, type: old?.type },
            ];
            for (const x of tries) {
                const clean = Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined && v !== null));
                [next] = await sample({ subjectId: old?.subjectId, status: "published", ...clean, _id: { $nin: taken } }, 1);
                if (next) break;
            }
            if (!next) throw userError("No other similar question is left in this chapter");
        }
    }
    list.splice(pos, 1, String(next._id));
    await setQuestions(t, list);
    await t.save();
    const now = flat(t).map(String);
    const [question] = await fullQuestions([next._id]);
    res.json({ position: now.indexOf(String(next._id)), question });
});

// GET /api/admin/tests/:id/browse?chapterId=&topicId=&difficulty=&format=&q=&page=&allChapters=&classLevel=&hideAdded=
//   the question bank for this test's chapters, to add questions by hand
const BROWSE_PAGE = 15;
const browse = handle("browseMockQuestions", async (req, res) => {
    const t = await loadTest(req);
    const exam = await Exam.findById(t.examId).select("code").lean();
    const subjectIds = (t.settings?.subjectIds?.length ? t.settings.subjectIds : t.sections.map((s) => s.subjectId)).map((x) => toId(String(x)));
    const chosenChapters = req.query.allChapters === "1" ? [] : (t.settings?.chapterIds || []).map(String);
    const chapterQuery = chosenChapters.length ? { _id: { $in: chosenChapters.map(toId) } } : { subjectId: { $in: subjectIds } };
    if (["11", "12"].includes(req.query.classLevel)) chapterQuery.classLevel = req.query.classLevel;
    const chapterList = await Chapter.find(chapterQuery).select("name classLevel order subjectId").sort({ classLevel: 1, order: 1, name: 1 }).lean();
    const topicList = await Topic.find({ chapterId: { $in: chapterList.map((c) => c._id) } }).select("name chapterId order").sort({ order: 1, name: 1 }).lean();
    const subjects = await Subject.find({ _id: { $in: subjectIds } }).select("name").lean();
    const many = subjects.length > 1;
    const label = (c) => (many ? `${subjects.find((s) => String(s._id) === String(c.subjectId))?.name || ""} · ${c.name}` : c.name);

    const match = { examId: t.examId, subjectId: { $in: subjectIds }, status: "published", chapterId: { $in: chapterList.map((c) => c._id) } };
    if (req.query.allChapters !== "1" && (t.settings?.topicIds || []).length) {
        const chosen = new Set(t.settings.topicIds.map(String));
        const limited = [...new Set(topicList.filter((x) => chosen.has(String(x._id))).map((x) => String(x.chapterId)))];
        if (limited.length) match.$or = [{ chapterId: { $nin: limited.map(toId) } }, { topicId: { $in: [...chosen].map(toId) } }];
    }
    if (LEVELS.includes(req.query.difficulty)) match.difficulty = req.query.difficulty;
    const allowed = formatsFor(exam?.code);
    if (allowed.includes(req.query.format)) match.format = req.query.format;
    else if (exam?.code !== "JEE") match.format = { $nin: JEE_ONLY };
    const words = String(req.query.q || "").trim().slice(0, 60);
    if (words) match.text = new RegExp(words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const inTest = flat(t);
    if (req.query.hideAdded === "1") match._id = { $nin: inTest };

    const perTopic = await Question.aggregate([{ $match: match }, { $group: { _id: "$topicId", count: { $sum: 1 } } }]);
    const countOf = new Map(perTopic.map((x) => [String(x._id), x.count]));
    const chapterName = new Map(chapterList.map((c) => [String(c._id), label(c)]));
    const topicCounts = topicList
        .filter((x) => countOf.get(String(x._id)))
        .sort((x, y) => chapterList.findIndex((c) => String(c._id) === String(x.chapterId)) - chapterList.findIndex((c) => String(c._id) === String(y.chapterId)))
        .map((x) => ({ _id: x._id, name: x.name, chapterId: x.chapterId, chapter: chapterName.get(String(x.chapterId)) || "", count: countOf.get(String(x._id)) }));

    if (isValidId(req.query.chapterId) && chapterList.some((c) => String(c._id) === req.query.chapterId)) match.chapterId = toId(req.query.chapterId);
    if (isValidId(req.query.topicId)) match.topicId = toId(req.query.topicId);

    const total = await Question.countDocuments(match);
    const pages = Math.max(1, Math.ceil(total / BROWSE_PAGE));
    const page = Math.min(Math.max(1, parseInt(req.query.page) || 1), pages);
    const docs = await Question.find(match).sort({ subjectId: 1, chapterId: 1, topicId: 1, difficulty: 1, _id: 1 }).skip((page - 1) * BROWSE_PAGE).limit(BROWSE_PAGE).select(FULL_FIELDS).lean();
    const [chaptersById, topicsById] = await namesFor(docs);
    const added = new Set(inTest.map(String));
    let drafts = 0;
    if (!total) {
        const draftMatch = { ...match, status: "draft" };
        delete draftMatch._id;
        drafts = await Question.countDocuments(draftMatch);
    }
    res.json({
        total,
        drafts,
        page,
        pages,
        formats: allowed,
        topicCounts,
        chapters: chapterList.map((c) => ({ _id: c._id, name: label(c), classLevel: c.classLevel, topics: topicList.filter((x) => String(x.chapterId) === String(c._id)).map((x) => ({ _id: x._id, name: x.name })) })),
        questions: docs.map((q) => ({ ...shape(q, chaptersById, topicsById), added: added.has(String(q._id)) })),
    });
});

// POST /api/admin/tests/:id/add   { questionId }   (or remove with { questionId, remove: true })
const addQuestion = handle("addMockQuestion", async (req, res) => {
    const t = await loadTest(req);
    if (await started(t)) throw userError(lockedMsg);
    if (!isValidId(req.body.questionId)) throw userError("Invalid question");
    const list = flat(t).map(String);
    const id = String(req.body.questionId);
    if (req.body.remove) {
        if (!list.includes(id)) return res.json({ count: list.length });
        if (t.status === "published" && list.length === 1) throw userError("A published test needs at least one question");
        await setQuestions(t, list.filter((x) => x !== id));
    } else {
        if (list.includes(id)) return res.json({ count: list.length });
        if (list.length >= MAX_QUESTIONS) throw userError(`A mock test can have at most ${MAX_QUESTIONS} questions`);
        const q = await Question.findOne({ _id: id, status: "published" }).select("_id").lean();
        if (!q) throw userError("That question is not published");
        await setQuestions(t, [...list, id]);
    }
    await t.save();
    res.json({ count: t.totalQuestions });
});

// POST /api/admin/tests/:id/publish   students of this exam can see and start it
const publish = handle("publishMockTest", async (req, res) => {
    const t = await loadTest(req);
    if (!t.totalQuestions) throw userError("Add at least one question first");
    t.status = "published";
    t.publishedAt = new Date();
    await t.save();
    res.json({ message: "Published" });
});

// POST /api/admin/tests/:id/unpublish   back to draft (only before anyone starts it)
const unpublish = handle("unpublishMockTest", async (req, res) => {
    const t = await loadTest(req);
    if (await started(t)) throw userError("Students have started this test, so it can't be taken back");
    t.status = "draft";
    await t.save();
    res.json({ message: "Back to draft" });
});

module.exports = { options, chapters, create, getOne, update, swap, browse, addQuestion, publish, unpublish };
