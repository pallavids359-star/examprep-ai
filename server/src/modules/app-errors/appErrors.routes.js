// Errors from the website and the server, shown on the admin "App errors" page
const express = require("express");
const { rateLimit } = require("../../middleware/security");
const { reportAppError, listAppErrors, clearAppErrors } = require("./appErrors.controller");

// POST /api/app-errors  (crash reports from the website, no login needed)
const publicRouter = express.Router();
publicRouter.post("/", rateLimit({ windowMs: 60 * 1000, max: 20, message: "Too many reports" }), reportAppError);

// /api/admin/app-errors
const admin = express.Router();
admin.get("/app-errors", listAppErrors);
admin.delete("/app-errors", clearAppErrors);

module.exports = { public: publicRouter, admin };
