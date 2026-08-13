const pool = require('../config/database');
const { Stock } = require('./product.model');

const STATUSES = ['pending', 'paid', 'cancelled', 'completed'];

// Status yang menambah stok produk (barang sudah diterima)
function affectsStock(status) {
  return status === 'paid' || status === 'completed';
}

const Purchase = {
  STATUSES,

  async findAll(options = {}) {
    const { status = '', search = '' } = options;
    const where = [];
    const params = [];

    if (status && STATUSES.includes(status)) {
      where.push('p.status = ?');
      params.push(status);
    }
    if (search) {
      where.push('(p.invoice_number LIKE ? OR p.product_name LIKE ? OR p.supplier LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT p.*,
              u.full_name AS created_by_name,
              cu.full_name AS cancelled_by_name
       FROM purchases p
       LEFT JOIN users u ON u.id = p.created_by
       LEFT JOIN users cu ON cu.id = p.cancelled_by
       ${whereSql}
       ORDER BY p.created_at DESC, p.id DESC`,
      params
    );
    return rows;
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT p.*,
              u.full_name AS created_by_name,
              cu.full_name AS cancelled_by_name
       FROM purchases p
       LEFT JOIN users u ON u.id = p.created_by
       LEFT JOIN users cu ON cu.id = p.cancelled_by
       WHERE p.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async create(data) {
    const total = Number(data.quantity) * Number(data.price_per_unit);
    const [result] = await pool.query(
      `INSERT INTO purchases
        (product_id, invoice_number, product_name, supplier, quantity, unit, price_per_unit, total_price, status, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.product_id || null,
        data.invoice_number,
        data.product_name,
        data.supplier || null,
        data.quantity,
        data.unit || 'pcs',
        data.price_per_unit,
        total,
        data.status || 'pending',
        data.note || null,
        data.created_by,
      ]
    );

    if (affectsStock(data.status || 'pending')) {
      await Stock.increment(data.product_id, data.quantity);
    }
    return result.insertId;
  },

  async cancel(id, { cancelled_by, cancel_reason }) {
    const purchase = await this.findById(id);
    if (!purchase || purchase.status === 'cancelled') return 0;

    const [result] = await pool.query(
      `UPDATE purchases
       SET status = 'cancelled',
           cancelled_at = NOW(),
           cancelled_by = ?,
           cancel_reason = ?
       WHERE id = ? AND status <> 'cancelled'`,
      [cancelled_by, cancel_reason || null, id]
    );

    if (result.affectedRows && affectsStock(purchase.status)) {
      await Stock.decrement(purchase.product_id, purchase.quantity);
    }
    return result.affectedRows;
  },

  async update(id, data) {
    const old = await this.findById(id);
    if (!old) return 0;

    const total = Number(data.quantity) * Number(data.price_per_unit);
    const [result] = await pool.query(
      `UPDATE purchases
       SET product_id = ?, product_name = ?, supplier = ?, quantity = ?, unit = ?,
           price_per_unit = ?, total_price = ?, status = ?, note = ?
       WHERE id = ?`,
      [
        data.product_id || null,
        data.product_name,
        data.supplier || null,
        data.quantity,
        data.unit || 'pcs',
        data.price_per_unit,
        total,
        data.status,
        data.note || null,
        id,
      ]
    );

    if (result.affectedRows) {
      if (affectsStock(old.status)) {
        await Stock.decrement(old.product_id, old.quantity);
      }
      if (affectsStock(data.status)) {
        await Stock.increment(data.product_id, data.quantity);
      }
    }
    return result.affectedRows;
  },

  async remove(id) {
    const purchase = await this.findById(id);
    if (!purchase) return 0;

    const [result] = await pool.query('DELETE FROM purchases WHERE id = ?', [id]);
    if (result.affectedRows && affectsStock(purchase.status)) {
      await Stock.decrement(purchase.product_id, purchase.quantity);
    }
    return result.affectedRows;
  },

  async generateInvoiceNumber() {
    const date = new Date();
    const ymd =
      date.getFullYear().toString() +
      String(date.getMonth() + 1).padStart(2, '0') +
      String(date.getDate()).padStart(2, '0');

    const [rows] = await pool.query(
      `SELECT COUNT(*) AS c FROM purchases WHERE invoice_number LIKE ?`,
      [`INV-${ymd}-%`]
    );
    const seq = String(Number(rows[0].c) + 1).padStart(4, '0');
    return `INV-${ymd}-${seq}`;
  },

  async stats() {
    const [rows] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(status = 'pending') AS pending,
         SUM(status = 'paid') AS paid,
         SUM(status = 'completed') AS completed,
         SUM(status = 'cancelled') AS cancelled,
         COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_price ELSE 0 END), 0) AS revenue
       FROM purchases`
    );
    return rows[0];
  },
};

module.exports = Purchase;
