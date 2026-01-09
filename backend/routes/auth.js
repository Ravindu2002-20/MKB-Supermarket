const express = require('express');
const db = require('../db');
const router = express.Router();

// REGISTER
router.post("/register", (req, res) => {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password) {
        return res.json({ success: false, message: "Fill all fields" });
    }

    const sql = "INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)";
    db.query(sql, [name, email, phone, password], (err, results) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res.json({ success: false, message: "Email already exists" });
            }
            return res.json({ success: false, message: "DB error" });
        }
        res.json({ success: true, message: "Registration successful", userId: results.insertId });
    });
});

// LOGIN
router.post("/login", (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.json({ success: false, message: "Fill all fields" });

    const sql = "SELECT * FROM users WHERE email = ? AND password = ?";
    db.query(sql, [email, password], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });

        if (results.length > 0) {
            res.json({ success: true, user: results[0] });
        } else {
            res.json({ success: false, message: "Invalid credentials" });
        }
    });
});

module.exports = router;