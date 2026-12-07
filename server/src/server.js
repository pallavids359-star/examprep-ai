// Starts the server on your computer (npm run dev / npm start) or on Render.
// On Vercel this file is not used: see api/index.js in the project root.
const { missingEnv } = require("./config/env");
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

if (missingEnv.length) {
    console.error(`Missing environment variable(s): ${missingEnv.join(", ")}. See server/.env.example`);
    process.exit(1);
}

// A forgotten "await" somewhere must not take the whole server down: log it and keep serving
process.on("unhandledRejection", (reason) => console.error("Unhandled promise rejection:", reason));

const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, "0.0.0.0", () => {
            console.log(`GenPrep server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start GenPrep server:", error.message);
        process.exit(1);
    }
};

startServer();
