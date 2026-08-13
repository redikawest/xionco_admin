const { Product } = require('../models/product.model');

exports.index = async (req, res) => {
  try {
    const products = await Product.findAllWithStock();
    res.render('products/index', {
      title: 'Data Produk',
      products,
      activeNav: 'products',
    });
  } catch (err) {
    console.error('[product.index]', err);
    res.status(500).render('error', { title: 'Error', message: 'Gagal memuat data produk.' });
  }
};
