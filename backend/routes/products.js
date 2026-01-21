import express from 'express';
import db from '../db.js';
const router = express.Router();
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function slugify(name) {
    return String(name || '')
        .toLowerCase()
        .replaceAll('&', 'and')
        .replaceAll(/[^a-z0-9]+/g, '-')
        .replaceAll(/(^-|-$)/g, '');
}

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const allowedMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function validateImageBuffer(buffer) {
    // Check magic bytes
    if (buffer.length < 4) return false;
    const header = buffer.slice(0, 4);
    // JPEG: FF D8 FF
    if (header[0] === 0xFF && header[1] === 0xD8 && header[2] === 0xFF) return true;
    // PNG: 89 50 4E 47
    if (header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47) return true;
    // WEBP: 52 49 46 46 ... 57 45 42 50
    if (header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
        buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) return true;
    return false;
}

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE },
    fileFilter: (req, file, cb) => {
        if (!allowedMimes.has(file.mimetype)) {
            return cb(new Error('Only JPEG, PNG, or WEBP images are allowed'));
        }
        cb(null, true);
    }
});

async function resolveCategorySlug(categoryId) {
    return new Promise((resolve, reject) => {
        db.query('SELECT name FROM categories WHERE id = ?', [categoryId], (err, rows) => {
            if (err) return reject(err);
            if (!rows || rows.length === 0) return reject(new Error('Category not found'));
            resolve(slugify(rows[0].name));
        });
    });
}

function ensureDirSync(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeImageBuffer(buffer, destDir, baseName, originalName) {
    const ext = path.extname(originalName || '').toLowerCase() || '.jpg';
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const filename = `${slugify(baseName)}-${unique}${ext}`;
    ensureDirSync(destDir);
    const absPath = path.join(destDir, filename);
    fs.writeFileSync(absPath, buffer);
    return filename;
}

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
        else if (sort === 'name_desc') orderBy = "name DESC";
        else if (sort === 'newest') orderBy = "id DESC";
        else if (sort === 'oldest') orderBy = "id ASC";
        else if (sort === 'category') orderBy = "category ASC";
        sql += ` ORDER BY ${orderBy}`;
    }

    const offset = (page - 1) * limit;
    sql += ` LIMIT ? OFFSET ?`;
    params.push(Number.parseInt(limit), offset);

    db.query(countSql, countParams, (err, countResults) => {
        if (err) return res.json({ success: false, message: "Failed to count products" });
        const total = countResults ? countResults.total : 0;
        const totalPages = Math.ceil(total / limit);

        db.query(sql, params, (err, results) => {
            if (err) return res.json({ success: false, message: "Failed to retrieve products" });
            res.json({ success: true, products: results, total, totalPages, currentPage: Number.parseInt(page) });
        });
    });
});

// GET CATEGORIES
router.get("/categories", (req, res) => {
    const sql = "SELECT * FROM categories";
    db.query(sql, (err, results) => {
        if (err) {
            console.error('Database error in /categories:', err);
            return res.json({ success: false, message: "Failed to retrieve categories" });
        }
        res.json({ success: true, categories: results });
    });
});

// ADD PRODUCT (admin, multipart)
router.post("/products", authenticateToken, requireAdmin, upload.single('image'), async (req, res) => {
    try {
        console.log('req.body:', req.body);
        console.log('req.file:', req.file ? 'present' : 'not present');
        const { name, price, category_id: category } = req.body;
        if (!name || !price || !category) {
            console.log('Missing required fields: name:', !!name, 'price:', !!price, 'category:', !!category);
            return res.json({ success: false, message: 'Fill required fields' });
        }
        let imagePath = '';
        if (req.file) {
            if (!validateImageBuffer(req.file.buffer)) {
                return res.json({ success: false, message: 'Invalid image file' });
            }
            const slug = await resolveCategorySlug(category);
            const destDir = path.join(__dirname, '..', '..', 'client', 'assets', 'products', slug);
            const filename = writeImageBuffer(req.file.buffer, destDir, name, req.file.originalname);
            imagePath = `/assets/products/${slug}/${filename}`.replaceAll('\\', '/');
        }
        const sql = "INSERT INTO products (name, price, image, category) VALUES (?, ?, ?, ?)";
        db.query(sql, [name, price, imagePath, category], (err, result) => {
            if (err) return res.json({ success: false, message: 'Failed to add product' });
            const io = req.app.get('io');
            io.emit('productAdded', { id: result.insertId, name, price, image: imagePath, category });
            res.json({ success: true, message: 'Product added', id: result.insertId });
        });
    } catch (e) {
        console.error(e);
        res.status(400).json({ success: false, message: e.message || 'Upload failed' });
    }
});

// UPDATE PRODUCT (admin, multipart optional)
router.put("/products/:id", authenticateToken, requireAdmin, upload.single('image'), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, price, category_id: category } = req.body;
        if (!name || !price || !category) {
            return res.json({ success: false, message: 'Fill required fields' });
        }

        let imagePath = null;
        if (req.file) {
            if (!validateImageBuffer(req.file.buffer)) {
                return res.json({ success: false, message: 'Invalid image file' });
            }
            const slug = await resolveCategorySlug(category);
            const destDir = path.join(__dirname, '..', '..', 'client', 'assets', 'products', slug);
            const filename = writeImageBuffer(req.file.buffer, destDir, name, req.file.originalname);
            imagePath = `/assets/products/${slug}/${filename}`.replaceAll('\\', '/');
        }

        let sql;
        let params;
        if (imagePath) {
            sql = "UPDATE products SET name = ?, price = ?, image = ?, category = ? WHERE id = ?";
            params = [name, price, imagePath, category, id];
        } else {
            sql = "UPDATE products SET name = ?, price = ?, category = ? WHERE id = ?";
            params = [name, price, category, id];
        }
        db.query(sql, params, (err) => {
            if (err) return res.json({ success: false, message: 'Failed to update product' });
            const io = req.app.get('io');
            io.emit('productUpdated', { id, name, price, image: imagePath, category });
            res.json({ success: true, message: 'Product updated' });
        });
    } catch (e) {
        console.error(e);
        res.status(400).json({ success: false, message: e.message || 'Update failed' });
    }
});

// DELETE PRODUCT (admin)
router.delete("/products/:id", authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM products WHERE id = ?";
    db.query(sql, [id], (err, result) => {
        if (err) return res.json({ success: false, message: "Failed to delete product" });
        const io = req.app.get('io');
        io.emit('productDeleted', { id });
        res.json({ success: true, message: "Product deleted" });
    });
});

export default router;