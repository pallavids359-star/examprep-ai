// /api/auth/...  log in, register, my profile, password reset
const express = require("express");
const protect = require("../../middleware/auth");
const { register, login, getMe, deleteAccount } = require("./auth.controller");
const { forgotPassword, resetPassword } = require("./password.controller");
const { getProfile, updateProfile, changePassword } = require("./profile.controller");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, getMe);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);
router.put("/password", protect, changePassword);
router.delete("/account", protect, deleteAccount);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = { public: router };
