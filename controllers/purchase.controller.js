const Purchase = require('../models/purchase.model');
const { Product } = require('../models/product.model');

function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

exports.dashboard = async (req, res) => {
  try {
    const [stats, recent, topProducts] = await Promise.all([
      Purchase.stats(),
      Purchase.findAll({}).then((rows) => rows.slice(0, 5)),
      poolQueryTopProducts(),
    ]);

    res.render('dashboard', {
      title: 'Dashboard',
      stats,
      recent,
      topProducts,
      activeNav: 'dashboard',
    });
  } catch (err) {
    console.error('[purchase.dashboard]', err);
    res.status(500).render('error', { title: 'Error', message: 'Gagal memuat dashboard.' });
  }
};

async function poolQueryTopProducts() {
  const pool = require('../config/database');
  const [rows] = await pool.query(
    `SELECT product_name, SUM(quantity) AS qty, SUM(total_price) AS total
     FROM purchases
     WHERE status <> 'cancelled'
     GROUP BY product_name
     ORDER BY qty DESC
     LIMIT 5`
  );
  return rows;
}

exports.index = async (req, res) => {
  const { status = '', search = '' } = req.query;

  try {
    const purchases = await Purchase.findAll({ status, search });
    const stats = await Purchase.stats();

    res.render('purchases/index', {
      title: 'Daftar Pembelian',
      purchases,
      stats,
      status,
      search,
      STATUSES: Purchase.STATUSES,
      activeNav: 'purchases',
    });
  } catch (err) {
    console.error('[purchase.index]', err);
    res.status(500).render('error', { title: 'Error', message: 'Gagal memuat data pembelian.' });
  }
};

exports.showCreate = async (req, res) => {
  try {
    const [invoice_number, products] = await Promise.all([
      Purchase.generateInvoiceNumber(),
      Product.findAllActive(),
    ]);
    res.render('purchases/create', {
      title: 'Input Pembelian',
      invoice_number,
      products,
      purchase: {},
      activeNav: 'purchases',
    });
  } catch (err) {
    console.error('[purchase.showCreate]', err);
    res.status(500).render('error', { title: 'Error', message: 'Gagal memuat form.' });
  }
};

exports.store = async (req, res) => {
  const data = { ...req.body, created_by: req.session.user.id };

  const error = validate(req.body);
  if (error) {
    setFlash(req, 'error', error);
    return res.redirect('/purchases/create');
  }

  try {
    await Purchase.create(data);
    setFlash(req, 'success', `Pembelian ${data.invoice_number} berhasil disimpan.`);
    return res.redirect('/purchases');
  } catch (err) {
    console.error('[purchase.store]', err);
    setFlash(req, 'error', 'Gagal menyimpan pembelian.');
    return res.redirect('/purchases/create');
  }
};

exports.showEdit = async (req, res) => {
  try {
    const [purchase, products] = await Promise.all([
      Purchase.findById(req.params.id),
      Product.findAllActive(),
    ]);
    if (!purchase) {
      return res.status(404).render('error', { title: 'Not Found', message: 'Data pembelian tidak ditemukan.' });
    }
    if (purchase.status === 'cancelled') {
      setFlash(req, 'error', 'Data yang sudah dibatalkan tidak bisa diedit.');
      return res.redirect('/purchases');
    }
    res.render('purchases/edit', {
      title: 'Edit Pembelian',
      purchase,
      products,
      activeNav: 'purchases',
    });
  } catch (err) {
    console.error('[purchase.showEdit]', err);
    res.status(500).render('error', { title: 'Error', message: 'Gagal memuat form edit.' });
  }
};

exports.update = async (req, res) => {
  const error = validate(req.body);
  if (error) {
    setFlash(req, 'error', error);
    return res.redirect(`/purchases/${req.params.id}/edit`);
  }

  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) {
      return res.status(404).render('error', { title: 'Not Found', message: 'Data pembelian tidak ditemukan.' });
    }
    if (purchase.status === 'cancelled') {
      setFlash(req, 'error', 'Data yang sudah dibatalkan tidak bisa diedit.');
      return res.redirect('/purchases');
    }
    await Purchase.update(req.params.id, req.body);
    setFlash(req, 'success', `Pembelian ${req.body.invoice_number || purchase.invoice_number} berhasil diperbarui.`);
    return res.redirect('/purchases');
  } catch (err) {
    console.error('[purchase.update]', err);
    setFlash(req, 'error', 'Gagal memperbarui pembelian.');
    return res.redirect(`/purchases/${req.params.id}/edit`);
  }
};

exports.cancel = async (req, res) => {
  const { cancel_reason } = req.body;

  if (!cancel_reason || !cancel_reason.trim()) {
    setFlash(req, 'error', 'Alasan pembatalan wajib diisi.');
    return res.redirect('/purchases');
  }

  try {
    const affected = await Purchase.cancel(req.params.id, {
      cancelled_by: req.session.user.id,
      cancel_reason: cancel_reason.trim(),
    });
    if (!affected) {
      setFlash(req, 'error', 'Pembelian tidak ditemukan atau sudah dibatalkan.');
    } else {
      setFlash(req, 'success', 'Pembelian berhasil dibatalkan.');
    }
    return res.redirect('/purchases');
  } catch (err) {
    console.error('[purchase.cancel]', err);
    setFlash(req, 'error', 'Gagal membatalkan pembelian.');
    return res.redirect('/purchases');
  }
};

exports.destroy = async (req, res) => {
  try {
    await Purchase.remove(req.params.id);
    setFlash(req, 'success', 'Data pembelian dihapus.');
    return res.redirect('/purchases');
  } catch (err) {
    console.error('[purchase.destroy]', err);
    setFlash(req, 'error', 'Gagal menghapus data.');
    return res.redirect('/purchases');
  }
};

function validate(data) {
  if (!data.product_id) return 'Pilih produk terlebih dahulu.';
  if (!data.quantity || Number(data.quantity) <= 0) return 'Jumlah (quantity) harus lebih dari 0.';
  if (data.price_per_unit === '' || Number(data.price_per_unit) < 0) return 'Harga satuan tidak valid.';
  return null;
}
