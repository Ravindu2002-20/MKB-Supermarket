const express = require('express');
const db = require('../db');
const router = express.Router();

// Middleware to check auth
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'Access token required' });
    require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
        if (err) return res.status(403).json({ success: false, message: 'Invalid token' });
        req.user = user;
        next();
    });
};

// GET all customers
router.get("/customers", (req, res) => {
    const sql = "SELECT id, name, email, phone FROM users WHERE role = 'customer'";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, customers: results });
    });
});

// GET current customer details
router.get("/customers/me", authenticateToken, (req, res) => {
    const sql = "SELECT id, name, email, phone FROM users WHERE id = ?";
    db.query(sql, [req.user.id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        if (results.length === 0) return res.json({ success: false, message: "User not found" });
        res.json({ success: true, customer: results[0] });
    });
});

// UPDATE current customer details
router.put("/customers/me", authenticateToken, (req, res) => {
    const { name, email, phone } = req.body;
    if (!name || !email || !phone) {
        return res.json({ success: false, message: "Fill all fields" });
    }
    const sql = "UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?";
    db.query(sql, [name, email, phone, req.user.id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, message: "Profile updated successfully" });
    });
});

module.exports = router;