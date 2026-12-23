const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');
const { streamThermalReceiptPdf } = require('../services/pdfService');

function generateTxNumber() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TRX-${ymd}-${rand}`;
}

async function fetchFullTransaction(connOrPool, txId) {
  const [rows] = await connOrPool.query(
    `SELECT t.id_transaksi, t.nomor_transaksi, t.id_akun, t.id_pelanggan,
            t.tgl_transaksi, t.total, t.jumlah_bayar, t.metode_bayar, t.catatan,
            (t.jumlah_bayar - t.total) AS kembalian,
            a.nama AS nama_kasir,
            p.nama AS nama_pelanggan
     FROM transaksi_kasir t
     JOIN admin a ON a.id_akun = t.id_akun
     LEFT JOIN pelanggan p ON p.id_pelanggan = t.id_pelanggan
     WHERE t.id_transaksi = ?
     LIMIT 1`,
    [txId]
  );
  if (!rows.length) return null;

  const [items] = await connOrPool.query(
    `SELECT d.id_detail_transaksi, d.id_produk, pr.nama_produk, d.jumlah, d.harga_satuan,
            (d.jumlah * d.harga_satuan) AS subtotal
     FROM detail_transaksi_kasir d
     JOIN produk pr ON pr.id_produk = d.id_produk
     WHERE d.id_transaksi = ?
     ORDER BY d.id_detail_transaksi ASC`,
    [txId]
  );

  return {
    ...rows[0],
    kembalian: Math.max(0, Number(rows[0].kembalian || 0)),
    items,
  };
}

async function createTransaction(req, res, next) {
  try {
    const { items, metode_bayar, jumlah_bayar, id_pelanggan = null, catatan = null } = req.body;

    // Gabungkan duplikat id_produk bila ada
    const mergedMap = new Map();
    for (const it of items) {
      const prev = mergedMap.get(it.id_produk) || 0;
      mergedMap.set(it.id_produk, prev + Number(it.jumlah));
    }

    const tx = await withTransaction(async (conn) => {
      let total = 0;
      const lockedItems = [];

      for (const [idProduk, qty] of mergedMap.entries()) {
        const [prodRows] = await conn.query(
          `SELECT id_produk, nama_produk, harga, stok, status
           FROM produk WHERE id_produk = ? FOR UPDATE`,
          [idProduk]
        );
        if (!prodRows.length || prodRows[0].status !== 'aktif') {
          throw new ApiError(400, 'Salah satu produk tidak ditemukan atau berstatus nonaktif.');
        }
        const prod = prodRows[0];
        if (prod.stok < qty) {
          throw new ApiError(
            400,
            `Stok "${prod.nama_produk}" tidak mencukupi. Tersedia: ${prod.stok}, diminta: ${qty}.`
          );
        }
        const harga = Number(prod.harga);
        total += harga * qty;
        lockedItems.push({
          id_produk: prod.id_produk,
          nama_produk: prod.nama_produk,
          harga_satuan: harga,
          jumlah: qty,
          stok_sebelum: Number(prod.stok),
        });
      }

      const paidAmount = metode_bayar === 'transfer' && jumlah_bayar === 0 ? total : Number(jumlah_bayar);
      if (metode_bayar === 'tunai' && paidAmount < total) {
        throw new ApiError(
          400,
          `Nominal pembayaran tunai (${paidAmount}) kurang dari total belanja (${total}).`
        );
      }
      if (metode_bayar === 'transfer' && paidAmount < total) {
        throw new ApiError(
          400,
          `Nominal pembayaran transfer (${paidAmount}) kurang dari total belanja (${total}).`
        );
      }

      let nomorTransaksi = generateTxNumber();
      for (let i = 0; i < 5; i += 1) {
        const [dup] = await conn.query(
          'SELECT 1 FROM transaksi_kasir WHERE nomor_transaksi = ? LIMIT 1',
          [nomorTransaksi]
        );
        if (!dup.length) break;
        nomorTransaksi = generateTxNumber();
      }

      const [txRes] = await conn.query(
        `INSERT INTO transaksi_kasir (
          nomor_transaksi, id_akun, id_pelanggan, total, jumlah_bayar, metode_bayar, catatan
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [nomorTransaksi, req.user.id_akun, id_pelanggan, total, paidAmount, metode_bayar, catatan]
      );
      const txId = txRes.insertId;

      for (const it of lockedItems) {
        await conn.query(
          `INSERT INTO detail_transaksi_kasir (id_transaksi, id_produk, jumlah, harga_satuan)
           VALUES (?, ?, ?, ?)`,
          [txId, it.id_produk, it.jumlah, it.harga_satuan]
        );

        const nextStok = it.stok_sebelum - it.jumlah;
        await conn.query('UPDATE produk SET stok = ? WHERE id_produk = ?', [
          nextStok,
          it.id_produk,
        ]);

        await conn.query(
          `INSERT INTO mengelola (id_akun, id_produk, jenis, sumber, jumlah, stok_setelah, keterangan)
           VALUES (?, ?, 'keluar', 'pos', ?, ?, ?)`,
          [
            req.user.id_akun,
            it.id_produk,
            it.jumlah,
            nextStok,
            `Transaksi POS ${nomorTransaksi}`,
          ]
        );
      }

      return fetchFullTransaction(conn, txId);
    });

    return created(res, tx, 'Transaksi POS berhasil disimpan.');
  } catch (err) {
    return next(err);
  }
}

async function listTransactions(req, res, next) {
  try {
    const { search, startDate, endDate, metode_bayar } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(t.nomor_transaksi LIKE ? OR a.nama LIKE ?)');
      params.push(q, q);
    }
    if (startDate) {
      conditions.push('DATE(t.tgl_transaksi) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(t.tgl_transaksi) <= ?');
      params.push(endDate);
    }
    if (metode_bayar && ['tunai', 'transfer'].includes(metode_bayar)) {
      conditions.push('t.metode_bayar = ?');
      params.push(metode_bayar);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT t.id_transaksi, t.nomor_transaksi, t.tgl_transaksi, t.total, t.jumlah_bayar,
              GREATEST(t.jumlah_bayar - t.total, 0) AS kembalian,
              t.metode_bayar, a.nama AS nama_kasir,
              (SELECT COUNT(*) FROM detail_transaksi_kasir d WHERE d.id_transaksi = t.id_transaksi) AS jumlah_item
       FROM transaksi_kasir t
       JOIN admin a ON a.id_akun = t.id_akun
       ${where}
       ORDER BY t.tgl_transaksi DESC, t.id_transaksi DESC
       LIMIT 100`,
      params
    );

    return ok(res, rows, 'Riwayat transaksi kasir.');
  } catch (err) {
    return next(err);
  }
}

async function getTransactionDetail(req, res, next) {
  try {
    const tx = await fetchFullTransaction(pool, Number(req.params.id));
    if (!tx) throw new ApiError(404, 'Transaksi kasir tidak ditemukan.');
    return ok(res, tx, 'Detail transaksi kasir.');
  } catch (err) {
    return next(err);
  }
}

async function printReceipt(req, res, next) {
  try {
    const tx = await fetchFullTransaction(pool, Number(req.params.id));
    if (!tx) throw new ApiError(404, 'Transaksi kasir tidak ditemukan.');
    const download = req.query.download === 'true';
    return streamThermalReceiptPdf(res, tx, { download });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTransaction,
  listTransactions,
  getTransactionDetail,
  printReceipt,
};
