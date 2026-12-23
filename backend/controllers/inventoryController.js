const { pool, withTransaction } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');

async function getInventorySummary(req, res, next) {
  try {
    const search = (req.query.search || '').trim();
    const filter = req.query.filter || ''; // 'aman' | 'menipis' | 'habis'
    const params = [];
    const conditions = [];

    if (search) {
      conditions.push('(p.nama_produk LIKE ? OR k.nama_kategori LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (filter === 'habis') {
      conditions.push('p.stok <= 0');
    } else if (filter === 'menipis') {
      conditions.push('p.stok > 0 AND p.stok <= ?');
      params.push(env.lowStockThreshold);
    } else if (filter === 'aman') {
      conditions.push('p.stok > ?');
      params.push(env.lowStockThreshold);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [items] = await pool.query(
      `SELECT p.id_produk, p.nama_produk, p.id_kategori, k.nama_kategori,
              p.harga, p.stok, p.status, p.gambar
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${where}
       ORDER BY p.stok ASC, p.nama_produk ASC`,
      params
    );

    const [statsRows] = await pool.query(
      `SELECT
         COUNT(*) AS total_produk,
         COALESCE(SUM(stok), 0) AS total_unit,
         SUM(CASE WHEN stok > ? THEN 1 ELSE 0 END) AS stok_aman,
         SUM(CASE WHEN stok > 0 AND stok <= ? THEN 1 ELSE 0 END) AS stok_menipis,
         SUM(CASE WHEN stok <= 0 THEN 1 ELSE 0 END) AS stok_habis
       FROM produk`,
      [env.lowStockThreshold, env.lowStockThreshold]
    );

    const formatted = items.map((row) => ({
      ...row,
      gambar_url: row.gambar ? `/uploads/products/${row.gambar}` : null,
      stok_status:
        row.stok <= 0 ? 'habis' : row.stok <= env.lowStockThreshold ? 'menipis' : 'aman',
    }));

    return ok(
      res,
      {
        stats: {
          ...statsRows[0],
          lowStockThreshold: env.lowStockThreshold,
        },
        items: formatted,
      },
      'Ringkasan stok barang.'
    );
  } catch (err) {
    return next(err);
  }
}

async function listMovements(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;

    const { id_produk, jenis, sumber, startDate, endDate } = req.query;
    const conditions = [];
    const params = [];

    if (id_produk) {
      conditions.push('m.id_produk = ?');
      params.push(Number(id_produk));
    }
    if (jenis && ['masuk', 'keluar', 'penyesuaian'].includes(jenis)) {
      conditions.push('m.jenis = ?');
      params.push(jenis);
    }
    if (sumber && ['manual', 'pos', 'online', 'pembatalan'].includes(sumber)) {
      conditions.push('m.sumber = ?');
      params.push(sumber);
    }
    if (startDate) {
      conditions.push('DATE(m.tanggal) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(m.tanggal) <= ?');
      params.push(endDate);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM mengelola m ${where}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT m.id_kelola, m.id_produk, p.nama_produk, m.id_akun,
              COALESCE(a.nama, 'Sistem') AS nama_petugas,
              m.jenis, m.sumber, m.jumlah, m.stok_setelah, m.keterangan, m.tanggal
       FROM mengelola m
       JOIN produk p ON p.id_produk = m.id_produk
       LEFT JOIN admin a ON a.id_akun = m.id_akun
       ${where}
       ORDER BY m.tanggal DESC, m.id_kelola DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return ok(res, rows, 'Riwayat pergerakan stok.', 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return next(err);
  }
}

async function adjustStock(req, res, next) {
  try {
    const { id_produk, jenis, jumlah, keterangan, tanggal } = req.body;

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        'SELECT id_produk, nama_produk, stok FROM produk WHERE id_produk = ? FOR UPDATE',
        [id_produk]
      );
      if (!rows.length) throw new ApiError(404, 'Produk tidak ditemukan.');

      const product = rows[0];
      let nextStok;
      let loggedQty = jumlah;

      if (jenis === 'masuk') {
        nextStok = product.stok + jumlah;
      } else if (jenis === 'keluar') {
        if (product.stok < jumlah) {
          throw new ApiError(
            400,
            `Stok tidak mencukupi. Stok saat ini: ${product.stok}, diminta keluar: ${jumlah}.`
          );
        }
        nextStok = product.stok - jumlah;
      } else {
        // penyesuaian: nilai `jumlah` diartikan sebagai stok akhir hasil opname
        nextStok = jumlah;
        loggedQty = Math.abs(nextStok - product.stok);
      }

      await conn.query('UPDATE produk SET stok = ? WHERE id_produk = ?', [nextStok, id_produk]);

      const txDate = tanggal ? new Date(tanggal) : new Date();
      const validDate = Number.isNaN(txDate.getTime()) ? new Date() : txDate;

      const [insertRes] = await conn.query(
        `INSERT INTO mengelola (id_akun, id_produk, jenis, sumber, jumlah, stok_setelah, keterangan, tanggal)
         VALUES (?, ?, ?, 'manual', ?, ?, ?, ?)`,
        [req.user.id_akun, id_produk, jenis, loggedQty, nextStok, keterangan, validDate]
      );

      return {
        id_kelola: insertRes.insertId,
        id_produk,
        nama_produk: product.nama_produk,
        stok_sebelum: product.stok,
        stok_setelah: nextStok,
        jenis,
        jumlah: loggedQty,
        keterangan,
        tanggal: validDate,
      };
    });

    return created(res, result, 'Penyesuaian stok berhasil disimpan.');
  } catch (err) {
    return next(err);
  }
}

module.exports = { getInventorySummary, listMovements, adjustStock };
