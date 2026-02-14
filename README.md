# MKB Supermarket - E-Commerce Grocery Website

A full-stack e-commerce grocery website with customer and admin interfaces.

## Project Structure

```
MKB-Supermarket/
├── backend/              # Node.js backend API
│   ├── server.js         # Main server file
│   ├── db.js             # Database configuration (SQLite)
│   ├── routes/           # API routes
│   │   ├── auth.js       # Authentication routes
│   │   ├── products.js   # Product CRUD routes
│   │   ├── orders.js     # Order management routes
│   │   ├── customers.js  # Customer management routes
│   │   ├── messages.js   # Contact message routes
│   │   └── cart.js       # Cart routes
│   ├── middleware/       # Authentication middleware
│   │   └── auth.js       # JWT authentication
│   ├── migrations/       # Database migrations
│   └── .env              # Environment variables
│
└── client/               # Frontend HTML/CSS/JS
    ├── index.html        # Homepage
    ├── products.html     # Product listing
    ├── cart.html         # Shopping cart
    ├── admin.html        # Admin dashboard
    ├── my-account.html   # User profile
    ├── styles.css        # Main stylesheet
    ├── js/               # JavaScript files
    │   ├── config.js     # API configuration (NEW)
    │   ├── script.js     # Core functionality
    │   ├── product.js    # Product page logic
    │   ├── admin.js      # Admin panel logic
    │   └── my-account.js # Account page logic
    └── assets/           # Images and static files
```

## Quick Start

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment Variables

The `.env` file is already created with default values:

```env
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
DB_PATH=./mkb_supermarket.db
PORT=3000
ADMIN_PASSWORD=admin123
NODE_ENV=development
```

**Important:** Change `JWT_SECRET` and `ADMIN_PASSWORD` for production use.

### 3. Start the Backend Server

```bash
cd backend
npm start
```

Or with auto-reload (if nodemon is installed):
```bash
cd backend
npm run dev
```

The server will start on port 3000 (or auto-detect if port is in use).

### 4. Access the Website

Open your browser and navigate to:
```
http://localhost:3000
```

Or open `client/index.html` directly in your browser (backend must be running).

## Default Login Credentials

### Admin Account
- **Email:** admin@mkb.com
- **Password:** admin123 (or as set in ADMIN_PASSWORD env var)

### Customer Account
- Register a new customer account through the website

## Features

### Customer Features
- User registration/login with role-based access
- Product browsing with category filtering, search, sorting
- Shopping cart with quantity controls
- Checkout (delivery or store pickup)
- Order history and profile management
- Contact form for messages
- Real-time product updates via Socket.io

### Admin Features
- Dashboard with statistics (products, orders, customers, messages)
- Product management (add/edit/delete with image upload)
- Order management (update status, remove completed)
- Customer management (view/delete)
- Message management (mark read/unread, delete)
- Real-time updates for all operations

## API Endpoints

### Public
- `GET /api/categories` - Load categories
- `GET /api/products` - List products (with pagination, filtering)
- `POST /api/register` - User registration
- `POST /api/login` - User login
- `POST /api/logout` - User logout

### Protected (Customer)
- `GET /api/customers/me` - Get profile
- `PUT /api/customers/me` - Update profile
- `GET /api/orders/me` - Get user orders
- `POST /api/orders` - Place order
- `DELETE /api/orders/:id/cancel` - Cancel order
- `POST /api/messages` - Send contact message

### Protected (Admin)
- `GET /api/orders` - Get all orders
- `PUT /api/orders/:id` - Update order status
- `DELETE /api/orders/:id` - Delete order
- `GET /api/customers` - Get all customers
- `DELETE /api/customers/:id` - Delete customer
- `GET /api/messages` - Get all messages
- `PUT /api/messages/:id` - Update message status
- `DELETE /api/messages/:id` - Delete message
- Product CRUD operations

## Debugging & Fixes Applied

### 1. API_BASE URL Inconsistency (FIXED)
- **Problem:** Different files used different API base URLs
- **Solution:** Created `client/js/config.js` for centralized API configuration
- All HTML files now include `config.js` before other scripts

### 2. Missing Environment Configuration (FIXED)
- **Problem:** No `.env` file existed, causing JWT_SECRET error
- **Solution:** Created `backend/.env` with all required environment variables

### 3. Order Creation Field Mismatch (FIXED)
- **Problem:** Frontend sent combined `address`, backend expected separate `street`, `city`, `postal_code`
- **Solution:** Updated `backend/routes/orders.js` to handle both formats

### 4. Cart Page JavaScript Issues (FIXED)
- **Problem:** Missing `handlePickupCheckout` function, incorrect API endpoint
- **Solution:** Added missing function and fixed fetch URL to use `API_BASE`

### 5. Socket.io Connection (FIXED)
- **Problem:** Admin.js used wrong origin for socket connection
- **Solution:** Now uses `API_BASE` from config.js

## Troubleshooting

### Backend Won't Start
1. Check if port 3000 is already in use
2. Verify `JWT_SECRET` is set in `.env`
3. Check console for specific error messages

### Frontend Can't Connect to Backend
1. Ensure backend is running on port 3000
2. Check browser console for CORS errors
3. Verify `config.js` is loaded before other scripts

### Login Not Working
1. Check if admin user exists in database
2. Verify JWT_SECRET matches between env and generated tokens
3. Clear browser localStorage and try again

### Images Not Loading
1. Check if image files exist in `client/assets/`
2. Verify file permissions
3. Check browser network tab for 404 errors

## Development Notes

- Backend uses SQLite for easy development (no separate database server needed)
- Socket.io provides real-time updates for admin dashboard
- JWT tokens are stored in localStorage and httpOnly cookies
- File uploads are saved to `client/assets/products/`

## Production Deployment

1. Change `JWT_SECRET` to a strong random string
2. Set `NODE_ENV=production`
3. Use a proper database (PostgreSQL/MySQL) instead of SQLite
4. Set up proper CORS origins instead of `*`
5. Use HTTPS for secure cookie transmission
6. Set up a reverse proxy (nginx) for static file serving

## License

© 2025 MKB Supermarket. All rights reserved.
