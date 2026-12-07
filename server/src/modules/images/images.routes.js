// Question images
const express = require("express");
const uploadImage = require("../../middleware/upload");
const { serveImage, uploadQuestionImage, uploadFromDrive } = require("./images.controller");

// /api/images/:id  (public: tests show many images at once, so it is mounted before the rate limit)
const publicRouter = express.Router();
publicRouter.get("/:id", serveImage);

// /api/admin/upload...
const admin = express.Router();
admin.post("/upload", uploadImage, uploadQuestionImage);
admin.post("/upload/drive", uploadFromDrive);

module.exports = { public: publicRouter, admin };
