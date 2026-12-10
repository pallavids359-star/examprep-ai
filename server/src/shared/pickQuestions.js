// Picking questions for a paper (assignments and admin mock tests):
// per chapter counts, chosen concepts, a difficulty mix and question types.
const Question = require("../models/Question");
const Chapter = require("../models/Chapter");
const Topic = require("../models/Topic");
const { FORMATS, labelMissing } = require("./questionFormat");
const { toId } = require("./http");

const LEVELS = ["easy", "medium", "hard"];
// Multiple correct and numerical questions are only for JEE
const JEE_ONLY = ["multi_correct", "numerical"];
const FORMAT_NAMES = { single_correct: "MCQ (single correct)", assertion_reason: "Assertion & reason", statement_based: "Statement based", match_following: "Match the following", diagram_based: "Diagram based", true_false: "True / False", multi_correct: "Multiple correct", numerical: "Numerical / integer" };
const ORDER = ["single_correct", "assertion_reason", "statement_based", "match_following", "diagram_based", "true_false", "multi_correct", "numerical"];
const formatsFor = (examCode) => ORDER.filter((f) => FORMATS.includes(f) && (examCode === "JEE" || !JEE_ONLY.includes(f)));

const sample = async (match, size) => {
    if (size <= 0) return [];
    return Question.aggregate([{ $match: match }, { $sample: { size } }, { $project: { _id: 1, chapterId: 1 } }]);
};

// Split n into easy / medium / hard counts
// `used` counts what earlier chapters already got, so leftovers rotate and the whole paper stays balanced
const splitByLevel = (n, difficulty, used = {}) => {
    if (!difficulty || difficulty.mode === "any") return [[null, n]];
    const pct = difficulty.mode === "custom" ? LEVELS.map((l) => Number(difficulty[l]) || 0) : [1, 1, 1];
    const sum = pct.reduce((a, b) => a + b, 0) || 1;
    const raw = pct.map((p) => (n * p) / sum);
    const out = raw.map(Math.floor);
    let left = n - out.reduce((a, b) => a + b, 0);
    // give the leftovers to the biggest remainders
    raw.map((r, i) => [r - Math.floor(r), i])
        .sort((a, b) => b[0] - a[0] || (used[LEVELS[a[1]]] || 0) - (used[LEVELS[b[1]]] || 0) || a[1] - b[1])
        .forEach(([, i]) => {
            if (left > 0) {
                out[i] += 1;
                left -= 1;
            }
        });
    return LEVELS.map((l, i) => [l, out[i]]).filter(([, k]) => k > 0);
};

// Picks the questions for every chapter. Returns { ids, shortages }.
const pickQuestions = async ({ examId, subjectId, perChapter, topicIds, difficulty, formats, formatCounts = {}, examCode, exclude = [] }) => {
    const topics = topicIds.length ? await Topic.find({ _id: { $in: topicIds } }).select("chapterId").lean() : [];
    const chapters = await Chapter.find({ _id: { $in: perChapter.map((p) => p.chapterId) } }).select("name").lean();
    const ids = [];
    const shortages = [];
    const used = {};
    const wantedTotal = perChapter.reduce((n, p) => n + (p.count || 0), 0);
    const inChosen = { examId: toId(examId), subjectId: toId(subjectId), status: "published", chapterId: { $in: perChapter.map((p) => toId(p.chapterId)) } };
    // Older questions may have no type yet: give them one so every type can be found
    await labelMissing(inChosen);

    // 1. Question types with a set count come first, from all the chosen chapters
    const fromChapter = new Map(); // chapterId -> how many already picked there
    const typed = Object.entries(formatCounts).filter(([, n]) => n > 0);
    if (typed.length) {
        const all = { examId: toId(examId), subjectId: toId(subjectId), status: "published", chapterId: { $in: perChapter.map((p) => toId(p.chapterId)) } };
        if (topics.length) {
            // chapters with chosen concepts use only those concepts
            const limited = new Set(topics.map((t) => String(t.chapterId)));
            all.$or = [{ chapterId: { $in: perChapter.map((p) => p.chapterId).filter((c) => !limited.has(String(c))).map(toId) } }, { topicId: { $in: topics.map((t) => t._id) } }];
        }
        for (const [format, n] of typed) {
            const got = [];
            const not = () => ({ $nin: [...exclude, ...ids, ...got.map((q) => q._id)].map(toId) });
            for (const [level, k] of splitByLevel(n, difficulty, used)) {
                if (level) used[level] = (used[level] || 0) + k;
                got.push(...(await sample({ ...all, format, ...(level ? { difficulty: level } : {}), _id: not() }, k)));
            }
            if (got.length < n) got.push(...(await sample({ ...all, format, _id: not() }, n - got.length)));
            got.forEach((q) => fromChapter.set(String(q.chapterId), (fromChapter.get(String(q.chapterId)) || 0) + 1));
            ids.push(...got.map((q) => q._id));
            if (got.length < n) shortages.push({ chapter: `${FORMAT_NAMES[format] || format} questions`, wanted: n, got: got.length });
        }
    }

    // 2. The rest, chapter by chapter (typed questions already count towards their chapter)
    let extraLeft = 0; // typed questions beyond a chapter's own count come off the other chapters
    for (const p of perChapter) extraLeft += Math.max(0, (fromChapter.get(String(p.chapterId)) || 0) - p.count);
    for (const { chapterId, count: fullCount } of perChapter) {
        let count = Math.max(0, fullCount - (fromChapter.get(String(chapterId)) || 0));
        const cut = Math.min(count, extraLeft);
        count -= cut;
        extraLeft -= cut;
        const base = { examId: toId(examId), subjectId: toId(subjectId), chapterId: toId(chapterId), status: "published" };
        const own = topics.filter((t) => String(t.chapterId) === String(chapterId)).map((t) => t._id);
        if (own.length) base.topicId = { $in: own };
        if (formats.length) base.format = { $in: formats };
        else if (examCode && examCode !== "JEE") base.format = { $nin: JEE_ONLY };
        const taken = () => [...exclude, ...ids].map(toId);
        let got = 0;
        for (const [level, k] of splitByLevel(count, difficulty, used)) {
            if (level) used[level] = (used[level] || 0) + k;
            const found = await sample({ ...base, ...(level ? { difficulty: level } : {}), _id: { $nin: taken() } }, k);
            ids.push(...found.map((q) => q._id));
            got += found.length;
        }
        if (got < count) {
            // not enough at that difficulty: take any difficulty in the same chapter
            const more = await sample({ ...base, _id: { $nin: taken() } }, count - got);
            ids.push(...more.map((q) => q._id));
            got += more.length;
        }
        if (got < count && count > 0) shortages.push({ chapter: chapters.find((c) => String(c._id) === String(chapterId))?.name || "Chapter", wanted: count, got });
    }
    // Still short: take the rest from any of the chosen chapters (any difficulty), first with the
    // chosen question types, then any type allowed for this exam, so the count is always met
    let fromOtherChapters = 0;
    for (const typeRule of [formats.length ? { format: { $in: formats } } : null, examCode && examCode !== "JEE" ? { format: { $nin: JEE_ONLY } } : {}]) {
        const need = wantedTotal - ids.length;
        if (need <= 0 || !typeRule) continue;
        const more = await sample({ ...inChosen, ...typeRule, _id: { $nin: [...exclude, ...ids].map(toId) } }, need);
        ids.push(...more.map((q) => q._id));
        fromOtherChapters += more.length;
    }
    // Only report a shortage if the paper is really short
    return { ids, shortages: ids.length >= wantedTotal ? [] : shortages, filled: fromOtherChapters, short: Math.max(0, wantedTotal - ids.length) };
};

module.exports = { JEE_ONLY, LEVELS, FORMAT_NAMES, formatsFor, sample, splitByLevel, pickQuestions };
