const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

// REGISTER
app.post("/api/register", (req, res) => {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password) {
        return res.json({ success: false, message: "Fill all fields" });
    }

    const sql = "INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)";
    db.query(sql, [name, email, phone, password], (err, results) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res.json({ success: false, message: "Email already exists" });
            }
            return res.json({ success: false, message: "DB error" });
        }
        res.json({ success: true, message: "Registration successful", userId: results.insertId });
    });
});

// LOGIN
app.post("/api/login", (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.json({ success: false, message: "Fill all fields" });

    const sql = "SELECT * FROM users WHERE email = ? AND password = ?";
    db.query(sql, [email, password], (err, results) => {
        if (err) return res.json({ success: false, message: "DB error" });

        if (results.length > 0) {
            res.json({ success: true, user: results[0] });
        } else {
            res.json({ success: false, message: "Invalid credentials" });
        }
    });
});

app.listen(3000, () => console.log("Server running on port 3000"));
