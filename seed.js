// Seed: buat user admin default + 10 produk + stok awal + contoh data pembelian
// Jalankan: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./config/database');

const PRODUCTS = [
  { sku: 'FUR-001', name: 'Kursi Makan Kayu Jati', category: 'Makan & Dapur', unit: 'pcs', supplier: 'CV Jati Utama', purchase_price: 350000, sale_price: 450000, stock: 25, min_stock: 8 },
  { sku: 'FUR-002', name: 'Meja Kerja Minimalis', category: 'Kantor', unit: 'pcs', supplier: 'PT Furnindo', purchase_price: 850000, sale_price: 1100000, stock: 15, min_stock: 5 },
  { sku: 'FUR-003', name: 'Lemari Pakaian 3 Pintu', category: 'Kamar Tidur', unit: 'pcs', supplier: 'UD Mebel Sentosa', purchase_price: 2400000, sale_price: 2900000, stock: 8, min_stock: 3 },
  { sku: 'FUR-004', name: 'Sofa 3 Seater', category: 'Ruang Tamu', unit: 'set', supplier: 'PT Indofurniture', purchase_price: 4500000, sale_price: 5200000, stock: 6, min_stock: 2 },
  { sku: 'FUR-005', name: 'Kasur Busa 160x200cm', category: 'Kamar Tidur', unit: 'pcs', supplier: 'PT Spring Bed Indonesia', purchase_price: 2800000, sale_price: 3300000, stock: 10, min_stock: 4 },
  { sku: 'FUR-006', name: 'Rak Buku 5 Susun', category: 'Ruang Tamu', unit: 'pcs', supplier: 'CV Kayu Mas', purchase_price: 750000, sale_price: 950000, stock: 18, min_stock: 6 },
  { sku: 'FUR-007', name: 'Meja Makan + 4 Kursi', category: 'Makan & Dapur', unit: 'set', supplier: 'CV Jati Utama', purchase_price: 3500000, sale_price: 4200000, stock: 5, min_stock: 2 },
  { sku: 'FUR-008', name: 'Kursi Kantor Ergonomis', category: 'Kantor', unit: 'pcs', supplier: 'PT Office Furniture', purchase_price: 1250000, sale_price: 1500000, stock: 12, min_stock: 4 },
  { sku: 'FUR-009', name: 'Tempat Tidur Minimalis', category: 'Kamar Tidur', unit: 'pcs', supplier: 'UD Mebel Sentosa', purchase_price: 1900000, sale_price: 2300000, stock: 9, min_stock: 3 },
  { sku: 'FUR-010', name: 'Meja TV Kayu Jati', category: 'Ruang Tamu', unit: 'pcs', supplier: 'CV Kayu Mas', purchase_price: 1100000, sale_price: 1350000, stock: 14, min_stock: 5 },
];

async function seed() {
  try {
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `INSERT INTO users (username, password_hash, full_name, role)
       VALUES (?, ?, ?, 'admin')
       ON DUPLICATE KEY UPDATE username = username`,
      [username, hash, 'Administrator Toko']
    );
    console.log(`[seed] User admin dibuat: ${username} / ${password}`);

    const [rows] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    const adminId = rows[0].id;

    // --- Seed 10 produk + stok awal ---
    const productIds = {};
    for (const p of PRODUCTS) {
      await pool.query(
        `INSERT INTO products (sku, name, category, unit, supplier, purchase_price, sale_price, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           category = VALUES(category),
           unit = VALUES(unit),
           supplier = VALUES(supplier),
           purchase_price = VALUES(purchase_price),
           sale_price = VALUES(sale_price),
           is_active = 1`,
        [p.sku, p.name, p.category, p.unit, p.supplier, p.purchase_price, p.sale_price]
      );

      const [prod] = await pool.query('SELECT id FROM products WHERE name = ?', [p.name]);
      productIds[p.name] = prod[0].id;

      await pool.query(
        `INSERT INTO product_stocks (product_id, quantity, min_stock)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           quantity = VALUES(quantity),
           min_stock = VALUES(min_stock)`,
        [prod[0].id, p.stock, p.min_stock]
      );
    }
    console.log(`[seed] ${PRODUCTS.length} produk + stok awal dibuat.`);

    // Backfill pembelian lama yang belum terhubung ke produk
    const [backfill] = await pool.query(
      `UPDATE purchases p
       JOIN products pr ON pr.name = p.product_name
       SET p.product_id = pr.id
       WHERE p.product_id IS NULL`
    );
    if (backfill.affectedRows > 0) {
      console.log(`[seed] ${backfill.affectedRows} pembelian dihubungkan ke produk.`);
    }

    // --- Seed contoh data pembelian ---
    const [count] = await pool.query('SELECT COUNT(*) AS c FROM purchases');
    if (count[0].c === 0) {
      const purchases = [
        { name: 'Kursi Makan Kayu Jati', invoice: 'INV-20260812-0001', qty: 10, price: 350000, status: 'pending', note: 'PO mingguan gudang' },
        { name: 'Meja Kerja Minimalis', invoice: 'INV-20260812-0002', qty: 5, price: 850000, status: 'paid', note: 'Stock showroom' },
        { name: 'Sofa 3 Seater', invoice: 'INV-20260812-0003', qty: 2, price: 4500000, status: 'completed', note: 'Promo akhir bulan' },
      ];

      for (const item of purchases) {
        await pool.query(
          `INSERT INTO purchases
             (product_id, invoice_number, product_name, supplier, quantity, unit, price_per_unit, total_price, status, note, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            productIds[item.name],
            item.invoice,
            item.name,
            PRODUCTS.find((p) => p.name === item.name).supplier,
            item.qty,
            PRODUCTS.find((p) => p.name === item.name).unit,
            item.price,
            item.qty * item.price,
            item.status,
            item.note,
            adminId,
          ]
        );
      }
      console.log('[seed] Contoh data pembelian dibuat (3 baris).');
    }

    console.log('[seed] Selesai.');
  } catch (err) {
    console.error('[seed] Gagal:', err.message);
  } finally {
    await pool.end();
  }
}

seed();
