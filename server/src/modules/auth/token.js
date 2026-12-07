const jwt = require("jsonwebtoken");

// Creates a login token that expires in 7 days
const createToken = (userId, role) => {
    return jwt.sign({ id: userId, role }, process.env.JWT_SECRET, {
        expiresIn: "7d",
    });
};

module.exports = { createToken };
