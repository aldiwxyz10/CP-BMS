const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');
const { generateUniqueSlug } = require('../utils/slug');

async function listCategories(req, res, next) {
  try {
    const search = (req.query.search || '').trim();
    const params = [];
    let where = '';
    if (search) {
      where = 'WHERE k.nama_kategori LIKE ? OR k.deskripsi LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }

    const [rows] = await pool.query(
      `SELECT k.id_kategori, k.nama_kategori, k.slug, k.deskripsi, k.created_at, k.updated_at,
              COUNT(p.id_produk) AS jumlah_produk
       FROM kategori k
       LEFT JOIN produk p ON p.id_kategori = k.id_kategori
       ${where}
       GROUP BY k.id_kategori
       ORDER BY k.nama_kategori ASC`,
      params
    );
    return ok(res, rows, 'Daftar kategori.');
  } catch (err) {
    return next(err);
  }
}

async function getCategory(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT id_kategori, nama_kategori, slug, deskripsi, created_at, updated_at
       FROM kategori WHERE id_kategori = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) throw new ApiError(404, 'Kategori tidak ditemukan.');
    return ok(res, rows[0], 'Detail kategori.');
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { nama_kategori, deskripsi = null } = req.body;
    const slug = await generateUniqueSlug(pool, 'kategori', nama_kategori);

    const [result] = await pool.query(
      `INSERT INTO kategori (nama_kategori, slug, deskripsi) VALUES (?, ?, ?)`,
      [nama_kategori, slug, deskripsi]
    );

    const [rows] = await pool.query(
      `SELECT id_kategori, nama_kategori, slug, deskripsi, created_at, updated_at
       FROM kategori WHERE id_kategori = ? LIMIT 1`,
      [result.insertId]
    );
    return created(res, rows[0], 'Kategori berhasil ditambahkan.');
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;
    const { nama_kategori, deskripsi = null } = req.body;

    const [existing] = await pool.query(
      'SELECT id_kategori FROM kategori WHERE id_kategori = ? LIMIT 1',
      [id]
    );
    if (!existing.length) throw new ApiError(404, 'Kategori tidak ditemukan.');

    const slug = await generateUniqueSlug(pool, 'kategori', nama_kategori, 'id_kategori', id);
    await pool.query(
      `UPDATE kategori SET nama_kategori = ?, slug = ?, deskripsi = ? WHERE id_kategori = ?`,
      [nama_kategori, slug, deskripsi, id]
    );

    const [rows] = await pool.query(
      `SELECT id_kategori, nama_kategori, slug, deskripsi, created_at, updated_at
       FROM kategori WHERE id_kategori = ? LIMIT 1`,
      [id]
    );
    return ok(res, rows[0], 'Kategori berhasil diperbarui.');
  } catch (err) {
    return next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;
    const [existing] = await pool.query(
      'SELECT id_kategori FROM kategori WHERE id_kategori = ? LIMIT 1',
      [id]
    );
    if (!existing.length) throw new ApiError(404, 'Kategori tidak ditemukan.');

    const [used] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM produk WHERE id_kategori = ?',
      [id]
    );
    if (used[0].cnt > 0) {
      throw new ApiError(
        409,
        `Kategori tidak dapat dihapus karena masih digunakan oleh ${used[0].cnt} produk.`
      );
    }

    await pool.query('DELETE FROM kategori WHERE id_kategori = ?', [id]);
    return ok(res, null, 'Kategori berhasil dihapus.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
