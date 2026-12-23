const { pool } = require('../config/db');
const { ok } = require('../utils/response');

async function listShippingMethods(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT id_metode_pengiriman, nama_metode, kode, tipe, estimasi, biaya_kirim, deskripsi, status
       FROM metode_pengiriman
       WHERE status = 'aktif'
       ORDER BY FIELD(tipe, 'ambil_toko', 'ekspedisi'), biaya_kirim ASC`
    );
    return ok(res, rows, 'Daftar metode pengiriman aktif.');
  } catch (err) {
    return next(err);
  }
}

module.exports = { listShippingMethods };
