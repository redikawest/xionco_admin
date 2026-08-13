const bcrypt = require('bcryptjs');
const User = require('../models/user.model');

function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

exports.showLogin = (req, res) => {
  if (req.session.user) {
    return res.redirect('/');
  }
  res.render('auth/login', { title: 'Login Admin' });
};

exports.login = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    setFlash(req, 'error', 'Username dan password wajib diisi.');
    return res.redirect('/auth/login');
  }

  try {
    const user = await User.findByUsername(username.trim());
    if (!user) {
      setFlash(req, 'error', 'Username tidak ditemukan.');
      return res.redirect('/auth/login');
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      setFlash(req, 'error', 'Password salah.');
      return res.redirect('/auth/login');
    }

    req.session.user = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
    };

    const returnTo = req.session.returnTo || '/';
    delete req.session.returnTo;
    return res.redirect(returnTo);
  } catch (err) {
    console.error('[auth.login]', err);
    setFlash(req, 'error', 'Terjadi kesalahan server.');
    return res.redirect('/auth/login');
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.redirect('/auth/login');
  });
};
