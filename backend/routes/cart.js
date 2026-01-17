const express = require('express');
const db = require('../db');
const jwt = require('jsonwebtoken');
const router = express.Router();

// Middleware to authenticate token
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

// Helper function to validate positive integer
const isPositiveInteger = (value) => {
    return Number.isInteger(value) && value > 0;
};

// ADD ITEM TO CART
router.post('/cart/add', authenticateToken, (req, res) => {
    const { productId, quantity } = req.body;
    const userId = req.user.id;

    if (!productId || !isPositiveInteger(quantity)) {
        return res.status(400).json({ success: false, message: 'Invalid product ID or quantity' });
    }

    // Check if product exists and has sufficient stock
    const checkProductSql = 'SELECT stock FROM products WHERE id = ? AND status = "active"';
    db.query(checkProductSql, [productId], (err, productResults) => {
        if (err) return res.status(500).json({ success: false, message: 'Database error' });
        if (productResults.length === 0) {
            return res.status(404).json({ success: false, message: 'Product not found or inactive' });
        }
        const availableStock = productResults[0].stock;

        // Check current cart quantity for this product
        const checkCartSql = 'SELECT quantity FROM cart WHERE user_id = ? AND product_id = ?';
        db.query(checkCartSql, [userId, productId], (err, cartResults) => {
            if (err) return res.status(500).json({ success: false, message: 'Database error' });

            const currentQuantity = cartResults.length > 0 ? cartResults[0].quantity : 0;
            const newQuantity = currentQuantity + quantity;

            if (newQuantity > availableStock) {
                return res.status(400).json({ success: false, message: `Insufficient stock. Available: ${availableStock}` });
            }

            if (cartResults.length > 0) {
                // Update existing cart item
                const updateSql = 'UPDATE cart SET quantity = ? WHERE user_id = ? AND product_id = ?';
                db.query(updateSql, [newQuantity, userId, productId], (err) => {
                    if (err) return res.status(500).json({ success: false, message: 'Failed to update cart' });
                    res.json({ success: true, message: 'Cart updated successfully' });
                });
            } else {
                // Insert new cart item
                const insertSql = 'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)';
                db.query(insertSql, [userId, productId, quantity], (err) => {
                    if (err) return res.status(500).json({ success: false, message: 'Failed to add to cart' });
                    res.json({ success: true, message: 'Item added to cart successfully' });
                });
            }
        });
    });
});

// VIEW CART
router.get('/cart', authenticateToken, (req, res) => {
    const userId = req.user.id;

    const sql = `
        SELECT c.product_id, c.quantity, p.name, p.price, p.image, p.stock
        FROM cart c
        JOIN products p ON c.product_id = p.id
        WHERE c.user_id = ? AND p.status = 'active'
    `;
    db.query(sql, [userId], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Failed to retrieve cart' });

        let total = 0;
        const items = results.map(item => {
            const subtotal = item.price * item.quantity;
            total += subtotal;
            return {
                productId: item.product_id,
                name: item.name,
                price: item.price,
                image: item.image,
                quantity: item.quantity,
                stock: item.stock,
                subtotal: subtotal
            };
        });

        res.json({ success: true, items, total });
    });
});

// UPDATE CART ITEM QUANTITY
router.put('/cart/update/:productId', authenticateToken, (req, res) => {
    const { productId } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;

    if (!isPositiveInteger(quantity)) {
        return res.status(400).json({ success: false, message: 'Invalid quantity' });
    }

    // Check product stock
    const checkProductSql = 'SELECT stock FROM products WHERE id = ? AND status = "active"';
    db.query(checkProductSql, [productId], (err, productResults) => {
        if (err) return res.status(500).json({ success: false, message: 'Database error' });
        if (productResults.length === 0) {
            return res.status(404).json({ success: false, message: 'Product not found or inactive' });
        }
        const availableStock = productResults[0].stock;

        if (quantity > availableStock) {
            return res.status(400).json({ success: false, message: `Insufficient stock. Available: ${availableStock}` });
        }

        // Update cart
        const updateSql = 'UPDATE cart SET quantity = ? WHERE user_id = ? AND product_id = ?';
        db.query(updateSql, [quantity, userId, productId], (err, result) => {
            if (err) return res.status(500).json({ success: false, message: 'Failed to update cart' });
            if (result.changes === 0) {
                return res.status(404).json({ success: false, message: 'Item not found in cart' });
            }
            res.json({ success: true, message: 'Cart updated successfully' });
        });
    });
});

// REMOVE ITEM FROM CART
router.delete('/cart/remove/:productId', authenticateToken, (req, res) => {
    const { productId } = req.params;
    const userId = req.user.id;

    const sql = 'DELETE FROM cart WHERE user_id = ? AND product_id = ?';
    db.query(sql, [userId, productId], (err, result) => {
        if (err) return res.status(500).json({ success: false, message: 'Failed to remove item' });
        if (result.changes === 0) {
            return res.status(404).json({ success: false, message: 'Item not found in cart' });
        }
        res.json({ success: true, message: 'Item removed from cart successfully' });
    });
});

module.exports = router;