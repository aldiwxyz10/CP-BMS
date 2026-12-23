const fs = require('fs');
const path = require('path');
const { pool, withTransaction } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');

const PAYMENTS_UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads', 'payments');

function removeProofFile(filename) {
  if (!filename) return;
  const fullPath = path.join(PAYMENTS_UPLOAD_DIR, path.basename(filename));
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

function getBankInfo(_req, res) {
  return ok(
    res,
    {
      store_name: env.store.name,
      bank_name: env.store.bankName,
      account_number: env.store.bankAccountNumber,
      account_holder: env.store.bankAccountHolder,
    },
    'Informasi rekening transfer toko.'
  );
}

async function submitPaymentProof(req, res, next) {
  const filename = req.file ? req.file.filename : null;
  try {
    if (!filename) {
      throw new ApiError(400, 'Bukti transfer wajib diunggah (JPG/PNG).');
    }

    const orderId = Number(req.params.idPesanan);
    const customerId = req.user.id_pelanggan;
    const { nama_bank, nama_pengirim, jumlah_bayar } = req.body;

    const payment = await withTransaction(async (conn) => {
      const [orderRows] = await conn.query(
        'SELECT * FROM pesanan WHERE id_pesanan = ? AND id_pelanggan = ? FOR UPDATE',
        [orderId, customerId]
      );
      if (!orderRows.length) {
        throw new ApiError(404, 'Pesanan tidak ditemukan.');
      }
      const order = orderRows[0];
      if (order.status_pesanan === 'dibatalkan' || order.status_pesanan === 'selesai') {
        throw new ApiError(400, 'Pesanan ini tidak dapat menerima pembayaran baru.');
      }

      const [validRows] = await conn.query(
        "SELECT id_pembayaran FROM pembayaran WHERE id_pesanan = ? AND status_bayar = 'valid' LIMIT 1",
        [orderId]
      );
      if (validRows.length) {
        throw new ApiError(400, 'Pembayaran untuk pesanan ini sudah terverifikasi.');
      }

      const [result] = await conn.query(
        `INSERT INTO pembayaran (
          id_pesanan, metode, nama_bank, nama_pengirim, jumlah_bayar, bukti_bayar, status_bayar
        ) VALUES (?, 'transfer_manual', ?, ?, ?, ?, 'menunggu')`,
        [orderId, nama_bank, nama_pengirim, jumlah_bayar, filename]
      );

      const [rows] = await conn.query(
        'SELECT * FROM pembayaran WHERE id_pembayaran = ? LIMIT 1',
        [result.insertId]
      );
      return rows[0];
    });

    return created(
      res,
      { ...payment, bukti_url: `/api/payments/${payment.id_pembayaran}/proof` },
      'Bukti pembayaran berhasil diunggah. Status menunggu konfirmasi admin.'
    );
  } catch (err) {
    if (filename) removeProofFile(filename);
    return next(err);
  }
}

async function listPayments(req, res, next) {
  try {
    const statusFilter = req.query.status_bayar || '';
    const conditions = [];
    const params = [];

    if (statusFilter && ['menunggu', 'valid', 'ditolak'].includes(statusFilter)) {
      conditions.push('pb.status_bayar = ?');
      params.push(statusFilter);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT pb.*, o.kode_pesanan, o.total AS total_pesanan, o.status_pesanan,
              p.nama AS nama_pelanggan, a.nama AS nama_verifikator
       FROM pembayaran pb
       JOIN pesanan o ON o.id_pesanan = pb.id_pesanan
       JOIN pelanggan p ON p.id_pelanggan = o.id_pelanggan
       LEFT JOIN admin a ON a.id_akun = pb.id_akun_verifikasi
       ${where}
       ORDER BY FIELD(pb.status_bayar, 'menunggu', 'valid', 'ditolak'), pb.tgl_bayar DESC`,
      params
    );

    const formatted = rows.map((row) => ({
      ...row,
      bukti_url: `/api/payments/${row.id_pembayaran}/proof`,
    }));

    return ok(res, formatted, 'Daftar pembayaran masuk.');
  } catch (err) {
    return next(err);
  }
}

async function verifyPayment(req, res, next) {
  try {
    const paymentId = Number(req.params.id);
    const { status_bayar, alasan_tolak = null } = req.body;

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT pb.*, o.status_pesanan
         FROM pembayaran pb
         JOIN pesanan o ON o.id_pesanan = pb.id_pesanan
         WHERE pb.id_pembayaran = ? FOR UPDATE`,
        [paymentId]
      );
      if (!rows.length) throw new ApiError(404, 'Data pembayaran tidak ditemukan.');
      const pb = rows[0];

      if (pb.status_pesanan === 'dibatalkan') {
        throw new ApiError(400, 'Pesanan sudah dibatalkan sehingga pembayaran tidak dapat diverifikasi.');
      }

      await conn.query(
        `UPDATE pembayaran
         SET status_bayar = ?, alasan_tolak = ?, id_akun_verifikasi = ?, tgl_verifikasi = NOW()
         WHERE id_pembayaran = ?`,
        [status_bayar, status_bayar === 'ditolak' ? alasan_tolak : null, req.user.id_akun, paymentId]
      );

      // Bila disetujui valid, otomatis ubah status pesanan dari 'menunggu' menjadi 'diproses'
      if (status_bayar === 'valid' && pb.status_pesanan === 'menunggu') {
        await conn.query("UPDATE pesanan SET status_pesanan = 'diproses' WHERE id_pesanan = ?", [
          pb.id_pesanan,
        ]);
      }

      const [updated] = await conn.query(
        'SELECT * FROM pembayaran WHERE id_pembayaran = ? LIMIT 1',
        [paymentId]
      );
      return updated[0];
    });

    return ok(
      res,
      { ...result, bukti_url: `/api/payments/${result.id_pembayaran}/proof` },
      status_bayar === 'valid'
        ? 'Pembayaran disetujui. Status pesanan diperbarui menjadi Diproses.'
        : 'Pembayaran ditolak.'
    );
  } catch (err) {
    return next(err);
  }
}

async function streamProofImage(req, res, next) {
  try {
    const paymentId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT pb.bukti_bayar, o.id_pelanggan
       FROM pembayaran pb
       JOIN pesanan o ON o.id_pesanan = pb.id_pesanan
       WHERE pb.id_pembayaran = ?
       LIMIT 1`,
      [paymentId]
    );
    if (!rows.length) throw new ApiError(404, 'Bukti pembayaran tidak ditemukan.');

    if (req.user.actorType === 'pelanggan' && rows[0].id_pelanggan !== req.user.id_pelanggan) {
      throw new ApiError(403, 'Anda tidak memiliki akses ke bukti pembayaran ini.');
    }

    const filePath = path.join(PAYMENTS_UPLOAD_DIR, path.basename(rows[0].bukti_bayar));
    if (!fs.existsSync(filePath)) {
      throw new ApiError(404, 'File bukti pembayaran tidak ditemukan di server.');
    }

    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getBankInfo,
  submitPaymentProof,
  listPayments,
  verifyPayment,
  streamProofImage,
};
