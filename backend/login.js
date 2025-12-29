const express = require("express");
const mysql = require("mysql");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "Ravindu@20",
    database: "mkb_supermarket"
});

db.connect(err => {
    if (err) throw err;
    console.log("MySQL Connected...");
});

app.post("/api/login", (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.json({ success: false, message: "Fill all fields" });

    const sql = "SELECT * FROM users WHERE email = ? AND password = ?";
    db.query(sql, [email, password], (err, results) => {
        if (err) {
            console.error("SQL Error:", err);
            return res.json({ success: false, message: "DB error" });
        }

        if (results.length > 0) {
            res.json({ success: true, user: results[0] });
        } else {
            res.json({ success: false, message: "Invalid credentials" });
        }
    });
});

app.listen(3000, () => console.log("Server running on port 3000"));
