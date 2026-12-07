// Small helpers every controller uses, so each one handles ids and errors the same way.
const mongoose = require("mongoose");

// Is this a valid MongoDB id? (Stops "Cast to ObjectId failed" errors.)
const isValidId = (id) => mongoose.isValidObjectId(id);

// Turn a string id into a MongoDB ObjectId (for aggregate queries)
const toId = (id) => new mongoose.Types.ObjectId(String(id));

// An error whose message is safe to show to the user, e.g. throw userError("Test not found", 404)
const userError = (message, status = 400) => Object.assign(new Error(message), { status });

// Turns any error into a clean JSON reply. Used by handle() and by controllers with their own try/catch.
//   options.duplicate: message for a duplicate-key error (MongoDB code 11000)
const sendError = (res, error, where, options = {}) => {
    if (error.status) return res.status(error.status).json({ message: error.message });
    if (error.name === "ValidationError") return res.status(400).json({ message: Object.values(error.errors || {})[0]?.message || error.message });
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid id" });
    if (error.code === 11000) return res.status(409).json({ message: options.duplicate || "This already exists" });
    console.error(`${where} error:`, error);
    // On your own computer show the real reason; on the live site keep it generic
    const detail = process.env.NODE_ENV !== "production" && !process.env.VERCEL && !process.env.RENDER ? ` (${error.name}: ${error.message})` : "";
    return res.status(500).json({ message: "Something went wrong on the server" + detail });
};

// Wraps an async controller: any thrown error becomes a JSON reply (never an unhandled crash).
//   const getThing = handle("getThing", async (req, res) => { ... });
const handle = (where, fn, options) => async (req, res, next) => {
    try {
        await fn(req, res, next);
    } catch (error) {
        if (res.headersSent) return console.error(`${where} error after reply:`, error);
        sendError(res, error, where, options);
    }
};

module.exports = { isValidId, toId, userError, sendError, handle };
