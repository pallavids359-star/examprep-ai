// Settings the server cannot run without. Checked once, used by app.js and server.js.
// The full list of settings (with examples) is in server/.env.example.
require("dotenv").config();

const REQUIRED = ["MONGO_URI", "JWT_SECRET"];
const missingEnv = REQUIRED.filter((key) => !process.env[key]);

module.exports = { REQUIRED, missingEnv };
