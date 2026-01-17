const express = require('express');
const db = require('../db');
const router = express.Router();
const jwt = require('jsonwebtoken');

// Middleware to check auth
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'Access token required' });
    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
        if (err) return res.status(403).json({ success: false, message: 'Invalid token' });
        req.user = user;
        next();
    });
};
const requireAdmin = (req, res, next) => {
    if (req.user?.role !== 'admin') return res.status(403).json({ success: false, message: 'Admin access required' });
    next();
};

// GET all customers (admin only)
router.get("/customers", authenticateToken, requireAdmin, (req, res) => {
    const sql = "SELECT id, name, email, phone FROM users WHERE role = 'customer'";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve customers" });
        res.json({ success: true, customers: results });
    });
});

// GET current customer details
router.get("/customers/me", authenticateToken, (req, res) => {
    const sql = "SELECT id, name, email, phone FROM users WHERE id = ?";
    db.query(sql, [req.user.id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve customer details" });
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
        if (err) return res.json({ success: false, message: "Failed to update profile" });
        res.json({ success: true, message: "Profile updated successfully" });
    });
});

// DELETE customer (admin only)
router.delete("/customers/:id", authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    // Check if customer has orders
    const checkOrdersSql = "SELECT COUNT(*) as count FROM orders WHERE customer_id = ?";
    db.query(checkOrdersSql, [id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to check orders" });
        if (results[0].count > 0) {
            return res.json({ success: false, message: "Cannot delete customer with existing orders" });
        }

        const sql = "DELETE FROM users WHERE id = ? AND role = 'customer'";
        db.query(sql, [id], (err, results) => {
            if (err) return res.json({ success: false, message: "Failed to delete customer" });
            if (results.affectedRows === 0) return res.json({ success: false, message: "Customer not found" });
            res.json({ success: true, message: "Customer deleted successfully" });
        });
    });
});

module.exports = router;