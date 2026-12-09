// The Express app, without starting a server.
// - Locally, server.js imports this and calls app.listen().
// - On Vercel, api/index.js imports this and Vercel runs it as a function.
const { missingEnv } = require("./config/env"); // first: loads .env before anything reads settings

const express = require("express");
const connectDB = require("./config/db");

const { api, early } = require("./routes");

const {
    securityHeaders,
    rateLimit,
    apiNotFound,
    errorHandler
} = require("./middleware/security");

if (missingEnv.length) {
    console.error(`Missing environment variable(s): ${missingEnv.join(", ")}`);
}

const app = express();

app.disable("x-powered-by");

// How many proxies sit in front of the server, so each student is counted by their own address.
// Render behind the Vercel /api rewrite: 2 (Vercel + Render). On Vercel itself: 1.
// Override with TRUST_PROXY. Check: open /api/health and see "yourAddress".
app.set("trust proxy", Number(process.env.TRUST_PROXY) || (process.env.VERCEL ? 1 : 2));

// Server errors are also saved, so they show on the admin "App errors" page
require("./shared/errorLog").captureServerErrors();

app.use(securityHeaders);
app.use(express.json({ limit: "4mb" })); // Vercel rejects request bodies over 4.5 MB

// Health check (does not need the database)
app.get("/", (req, res) => {
    res.send("GenPrep API is running. Try /api/health");
});

app.get("/api/health", (req, res) => {
    res.json({
        status: missingEnv.length ? "misconfigured" : "ok",
        message: missingEnv.length
            ? `Missing environment variable(s): ${missingEnv.join(", ")}`
            : "GenPrep server is running",
        yourAddress: req.ip // should be YOUR internet address, not Vercel's (see trust proxy above)
    });
});

// Write slow requests (over 3 seconds) to the Render logs, so we can see which pages need speeding up
app.use("/api", (req, res, next) => {
    const started = Date.now();
    res.on("finish", () => {
        const ms = Date.now() - started;
        if (ms > 3000) console.warn(`[slow] ${req.method} ${req.originalUrl.split("?")[0]} ${res.statusCode} ${ms}ms`);
    });
    next();
});

// Stop early with a clear message if settings are missing
app.use("/api", (req, res, next) => {
    if (missingEnv.length) {
        return res.status(500).json({ message: "Server is not configured. Check environment variables." });
    }
    next();
});

// Make sure the database is connected before any API route runs
app.use("/api", async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        res.status(503).json({ message: "Could not connect to the database. Please try again." });
    }
});

// Question images saved in MongoDB (public; before the rate limit, a test can show many at once)
app.use("/api/images", early.images);

// Supabase webhooks and the nightly sync. Before the general rate limit:
// a bulk insert in Supabase fires one webhook per row, all from the same address.
app.use("/api/sync", early.sync);

// Crash reports from the website (no login needed; has its own small limit)
app.use("/api/app-errors", early.appErrors);

// Authentication rate limits
const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many attempts. Please wait 15 minutes and try again."
});

app.use("/api/auth/login", authLimit);
app.use("/api/auth/register", authLimit);
app.use("/api/auth/forgot-password", authLimit);
app.use("/api/auth/reset-password", authLimit);
app.use("/api/auth/account", authLimit);

// General API rate limit
app.use("/api", rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    message: "Too many requests. Please slow down for a minute."
}));

// Every feature's routes (see routes.js)
app.use("/api", api);

// Error handling
app.use("/api", apiNotFound);
app.use(errorHandler);

module.exports = app;
