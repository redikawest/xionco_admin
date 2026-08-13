-- ============================================
-- Skema Database: Sistem Pembelian Admin Toko
-- Database: xionco_purchase
-- ============================================

CREATE DATABASE IF NOT EXISTS xionco_purchase
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE xionco_purchase;

-- ---------- Tabel admin (user login) ----------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------- Tabel master produk ----------
CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(50) DEFAULT NULL UNIQUE,
  name VARCHAR(150) NOT NULL UNIQUE,
  category VARCHAR(100) NOT NULL DEFAULT 'Umum',
  unit VARCHAR(20) NOT NULL DEFAULT 'pcs',
  supplier VARCHAR(150) DEFAULT NULL,
  purchase_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  sale_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_category (category)
) ENGINE=InnoDB;

-- ---------- Tabel stok produk (1:1 dengan products) ----------
CREATE TABLE IF NOT EXISTS product_stocks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED NOT NULL UNIQUE,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  min_stock INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_stocks_product
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- Tabel pembelian ----------
CREATE TABLE IF NOT EXISTS purchases (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED DEFAULT NULL,
  invoice_number VARCHAR(20) NOT NULL UNIQUE,
  product_name VARCHAR(150) NOT NULL,
  supplier VARCHAR(150) DEFAULT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  unit VARCHAR(20) DEFAULT 'pcs',
  price_per_unit DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('pending', 'paid', 'cancelled', 'completed')
    NOT NULL DEFAULT 'pending',
  note TEXT DEFAULT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  cancelled_at DATETIME DEFAULT NULL,
  cancelled_by INT UNSIGNED DEFAULT NULL,
  cancel_reason VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_purchases_product
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  CONSTRAINT fk_purchases_created_by
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_purchases_cancelled_by
    FOREIGN KEY (cancelled_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_status (status),
  INDEX idx_product_id (product_id),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB;
