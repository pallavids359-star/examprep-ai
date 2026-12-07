// /api/bookmarks/...  saved questions
const express = require("express");
const protect = require("../../middleware/auth");
const { addBookmark, removeBookmark, listBookmarks } = require("./bookmarks.controller");

const student = express.Router();
student.use(protect);
student.post("/", addBookmark);
student.get("/", listBookmarks);
student.delete("/:questionId", removeBookmark);

module.exports = { student };
