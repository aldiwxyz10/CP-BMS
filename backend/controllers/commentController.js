const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');

async function listProductComments(req, res, next) {
  try {
    const idProduk = Number(req.params.idProduk);
    const [rows] = await pool.query(
      `SELECT k.id_komentar, k.id_produk, k.isi_komentar, k.status, k.created_at,
              p.nama AS nama_pelanggan
       FROM komentar_produk k
       JOIN pelanggan p ON p.id_pelanggan = k.id_pelanggan
       WHERE k.id_produk = ? AND k.status = 'tampil'
       ORDER BY k.created_at DESC`,
      [idProduk]
    );
    return ok(res, rows, 'Komentar produk.');
  } catch (err) {
    return next(err);
  }
}

async function createComment(req, res, next) {
  try {
    const idProduk = Number(req.params.idProduk);
    const { isi_komentar } = req.body;

    const [prod] = await pool.query('SELECT id_produk FROM produk WHERE id_produk = ? LIMIT 1', [
      idProduk,
    ]);
    if (!prod.length) throw new ApiError(404, 'Produk tidak ditemukan.');

    const [result] = await pool.query(
      `INSERT INTO komentar_produk (id_produk, id_pelanggan, isi_komentar, status)
       VALUES (?, ?, ?, 'tampil')`,
      [idProduk, req.user.id_pelanggan, isi_komentar]
    );

    const [rows] = await pool.query(
      `SELECT k.id_komentar, k.id_produk, k.isi_komentar, k.status, k.created_at,
              p.nama AS nama_pelanggan
       FROM komentar_produk k
       JOIN pelanggan p ON p.id_pelanggan = k.id_pelanggan
       WHERE k.id_komentar = ? LIMIT 1`,
      [result.insertId]
    );
    return created(res, rows[0], 'Komentar berhasil dikirim.');
  } catch (err) {
    return next(err);
  }
}

async function listAllComments(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT k.id_komentar, k.id_produk, pr.nama_produk, p.nama AS nama_pelanggan,
              k.isi_komentar, k.status, k.created_at
       FROM komentar_produk k
       JOIN produk pr ON pr.id_produk = k.id_produk
       JOIN pelanggan p ON p.id_pelanggan = k.id_pelanggan
       ORDER BY k.created_at DESC`
    );
    return ok(res, rows, 'Daftar komentar produk.');
  } catch (err) {
    return next(err);
  }
}

async function updateCommentStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const [result] = await pool.query(
      'UPDATE komentar_produk SET status = ? WHERE id_komentar = ?',
      [status, id]
    );
    if (!result.affectedRows) throw new ApiError(404, 'Komentar tidak ditemukan.');
    return ok(res, { id_komentar: id, status }, 'Status komentar diperbarui.');
  } catch (err) {
    return next(err);
  }
}

async function deleteComment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM komentar_produk WHERE id_komentar = ?', [id]);
    if (!result.affectedRows) throw new ApiError(404, 'Komentar tidak ditemukan.');
    return ok(res, null, 'Komentar berhasil dihapus.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProductComments,
  createComment,
  listAllComments,
  updateCommentStatus,
  deleteComment,
};
