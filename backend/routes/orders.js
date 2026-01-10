const express = require('express');
const db = require('../db');
const router = express.Router();

// GET all orders
router.get("/orders", (req, res) => {
    const sql = "SELECT * FROM orders ORDER BY date DESC";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, orders: results });
    });
});

// UPDATE order status
router.put("/orders/:id", (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const sql = "UPDATE orders SET status = ? WHERE id = ?";
    db.query(sql, [status, id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, message: "Order status updated" });
    });
});

// DELETE order
router.delete("/orders/:id", (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM orders WHERE id = ?";
    db.query(sql, [id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, message: "Order deleted" });
    });
});

module.exports = router;