// Checks the question makes sense. Returns an error message, or null if OK.
const validateQuestion = (q) => {
    const type = q.type || "mcq_single";

    if (!q.text || !q.text.trim()) return "Question text is required";

    if (type === "numerical") {
        if (!q.numericalAnswer || typeof q.numericalAnswer.value !== "number") {
            return "Numerical questions need numericalAnswer.value";
        }
        return null;
    }

    // MCQ checks
    if (!Array.isArray(q.options) || q.options.length !== 4) {
        return "MCQ questions need exactly 4 options";
    }

    const ids = q.options.map((o) => o.id).join("");
    if (ids !== "ABCD") return "Option ids must be A, B, C, D in that order";

    const emptyOption = q.options.find((o) => !(o.text && o.text.trim()) && !o.image);
    if (emptyOption) return `Option ${emptyOption.id} needs text or an image`;

    const correct = q.correctOptionIds || [];
    if (correct.length === 0) return "Choose at least one correct option";

    const badId = correct.find((id) => !["A", "B", "C", "D"].includes(id));
    if (badId) return `Correct option "${badId}" must be A, B, C or D`;

    if (type === "mcq_single" && correct.length !== 1) {
        return "A single-correct question must have exactly one correct option";
    }

    return null;
};

module.exports = { validateQuestion };
