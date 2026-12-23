const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');

async function buildCartResponse(customerId) {
  const [rows] = await pool.query(
    `SELECT c.id_keranjang, c.id_produk, c.jumlah, c.updated_at,
            p.nama_produk, p.slug, p.harga, p.stok, p.gambar, p.status,
            k.nama_kategori
     FROM keranjang c
     JOIN produk p ON p.id_produk = c.id_produk
     JOIN kategori k ON k.id_kategori = p.id_kategori
     WHERE c.id_pelanggan = ?
     ORDER BY c.updated_at DESC, c.id_keranjang DESC`,
    [customerId]
  );

  let total = 0;
  let total_item = 0;
  const items = rows.map((row) => {
    const subtotal = Number(row.harga) * Number(row.jumlah);
    total += subtotal;
    total_item += Number(row.jumlah);
    return {
      ...row,
      gambar_url: row.gambar ? `/uploads/products/${row.gambar}` : null,
      subtotal,
      tersedia: row.status === 'aktif' && row.stok >= row.jumlah,
    };
  });

  return { items, total_item, total };
}

async function getCart(req, res, next) {
  try {
    const data = await buildCartResponse(req.user.id_pelanggan);
    return ok(res, data, 'Data keranjang belanja.');
  } catch (err) {
    return next(err);
  }
}

async function addToCart(req, res, next) {
  try {
    const customerId = req.user.id_pelanggan;
    const { id_produk, jumlah } = req.body;

    const [prodRows] = await pool.query(
      'SELECT id_produk, nama_produk, stok, status FROM produk WHERE id_produk = ? LIMIT 1',
      [id_produk]
    );
    if (!prodRows.length || prodRows[0].status !== 'aktif') {
      throw new ApiError(404, 'Produk tidak ditemukan atau sedang nonaktif.');
    }

    const product = prodRows[0];
    const [existing] = await pool.query(
      'SELECT id_keranjang, jumlah FROM keranjang WHERE id_pelanggan = ? AND id_produk = ? LIMIT 1',
      [customerId, id_produk]
    );

    const nextQty = existing.length ? existing[0].jumlah + jumlah : jumlah;
    if (nextQty > product.stok) {
      throw new ApiError(
        400,
        `Stok "${product.nama_produk}" tidak mencukupi. Stok tersedia: ${product.stok}.`
      );
    }

    if (existing.length) {
      await pool.query(
        'UPDATE keranjang SET jumlah = ? WHERE id_keranjang = ?',
        [nextQty, existing[0].id_keranjang]
      );
    } else {
      await pool.query(
        'INSERT INTO keranjang (id_pelanggan, id_produk, jumlah) VALUES (?, ?, ?)',
        [customerId, id_produk, nextQty]
      );
    }

    const data = await buildCartResponse(customerId);
    return created(res, data, 'Produk ditambahkan ke keranjang.');
  } catch (err) {
    return next(err);
  }
}

async function updateCartItem(req, res, next) {
  try {
    const customerId = req.user.id_pelanggan;
    const idKeranjang = Number(req.params.id);
    const { jumlah } = req.body;

    const [rows] = await pool.query(
      `SELECT c.id_keranjang, p.nama_produk, p.stok, p.status
       FROM keranjang c
       JOIN produk p ON p.id_produk = c.id_produk
       WHERE c.id_keranjang = ? AND c.id_pelanggan = ?
       LIMIT 1`,
      [idKeranjang, customerId]
    );
    if (!rows.length) {
      throw new ApiError(404, 'Item keranjang tidak ditemukan.');
    }
    if (rows[0].status !== 'aktif') {
      throw new ApiError(400, `Produk "${rows[0].nama_produk}" sedang nonaktif.`);
    }
    if (jumlah > rows[0].stok) {
      throw new ApiError(
        400,
        `Stok "${rows[0].nama_produk}" tidak mencukupi. Maksimal: ${rows[0].stok}.`
      );
    }

    await pool.query('UPDATE keranjang SET jumlah = ? WHERE id_keranjang = ?', [
      jumlah,
      idKeranjang,
    ]);

    const data = await buildCartResponse(customerId);
    return ok(res, data, 'Jumlah produk di keranjang diperbarui.');
  } catch (err) {
    return next(err);
  }
}

async function removeCartItem(req, res, next) {
  try {
    const customerId = req.user.id_pelanggan;
    const idKeranjang = Number(req.params.id);

    const [result] = await pool.query(
      'DELETE FROM keranjang WHERE id_keranjang = ? AND id_pelanggan = ?',
      [idKeranjang, customerId]
    );
    if (result.affectedRows === 0) {
      throw new ApiError(404, 'Item keranjang tidak ditemukan.');
    }

    const data = await buildCartResponse(customerId);
    return ok(res, data, 'Produk dihapus dari keranjang.');
  } catch (err) {
    return next(err);
  }
}

async function clearCart(req, res, next) {
  try {
    await pool.query('DELETE FROM keranjang WHERE id_pelanggan = ?', [req.user.id_pelanggan]);
    return ok(res, { items: [], total_item: 0, total: 0 }, 'Keranjang dikosongkan.');
  } catch (err) {
    return next(err);
  }
}

module.exports = { getCart, addToCart, updateCartItem, removeCartItem, clearCart };
