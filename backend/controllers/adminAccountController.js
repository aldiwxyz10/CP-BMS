const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');

const SALT_ROUNDS = 10;

async function listAdmins(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT id_akun, nama, email, role, mode_tampilan, status, created_at, updated_at
       FROM admin
       ORDER BY id_akun ASC`
    );
    return ok(res, rows, 'Daftar akun internal.');
  } catch (err) {
    return next(err);
  }
}

async function createAdmin(req, res, next) {
  try {
    const { nama, email, password, role, mode_tampilan, status } = req.body;
    const [dup] = await pool.query('SELECT 1 FROM admin WHERE email = ? LIMIT 1', [email]);
    if (dup.length) throw new ApiError(409, 'Email sudah terdaftar pada akun lain.');

    const hashed = await bcrypt.hash(password, SALT_ROUNDS);
    const [result] = await pool.query(
      `INSERT INTO admin (nama, email, password, role, mode_tampilan, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [nama, email, hashed, role, mode_tampilan, status]
    );

    const [rows] = await pool.query(
      `SELECT id_akun, nama, email, role, mode_tampilan, status, created_at
       FROM admin WHERE id_akun = ? LIMIT 1`,
      [result.insertId]
    );
    return created(res, rows[0], 'Akun internal berhasil ditambahkan.');
  } catch (err) {
    return next(err);
  }
}

async function updateAdmin(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { nama, email, password, role, mode_tampilan, status } = req.body;

    const [existing] = await pool.query('SELECT id_akun FROM admin WHERE id_akun = ? LIMIT 1', [
      id,
    ]);
    if (!existing.length) throw new ApiError(404, 'Akun tidak ditemukan.');

    const [dup] = await pool.query(
      'SELECT 1 FROM admin WHERE email = ? AND id_akun != ? LIMIT 1',
      [email, id]
    );
    if (dup.length) throw new ApiError(409, 'Email sudah digunakan oleh akun lain.');

    if (password && password.length >= 6) {
      const hashed = await bcrypt.hash(password, SALT_ROUNDS);
      await pool.query(
        `UPDATE admin SET nama = ?, email = ?, password = ?, role = ?, mode_tampilan = ?, status = ?
         WHERE id_akun = ?`,
        [nama, email, hashed, role, mode_tampilan, status, id]
      );
    } else {
      await pool.query(
        `UPDATE admin SET nama = ?, email = ?, role = ?, mode_tampilan = ?, status = ?
         WHERE id_akun = ?`,
        [nama, email, role, mode_tampilan, status, id]
      );
    }

    const [rows] = await pool.query(
      `SELECT id_akun, nama, email, role, mode_tampilan, status, updated_at
       FROM admin WHERE id_akun = ? LIMIT 1`,
      [id]
    );
    return ok(res, rows[0], 'Akun internal berhasil diperbarui.');
  } catch (err) {
    return next(err);
  }
}

async function deleteAdmin(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id_akun) {
      throw new ApiError(400, 'Anda tidak dapat menghapus akun yang sedang digunakan.');
    }
    const [result] = await pool.query('DELETE FROM admin WHERE id_akun = ?', [id]);
    if (!result.affectedRows) throw new ApiError(404, 'Akun tidak ditemukan.');
    return ok(res, null, 'Akun internal berhasil dihapus.');
  } catch (err) {
    return next(err);
  }
}

module.exports = { listAdmins, createAdmin, updateAdmin, deleteAdmin };
