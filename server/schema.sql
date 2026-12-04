CREATE DATABASE IF NOT EXISTS agrikonek_db;
USE agrikonek_db;

CREATE TABLE IF NOT EXISTS produce_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(80) NOT NULL,
  farm_or_coop VARCHAR(150) NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL,
  unit VARCHAR(30) NOT NULL DEFAULT 'kg',
  min_order_qty DECIMAL(10, 2) NOT NULL DEFAULT 1,
  stock DECIMAL(10, 2) NOT NULL DEFAULT 0,
  harvest_date DATE NULL,
  image_url VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  buyer_name VARCHAR(120) NOT NULL,
  buyer_type ENUM('consumer', 'bulk_buyer') NOT NULL DEFAULT 'consumer',
  fulfillment_method ENUM('delivery', 'hub_pickup') NOT NULL DEFAULT 'delivery',
  hub_or_address VARCHAR(255) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  status ENUM(
    'Pending',
    'Confirmed',
    'Preparing',
    'Out for Delivery / Ready for Pickup',
    'Completed',
    'Cancelled'
  ) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  produce_id INT NOT NULL,
  produce_name VARCHAR(120) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  quantity DECIMAL(10, 2) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_order_items_produce
    FOREIGN KEY (produce_id) REFERENCES produce_items(id)
    ON DELETE RESTRICT
);

INSERT INTO produce_items
  (name, category, farm_or_coop, description, price, unit, min_order_qty, stock)
VALUES
  ('Fresh Talong', 'Vegetables', 'Laguna Highland Growers', 'Freshly harvested purple eggplant', 55.00, 'kg', 2, 80),
  ('Sinandomeng Rice', 'Grains & Staples', 'Nueva Ecija Farmers Co-op', 'Milled long-grain white rice', 52.00, 'kg', 5, 400),
  ('Saging Saba', 'Fruits', 'Batangas Orchard Collective', 'Cooking bananas ideal for local markets', 45.00, 'kg', 3, 250),
  ('Kamatis (Native)', 'Vegetables', 'Cavite Valley Farms', 'Ripe native tomatoes', 65.00, 'kg', 2, 120);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'farmer', 'staff_admin', 'head_admin') NOT NULL DEFAULT 'customer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_created_by
    FOREIGN KEY (created_by) REFERENCES users(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS market_trends (
  id INT AUTO_INCREMENT PRIMARY KEY,
  produce_name VARCHAR(120) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Vegetables',
  period_label VARCHAR(50) NOT NULL,
  avg_price DECIMAL(10, 2) NOT NULL,
  demand_volume DECIMAL(10, 2) NOT NULL DEFAULT 0,
  notes TEXT NULL,
  updated_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_market_trends_updated_by
    FOREIGN KEY (updated_by) REFERENCES users(id)
    ON DELETE SET NULL
);