const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { JWT_SECRET } = require('../middleware/auth');
const router = express.Router();

// REGISTER
router.post("/register", async (req, res) => {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password) {
        return res.json({ success: false, message: "Fill all fields" });
    }
    // Basic validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.json({ success: false, message: "Invalid email format" });
    }
    if (password.length < 6) {
        return res.json({ success: false, message: "Password must be at least 6 characters" });
    }
    if (name.length < 2) {
        return res.json({ success: false, message: "Name must be at least 2 characters" });
    }
    if (!/^\d{10}$/.test(phone)) {
        return res.json({ success: false, message: "Phone must be 10 digits" });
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
            res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 24 * 60 * 60 * 1000 });
            res.json({ success: true, message: "Registration successful", userId: results.insertId, token });
        });
    } catch (error) {
        console.error("Error hashing password:", error);
        res.status(500).json({ success: false, message: "Error hashing password" });
    }
});

// LOGIN
router.post("/login", (req, res) => {
    const { email, password } = req.body;
    console.log(`Login attempt for email: ${email} from IP: ${req.ip}`);
    if (!email || !password) return res.json({ success: false, message: "Fill all fields" });
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.json({ success: false, message: "Invalid email format" });
    }

    const sql = "SELECT id, name, email, phone, password, role FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) return res.json({ success: false, message: "Login failed due to database error" });

        if (results.length > 0) {
            const user = results[0];
            const isValidPassword = await bcrypt.compare(password, user.password);
            if (isValidPassword) {
                console.log(`Successful login for user: ${user.email}`);
                const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
                res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 24 * 60 * 60 * 1000 });
                delete user.password; // Don't send password back
                res.json({ success: true, user, token });
            } else {
                console.log(`Failed login for email: ${email}`);
                res.json({ success: false, message: "Invalid credentials" });
            }
        } else {
            console.log(`Failed login for email: ${email} - user not found`);
            res.json({ success: false, message: "Invalid credentials" });
        }
    });
});

// LOGOUT
router.post("/logout", (req, res) => {
    res.clearCookie('token');
    res.json({ success: true, message: "Logged out" });
});

module.exports = router;