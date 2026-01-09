const express = require("express");
const cors = require("cors");
const path = require("path");
const db = require("./db");
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");

const app = express();
app.use(cors());
app.use(express.json());

// Serve static files from client directory
app.use(express.static(path.join(__dirname, '../client')));

app.use('/api', authRoutes);
app.use('/api', productRoutes);

app.listen(3000, () => console.log("Server running on port 3000"));
