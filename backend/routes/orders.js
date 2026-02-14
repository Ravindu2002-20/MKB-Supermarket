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

// Helper function to insert order items (no stock update)
const insertOrderItems = async (orderId, normalizedItems, db) => {
    const insertPromises = normalizedItems.map(item => queryAsync("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)", [orderId, item[1], item[2], item[3]]));
    await Promise.all(insertPromises);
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
    const { order_type, street, city, postal_code, address, items, payment_method, contact_phone } = body;
    if (!order_type) return "Order type is required";
    
    // Support both separate fields and combined address
    const hasSeparateFields = street && city && postal_code;
    const hasCombinedAddress = address && typeof address === 'string' && address.length > 0;
    
    if (!hasSeparateFields && !hasCombinedAddress) {
        return "Address information is required (street, city, postal_code or combined address)";
    }
    
    if (!items || !Array.isArray(items) || items.length === 0) return "Items are required";
    for (const item of items) {
        if (!item.id || !item.quantity) return "Each item must have id and quantity";
    }
    if (!payment_method) return "Payment method is required";
    if (!contact_phone) return "Contact phone is required";
    return null;
};

// Helper function to process items and calculate total (no stock check)
const processItemsAndCalculateTotal = async (items) => {
    const productIds = items.map(i => i.id);
    if (productIds.length === 0) throw new Error('No items');

    const placeholders = productIds.map(() => '?').join(',');
    const priceSql = `SELECT id, price FROM products WHERE id IN (${placeholders})`;

    const rows = await queryAsync(priceSql, productIds);
    const productMap = new Map(rows.map(r => [r.id, { price: Number(r.price) }]));
    let total_price = 0;
    const normalizedItems = [];
    for (const item of items) {
        const product = productMap.get(item.id);
        if (!product) throw new Error(`Invalid product id ${item.id}`);
        const qty = Number(item.quantity || 1);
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

    const { order_type, street, city, postal_code, address, items, payment_method, contact_phone } = req.body;
    const customer_id = req.user.id;

    try {
        const { total_price, normalizedItems } = await processItemsAndCalculateTotal(items);

        await queryAsync('BEGIN TRANSACTION');

        // Handle both separate fields and combined address
        let finalStreet, finalCity, finalPostalCode, finalAddress;
        
        if (street && city && postal_code) {
            // Use separate fields
            finalStreet = street;
            finalCity = city;
            finalPostalCode = postal_code;
            finalAddress = `${street}, ${city}, ${postal_code}`;
        } else if (address) {
            // Parse combined address or use as-is
            finalAddress = address;
            // Try to parse if it contains commas
            const parts = address.split(',').map(p => p.trim());
            if (parts.length >= 3) {
                finalStreet = parts[0];
                finalCity = parts[parts.length - 2];
                finalPostalCode = parts[parts.length - 1];
            } else {
                // Use defaults if can't parse
                finalStreet = address;
                finalCity = 'Unknown';
                finalPostalCode = '00000';
            }
        }

        const orderSql = "INSERT INTO orders (customer_id, order_type, address, street, city, postal_code, total_price, payment_method, contact_phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        const result = await queryAsync(orderSql, [customer_id, order_type, finalAddress, finalStreet, finalCity, finalPostalCode, total_price, payment_method, contact_phone]);
        const orderId = result.insertId;

        if (normalizedItems.length > 0) {
            await insertOrderItems(orderId, normalizedItems, db);
        }

        await queryAsync('COMMIT');
        
        // Emit socket event for real-time updates
        const io = req.app.get('io');
        if (io) {
            io.emit('orderCreated', { id: orderId, customer_id, order_type, status: 'pending', total_price });
        }
        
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
