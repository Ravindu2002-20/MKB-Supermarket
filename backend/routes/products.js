const express = require('express');
const db = require('../db');
const router = express.Router();

// GET PRODUCTS
router.get("/products", (req, res) => {
    const { category, sort, page = 1, limit = 12, search = '' } = req.query;
    let sql = "SELECT * FROM products";
    let countSql = "SELECT COUNT(*) as total FROM products";
    let params = [];
    let countParams = [];

    let whereClause = "";
    if (category && category !== 'all') {
        whereClause += " category = ?";
        params.push(category);
        countParams.push(category);
    }
    if (search) {
        if (whereClause) whereClause += " AND";
        whereClause += " name LIKE ?";
        params.push(`%${search}%`);
        countParams.push(`%${search}%`);
    }
    if (whereClause) {
        sql += " WHERE" + whereClause;
        countSql += " WHERE" + whereClause;
    }

    if (sort) {
        let orderBy = "name ASC";
        if (sort === 'price') orderBy = "price ASC";
        else if (sort === 'price_desc') orderBy = "price DESC";
        else if (sort === 'name') orderBy = "name ASC";
        else if (sort === 'name_desc') orderBy = "name DESC";
        sql += ` ORDER BY ${orderBy}`;
    }

    const offset = (page - 1) * limit;
    sql += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    db.query(countSql, countParams, (err, countResults) => {
        if (err) return res.json({ success: false, message: "DB error" });
        const total = countResults[0].total;
        const totalPages = Math.ceil(total / limit);

        db.query(sql, params, (err, results) => {
            if (err) return res.json({ success: false, message: "DB error" });
            res.json({ success: true, products: results, total, totalPages, currentPage: parseInt(page) });
        });
    });
});

// GET CATEGORIES
router.get("/categories", (req, res) => {
    const sql = "SELECT * FROM categories";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, categories: results });
    });
});

// ADD PRODUCT
router.post("/products", (req, res) => {
    const { name, price, image, category } = req.body;
    const sql = "INSERT INTO products (name, price, image, category) VALUES (?, ?, ?, ?)";
    db.query(sql, [name, price, image, category], (err, result) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Emit real-time update
        const io = req.app.get('io');
        io.emit('productAdded', { id: result.insertId, name, price, image, category });
        res.json({ success: true, message: "Product added", id: result.insertId });
    });
});

// UPDATE PRODUCT
router.put("/products/:id", (req, res) => {
    const { id } = req.params;
    const { name, price, image, category } = req.body;
    const sql = "UPDATE products SET name = ?, price = ?, image = ?, category = ? WHERE id = ?";
    db.query(sql, [name, price, image, category, id], (err, result) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Emit real-time update
        const io = req.app.get('io');
        io.emit('productUpdated', { id, name, price, image, category });
        res.json({ success: true, message: "Product updated" });
    });
});

// DELETE PRODUCT
router.delete("/products/:id", (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM products WHERE id = ?";
    db.query(sql, [id], (err, result) => {
        if (err) return res.json({ success: false, message: "DB error" });
        // Emit real-time update
        const io = req.app.get('io');
        io.emit('productDeleted', { id });
        res.json({ success: true, message: "Product deleted" });
    });
});

module.exports = router;