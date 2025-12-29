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

        db.query(tableQuery, err => {
            if (err) throw err;
            console.log("Database & table ready");
        });
    });
});

module.exports = db;
