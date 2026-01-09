const express = require('express');
const db = require('../db');
const router = express.Router();

// GET PRODUCTS
router.get("/products", (req, res) => {
    const sql = "SELECT * FROM products";
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });
        res.json({ success: true, products: results });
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

module.exports = router;