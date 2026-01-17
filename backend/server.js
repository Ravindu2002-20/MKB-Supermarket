const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const socketIo = require("socket.io");
require('dotenv').config();
const db = require("./db");
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const orderRoutes = require("./routes/orders");
const messageRoutes = require("./routes/messages");
const customerRoutes = require("./routes/customers");
const cartRoutes = require("./routes/cart");
const { authenticateToken } = require("./middleware/auth");

const app = express();

app.use(cors());
app.use(express.json());

// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

// Serve static files from client directory
app.use(express.static(path.join(__dirname, '../client')));

app.use('/api', authRoutes);
app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', messageRoutes);
app.use('/api', customerRoutes);
app.use('/api', cartRoutes);

// Create server and socket.io AFTER port selection
const createServerWithIo = (port) => {
    const server = http.createServer(app);
    const io = socketIo(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST", "PUT", "DELETE"]
        }
    });

    // Socket.io for real-time updates
    io.on('connection', (socket) => {
        console.log('User connected:', socket.id);
        socket.on('disconnect', () => {
            console.log('User disconnected:', socket.id);
        });
    });

    // Make io available to routes
    app.set('io', io);

    server.listen(port, () => console.log(`Server running on port ${port}`));
};

// Auto-detect available port starting at 3000
const detect = require('detect-port');
const preferred = Number(process.env.PORT) || 3000;

detect(preferred)
  .then((availablePort) => {
    if (availablePort !== preferred) {
      console.warn(`Port ${preferred} in use, switching to ${availablePort}`);
    }
    createServerWithIo(availablePort);
  })
  .catch((err) => {
    console.error('Port detection failed:', err);
    // Fallback to preferred port
    createServerWithIo(preferred);
  });
