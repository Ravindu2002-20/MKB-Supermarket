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

        db.query("USE mkb_supermarket");

        const tableQuery = `
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100),
            email VARCHAR(100) UNIQUE,
            phone VARCHAR(15),
            password VARCHAR(255)
        )`;

        const productsTableQuery = `
        CREATE TABLE IF NOT EXISTS products (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100),
            price DECIMAL(10,2),
            image VARCHAR(255),
            category VARCHAR(50)
        )`;

        const categoriesTableQuery = `
        CREATE TABLE IF NOT EXISTS categories (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100),
            image VARCHAR(255),
            description TEXT
        )`;

        db.query(tableQuery, err => {
            if (err) throw err;

            db.query(productsTableQuery, err => {
                if (err) throw err;

                db.query(categoriesTableQuery, err => {
                    if (err) throw err;

                    // Insert sample products if table is empty
                    const checkProducts = "SELECT COUNT(*) AS count FROM products";
                    db.query(checkProducts, (err, results) => {
                        if (err) throw err;
                        if (results[0].count === 0) {
                            const sampleProducts = [
                                ['Rice 5kg', 1200.00, 'Assets/rice.jpg', 'Bakery'],
                                ['Apple 1kg', 450.00, 'Assets/apple.jpg', 'Fruits & Vegetables'],
                                ['Carrot 500g', 150.00, 'Assets/carrot.jpg', 'Fruits & Vegetables'],
                                ['Milk 1L', 250.00, 'Assets/milk.jpg', 'Dairy']
                            ];
                            const insertQuery = "INSERT INTO products (name, price, image, category) VALUES ?";
                            db.query(insertQuery, [sampleProducts], (err) => {
                                if (err) throw err;
                                console.log("Sample products inserted");
                            });
                        }
                    });

                    // Insert sample categories if table is empty
                    const checkCategories = "SELECT COUNT(*) AS count FROM categories";
                    db.query(checkCategories, (err, results) => {
                        if (err) throw err;
                        if (results[0].count === 0) {
                            const sampleCategories = [
                                ['Fruits & Vegetables', 'assets/fruits-veg.jpg', 'Fresh fruits and vegetables'],
                                ['Dairy', 'assets/dairy.jpg', 'Milk, cheese, yogurt and more'],
                                ['Meat', 'assets/meat.jpg', 'Fresh meat and poultry'],
                                ['Bakery', 'assets/bakery.jpg', 'Bread, cakes, pastries'],
                                ['Beverages', 'assets/beverages.jpg', 'Drinks and refreshments'],
                                ['Snacks', 'assets/snacks.jpg', 'Chips, nuts, sweets'],
                                ['Household', 'assets/household.jpg', 'Cleaning and household items'],
                                ['Personal Care', 'assets/personal-care.jpg', 'Health and beauty products']
                            ];
                            const insertQuery = "INSERT INTO categories (name, image, description) VALUES ?";
                            db.query(insertQuery, [sampleCategories], (err) => {
                                if (err) throw err;
                                console.log("Sample categories inserted");
                            });
                        }
                    });

                    console.log("Database & tables ready");
                });
            });
        });
    });
});

module.exports = db;
