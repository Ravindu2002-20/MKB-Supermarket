const express = require("express");
const router = express.Router();
const db = require("../db");

router.post("/register", (req, res) => {
    console.log("BODY:", req.body);
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
        return res.json({ success: false, message: "All fields required" });
    }

    const sql = `
        INSERT INTO users (name, email, phone, password)
        VALUES (?, ?, ?, ?)
    `;

    db.query(sql, [name, email, phone, password], (err) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res.json({ success: false, message: "Email already exists" });
            }
            return res.json({ success: false, message: "Database error" });
        }

        res.json({ success: true, message: "Registration successful" });
    });
});

module.exports = router;
