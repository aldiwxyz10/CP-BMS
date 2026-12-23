const { pool } = require('../config/db');
const env = require('../config/env');
const { ok } = require('../utils/response');
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

const ONLINE_VALID_STATUSES = "('diproses', 'dikirim', 'selesai')";

function resolveDateRange(query) {
  const today = new Date();
  const toYmd = (d) => d.toISOString().slice(0, 10);

  const mode = query.mode || 'bulanan';
  let startDate = query.startDate;
  let endDate = query.endDate;

  if (!startDate || !endDate) {
    if (mode === 'harian') {
      startDate = toYmd(today);
      endDate = toYmd(today);
    } else {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      startDate = toYmd(first);
      endDate = toYmd(today);
    }
  }
  return { mode, startDate, endDate };
}

async function computeSalesReport(startDate, endDate) {
  const [posRows] = await pool.query(
    `SELECT t.id_transaksi AS id, t.nomor_transaksi AS kode, t.tgl_transaksi AS tanggal,
            'POS' AS kanal, a.nama AS pihak, t.metode_bayar AS metode, t.total
     FROM transaksi_kasir t
     JOIN admin a ON a.id_akun = t.id_akun
     WHERE DATE(t.tgl_transaksi) BETWEEN ? AND ?
     ORDER BY t.tgl_transaksi DESC`,
    [startDate, endDate]
  );

  const [onlineRows] = await pool.query(
    `SELECT o.id_pesanan AS id, o.kode_pesanan AS kode, o.tgl_pesanan AS tanggal,
            'Online' AS kanal, p.nama AS pihak, o.status_pesanan AS metode, o.total
     FROM pesanan o
     JOIN pelanggan p ON p.id_pelanggan = o.id_pelanggan
     WHERE o.status_pesanan IN ${ONLINE_VALID_STATUSES}
       AND DATE(o.tgl_pesanan) BETWEEN ? AND ?
     ORDER BY o.tgl_pesanan DESC`,
    [startDate, endDate]
  );

  const omzetPos = posRows.reduce((s, r) => s + Number(r.total || 0), 0);
  const omzetOnline = onlineRows.reduce((s, r) => s + Number(r.total || 0), 0);

  const transactions = [...posRows, ...onlineRows].sort(
    (a, b) => new Date(b.tanggal) - new Date(a.tanggal)
  );

  // Trend harian gabungan
  const dailyMap = new Map();
  for (const r of posRows) {
    const key = new Date(r.tanggal).toISOString().slice(0, 10);
    const cur = dailyMap.get(key) || { tanggal: key, pos: 0, online: 0, total: 0 };
    cur.pos += Number(r.total || 0);
    cur.total += Number(r.total || 0);
    dailyMap.set(key, cur);
  }
  for (const r of onlineRows) {
    const key = new Date(r.tanggal).toISOString().slice(0, 10);
    const cur = dailyMap.get(key) || { tanggal: key, pos: 0, online: 0, total: 0 };
    cur.online += Number(r.total || 0);
    cur.total += Number(r.total || 0);
    dailyMap.set(key, cur);
  }
  const dailyTrend = Array.from(dailyMap.values()).sort((a, b) =>
    a.tanggal.localeCompare(b.tanggal)
  );

  // Produk terlaris (gabungan POS + Online valid)
  const [topProducts] = await pool.query(
    `SELECT sub.id_produk, p.nama_produk, SUM(sub.qty) AS total_terjual,
            SUM(sub.revenue) AS total_pendapatan
     FROM (
       SELECT d.id_produk, d.jumlah AS qty, (d.jumlah * d.harga_satuan) AS revenue
       FROM detail_transaksi_kasir d
       JOIN transaksi_kasir t ON t.id_transaksi = d.id_transaksi
       WHERE DATE(t.tgl_transaksi) BETWEEN ? AND ?
       UNION ALL
       SELECT dp.id_produk, dp.jumlah AS qty, (dp.jumlah * dp.harga_satuan) AS revenue
       FROM detail_pesanan dp
       JOIN pesanan o ON o.id_pesanan = dp.id_pesanan
       WHERE o.status_pesanan IN ${ONLINE_VALID_STATUSES}
         AND DATE(o.tgl_pesanan) BETWEEN ? AND ?
     ) sub
     JOIN produk p ON p.id_produk = sub.id_produk
     GROUP BY sub.id_produk, p.nama_produk
     ORDER BY total_terjual DESC
     LIMIT 10`,
    [startDate, endDate, startDate, endDate]
  );

  return {
    periode: { startDate, endDate },
    summary: {
      total_omzet: omzetPos + omzetOnline,
      omzet_pos: omzetPos,
      omzet_online: omzetOnline,
      jumlah_transaksi: transactions.length,
      transaksi_pos: posRows.length,
      transaksi_online: onlineRows.length,
    },
    daily_trend: dailyTrend,
    top_products: topProducts,
    transactions,
  };
}

async function getDashboard(req, res, next) {
  try {
    const year = Number(req.query.year || new Date().getFullYear());
    const { startDate, endDate } = resolveDateRange(req.query);
    const todayStr = new Date().toISOString().slice(0, 10);

    const [todayPos] = await pool.query(
      `SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS cnt
       FROM transaksi_kasir WHERE DATE(tgl_transaksi) = ?`,
      [todayStr]
    );
    const [todayOnline] = await pool.query(
      `SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS cnt
       FROM pesanan WHERE status_pesanan IN ${ONLINE_VALID_STATUSES} AND DATE(tgl_pesanan) = ?`,
      [todayStr]
    );
    const [pendingOrders] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM pesanan WHERE status_pesanan = 'menunggu'`
    );
    const [pendingPayments] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM pembayaran WHERE status_bayar = 'menunggu'`
    );
    const [lowStockRows] = await pool.query(
      `SELECT p.id_produk, p.nama_produk, k.nama_kategori, p.stok
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       WHERE p.stok <= ?
       ORDER BY p.stok ASC, p.nama_produk ASC
       LIMIT 10`,
      [env.lowStockThreshold]
    );
    const [recentOrders] = await pool.query(
      `SELECT o.id_pesanan, o.kode_pesanan, p.nama AS nama_pelanggan, o.tgl_pesanan,
              o.total, o.status_pesanan
       FROM pesanan o
       JOIN pelanggan p ON p.id_pelanggan = o.id_pelanggan
       ORDER BY o.tgl_pesanan DESC
       LIMIT 6`
    );

    const report = await computeSalesReport(startDate, endDate);

    // Grafik bulanan sepanjang tahun
    const [monthlyPos] = await pool.query(
      `SELECT MONTH(tgl_transaksi) AS bulan, COALESCE(SUM(total), 0) AS total
       FROM transaksi_kasir WHERE YEAR(tgl_transaksi) = ? GROUP BY MONTH(tgl_transaksi)`,
      [year]
    );
    const [monthlyOnline] = await pool.query(
      `SELECT MONTH(tgl_pesanan) AS bulan, COALESCE(SUM(total), 0) AS total
       FROM pesanan WHERE status_pesanan IN ${ONLINE_VALID_STATUSES} AND YEAR(tgl_pesanan) = ?
       GROUP BY MONTH(tgl_pesanan)`,
      [year]
    );
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const posMap = new Map(monthlyPos.map((r) => [Number(r.bulan), Number(r.total)]));
    const onMap = new Map(monthlyOnline.map((r) => [Number(r.bulan), Number(r.total)]));
    const monthlyTrend = monthNames.map((label, idx) => {
      const m = idx + 1;
      const pos = posMap.get(m) || 0;
      const online = onMap.get(m) || 0;
      return { bulan: label, pos, online, total: pos + online };
    });

    return ok(
      res,
      {
        periode: { startDate, endDate, year },
        kpis: {
          penjualan_hari_ini: Number(todayPos[0].total) + Number(todayOnline[0].total),
          total_omzet: report.summary.total_omzet,
          jumlah_transaksi: report.summary.jumlah_transaksi,
          pesanan_baru: Number(pendingOrders[0].cnt),
          pembayaran_menunggu: Number(pendingPayments[0].cnt),
          produk_stok_menipis: lowStockRows.length,
          low_stock_threshold: env.lowStockThreshold,
        },
        comparison: [
          { name: 'Kasir POS', value: report.summary.omzet_pos },
          { name: 'Online', value: report.summary.omzet_online },
        ],
        daily_trend: report.daily_trend,
        monthly_trend: monthlyTrend,
        recent_orders: recentOrders,
        low_stock_products: lowStockRows,
      },
      'Data dashboard analitik.'
    );
  } catch (err) {
    return next(err);
  }
}

async function getSalesReport(req, res, next) {
  try {
    const { startDate, endDate } = resolveDateRange(req.query);
    const data = await computeSalesReport(startDate, endDate);
    return ok(res, data, 'Laporan penjualan.');
  } catch (err) {
    return next(err);
  }
}

async function exportSalesPdf(req, res, next) {
  try {
    const { startDate, endDate } = resolveDateRange(req.query);
    const data = await computeSalesReport(startDate, endDate);

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-penjualan-${startDate}-sd-${endDate}.pdf"`
    );
    doc.pipe(res);

    const fmtRp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

    doc.font('Helvetica-Bold').fontSize(15).text(env.store.name);
    doc.font('Helvetica').fontSize(10).text('Laporan Penjualan Gabungan (POS & Online)');
    doc.fontSize(9).fillColor('#555555').text(`Periode: ${startDate} s.d. ${endDate}`);
    doc.moveDown(1);

    doc.fillColor('#000000').font('Helvetica-Bold').fontSize(10).text('Ringkasan');
    doc.font('Helvetica').fontSize(9.5);
    doc.text(`Total Omzet       : ${fmtRp(data.summary.total_omzet)}`);
    doc.text(`Omzet Kasir POS   : ${fmtRp(data.summary.omzet_pos)} (${data.summary.transaksi_pos} transaksi)`);
    doc.text(`Omzet Online      : ${fmtRp(data.summary.omzet_online)} (${data.summary.transaksi_online} pesanan)`);
    doc.text(`Total Transaksi   : ${data.summary.jumlah_transaksi}`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(10).text('Rincian Transaksi');
    doc.moveDown(0.3);

    const colX = [40, 130, 215, 270, 390, 465];
    const headerY = doc.y;
    doc.font('Helvetica-Bold').fontSize(8.5);
    doc.text('Kode', colX[0], headerY);
    doc.text('Tanggal', colX[1], headerY);
    doc.text('Kanal', colX[2], headerY);
    doc.text('Pihak / Kasir', colX[3], headerY);
    doc.text('Info', colX[4], headerY);
    doc.text('Total', colX[5], headerY, { width: 90, align: 'right' });
    doc.moveDown(0.4);
    doc.strokeColor('#CCCCCC').moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.3);

    doc.font('Helvetica').fontSize(8);
    for (const tx of data.transactions) {
      if (doc.y > 760) doc.addPage();
      const y = doc.y;
      doc.text(tx.kode, colX[0], y, { width: 85 });
      doc.text(new Date(tx.tanggal).toLocaleDateString('id-ID'), colX[1], y, { width: 80 });
      doc.text(tx.kanal, colX[2], y, { width: 50 });
      doc.text(tx.pihak || '-', colX[3], y, { width: 115 });
      doc.text(tx.metode || '-', colX[4], y, { width: 70 });
      doc.text(fmtRp(tx.total), colX[5], y, { width: 90, align: 'right' });
      doc.moveDown(0.4);
    }

    doc.end();
  } catch (err) {
    return next(err);
  }
}

async function exportSalesExcel(req, res, next) {
  try {
    const { startDate, endDate } = resolveDateRange(req.query);
    const data = await computeSalesReport(startDate, endDate);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'CP-BMS';

    const s1 = wb.addWorksheet('Ringkasan');
    s1.columns = [
      { header: 'Keterangan', key: 'k', width: 32 },
      { header: 'Nilai', key: 'v', width: 24 },
    ];
    s1.addRows([
      { k: 'Toko', v: env.store.name },
      { k: 'Periode', v: `${startDate} s.d. ${endDate}` },
      { k: 'Total Omzet', v: data.summary.total_omzet },
      { k: 'Omzet Kasir POS', v: data.summary.omzet_pos },
      { k: 'Omzet Pesanan Online', v: data.summary.omzet_online },
      { k: 'Jumlah Transaksi Total', v: data.summary.jumlah_transaksi },
      { k: 'Transaksi POS', v: data.summary.transaksi_pos },
      { k: 'Pesanan Online', v: data.summary.transaksi_online },
    ]);
    s1.getRow(1).font = { bold: true };

    const s2 = wb.addWorksheet('Rincian Transaksi');
    s2.columns = [
      { header: 'Kode', key: 'kode', width: 20 },
      { header: 'Tanggal', key: 'tanggal', width: 20 },
      { header: 'Kanal', key: 'kanal', width: 10 },
      { header: 'Kasir / Pelanggan', key: 'pihak', width: 26 },
      { header: 'Metode / Status', key: 'metode', width: 16 },
      { header: 'Total (Rp)', key: 'total', width: 16 },
    ];
    s2.getRow(1).font = { bold: true };
    data.transactions.forEach((tx) => {
      s2.addRow({
        kode: tx.kode,
        tanggal: new Date(tx.tanggal).toLocaleString('id-ID'),
        kanal: tx.kanal,
        pihak: tx.pihak,
        metode: tx.metode,
        total: Number(tx.total),
      });
    });

    const s3 = wb.addWorksheet('Produk Terlaris');
    s3.columns = [
      { header: 'Nama Produk', key: 'nama_produk', width: 32 },
      { header: 'Jumlah Terjual', key: 'total_terjual', width: 18 },
      { header: 'Pendapatan (Rp)', key: 'total_pendapatan', width: 20 },
    ];
    s3.getRow(1).font = { bold: true };
    data.top_products.forEach((tp) => {
      s3.addRow({
        nama_produk: tp.nama_produk,
        total_terjual: Number(tp.total_terjual),
        total_pendapatan: Number(tp.total_pendapatan),
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-penjualan-${startDate}-sd-${endDate}.xlsx"`
    );
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  getSalesReport,
  exportSalesPdf,
  exportSalesExcel,
};
