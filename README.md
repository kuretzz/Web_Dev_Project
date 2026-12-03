# AgriKonek

Web-Based Direct Farm-to-Consumer Produce Marketplace and Inventory Management System built with React, Vite, Tailwind CSS, Node.js, Express, and MySQL.

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS (`@tailwindcss/vite`), Axios
- **Backend:** Node.js, Express, `mysql2`, `dotenv`, `cors`, `nodemon`
- **Database:** MySQL (`agrikonek_db`)

## Key Features
- **Produce Catalog & Inventory:** Search, category filtering, stock and MOQ display, and low-stock indicators (`<= 10`).
- **Produce Management (CRUD):** Add, update, and delete produce items persisted in MySQL.
- **Order Checkout:** Validates MOQ and available stock inside a database transaction (`FOR UPDATE`), automatically deducts stock, and records `orders` and `order_items`.
- **Order Fulfillment & Summary Report:** Update order status (`Pending` to `Completed` / `Cancelled`) and view sales, inventory, and top produce metrics.

## Setup Instructions

### 1. Database Setup
Run `server/schema.sql` in MySQL Workbench or MySQL CLI to create `agrikonek_db`, its tables, and sample produce items.

### 2. Backend Setup (`server/`)
Create `server/.env` with your MySQL credentials:
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=agrikonek_db