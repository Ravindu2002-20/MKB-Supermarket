const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'; // Use env var in production

// REGISTER
router.post("/register", async (req, res) => {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password) {
        return res.json({ success: false, message: "Fill all fields" });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const sql = "INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)";
        db.query(sql, [name, email, phone, hashedPassword], (err, results) => {
            if (err) {
                if (err.code === "SQLITE_CONSTRAINT_UNIQUE" || err.message.includes("UNIQUE constraint failed")) {
                    return res.json({ success: false, message: "Email already exists" });
                }
                return res.json({ success: false, message: "Registration failed due to database error" });
            }
            const token = jwt.sign({ id: results.insertId, email, role: 'customer' }, JWT_SECRET, { expiresIn: '24h' });
            res.json({ success: true, message: "Registration successful", userId: results.insertId, token });
        });
    } catch (error) {
        res.json({ success: false, message: "Error hashing password" });
    }
});

// LOGIN
router.post("/login", (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.json({ success: false, message: "Fill all fields" });

    const sql = "SELECT id, name, email, phone, password, role FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) return res.json({ success: false, message: "Login failed due to database error" });

        if (results.length > 0) {
            const user = results[0];
            const isValidPassword = await bcrypt.compare(password, user.password);
            if (isValidPassword) {
                const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
                delete user.password; // Don't send password back
                res.json({ success: true, user, token });
            } else {
                res.json({ success: false, message: "Invalid credentials" });
            }
        } else {
            res.json({ success: false, message: "Invalid credentials" });
        }
    });
});

module.exports = router;