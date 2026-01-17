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

// GET all orders (admin only)
router.get("/orders", authenticateToken, requireAdmin, (req, res) => {
    const sql = "SELECT o.*, u.name as customer_name FROM orders o LEFT JOIN users u ON o.customer_id = u.id ORDER BY o.date DESC";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve orders" });
        res.json({ success: true, orders: results });
    });
});

// POST create order
router.post("/orders", authenticateToken, (req, res) => {
    const { order_type, street, city, postal_code, items, payment_method, contact_phone } = req.body;
    const customer_id = req.user.id;

    if (!order_type) {
        return res.json({ success: false, message: "Order type is required" });
    }
    if (!street) {
        return res.json({ success: false, message: "Street is required" });
    }
    if (!city) {
        return res.json({ success: false, message: "City is required" });
    }
    if (!postal_code) {
        return res.json({ success: false, message: "Postal code is required" });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.json({ success: false, message: "Items are required" });
    }
    for (const item of items) {
        if (!item.id || !item.quantity) {
            return res.json({ success: false, message: "Each item must have id and quantity" });
        }
    }
    if (!payment_method) {
        return res.json({ success: false, message: "Payment method is required" });
    }
    if (!contact_phone) {
        return res.json({ success: false, message: "Contact phone is required" });
    }

    // Compute total from DB prices (avoid tampering)
    const productIds = items.map(i => i.id);
    if (productIds.length === 0) return res.json({ success: false, message: 'No items' });

    const placeholders = productIds.map(() => '?').join(',');
    const priceSql = `SELECT id, price FROM products WHERE id IN (${placeholders})`;
    db.query(priceSql, productIds, (err, rows) => {
        if (err) return res.json({ success: false, message: 'Failed to fetch product prices' });
        const priceMap = new Map(rows.map(r => [r.id, Number(r.price)]));
        let total_price = 0;
        const normalizedItems = [];
        for (const item of items) {
            const price = priceMap.get(item.id);
            if (price == null) return res.json({ success: false, message: `Invalid product id ${item.id}` });
            total_price += price * Number(item.quantity || 1);
            normalizedItems.push([null, item.id, Number(item.quantity || 1), price]);
        }

        const address = `${street}, ${city}, ${postal_code}`;
        const orderSql = "INSERT INTO orders (customer_id, order_type, address, street, city, postal_code, total_price, payment_method, contact_phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        db.query(orderSql, [customer_id, order_type, address, street, city, postal_code, total_price, payment_method, contact_phone], (err, result) => {
            if (err) return res.json({ success: false, message: "Failed to create order" });
            const orderId = result.insertId;
            const itemValues = normalizedItems.map(v => [orderId, v[1], v[2], v[3]]);
            const itemSql = "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ?";
            db.query(itemSql, [itemValues], (err) => {
                if (err) return res.json({ success: false, message: "Failed to add order items" });
                res.json({ success: true, message: "Order placed successfully", orderId });
            });
        });
    });
});

// GET orders for current user
router.get("/orders/me", authenticateToken, (req, res) => {
    const sql = "SELECT o.*, GROUP_CONCAT(CONCAT(p.name, ':', oi.quantity, ':', oi.price) SEPARATOR ';') as items FROM orders o LEFT JOIN order_items oi ON o.id = oi.order_id LEFT JOIN products p ON oi.product_id = p.id WHERE o.customer_id = ? GROUP BY o.id ORDER BY o.date DESC";
    db.query(sql, [req.user.id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve your orders" });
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

// UPDATE order status (admin only)
router.put("/orders/:id", authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const getStatusSql = "SELECT status FROM orders WHERE id = ?";
    db.query(getStatusSql, [id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to check order status" });
        if (results.length === 0) return res.json({ success: false, message: "Order not found" });

        const currentStatus = results[0].status;

        if ((currentStatus === 'pending' && status === 'ready') ||
            (currentStatus === 'ready' && status === 'done')) {
            const sql = "UPDATE orders SET status = ? WHERE id = ?";
            db.query(sql, [status, id], (err, results) => {
                if (err) return res.json({ success: false, message: "Failed to update order status" });
                const io = req.app.get('io');
                io.emit('orderUpdated', { id, status });
                res.json({ success: true, message: "Order status updated" });
            });
        } else {
            res.json({ success: false, message: "Invalid status transition" });
        }
    });
});

// CANCEL order (customer only, if not ready)
router.delete("/orders/:id/cancel", authenticateToken, (req, res) => {
    const { id } = req.params;
    const customer_id = req.user.id;

    const checkSql = "SELECT status FROM orders WHERE id = ? AND customer_id = ?";
    db.query(checkSql, [id, customer_id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to check order" });
        if (results.length === 0) return res.json({ success: false, message: "Order not found" });

        if (results[0].status === 'ready') {
            return res.json({ success: false, message: "Cannot cancel order that is ready" });
        }

        const deleteItemsSql = "DELETE FROM order_items WHERE order_id = ?";
        db.query(deleteItemsSql, [id], (err) => {
            if (err) return res.json({ success: false, message: "Failed to remove order items" });

            const deleteOrderSql = "DELETE FROM orders WHERE id = ?";
            db.query(deleteOrderSql, [id], (err, results) => {
                if (err) return res.json({ success: false, message: "Failed to cancel order" });
                const io = req.app.get('io');
                io.emit('orderDeleted', { id });
                res.json({ success: true, message: "Order cancelled successfully" });
            });
        });
    });
});

// DELETE order (admin only, for removing completed orders)
router.delete("/orders/:id", authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const checkSql = "SELECT status FROM orders WHERE id = ?";
    db.query(checkSql, [id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to check order" });
        if (results.length === 0) return res.json({ success: false, message: "Order not found" });

        if (results[0].status !== 'done') {
            return res.json({ success: false, message: "Can only remove completed orders" });
        }

        const deleteItemsSql = "DELETE FROM order_items WHERE order_id = ?";
        db.query(deleteItemsSql, [id], (err) => {
            if (err) return res.json({ success: false, message: "Failed to remove order items" });

            const deleteOrderSql = "DELETE FROM orders WHERE id = ?";
            db.query(deleteOrderSql, [id], (err, results) => {
                if (err) return res.json({ success: false, message: "Failed to remove order" });
                const io = req.app.get('io');
                io.emit('orderDeleted', { id });
                res.json({ success: true, message: "Order removed successfully" });
            });
        });
    });
});

module.exports = router;