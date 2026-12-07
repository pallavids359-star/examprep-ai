// Head lecturer: add, rename and hide chapters and concepts (topics).
// Hidden ones stay in the database so old results keep working.
const Subject = require("../../models/Subject");
const Chapter = require("../../models/Chapter");
const Topic = require("../../models/Topic");
const { handle, isValidId, userError } = require("../../shared/http");

const slugify = (text) => text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// POST /api/admin/chapters   { subjectId, name, classLevel }
const createChapter = handle("createChapter", async (req, res) => {
    const { subjectId, name, classLevel = "11" } = req.body;
    if (!isValidId(subjectId)) throw userError("Choose a subject");
    if (!name || !name.trim()) throw userError("Chapter name is required");
    if (!["11", "12"].includes(String(classLevel))) throw userError("Class must be 11 or 12");

    const subject = await Subject.findById(subjectId);
    if (!subject) throw userError("Subject not found", 404);

    const slug = slugify(name);
    const existing = await Chapter.findOne({ subjectId, slug });
    if (existing && existing.isActive) throw userError("A chapter with this name already exists", 409);
    if (existing) {
        // It was hidden before: bring it back
        Object.assign(existing, { isActive: true, name: name.trim(), classLevel: String(classLevel) });
        await existing.save();
        return res.status(201).json({ message: "Chapter restored", chapter: existing });
    }

    const order = await Chapter.countDocuments({ subjectId });
    const chapter = await Chapter.create({
        examId: subject.examId,
        subjectId,
        name: name.trim(),
        slug,
        classLevel: String(classLevel),
        order,
    });
    res.status(201).json({ message: "Chapter added", chapter });
});

// PUT /api/admin/chapters/:id   { name, classLevel }
const updateChapter = handle("updateChapter", async (req, res) => {
    if (!isValidId(req.params.id)) throw userError("Invalid chapter id");
    const chapter = await Chapter.findById(req.params.id);
    if (!chapter) throw userError("Chapter not found", 404);

    const { name, classLevel } = req.body;
    if (name && name.trim()) {
        const slug = slugify(name);
        const clash = await Chapter.findOne({ subjectId: chapter.subjectId, slug, _id: { $ne: chapter._id } });
        if (clash) throw userError("Another chapter already has this name", 409);
        chapter.name = name.trim();
        chapter.slug = slug;
    }
    if (classLevel) {
        if (!["11", "12"].includes(String(classLevel))) throw userError("Class must be 11 or 12");
        chapter.classLevel = String(classLevel);
    }
    await chapter.save();
    res.json({ message: "Chapter updated", chapter });
});

// DELETE /api/admin/chapters/:id   (hidden, so old results keep working)
const deleteChapter = handle("deleteChapter", async (req, res) => {
    if (!isValidId(req.params.id)) throw userError("Invalid chapter id");
    const chapter = await Chapter.findByIdAndUpdate(req.params.id, { isActive: false });
    if (!chapter) throw userError("Chapter not found", 404);
    res.json({ message: "Chapter removed" });
});

// POST /api/admin/topics   { chapterId, name }
const createTopic = handle("createTopic", async (req, res) => {
    const { chapterId, name } = req.body;
    if (!isValidId(chapterId)) throw userError("Choose a chapter");
    if (!name || !name.trim()) throw userError("Topic name is required");

    const chapter = await Chapter.findById(chapterId);
    if (!chapter) throw userError("Chapter not found", 404);

    const slug = slugify(name);
    const existing = await Topic.findOne({ chapterId, slug });
    if (existing && existing.isActive) throw userError("A topic with this name already exists", 409);
    if (existing) {
        Object.assign(existing, { isActive: true, name: name.trim() });
        await existing.save();
        return res.status(201).json({ message: "Topic restored", topic: existing });
    }

    const order = await Topic.countDocuments({ chapterId });
    const topic = await Topic.create({
        examId: chapter.examId,
        subjectId: chapter.subjectId,
        chapterId,
        name: name.trim(),
        slug,
        order,
    });
    res.status(201).json({ message: "Topic added", topic });
});

// DELETE /api/admin/topics/:id
const deleteTopic = handle("deleteTopic", async (req, res) => {
    if (!isValidId(req.params.id)) throw userError("Invalid topic id");
    const topic = await Topic.findByIdAndUpdate(req.params.id, { isActive: false });
    if (!topic) throw userError("Topic not found", 404);
    res.json({ message: "Topic removed" });
});

module.exports = { createChapter, updateChapter, deleteChapter, createTopic, deleteTopic };
