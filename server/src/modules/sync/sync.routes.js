// Copying questions from the Question Bank Portal (Supabase)
const express = require("express");
const { supabaseWebhook, cronSync, runSync, syncStatus } = require("./sync.controller");

// /api/sync/...  machine-to-machine (no user login): each checks its own secret
const publicRouter = express.Router();
publicRouter.post("/supabase/webhook", supabaseWebhook);
publicRouter.get("/cron", cronSync);

// /api/admin/sync/...
const admin = express.Router();
admin.get("/sync/status", syncStatus);
admin.post("/sync/supabase", runSync);

module.exports = { public: publicRouter, admin };
