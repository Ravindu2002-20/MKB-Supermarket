import express from 'express';
import db from '../db.js';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../middleware/auth.js';
const router = express.Router();

// Middleware
function authenticateToken(req, res, next) {
    console.log('authenticateToken called');
    console.log('Authorization header:', req.headers['authorization']);
    console.log('Cookies:', req.headers['cookie']);
    const authHeader = req.headers['authorization'];
    const token = authHeader?.split(' ')[1];
    console.log('Extracted token:', token ? 'present' : 'not present');
    if (!token) return res.status(401).json({ success: false, message: 'Access token required' });
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ success: false, message: 'Invalid token' });
        req.user = user;
        next();
    });
}
function requireAdmin(req, res, next) {
    if (req.user?.role !== 'admin') return res.status(403).json({ success: false, message: 'Admin access required' });
    next();
}

// GET all messages (admin only)
router.get("/messages", authenticateToken, requireAdmin, (req, res) => {
    const sql = "SELECT * FROM messages ORDER BY date DESC";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve messages" });
        res.json({ success: true, messages: results });
    });
});

// POST a new message (auth required)
router.post("/messages", authenticateToken, (req, res) => {
    const { subject, message } = req.body;
    if (!subject) {
        return res.json({ success: false, message: "Subject is required" });
    }
    if (!message) {
        return res.json({ success: false, message: "Message is required" });
    }

    // derive name/email from users table via req.user.id
    const userSql = "SELECT id, name, email FROM users WHERE id = ?";
    db.query(userSql, [req.user.id], (err, users) => {
        if (err) return res.json({ success: false, message: "Database error" });
        if (users.length === 0) return res.json({ success: false, message: "User not found" });
        const { id: customer_id, name, email } = users[0];

        const sql = "INSERT INTO messages (name, email, subject, message, customer_id) VALUES (?, ?, ?, ?, ?)";
        db.query(sql, [name, email, subject, message, customer_id], (err, results) => {
            if (err) return res.json({ success: false, message: "Failed to save message" });
            const io = req.app.get('io');
            io.emit('newMessage', { id: results.insertId, name, email, subject, message, date: new Date() });
            res.json({ success: true, message: "Message sent successfully" });
        });
    });
});

// PUT update message status (admin only)
router.put("/messages/:id", authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['read', 'unread'].includes(status)) {
        return res.json({ success: false, message: "Invalid status" });
    }
    const sql = "UPDATE messages SET status = ? WHERE id = ?";
    db.query(sql, [status, id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, message: "Message status updated" });
    });
});

// DELETE message (admin only)
router.delete("/messages/:id", authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM messages WHERE id = ?";
    db.query(sql, [id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, message: "Message deleted" });
    });
});

export default router;