// How a question is sent to lecturers (answer and solution included), with chapter and concept names.
// Used by live-test question picking and by assignments.
const Chapter = require("../models/Chapter");
const Topic = require("../models/Topic");

const IMG = /\{\{IMG::/;

// Full question for a lecturer: answer and solution included
const FULL_FIELDS = "type text images options difficulty source tags explanation chapterId topicId subjectId +correctOptionIds +numericalAnswer format";
const shape = (q, chaptersById, topicsById) => ({
    _id: q._id,
    type: q.type,
    text: q.text,
    images: q.images || [],
    options: q.options || [],
    correctOptionIds: q.correctOptionIds || [],
    numericalAnswer: q.type === "numerical" ? q.numericalAnswer || null : null,
    explanation: q.explanation || null,
    difficulty: q.difficulty,
    source: q.source || null,
    chapterId: q.chapterId,
    chapter: chaptersById.get(String(q.chapterId))?.name || "",
    classLevel: chaptersById.get(String(q.chapterId))?.classLevel || "",
    topicId: q.topicId,
    topic: topicsById.get(String(q.topicId))?.name || "",
    format: q.format || "",
    diagram: IMG.test(q.text || "") || (q.images || []).length > 0 || (q.options || []).some((o) => IMG.test(o.text || "") || o.image?.url),
});

const namesFor = async (questions) => {
    const chapterIds = [...new Set(questions.map((q) => String(q.chapterId)))];
    const topicIds = [...new Set(questions.map((q) => String(q.topicId)))];
    const [chapters, topics] = await Promise.all([
        Chapter.find({ _id: { $in: chapterIds } }).select("name classLevel order").lean(),
        Topic.find({ _id: { $in: topicIds } }).select("name order").lean(),
    ]);
    return [new Map(chapters.map((c) => [String(c._id), c])), new Map(topics.map((t) => [String(t._id), t]))];
};

module.exports = { FULL_FIELDS, shape, namesFor };
