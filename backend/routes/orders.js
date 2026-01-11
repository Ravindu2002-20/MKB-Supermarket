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

// GET all orders
router.get("/orders", (req, res) => {
    const sql = "SELECT o.*, u.name as customer_name FROM orders o LEFT JOIN users u ON o.customer_id = u.id ORDER BY o.date DESC";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, orders: results });
    });
});

// POST create order
router.post("/orders", authenticateToken, (req, res) => {
    const { order_type, address, items } = req.body;
    const customer_id = req.user.id;

    if (!order_type || !address || !items || items.length === 0) {
        return res.json({ success: false, message: "Fill all fields and add items" });
    }

    // Insert order
    const orderSql = "INSERT INTO orders (customer_id, order_type, address) VALUES (?, ?, ?)";
    db.query(orderSql, [customer_id, order_type, address], (err, result) => {
        if (err) return res.json({ success: false, message: "DB error" });

        const orderId = result.insertId;
        // Insert order items
        const itemValues = items.map(item => [orderId, item.id, item.quantity, item.price]);
        const itemSql = "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ?";
        db.query(itemSql, [itemValues], (err) => {
            if (err) return res.json({ success: false, message: "DB error inserting items" });
            res.json({ success: true, message: "Order placed successfully", orderId });
        });
    });
});

// GET orders for current user
router.get("/orders/me", authenticateToken, (req, res) => {
    const sql = "SELECT o.*, GROUP_CONCAT(CONCAT(p.name, ':', oi.quantity, ':', oi.price) SEPARATOR ';') as items FROM orders o LEFT JOIN order_items oi ON o.id = oi.order_id LEFT JOIN products p ON oi.product_id = p.id WHERE o.customer_id = ? GROUP BY o.id ORDER BY o.date DESC";
    db.query(sql, [req.user.id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Parse items
        results.forEach(order => {
            if (order.items) {
                order.items = order.items.split(';').map(item => {
                    const [name, qty, price] = item.split(':');
                    return { name, quantity: parseInt(qty), price: parseFloat(price) };
                });
            } else {
                order.items = [];
            }
        });
        res.json({ success: true, orders: results });
    });
});

// UPDATE order status
router.put("/orders/:id", authenticateToken, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const sql = "UPDATE orders SET status = ? WHERE id = ?";
    db.query(sql, [status, id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Emit real-time update
        const io = req.app.get('io');
        io.emit('orderUpdated', { id, status });
        res.json({ success: true, message: "Order status updated" });
    });
});

// DELETE order
router.delete("/orders/:id", authenticateToken, (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM orders WHERE id = ?";
    db.query(sql, [id], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Emit real-time update
        const io = req.app.get('io');
        io.emit('orderDeleted', { id });
        res.json({ success: true, message: "Order deleted" });
    });
});

module.exports = router;