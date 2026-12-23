const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');
const { streamShippingLabelPdf } = require('../services/pdfService');

function generateOrderCode() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${ymd}-${rand}`;
}

/**
 * Label status gabungan yang mudah dipahami pengguna:
 * - Menurunkan "Menunggu Pembayaran" / "Menunggu Konfirmasi" dari status_bayar terbaru
 */
function deriveDisplayStatus(statusPesanan, latestPaymentStatus) {
  if (statusPesanan === 'dibatalkan') return 'Dibatalkan';
  if (statusPesanan === 'selesai') return 'Selesai';
  if (statusPesanan === 'dikirim') return 'Dikirim';
  if (statusPesanan === 'diproses') return 'Diproses';

  if (!latestPaymentStatus) return 'Menunggu Pembayaran';
  if (latestPaymentStatus === 'menunggu') return 'Menunggu Konfirmasi';
  if (latestPaymentStatus === 'ditolak') return 'Pembayaran Ditolak';
  return 'Menunggu';
}

async function fetchFullOrder(connOrPool, orderId) {
  const [orderRows] = await connOrPool.query(
    `SELECT o.*, p.nama AS nama_pelanggan, p.email AS email_pelanggan,
            mp.nama_metode, mp.kode AS kode_metode, mp.tipe AS tipe_pengiriman, mp.estimasi
     FROM pesanan o
     JOIN pelanggan p ON p.id_pelanggan = o.id_pelanggan
     JOIN metode_pengiriman mp ON mp.id_metode_pengiriman = o.id_metode_pengiriman
     WHERE o.id_pesanan = ?
     LIMIT 1`,
    [orderId]
  );
  if (!orderRows.length) return null;
  const order = orderRows[0];

  const [items] = await connOrPool.query(
    `SELECT dp.id_detail, dp.id_produk, pr.nama_produk, pr.slug, pr.gambar,
            dp.jumlah, dp.harga_satuan, (dp.jumlah * dp.harga_satuan) AS subtotal
     FROM detail_pesanan dp
     JOIN produk pr ON pr.id_produk = dp.id_produk
     WHERE dp.id_pesanan = ?
     ORDER BY dp.id_detail ASC`,
    [orderId]
  );

  const [payments] = await connOrPool.query(
    `SELECT pb.id_pembayaran, pb.id_pesanan, pb.metode, pb.nama_bank, pb.nama_pengirim,
            pb.jumlah_bayar, pb.bukti_bayar, pb.status_bayar, pb.alasan_tolak,
            pb.tgl_bayar, pb.tgl_verifikasi, a.nama AS nama_verifikator
     FROM pembayaran pb
     LEFT JOIN admin a ON a.id_akun = pb.id_akun_verifikasi
     WHERE pb.id_pesanan = ?
     ORDER BY pb.tgl_bayar DESC, pb.id_pembayaran DESC`,
    [orderId]
  );

  const [shipments] = await connOrPool.query(
    `SELECT * FROM pengiriman WHERE id_pesanan = ? ORDER BY id_pengiriman DESC LIMIT 1`,
    [orderId]
  );

  const latestPayment = payments[0] || null;

  return {
    ...order,
    status_pembayaran: latestPayment ? latestPayment.status_bayar : null,
    label_status: deriveDisplayStatus(order.status_pesanan, latestPayment?.status_bayar),
    items: items.map((it) => ({
      ...it,
      gambar_url: it.gambar ? `/uploads/products/${it.gambar}` : null,
    })),
    payments: payments.map((pb) => ({
      ...pb,
      bukti_url: `/api/payments/${pb.id_pembayaran}/proof`,
    })),
    pengiriman: shipments[0] || null,
  };
}

async function createOrder(req, res, next) {
  try {
    const customerId = req.user.id_pelanggan;
    const {
      nama_penerima,
      hp_penerima,
      email_penerima,
      alamat_kirim,
      kodepos_penerima,
      id_metode_pengiriman,
      catatan = null,
      from_cart = true,
      direct_item = null,
    } = req.body;

    const order = await withTransaction(async (conn) => {
      // 1. Validasi metode pengiriman
      const [methodRows] = await conn.query(
        `SELECT * FROM metode_pengiriman WHERE id_metode_pengiriman = ? AND status = 'aktif' LIMIT 1`,
        [id_metode_pengiriman]
      );
      if (!methodRows.length) {
        throw new ApiError(400, 'Metode pengiriman tidak ditemukan atau sedang nonaktif.');
      }
      const method = methodRows[0];

      // 2. Kumpulkan item pesanan (dari keranjang atau beli sekarang)
      let requestedItems = [];
      if (direct_item && direct_item.id_produk) {
        requestedItems = [{ id_produk: direct_item.id_produk, jumlah: direct_item.jumlah }];
      } else {
        const [cartRows] = await conn.query(
          `SELECT id_produk, jumlah FROM keranjang WHERE id_pelanggan = ?`,
          [customerId]
        );
        if (!cartRows.length) {
          throw new ApiError(400, 'Keranjang belanja masih kosong.');
        }
        requestedItems = cartRows;
      }

      // 3. Lock produk & validasi stok secara atomik
      let totalProduk = 0;
      const lockedItems = [];
      for (const item of requestedItems) {
        const [prodRows] = await conn.query(
          `SELECT id_produk, nama_produk, harga, stok, status
           FROM produk WHERE id_produk = ? FOR UPDATE`,
          [item.id_produk]
        );
        if (!prodRows.length || prodRows[0].status !== 'aktif') {
          throw new ApiError(400, 'Salah satu produk sudah tidak tersedia atau nonaktif.');
        }
        const prod = prodRows[0];
        if (prod.stok < item.jumlah) {
          throw new ApiError(
            400,
            `Stok "${prod.nama_produk}" tidak mencukupi. Tersedia: ${prod.stok}, diminta: ${item.jumlah}.`
          );
        }
        const hargaSatuan = Number(prod.harga);
        totalProduk += hargaSatuan * Number(item.jumlah);
        lockedItems.push({
          id_produk: prod.id_produk,
          nama_produk: prod.nama_produk,
          harga_satuan: hargaSatuan,
          jumlah: Number(item.jumlah),
          stok_sebelum: Number(prod.stok),
        });
      }

      const biayaKirim = Number(method.biaya_kirim);
      const total = totalProduk + biayaKirim;

      // 4. Pastikan kode_pesanan unik
      let kodePesanan = generateOrderCode();
      for (let i = 0; i < 5; i += 1) {
        const [dup] = await conn.query(
          'SELECT 1 FROM pesanan WHERE kode_pesanan = ? LIMIT 1',
          [kodePesanan]
        );
        if (!dup.length) break;
        kodePesanan = generateOrderCode();
      }

      // 5. Simpan header pesanan
      const [orderRes] = await conn.query(
        `INSERT INTO pesanan (
          kode_pesanan, id_pelanggan, id_metode_pengiriman,
          nama_penerima, hp_penerima, email_penerima, alamat_kirim, kodepos_penerima,
          biaya_kirim, total_produk, total, catatan, status_pesanan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'menunggu')`,
        [
          kodePesanan,
          customerId,
          id_metode_pengiriman,
          nama_penerima,
          hp_penerima,
          email_penerima,
          alamat_kirim,
          kodepos_penerima,
          biayaKirim,
          totalProduk,
          total,
          catatan,
        ]
      );
      const orderId = orderRes.insertId;

      // 6. Simpan detail pesanan, kurangi stok SEKALI, dan catat ke riwayat mengelola
      for (const it of lockedItems) {
        await conn.query(
          `INSERT INTO detail_pesanan (id_pesanan, id_produk, jumlah, harga_satuan)
           VALUES (?, ?, ?, ?)`,
          [orderId, it.id_produk, it.jumlah, it.harga_satuan]
        );

        const nextStok = it.stok_sebelum - it.jumlah;
        await conn.query('UPDATE produk SET stok = ? WHERE id_produk = ?', [
          nextStok,
          it.id_produk,
        ]);

        await conn.query(
          `INSERT INTO mengelola (id_akun, id_produk, jenis, sumber, jumlah, stok_setelah, keterangan)
           VALUES (NULL, ?, 'keluar', 'online', ?, ?, ?)`,
          [it.id_produk, it.jumlah, nextStok, `Pesanan online ${kodePesanan}`]
        );
      }

      // 7. Buat record pengiriman awal
      await conn.query(
        `INSERT INTO pengiriman (id_pesanan, ekspedisi, no_resi, biaya_kirim, status_kirim)
         VALUES (?, ?, NULL, ?, 'diproses')`,
        [orderId, method.nama_metode, biayaKirim]
      );

      // 8. Kosongkan keranjang jika checkout berasal dari keranjang
      if (!direct_item && from_cart) {
        await conn.query('DELETE FROM keranjang WHERE id_pelanggan = ?', [customerId]);
      }

      return fetchFullOrder(conn, orderId);
    });

    return created(res, order, 'Pesanan berhasil dibuat. Silakan lanjutkan pembayaran transfer.');
  } catch (err) {
    return next(err);
  }
}

async function listMyOrders(req, res, next) {
  try {
    const customerId = req.user.id_pelanggan;
    const tab = req.query.tab || 'semua'; // 'berlangsung' | 'riwayat' | 'semua'

    let statusCondition = '';
    if (tab === 'berlangsung') {
      statusCondition = "AND o.status_pesanan IN ('menunggu', 'diproses', 'dikirim')";
    } else if (tab === 'riwayat') {
      statusCondition = "AND o.status_pesanan IN ('selesai', 'dibatalkan')";
    }

    const [rows] = await pool.query(
      `SELECT o.id_pesanan, o.kode_pesanan, o.tgl_pesanan, o.total_produk, o.biaya_kirim, o.total,
              o.status_pesanan, mp.nama_metode,
              (SELECT pb.status_bayar FROM pembayaran pb
               WHERE pb.id_pesanan = o.id_pesanan
               ORDER BY pb.tgl_bayar DESC, pb.id_pembayaran DESC LIMIT 1) AS status_pembayaran,
              (SELECT COUNT(*) FROM detail_pesanan dp WHERE dp.id_pesanan = o.id_pesanan) AS jumlah_item
       FROM pesanan o
       JOIN metode_pengiriman mp ON mp.id_metode_pengiriman = o.id_metode_pengiriman
       WHERE o.id_pelanggan = ? ${statusCondition}
       ORDER BY o.tgl_pesanan DESC, o.id_pesanan DESC`,
      [customerId]
    );

    const formatted = rows.map((row) => ({
      ...row,
      label_status: deriveDisplayStatus(row.status_pesanan, row.status_pembayaran),
    }));

    return ok(res, formatted, 'Daftar pesanan saya.');
  } catch (err) {
    return next(err);
  }
}

async function listAllOrders(req, res, next) {
  try {
    const { status_pesanan, startDate, endDate, search } = req.query;
    const conditions = [];
    const params = [];

    if (
      status_pesanan &&
      ['menunggu', 'diproses', 'dikirim', 'selesai', 'dibatalkan'].includes(status_pesanan)
    ) {
      conditions.push('o.status_pesanan = ?');
      params.push(status_pesanan);
    }
    if (startDate) {
      conditions.push('DATE(o.tgl_pesanan) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(o.tgl_pesanan) <= ?');
      params.push(endDate);
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(o.kode_pesanan LIKE ? OR p.nama LIKE ? OR o.nama_penerima LIKE ?)');
      params.push(q, q, q);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT o.id_pesanan, o.kode_pesanan, o.tgl_pesanan, o.nama_penerima, o.total,
              o.biaya_kirim, o.status_pesanan, p.nama AS nama_pelanggan, mp.nama_metode,
              (SELECT pb.status_bayar FROM pembayaran pb
               WHERE pb.id_pesanan = o.id_pesanan
               ORDER BY pb.tgl_bayar DESC, pb.id_pembayaran DESC LIMIT 1) AS status_pembayaran
       FROM pesanan o
       JOIN pelanggan p ON p.id_pelanggan = o.id_pelanggan
       JOIN metode_pengiriman mp ON mp.id_metode_pengiriman = o.id_metode_pengiriman
       ${where}
       ORDER BY o.tgl_pesanan DESC, o.id_pesanan DESC`,
      params
    );

    const formatted = rows.map((row) => ({
      ...row,
      label_status: deriveDisplayStatus(row.status_pesanan, row.status_pembayaran),
    }));

    return ok(res, formatted, 'Daftar pesanan online.');
  } catch (err) {
    return next(err);
  }
}

async function getOrderDetail(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const order = await fetchFullOrder(pool, orderId);
    if (!order) throw new ApiError(404, 'Pesanan tidak ditemukan.');

    // Validasi kepemilikan bila diakses oleh pelanggan
    if (req.user.actorType === 'pelanggan' && order.id_pelanggan !== req.user.id_pelanggan) {
      throw new ApiError(403, 'Anda tidak memiliki akses ke pesanan ini.');
    }

    return ok(res, order, 'Detail pesanan.');
  } catch (err) {
    return next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const { status_pesanan: nextStatus } = req.body;

    const updated = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        'SELECT * FROM pesanan WHERE id_pesanan = ? FOR UPDATE',
        [orderId]
      );
      if (!rows.length) throw new ApiError(404, 'Pesanan tidak ditemukan.');
      const current = rows[0];

      if (current.status_pesanan === nextStatus) {
        return fetchFullOrder(conn, orderId);
      }

      if (current.status_pesanan === 'dibatalkan') {
        throw new ApiError(400, 'Pesanan yang sudah dibatalkan tidak dapat diubah statusnya.');
      }

      // Kembalikan stok SEKALI jika berubah ke status dibatalkan
      if (nextStatus === 'dibatalkan') {
        const [items] = await conn.query(
          'SELECT id_produk, jumlah FROM detail_pesanan WHERE id_pesanan = ?',
          [orderId]
        );
        for (const it of items) {
          const [prodRows] = await conn.query(
            'SELECT stok FROM produk WHERE id_produk = ? FOR UPDATE',
            [it.id_produk]
          );
          if (prodRows.length) {
            const restored = Number(prodRows[0].stok) + Number(it.jumlah);
            await conn.query('UPDATE produk SET stok = ? WHERE id_produk = ?', [
              restored,
              it.id_produk,
            ]);
            await conn.query(
              `INSERT INTO mengelola (id_akun, id_produk, jenis, sumber, jumlah, stok_setelah, keterangan)
               VALUES (?, ?, 'masuk', 'pembatalan', ?, ?, ?)`,
              [
                req.user.id_akun,
                it.id_produk,
                it.jumlah,
                restored,
                `Pengembalian stok pembatalan pesanan ${current.kode_pesanan}`,
              ]
            );
          }
        }
      }

      await conn.query('UPDATE pesanan SET status_pesanan = ? WHERE id_pesanan = ?', [
        nextStatus,
        orderId,
      ]);

      // Sinkronkan status pengiriman bila relevan
      if (nextStatus === 'dikirim') {
        await conn.query(
          `UPDATE pengiriman
           SET status_kirim = CASE WHEN status_kirim = 'diproses' THEN 'diserahkan_kurir' ELSE status_kirim END,
               tgl_kirim = COALESCE(tgl_kirim, NOW())
           WHERE id_pesanan = ?`,
          [orderId]
        );
      } else if (nextStatus === 'selesai') {
        await conn.query(
          `UPDATE pengiriman
           SET status_kirim = 'diterima', tgl_diterima = COALESCE(tgl_diterima, NOW())
           WHERE id_pesanan = ?`,
          [orderId]
        );
      }

      return fetchFullOrder(conn, orderId);
    });

    return ok(res, updated, `Status pesanan diperbarui menjadi ${nextStatus}.`);
  } catch (err) {
    return next(err);
  }
}

async function markOrderReceived(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const customerId = req.user.id_pelanggan;

    const updated = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        'SELECT * FROM pesanan WHERE id_pesanan = ? AND id_pelanggan = ? FOR UPDATE',
        [orderId, customerId]
      );
      if (!rows.length) throw new ApiError(404, 'Pesanan tidak ditemukan.');
      if (rows[0].status_pesanan !== 'dikirim') {
        throw new ApiError(400, 'Hanya pesanan berstatus Dikirim yang dapat dikonfirmasi diterima.');
      }

      await conn.query(
        "UPDATE pesanan SET status_pesanan = 'selesai' WHERE id_pesanan = ?",
        [orderId]
      );
      await conn.query(
        `UPDATE pengiriman
         SET status_kirim = 'diterima', tgl_diterima = COALESCE(tgl_diterima, NOW())
         WHERE id_pesanan = ?`,
        [orderId]
      );

      return fetchFullOrder(conn, orderId);
    });

    return ok(res, updated, 'Terima kasih! Pesanan telah dikonfirmasi selesai.');
  } catch (err) {
    return next(err);
  }
}

async function updateShipping(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const { ekspedisi, no_resi, status_kirim, catatan_kirim } = req.body;

    const updated = await withTransaction(async (conn) => {
      const [orderRows] = await conn.query(
        'SELECT id_pesanan, status_pesanan FROM pesanan WHERE id_pesanan = ? FOR UPDATE',
        [orderId]
      );
      if (!orderRows.length) throw new ApiError(404, 'Pesanan tidak ditemukan.');

      const [shipRows] = await conn.query(
        'SELECT * FROM pengiriman WHERE id_pesanan = ? ORDER BY id_pengiriman DESC LIMIT 1 FOR UPDATE',
        [orderId]
      );

      if (!shipRows.length) {
        await conn.query(
          `INSERT INTO pengiriman (id_pesanan, ekspedisi, no_resi, status_kirim, catatan_kirim)
           VALUES (?, ?, ?, ?, ?)`,
          [orderId, ekspedisi || 'Ekspedisi', no_resi || null, status_kirim || 'diproses', catatan_kirim || null]
        );
      } else {
        const cur = shipRows[0];
        const nextStatus = status_kirim || cur.status_kirim;
        const setShipped =
          nextStatus === 'diserahkan_kurir' || nextStatus === 'dalam_perjalanan';
        const setReceived = nextStatus === 'diterima';

        await conn.query(
          `UPDATE pengiriman
           SET ekspedisi = ?,
               no_resi = ?,
               status_kirim = ?,
               catatan_kirim = ?,
               tgl_kirim = ${setShipped ? 'COALESCE(tgl_kirim, NOW())' : 'tgl_kirim'},
               tgl_diterima = ${setReceived ? 'COALESCE(tgl_diterima, NOW())' : 'tgl_diterima'}
           WHERE id_pengiriman = ?`,
          [
            ekspedisi ?? cur.ekspedisi,
            no_resi !== undefined ? no_resi : cur.no_resi,
            nextStatus,
            catatan_kirim !== undefined ? catatan_kirim : cur.catatan_kirim,
            cur.id_pengiriman,
          ]
        );

        // Sinkronisasi ringan ke status pesanan
        if (
          (nextStatus === 'diserahkan_kurir' || nextStatus === 'dalam_perjalanan') &&
          orderRows[0].status_pesanan === 'diproses'
        ) {
          await conn.query("UPDATE pesanan SET status_pesanan = 'dikirim' WHERE id_pesanan = ?", [
            orderId,
          ]);
        } else if (nextStatus === 'diterima' && orderRows[0].status_pesanan !== 'dibatalkan') {
          await conn.query("UPDATE pesanan SET status_pesanan = 'selesai' WHERE id_pesanan = ?", [
            orderId,
          ]);
        }
      }

      return fetchFullOrder(conn, orderId);
    });

    return ok(res, updated, 'Informasi pengiriman berhasil diperbarui.');
  } catch (err) {
    return next(err);
  }
}


async function printResi(req, res, next) {
  try {
    const order = await fetchFullOrder(pool, Number(req.params.id));
    if (!order) throw new ApiError(404, 'Pesanan tidak ditemukan.');
    const download = req.query.download === 'true';
    return streamShippingLabelPdf(res, order, { download });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOrder,
  listMyOrders,
  listAllOrders,
  getOrderDetail,
  updateOrderStatus,
  markOrderReceived,
  updateShipping,
  fetchFullOrder,
  printResi,
};
