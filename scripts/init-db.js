// Inisialisasi database: menunggu MySQL siap lalu menerapkan skema.
// Dipanggil oleh docker-entrypoint.sh (tidak untuk dijalankan manual).
const fs = require('fs');
const mysql = require('mysql2/promise');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDb() {
  for (let i = 0; i < 30; i++) {
    try {
      const conn = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
      });
      await conn.end();
      console.log('[init-db] MySQL siap.');
      return;
    } catch (err) {
      await sleep(2000);
    }
  }
  console.error('[init-db] MySQL tidak tersedia setelah 60 detik.');
  process.exit(1);
}

async function applySchema() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  const sql = fs.readFileSync('/app/sql/schema.sql', 'utf8');
  await conn.query(sql);

  // Migrasi idempotent untuk DB yang sudah ada (purchases lama tanpa kolom product_id)
  await ensurePurchasesProductId(conn);

  await conn.end();
  console.log('[init-db] Skema database diterapkan.');
}

async function ensurePurchasesProductId(conn) {
  const [cols] = await conn.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchases' AND COLUMN_NAME = 'product_id'`
  );
  if (cols.length === 0) {
    await conn.query('ALTER TABLE purchases ADD COLUMN product_id INT UNSIGNED DEFAULT NULL AFTER id');
    console.log('[init-db] Kolom purchases.product_id ditambahkan.');
  }

  const [fks] = await conn.query(
    `SELECT CONSTRAINT_NAME
     FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchases' AND CONSTRAINT_NAME = 'fk_purchases_product'`
  );
  if (fks.length === 0) {
    await conn.query(
      'ALTER TABLE purchases ADD CONSTRAINT fk_purchases_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL'
    );
    await conn.query('ALTER TABLE purchases ADD INDEX idx_product_id (product_id)');
    console.log('[init-db] Relasi purchases.product_id -> products ditambahkan.');
  }
}

(async () => {
  await waitForDb();
  await applySchema();
})().catch((err) => {
  console.error('[init-db] Gagal:', err.message);
  process.exit(1);
});
