import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from 'url';
import http from "node:http";
import { Server as SocketIo } from "socket.io";
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import db from "./db.js";
import authRoutes from "./routes/auth.js";
import productRoutes from "./routes/products.js";
import orderRoutes from "./routes/orders.js";
import messageRoutes from "./routes/messages.js";
import customerRoutes from "./routes/customers.js";
import cartRoutes from "./routes/cart.js";
import { authenticateToken } from "./middleware/auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Simple rate limiter
const rateLimitStore = new Map();
function rateLimit(maxRequests, windowMs) {
    return (req, res, next) => {
        const key = req.ip;
        const now = Date.now();
        if (!rateLimitStore.has(key)) {
            rateLimitStore.set(key, []);
        }
        const requests = rateLimitStore.get(key);
        requests.push(now);
        // Remove old requests
        while (requests.length > 0 && requests[0] < now - windowMs) {
            requests.shift();
        }
        if (requests.length > maxRequests) {
            return res.status(429).json({ success: false, message: 'Too many requests' });
        }
        next();
    };
}

const app = express();

// CORS configuration - restrict to specific origins
const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000', 'http://127.0.0.1:3000'];
app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' })); // Add payload size limit

// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.socket.io; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; font-src 'self' https://cdnjs.cloudflare.com; img-src 'self' data: https:; connect-src 'self' ws: wss:");
    next();
});

// Serve static files from client directory
app.use(express.static(path.join(__dirname, '../client')));

app.use('/api/auth', rateLimit(10, 15 * 60 * 1000)); // 10 requests per 15 minutes for auth
app.use('/api', authRoutes);
app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', messageRoutes);
app.use('/api', customerRoutes);
app.use('/api', cartRoutes);

// Create server and socket.io AFTER port selection
const createServerWithIo = (port) => {
    const server = http.createServer(app);
    const io = new SocketIo(server, {
        cors: {
            origin: allowedOrigins,
            methods: ["GET", "POST", "PUT", "DELETE"],
            credentials: true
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
import detect from 'detect-port';
const preferred = Number(process.env.PORT) || 3000;

try {
    const availablePort = await detect(preferred);
    if (availablePort !== preferred) {
        console.warn(`Port ${preferred} in use, switching to ${availablePort}`);
    }
    createServerWithIo(availablePort);
} catch (err) {
    console.error('Port detection failed:', err);
    // Fallback to preferred port
    createServerWithIo(preferred);
}
