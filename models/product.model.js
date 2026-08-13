const pool = require('../config/database');

const Product = {
  async findAllWithStock() {
    const [rows] = await pool.query(
      `SELECT p.id, p.sku, p.name, p.category, p.unit, p.supplier,
              p.purchase_price, p.sale_price, p.is_active,
              COALESCE(ps.quantity, 0) AS stock_quantity,
              COALESCE(ps.min_stock, 0) AS min_stock
       FROM products p
       LEFT JOIN product_stocks ps ON ps.product_id = p.id
       ORDER BY p.name ASC`
    );
    return rows;
  },

  async findAllActive() {
    const [rows] = await pool.query(
      `SELECT p.id, p.name, p.unit, p.supplier, p.purchase_price,
              COALESCE(ps.quantity, 0) AS stock_quantity
       FROM products p
       LEFT JOIN product_stocks ps ON ps.product_id = p.id
       WHERE p.is_active = 1
       ORDER BY p.name ASC`
    );
    return rows;
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT p.*, COALESCE(ps.quantity, 0) AS stock_quantity, COALESCE(ps.min_stock, 0) AS min_stock
       FROM products p
       LEFT JOIN product_stocks ps ON ps.product_id = p.id
       WHERE p.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },
};

const Stock = {
  async increment(productId, quantity) {
    if (!productId || !quantity) return;
    await pool.query(
      `INSERT INTO product_stocks (product_id, quantity, min_stock)
       VALUES (?, ?, 0)
       ON DUPLICATE KEY UPDATE quantity = quantity + ?`,
      [productId, quantity, quantity]
    );
  },

  async decrement(productId, quantity) {
    if (!productId || !quantity) return;
    await pool.query(
      `UPDATE product_stocks
       SET quantity = GREATEST(quantity - ?, 0)
       WHERE product_id = ?`,
      [quantity, productId]
    );
  },
};

module.exports = { Product, Stock };
