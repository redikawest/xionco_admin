require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const methodOverride = require('method-override');

const { isAuthenticated, localsUser } = require('./middlewares/auth.middleware');

const app = express();

// View engine EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(methodOverride('_method'));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'xionco-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 8 }, // 8 jam
  })
);

app.use(localsUser);

// Routes
app.get('/', isAuthenticated, (req, res) => res.redirect('/dashboard'));
app.use('/auth', require('./routes/auth.routes'));
app.use('/dashboard', isAuthenticated, require('./routes/dashboard.routes'));
app.use('/purchases', isAuthenticated, require('./routes/purchase.routes'));
app.use('/products', isAuthenticated, require('./routes/products.routes'));

// 404
app.use((req, res) => {
  res.status(404).render('error', { title: '404', message: 'Halaman tidak ditemukan.' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).render('error', { title: '500', message: 'Terjadi kesalahan pada server.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`[server] Aplikasi berjalan di http://localhost:${PORT}`);
});
