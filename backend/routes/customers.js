const express = require('express');
const db = require('../db');
const router = express.Router();

// GET all customers
router.get("/customers", (req, res) => {
    const sql = "SELECT id, name, email, phone FROM users WHERE role = 'customer'";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, customers: results });
    });
});

module.exports = router;