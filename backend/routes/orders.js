import express from 'express';
import db from '../db.js';
const router = express.Router();
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

// Helper function for promisified db.query
const queryAsync = (sql, params) => new Promise((resolve, reject) => db.query(sql, params, (err, result) => err ? reject(err) : resolve(result)));

// Helper function to process order items
const processOrder = (order) => {
    if (order.items) {
        order.items = order.items.split(';').map(item => {
            const [name, qty, price] = item.split(':');
            return { name, quantity: Number.parseInt(qty), price: Number.parseFloat(price) };
        });
    } else {
        order.items = [];
    }
};

// Helper function to insert order items and update stock
const insertOrderItems = async (orderId, normalizedItems, db) => {
    const insertPromises = normalizedItems.map(item => queryAsync("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)", [orderId, item[1], item[2], item[3]]));
    await Promise.all(insertPromises);
    const updatePromises = normalizedItems.map(item => queryAsync('UPDATE products SET stock = stock - ? WHERE id = ?', [item[2], item[1]]));
    await Promise.all(updatePromises);
};

// Helper function to delete order and items
const deleteOrder = (id, db, io, res, message) => {
    const deleteItemsSql = "DELETE FROM order_items WHERE order_id = ?";
    db.query(deleteItemsSql, [id], (err) => {
        if (err) return res.json({ success: false, message: "Failed to remove order items" });
        const deleteOrderSql = "DELETE FROM orders WHERE id = ?";
        db.query(deleteOrderSql, [id], (err, results) => {
            if (err) return res.json({ success: false, message: "Failed to " + (message.includes('cancel') ? 'cancel' : 'remove') + " order" });
            io.emit('orderDeleted', { id });
            res.json({ success: true, message });
        });
    });
};

// GET all orders (admin only)
router.get("/orders", authenticateToken, requireAdmin, (req, res) => {
    const sql = "SELECT o.*, u.name as customer_name FROM orders o LEFT JOIN users u ON o.customer_id = u.id ORDER BY o.date DESC";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve orders" });
        res.json({ success: true, orders: results });
    });
});

// Helper function to validate order input
const validateOrderInput = (body) => {
    const { order_type, street, city, postal_code, items, payment_method, contact_phone } = body;
    if (!order_type) return "Order type is required";
    if (!street) return "Street is required";
    if (!city) return "City is required";
    if (!postal_code) return "Postal code is required";
    if (!items || !Array.isArray(items) || items.length === 0) return "Items are required";
    for (const item of items) {
        if (!item.id || !item.quantity) return "Each item must have id and quantity";
    }
    if (!payment_method) return "Payment method is required";
    if (!contact_phone) return "Contact phone is required";
    return null;
};

// Helper function to process items and calculate total
const processItemsAndCalculateTotal = async (items) => {
    const productIds = items.map(i => i.id);
    if (productIds.length === 0) throw new Error('No items');

    const placeholders = productIds.map(() => '?').join(',');
    const priceStockSql = `SELECT id, price, stock FROM products WHERE id IN (${placeholders})`;

    const rows = await queryAsync(priceStockSql, productIds);
    const productMap = new Map(rows.map(r => [r.id, { price: Number(r.price), stock: Number(r.stock) }]));
    let total_price = 0;
    const normalizedItems = [];
    for (const item of items) {
        const product = productMap.get(item.id);
        if (!product) throw new Error(`Invalid product id ${item.id}`);
        const qty = Number(item.quantity || 1);
        if (product.stock < qty) throw new Error(`Insufficient stock for product ${item.id}`);
        total_price += product.price * qty;
        normalizedItems.push([null, item.id, qty, product.price]);
    }
    return { total_price, normalizedItems };
};

// POST create order
router.post("/orders", authenticateToken, async (req, res) => {
    const validationError = validateOrderInput(req.body);
    if (validationError) {
        return res.json({ success: false, message: validationError });
    }

    const { order_type, street, city, postal_code, items, payment_method, contact_phone } = req.body;
    const customer_id = req.user.id;

    try {
        const { total_price, normalizedItems } = await processItemsAndCalculateTotal(items);

        await queryAsync('BEGIN TRANSACTION');

        const address = `${street}, ${city}, ${postal_code}`;
        const orderSql = "INSERT INTO orders (customer_id, order_type, address, street, city, postal_code, total_price, payment_method, contact_phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        const result = await queryAsync(orderSql, [customer_id, order_type, address, street, city, postal_code, total_price, payment_method, contact_phone]);
        const orderId = result.insertId;

        if (normalizedItems.length > 0) {
            await insertOrderItems(orderId, normalizedItems, db);
        }

        await queryAsync('COMMIT');
        res.json({ success: true, message: "Order placed successfully", orderId });
    } catch (err) {
        console.error('Order creation error:', err);
        await queryAsync('ROLLBACK');
        res.json({ success: false, message: err.message || 'Failed to create order or add items' });
    }
});

// GET orders for current user
router.get("/orders/me", authenticateToken, (req, res) => {
    const sql = "SELECT o.*, GROUP_CONCAT(CONCAT(p.name, ':', oi.quantity, ':', oi.price), ';') as items FROM orders o LEFT JOIN order_items oi ON o.id = oi.order_id LEFT JOIN products p ON oi.product_id = p.id WHERE o.customer_id = ? GROUP BY o.id ORDER BY o.date DESC";
    db.query(sql, [req.user.id], (err, results) => {
        if (err) return res.json({ success: false, message: "Failed to retrieve your orders" });
        results.forEach(processOrder);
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

        deleteOrder(id, db, req.app.get('io'), res, "Order cancelled successfully");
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

        deleteOrder(id, db, req.app.get('io'), res, "Order removed successfully");
    });
});

export default router;

module.exports = router;
