const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');
const { signAuthToken, setAuthCookie, clearAuthCookie } = require('../utils/jwt');

const SALT_ROUNDS = 10;

async function registerCustomer(req, res, next) {
  try {
    const { nama, email, no_hp, password, alamat = null, kodepos = null } = req.body;

    const [existing] = await pool.query(
      'SELECT id_pelanggan FROM pelanggan WHERE email = ? LIMIT 1',
      [email]
    );
    if (existing.length > 0) {
      throw new ApiError(409, 'Email sudah terdaftar. Silakan gunakan email lain.');
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const [result] = await pool.query(
      `INSERT INTO pelanggan (nama, email, no_hp, password, alamat, kodepos)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [nama, email, no_hp, hashedPassword, alamat, kodepos]
    );

    const user = {
      id: result.insertId,
      id_pelanggan: result.insertId,
      nama,
      email,
      no_hp,
      alamat,
      kodepos,
      mode_tampilan: 'light',
      role: 'pelanggan',
      actorType: 'pelanggan',
    };

    return created(res, { user }, 'Registrasi berhasil. Silakan login.');
  } catch (err) {
    return next(err);
  }
}

async function loginUnified(req, res, next) {
  try {
    const { email, password } = req.body;

    // 1. Cek tabel admin terlebih dahulu
    const [adminRows] = await pool.query(
      `SELECT id_akun, nama, email, password, role, mode_tampilan, status
       FROM admin WHERE email = ? LIMIT 1`,
      [email]
    );

    if (adminRows.length > 0) {
      const admin = adminRows[0];
      if (admin.status !== 'aktif') {
        throw new ApiError(403, 'Akun admin ini sedang dinonaktifkan.');
      }
      const match = await bcrypt.compare(password, admin.password);
      if (!match) {
        throw new ApiError(401, 'Email atau password salah.');
      }

      const token = signAuthToken({
        id: admin.id_akun,
        actorType: 'admin',
        role: admin.role,
        email: admin.email,
      });
      setAuthCookie(res, token);

      const user = {
        id: admin.id_akun,
        id_akun: admin.id_akun,
        nama: admin.nama,
        email: admin.email,
        role: admin.role,
        mode_tampilan: admin.mode_tampilan,
        actorType: 'admin',
      };
      return ok(res, { user }, 'Login berhasil.');
    }

    // 2. Cek tabel pelanggan
    const [customerRows] = await pool.query(
      `SELECT id_pelanggan, nama, email, no_hp, password, alamat, kodepos, mode_tampilan
       FROM pelanggan WHERE email = ? LIMIT 1`,
      [email]
    );

    if (customerRows.length === 0) {
      throw new ApiError(401, 'Email atau password salah.');
    }

    const customer = customerRows[0];
    const match = await bcrypt.compare(password, customer.password);
    if (!match) {
      throw new ApiError(401, 'Email atau password salah.');
    }

    const token = signAuthToken({
      id: customer.id_pelanggan,
      actorType: 'pelanggan',
      role: 'pelanggan',
      email: customer.email,
    });
    setAuthCookie(res, token);

    const user = {
      id: customer.id_pelanggan,
      id_pelanggan: customer.id_pelanggan,
      nama: customer.nama,
      email: customer.email,
      no_hp: customer.no_hp,
      alamat: customer.alamat,
      kodepos: customer.kodepos,
      mode_tampilan: customer.mode_tampilan,
      role: 'pelanggan',
      actorType: 'pelanggan',
    };
    return ok(res, { user }, 'Login berhasil.');
  } catch (err) {
    return next(err);
  }
}

async function loginAdmin(req, res, next) {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query(
      `SELECT id_akun, nama, email, password, role, mode_tampilan, status
       FROM admin WHERE email = ? LIMIT 1`,
      [email]
    );

    if (!rows.length) {
      throw new ApiError(401, 'Email atau password admin salah.');
    }
    const admin = rows[0];
    if (admin.status !== 'aktif') {
      throw new ApiError(403, 'Akun admin ini sedang dinonaktifkan.');
    }

    const match = await bcrypt.compare(password, admin.password);
    if (!match) {
      throw new ApiError(401, 'Email atau password admin salah.');
    }

    const token = signAuthToken({
      id: admin.id_akun,
      actorType: 'admin',
      role: admin.role,
      email: admin.email,
    });
    setAuthCookie(res, token);

    return ok(
      res,
      {
        user: {
          id: admin.id_akun,
          id_akun: admin.id_akun,
          nama: admin.nama,
          email: admin.email,
          role: admin.role,
          mode_tampilan: admin.mode_tampilan,
          actorType: 'admin',
        },
      },
      'Login admin berhasil.'
    );
  } catch (err) {
    return next(err);
  }
}

function logout(_req, res) {
  clearAuthCookie(res);
  return ok(res, null, 'Logout berhasil.');
}

function getMe(req, res) {
  return ok(res, { user: req.user }, 'Data pengguna aktif.');
}

async function updateProfile(req, res, next) {
  try {
    const { nama, email, no_hp, alamat = null, kodepos = null } = req.body;
    const customerId = req.user.id_pelanggan;

    const [dup] = await pool.query(
      'SELECT id_pelanggan FROM pelanggan WHERE email = ? AND id_pelanggan != ? LIMIT 1',
      [email, customerId]
    );
    if (dup.length > 0) {
      throw new ApiError(409, 'Email sudah digunakan oleh akun lain.');
    }

    await pool.query(
      `UPDATE pelanggan
       SET nama = ?, email = ?, no_hp = ?, alamat = ?, kodepos = ?
       WHERE id_pelanggan = ?`,
      [nama, email, no_hp, alamat, kodepos, customerId]
    );

    const [rows] = await pool.query(
      `SELECT id_pelanggan AS id, id_pelanggan, nama, email, no_hp, alamat, kodepos, mode_tampilan
       FROM pelanggan WHERE id_pelanggan = ? LIMIT 1`,
      [customerId]
    );

    return ok(
      res,
      { user: { ...rows[0], role: 'pelanggan', actorType: 'pelanggan' } },
      'Profil berhasil diperbarui.'
    );
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { password_lama, password_baru } = req.body;
    const isAdmin = req.user.actorType === 'admin';
    const table = isAdmin ? 'admin' : 'pelanggan';
    const pkCol = isAdmin ? 'id_akun' : 'id_pelanggan';

    const [rows] = await pool.query(
      `SELECT password FROM ${table} WHERE ${pkCol} = ? LIMIT 1`,
      [req.user.id]
    );
    if (!rows.length) {
      throw new ApiError(404, 'Akun tidak ditemukan.');
    }

    const match = await bcrypt.compare(password_lama, rows[0].password);
    if (!match) {
      throw new ApiError(400, 'Password saat ini tidak sesuai.');
    }

    const hashedPassword = await bcrypt.hash(password_baru, SALT_ROUNDS);
    await pool.query(
      `UPDATE ${table} SET password = ? WHERE ${pkCol} = ?`,
      [hashedPassword, req.user.id]
    );

    return ok(res, null, 'Password berhasil diperbarui.');
  } catch (err) {
    return next(err);
  }
}

async function updateTheme(req, res, next) {
  try {
    const { mode_tampilan } = req.body;
    const isAdmin = req.user.actorType === 'admin';
    const table = isAdmin ? 'admin' : 'pelanggan';
    const pkCol = isAdmin ? 'id_akun' : 'id_pelanggan';

    await pool.query(
      `UPDATE ${table} SET mode_tampilan = ? WHERE ${pkCol} = ?`,
      [mode_tampilan, req.user.id]
    );

    return ok(res, { mode_tampilan }, 'Preferensi tema berhasil disimpan.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerCustomer,
  loginUnified,
  loginAdmin,
  logout,
  getMe,
  updateProfile,
  changePassword,
  updateTheme,
};
