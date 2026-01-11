const express = require('express');
const db = require('../db');
const router = express.Router();

// GET all messages
router.get("/messages", (req, res) => {
    const sql = "SELECT * FROM messages ORDER BY date DESC";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, messages: results });
    });
});

// POST a new message (for contact us)
router.post("/messages", (req, res) => {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message) {
        return res.json({ success: false, message: "Fill all fields" });
    }
    const sql = "INSERT INTO messages (name, email, subject, message) VALUES (?, ?, ?, ?)";
    db.query(sql, [name, email, subject, message], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Emit real-time update
        const io = req.app.get('io');
        io.emit('newMessage', { id: results.insertId, name, email, subject, message, date: new Date() });
        res.json({ success: true, message: "Message sent successfully" });
    });
});

module.exports = router;