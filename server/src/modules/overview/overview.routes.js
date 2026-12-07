// /api/admin/overview  (head lecturer home page numbers)
const express = require("express");
const { getOverview } = require("./overview.controller");

const admin = express.Router();
admin.get("/overview", getOverview);

module.exports = { admin };
