const fs = require('fs');
const path = require('path');
const { pool, withTransaction } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');
const { generateUniqueSlug } = require('../utils/slug');

const PRODUCTS_UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads', 'products');

function attachStockStatus(row) {
  let stok_status = 'aman';
  if (row.stok <= 0) stok_status = 'habis';
  else if (row.stok <= env.lowStockThreshold) stok_status = 'menipis';

  return {
    ...row,
    gambar_url: row.gambar ? `/uploads/products/${row.gambar}` : null,
    stok_status,
  };
}

function removeUploadedFile(filename) {
  if (!filename) return;
  const fullPath = path.join(PRODUCTS_UPLOAD_DIR, path.basename(filename));
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

async function listProducts(req, res, next) {
  try {
    const isAdmin = req.user && req.user.actorType === 'admin';
    const includeInactive = isAdmin && req.query.includeInactive === 'true';
    const search = (req.query.search || '').trim();
    const category = req.query.category || req.query.id_kategori || '';
    const statusFilter = req.query.status || '';
    const lowStockOnly = req.query.lowStock === 'true';
    const sort = req.query.sort || 'terbaru';

    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 12)));
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push("p.status = 'aktif'");
    } else if (statusFilter === 'aktif' || statusFilter === 'nonaktif') {
      conditions.push('p.status = ?');
      params.push(statusFilter);
    }

    if (search) {
      conditions.push('(p.nama_produk LIKE ? OR p.deskripsi LIKE ? OR k.nama_kategori LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      if (/^\d+$/.test(String(category))) {
        conditions.push('p.id_kategori = ?');
        params.push(Number(category));
      } else {
        conditions.push('k.slug = ?');
        params.push(String(category));
      }
    }

    if (lowStockOnly) {
      conditions.push('p.stok <= ?');
      params.push(env.lowStockThreshold);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'p.created_at DESC';
    if (sort === 'termurah') orderBy = 'p.harga ASC';
    else if (sort === 'termahal') orderBy = 'p.harga DESC';
    else if (sort === 'nama_asc') orderBy = 'p.nama_produk ASC';
    else if (sort === 'nama_desc') orderBy = 'p.nama_produk DESC';
    else if (sort === 'stok_terendah') orderBy = 'p.stok ASC';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${where}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.id_produk, p.id_kategori, k.nama_kategori, k.slug AS kategori_slug,
              p.nama_produk, p.slug, p.deskripsi, p.harga, p.stok, p.gambar,
              p.status, p.created_at, p.updated_at
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return ok(
      res,
      rows.map(attachStockStatus),
      'Daftar produk.',
      200,
      {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        lowStockThreshold: env.lowStockThreshold,
      }
    );
  } catch (err) {
    return next(err);
  }
}

async function getProduct(req, res, next) {
  try {
    const idOrSlug = req.params.idOrSlug;
    const isAdmin = req.user && req.user.actorType === 'admin';
    const isId = /^\d+$/.test(String(idOrSlug));

    const [rows] = await pool.query(
      `SELECT p.id_produk, p.id_kategori, k.nama_kategori, k.slug AS kategori_slug,
              p.nama_produk, p.slug, p.deskripsi, p.harga, p.stok, p.gambar,
              p.status, p.created_at, p.updated_at
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       WHERE ${isId ? 'p.id_produk = ?' : 'p.slug = ?'}
       LIMIT 1`,
      [isId ? Number(idOrSlug) : idOrSlug]
    );

    if (!rows.length || (!isAdmin && rows[0].status !== 'aktif')) {
      throw new ApiError(404, 'Produk tidak ditemukan.');
    }

    return ok(res, attachStockStatus(rows[0]), 'Detail produk.');
  } catch (err) {
    return next(err);
  }
}

async function createProduct(req, res, next) {
  const uploadedFile = req.file ? req.file.filename : null;
  try {
    const { id_kategori, nama_produk, deskripsi = null, harga, stok = 0, status = 'aktif' } = req.body;

    const product = await withTransaction(async (conn) => {
      const [cat] = await conn.query(
        'SELECT id_kategori FROM kategori WHERE id_kategori = ? LIMIT 1',
        [id_kategori]
      );
      if (!cat.length) throw new ApiError(400, 'Kategori tidak ditemukan.');

      const slug = await generateUniqueSlug(conn, 'produk', nama_produk);
      const [result] = await conn.query(
        `INSERT INTO produk (id_kategori, nama_produk, slug, deskripsi, harga, stok, gambar, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id_kategori, nama_produk, slug, deskripsi, harga, stok, uploadedFile, status]
      );

      if (stok > 0) {
        await conn.query(
          `INSERT INTO mengelola (id_akun, id_produk, jenis, sumber, jumlah, stok_setelah, keterangan)
           VALUES (?, ?, 'masuk', 'manual', ?, ?, 'Stok awal saat menambahkan produk baru')`,
          [req.user.id_akun, result.insertId, stok, stok]
        );
      }

      const [rows] = await conn.query(
        `SELECT p.id_produk, p.id_kategori, k.nama_kategori, p.nama_produk, p.slug,
                p.deskripsi, p.harga, p.stok, p.gambar, p.status, p.created_at, p.updated_at
         FROM produk p
         JOIN kategori k ON k.id_kategori = p.id_kategori
         WHERE p.id_produk = ? LIMIT 1`,
        [result.insertId]
      );
      return rows[0];
    });

    return created(res, attachStockStatus(product), 'Produk berhasil ditambahkan.');
  } catch (err) {
    if (uploadedFile) removeUploadedFile(uploadedFile);
    return next(err);
  }
}

async function updateProduct(req, res, next) {
  const uploadedFile = req.file ? req.file.filename : null;
  try {
    const id = Number(req.params.id);
    const { id_kategori, nama_produk, deskripsi = null, harga, stok, status = 'aktif' } = req.body;
    let oldImage = null;

    const updated = await withTransaction(async (conn) => {
      const [existingRows] = await conn.query(
        'SELECT * FROM produk WHERE id_produk = ? FOR UPDATE',
        [id]
      );
      if (!existingRows.length) throw new ApiError(404, 'Produk tidak ditemukan.');
      const current = existingRows[0];
      oldImage = current.gambar;

      const [cat] = await conn.query(
        'SELECT id_kategori FROM kategori WHERE id_kategori = ? LIMIT 1',
        [id_kategori]
      );
      if (!cat.length) throw new ApiError(400, 'Kategori tidak ditemukan.');

      const slug = await generateUniqueSlug(conn, 'produk', nama_produk, 'id_produk', id);
      const nextImage = uploadedFile || current.gambar;
      const nextStok = typeof stok === 'number' ? stok : current.stok;

      await conn.query(
        `UPDATE produk
         SET id_kategori = ?, nama_produk = ?, slug = ?, deskripsi = ?, harga = ?,
             stok = ?, gambar = ?, status = ?
         WHERE id_produk = ?`,
        [id_kategori, nama_produk, slug, deskripsi, harga, nextStok, nextImage, status, id]
      );

      // Jika stok diubah langsung lewat edit produk, catat ke riwayat mengelola
      if (nextStok !== current.stok) {
        const diff = nextStok - current.stok;
        await conn.query(
          `INSERT INTO mengelola (id_akun, id_produk, jenis, sumber, jumlah, stok_setelah, keterangan)
           VALUES (?, ?, 'penyesuaian', 'manual', ?, ?, ?)`,
          [
            req.user.id_akun,
            id,
            Math.abs(diff),
            nextStok,
            `Penyesuaian stok melalui edit produk (${current.stok} -> ${nextStok})`,
          ]
        );
      }

      const [rows] = await conn.query(
        `SELECT p.id_produk, p.id_kategori, k.nama_kategori, p.nama_produk, p.slug,
                p.deskripsi, p.harga, p.stok, p.gambar, p.status, p.created_at, p.updated_at
         FROM produk p
         JOIN kategori k ON k.id_kategori = p.id_kategori
         WHERE p.id_produk = ? LIMIT 1`,
        [id]
      );
      return rows[0];
    });

    if (uploadedFile && oldImage && oldImage !== uploadedFile) {
      removeUploadedFile(oldImage);
    }

    return ok(res, attachStockStatus(updated), 'Produk berhasil diperbarui.');
  } catch (err) {
    if (uploadedFile) removeUploadedFile(uploadedFile);
    return next(err);
  }
}

async function updateProductStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const [result] = await pool.query(
      'UPDATE produk SET status = ? WHERE id_produk = ?',
      [status, id]
    );
    if (result.affectedRows === 0) throw new ApiError(404, 'Produk tidak ditemukan.');
    return ok(res, { id_produk: id, status }, `Status produk diubah menjadi ${status}.`);
  } catch (err) {
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.query(
      'SELECT id_produk, gambar FROM produk WHERE id_produk = ? LIMIT 1',
      [id]
    );
    if (!rows.length) throw new ApiError(404, 'Produk tidak ditemukan.');

    await pool.query('DELETE FROM produk WHERE id_produk = ?', [id]);
    removeUploadedFile(rows[0].gambar);
    return ok(res, null, 'Produk berhasil dihapus.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
};
