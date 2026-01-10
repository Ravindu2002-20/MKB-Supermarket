const mysql = require("mysql2");

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "Ravindu@20"
});

// Create database if not exists
db.connect(err => {
    if (err) throw err;

    db.query("CREATE DATABASE IF NOT EXISTS mkb_supermarket", err => {
        if (err) throw err;

        db.query("USE mkb_supermarket", err => {
            if (err) throw err;

            // Create tables
            const queries = [
                `CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(100),
                    email VARCHAR(100) UNIQUE,
                    phone VARCHAR(15),
                    password VARCHAR(255),
                    role VARCHAR(50) DEFAULT 'customer'
                )`,
                `CREATE TABLE IF NOT EXISTS categories (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(100),
                    image VARCHAR(255),
                    description TEXT
                )`,
                `CREATE TABLE IF NOT EXISTS products (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(100),
                    price DECIMAL(10,2),
                    image VARCHAR(255),
                    category INT,
                    FOREIGN KEY (category) REFERENCES categories(id)
                )`,
                `CREATE TABLE IF NOT EXISTS orders (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    customer_name VARCHAR(100),
                    order_type VARCHAR(50),
                    address TEXT,
                    date DATETIME DEFAULT CURRENT_TIMESTAMP,
                    status VARCHAR(50) DEFAULT 'pending'
                )`,
                `CREATE TABLE IF NOT EXISTS messages (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(100),
                    email VARCHAR(100),
                    message TEXT,
                    date DATETIME DEFAULT CURRENT_TIMESTAMP
                )`
            ];

            let completed = 0;
            queries.forEach(query => {
                db.query(query, err => {
                    if (err) throw err;
                    completed++;
                    if (completed === queries.length) {
                        insertSampleData();
                    }
                });
            });
        });
    });
});

function insertSampleData() {
    // Alter users table to add role column
    const alterUsers = "ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'customer'";
    db.query(alterUsers, (err) => {
        if (err && !err.message.includes("Duplicate column name")) {
            console.log("Error altering users table:", err);
        } else {
            console.log("Users table altered successfully");
        }
    });

    // Insert sample categories
    const checkCategories = "SELECT COUNT(*) AS count FROM categories";
    db.query(checkCategories, (err, results) => {
        if (err) throw err;
        if (results[0].count === 0) {
            const sampleCategories = [
                ['Fruits & Vegetables', 'assets/fruits-veg.jpeg', 'Fresh fruits and vegetables'],
                ['Dairy', 'assets/dairy.jpeg', 'Milk, cheese, yogurt and more'],
                ['Meat', 'assets/meat.jpeg', 'Fresh meat and poultry'],
                ['Bakery', 'assets/bakery.jpeg', 'Bread, cakes, pastries'],
                ['Beverages', 'assets/beverages.jpeg', 'Drinks and refreshments'],
                ['Grocery', 'assets/snacks.jpeg', 'Chips, nuts, sweets'],
                ['Household', 'assets/household.jpeg', 'Cleaning and household items'],
                ['Personal Care', 'assets/personal-care.jpeg', 'Health and beauty products']
            ];
            const insertQuery = "INSERT INTO categories (name, image, description) VALUES ?";
            db.query(insertQuery, [sampleCategories], (err) => {
                if (err) throw err;
                console.log("Sample categories inserted");

                // Insert sample products
                const sampleProducts = [
                    ['Rice 5kg', 1200.00, '', 4],
                    ['Apple 1kg', 450.00, '', 1],
                    ['Carrot 500g', 150.00, '', 1],
                    ['Milk 1L', 250.00, '', 2]
                ];
                const insertProducts = "INSERT INTO products (name, price, image, category) VALUES ?";
                db.query(insertProducts, [sampleProducts], (err) => {
                    if (err) throw err;
                    console.log("Sample products inserted");
                });
            });
        }
    });

    // Insert sample orders
    const checkOrders = "SELECT COUNT(*) AS count FROM orders";
    db.query(checkOrders, (err, results) => {
        if (err) throw err;
        if (results[0].count === 0) {
            const sampleOrders = [
                ['John Doe', 'pickup', '123 Main St, Colombo', '2024-01-15 10:30:00', 'pending'],
                ['Jane Smith', 'cash on delivery', '456 Oak Ave, Colombo', '2024-01-14 14:20:00', 'ready'],
                ['Bob Johnson', 'pickup', '789 Pine Rd, Colombo', '2024-01-13 09:15:00', 'sent']
            ];
            const insertQuery = "INSERT INTO orders (customer_name, order_type, address, date, status) VALUES ?";
            db.query(insertQuery, [sampleOrders], (err) => {
                if (err) throw err;
                console.log("Sample orders inserted");
            });
        }
    });

    // Insert sample messages
    const checkMessages = "SELECT COUNT(*) AS count FROM messages";
    db.query(checkMessages, (err, results) => {
        if (err) throw err;
        if (results[0].count === 0) {
            const sampleMessages = [
                ['Alice Brown', 'alice@email.com', 'Do you have fresh vegetables available today?', '2024-01-15 08:00:00'],
                ['Charlie Wilson', 'charlie@email.com', 'What are your delivery hours?', '2024-01-14 16:45:00'],
                ['Diana Davis', 'diana@email.com', 'Can I place a large order for a party?', '2024-01-13 12:30:00']
            ];
            const insertQuery = "INSERT INTO messages (name, email, message, date) VALUES ?";
            db.query(insertQuery, [sampleMessages], (err) => {
                if (err) throw err;
                console.log("Sample messages inserted");
            });
        }
    });

    // Insert admin user
    const insertAdmin = "INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE role='admin'";
    db.query(insertAdmin, ['Admin User', 'admin@mkb.com', '0771234567', 'admin123', 'admin'], (err) => {
        if (err) console.log("Admin user insertion error:", err);
        else console.log("Admin user ready: admin@mkb.com / admin123");
    });

    console.log("Database & tables ready");
}

module.exports = db;
