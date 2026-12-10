const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

// A section groups questions, usually one per subject ("Physics", "Chemistry"...)
// Live tests add: a key, the lecturer who picks the questions, how many of each
// kind they must pick, and when they handed the section in.
const sectionSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        subjectId: { type: ObjectId, ref: "Subject" },
        questionIds: [{ type: ObjectId, ref: "Question" }],
        key: { type: String }, // live tests: "physics", "botany"...
        lecturerId: { type: ObjectId, ref: "User" },
        picker: { type: String, enum: ["auto", "me", "lecturer"] }, // who picks the questions
        mcqCount: { type: Number, min: 0, max: 200 },
        numericalCount: { type: Number, min: 0, max: 50 },
        dueAt: { type: Date },
        submittedAt: { type: Date }, // lecturer pressed "Send to head lecturer" (needed before the test can go live)
        returnedAt: { type: Date }, // head lecturer sent it back for changes
        returnNote: { type: String, trim: true, maxlength: 500 },
    },
    { _id: false }
);

const testSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        examId: { type: ObjectId, ref: "Exam", required: true },
        type: {
            type: String,
            enum: ["chapter", "subject", "full_syllabus", "pyq", "custom", "live"],
            default: "subject",
        },
        sections: { type: [sectionSchema], default: [] },
        durationMinutes: { type: Number, required: true, min: 1, max: 360 },
        markingScheme: {
            correct: { type: Number, default: 4 },
            incorrect: { type: Number, default: -1 },
            unanswered: { type: Number, default: 0 },
        },
        totalQuestions: { type: Number, default: 0 },
        totalMarks: { type: Number, default: 0 },
        instructions: { type: String, default: "" },
        maxAttempts: { type: Number, default: 0 }, // 0 = unlimited
        availability: {
            startsAt: { type: Date },
            endsAt: { type: Date },
        },
        status: {
            type: String,
            enum: ["draft", "published", "archived"],
            default: "published",
        },
        // Live tests only
        live: {
            splitBiology: { type: Boolean, default: false },
            showResults: { type: String, enum: ["after_submit", "after_close"], default: "after_close" },
            shuffle: { type: Boolean, default: true }, // question order within each section, per student
            // Who can take it: no college = every student; otherwise that college, and only these sections (none = all sections)
            // Auto-pick choices: class, difficulty %, question types, and per-chapter counts per section
            auto: {
                classLevel: { type: String, enum: ["11", "12", "both"], default: "both" },
                mix: { easy: Number, medium: Number, hard: Number }, // empty = any difficulty
                formats: [{ type: String }],
                formatCounts: { type: Map, of: Number }, // how many of each type, in every subject
                perChapter: [{ sectionKey: String, chapterId: { type: mongoose.Schema.Types.ObjectId, ref: "Chapter" }, count: Number }],
            },
            college: { type: String, default: "" },
            sections: [{ type: String, enum: ["A", "B", "C", "D"] }],
            publishedAt: { type: Date },
        },
        // Admin mock tests: how the questions were chosen (same choices as an assignment)
        settings: {
            pickMode: { type: String, enum: ["auto", "manual"] },
            classLevel: { type: String, enum: ["11", "12", "both"] },
            subjectIds: [{ type: ObjectId, ref: "Subject" }],
            chapterIds: [{ type: ObjectId, ref: "Chapter" }],
            topicIds: [{ type: ObjectId, ref: "Topic" }],
            perChapter: [{ chapterId: { type: ObjectId, ref: "Chapter" }, count: Number }],
            difficulty: { mode: { type: String, enum: ["any", "equal", "custom"] }, easy: Number, medium: Number, hard: Number },
            formats: [String],
            formatCounts: { type: Map, of: Number },
        },
        publishedAt: { type: Date },
        createdBy: { type: ObjectId, ref: "User" },
        // Set when a student made this test for themselves (not shown to other students)
        ownerId: { type: ObjectId, ref: "User" },
        stats: {
            attempts: { type: Number, default: 0 },
            topScore: { type: Number, default: null },
        },
    },
    { timestamps: true }
);

testSchema.index({ examId: 1, status: 1, createdAt: -1 });
testSchema.index({ type: 1, "sections.lecturerId": 1 }); // a lecturer's live sections

module.exports = mongoose.model("Test", testSchema);