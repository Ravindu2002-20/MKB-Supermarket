import sqlite3 from "sqlite3";
import bcrypt from "bcrypt";
import 'dotenv/config';

const dbPath = process.env.DB_PATH || './mkb_supermarket.db';
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Database connection failed:', err);
        process.exit(1);
    }
    console.log('Connected to SQLite database');
});

// Enable foreign keys
db.run("PRAGMA foreign_keys = ON");

// Create tables
const queries = [
    `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'customer',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
    `CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        image TEXT,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL DEFAULT 0.00,
        image TEXT,
        category INTEGER,
        stock INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        sku TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category) REFERENCES categories(id)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)`,
    `CREATE INDEX IF NOT EXISTS idx_products_name ON products(name)`,
    `CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER,
        order_type TEXT,
        address TEXT,
        street TEXT,
        city TEXT,
        postal_code TEXT,
        date DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'pending',
        total_price REAL,
        payment_method TEXT,
        contact_phone TEXT,
        FOREIGN KEY (customer_id) REFERENCES users(id)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
    `CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER,
        product_id INTEGER,
        quantity INTEGER,
        price REAL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id)`,
    `CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT DEFAULT 'unread',
        date DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS cart (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_cart_user_id ON cart(user_id)`
];

let queryIndex = 0;
function runNextQuery() {
    if (queryIndex >= queries.length) {
        insertSampleData();
        return;
    }
    const query = queries[queryIndex];
    db.run(query, err => {
        if (err) {
            console.error('Failed to create table:', err);
            process.exit(1);
        }
        queryIndex++;
        runNextQuery();
    });
}
runNextQuery();

async function insertSampleData() {
    // Insert sample categories
    const checkCategories = "SELECT COUNT(*) AS count FROM categories";
    db.get(checkCategories, (err, row) => {
        if (err) {
            console.error('Failed to check categories:', err);
            return;
        }
        if (row.count === 0) {
            const sampleCategories = [
                ['Fruits and Vegetables', 'assets/fruits-veg.jpeg', 'Fresh fruits and vegetables'],
                ['Meat', 'assets/meat.jpeg', 'Fresh meat and poultry'],
                ['Snacks', 'assets/snacks.jpeg', 'Chips, nuts, sweets'],
                ['Dairy', 'assets/dairy.jpeg', 'Milk, cheese, yogurt and more']
            ];
            const insertQuery = "INSERT INTO categories (name, image, description) VALUES (?, ?, ?)";
            sampleCategories.forEach(category => {
                db.run(insertQuery, category, (err) => {
                    if (err) {
                        console.error('Failed to insert sample category:', err);
                    }
                });
            });
            console.log("Sample categories inserted");

            // Insert sample products
            const sampleProducts = [
                ['Rice 5kg', 1200, '', 4],
                ['Apple 1kg', 450, '', 1],
                ['Carrot 500g', 150, '', 1],
                ['Milk 1L', 250, '', 2]
            ];
            const insertProducts = "INSERT INTO products (name, price, image, category) VALUES (?, ?, ?, ?)";
            sampleProducts.forEach(product => {
                db.run(insertProducts, product, (err) => {
                    if (err) {
                        console.error('Failed to insert sample product:', err);
                    }
                });
            });
            console.log("Sample products inserted");
        }
    });

    // Insert admin user
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123'; // Use env var, fallback for dev
    try {
        const hashedAdminPassword = await bcrypt.hash(adminPassword, 10);
        const insertAdmin = "INSERT OR REPLACE INTO users (id, name, email, phone, password, role) VALUES ((SELECT id FROM users WHERE email = 'admin@mkb.com'), ?, ?, ?, ?, ?)";
        db.run(insertAdmin, ['Admin User', 'admin@mkb.com', '0771234567', hashedAdminPassword, 'admin'], (err) => {
            if (err) console.log("Admin user insertion error:", err);
            else console.log("Admin user ready: admin@mkb.com / [password set via env]");
        });
    } catch (error) {
        console.log("Error hashing admin password:", error);
    }

    console.log("Database & tables ready");
}

// Wrapper to make SQLite compatible with mysql2 interface
const dbWrapper = {
    query: function(sql, params, callback) {
        if (typeof params === 'function') {
            callback = params;
            params = [];
        }

        // Determine query type
        const sqlUpper = sql.toUpperCase().trim();
        if (sqlUpper.startsWith('SELECT')) {
            if (sqlUpper.includes('COUNT(*)') || sqlUpper.includes('LIMIT 1')) {
                db.get(sql, params, callback);
            } else {
                db.all(sql, params, callback);
            }
        } else if (sqlUpper.startsWith('INSERT') || sqlUpper.startsWith('UPDATE') || sqlUpper.startsWith('DELETE')) {
            db.run(sql, params, function(err) {
                if (callback) {
                    // Mimic mysql2 result object
                    const result = {
                        insertId: this.lastID,
                        affectedRows: this.changes
                    };
                    callback(err, result);
                }
            });
        } else {
            db.run(sql, params, callback);
        }
    }
};

export default dbWrapper;
