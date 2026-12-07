// Role checks. They run AFTER "protect", so req.user already exists.

// Head lecturer (admin) only
const isAdmin = (req, res, next) => {
    if (req.user && req.user.role === "admin") return next();
    return res.status(403).json({ message: "Admins only" });
};

// Lecturers and the head lecturer
const isLecturer = (req, res, next) => {
    if (req.user && (req.user.role === "lecturer" || req.user.role === "admin")) return next();
    return res.status(403).json({ message: "Lecturers only" });
};

module.exports = { isAdmin, isLecturer };
