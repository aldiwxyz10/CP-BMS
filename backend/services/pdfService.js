const PDFDocument = require('pdfkit');
const env = require('../config/env');

function formatRupiahPlain(value) {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function formatDateId(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Struk Transaksi POS - format thermal 80mm (UI-08)
 */
function streamThermalReceiptPdf(res, tx, { download = false } = {}) {
  const widthPt = 226.77; // 80mm
  const estimatedHeight = Math.max(360, 290 + (tx.items?.length || 1) * 32);

  const doc = new PDFDocument({
    size: [widthPt, estimatedHeight],
    margins: { top: 14, bottom: 14, left: 12, right: 12 },
  });

  const disposition = download ? 'attachment' : 'inline';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="struk-${tx.nomor_transaksi}.pdf"`
  );
  doc.pipe(res);

  const drawDivider = () => {
    doc
      .moveDown(0.35)
      .strokeColor('#444444')
      .lineWidth(0.5)
      .dash(2, { space: 2 })
      .moveTo(12, doc.y)
      .lineTo(widthPt - 12, doc.y)
      .stroke()
      .undash()
      .moveDown(0.4);
  };

  // Header identitas toko
  doc.font('Helvetica-Bold').fontSize(11).text(env.store.name, { align: 'center' });
  doc.font('Helvetica').fontSize(7.5).text(env.store.address, { align: 'center' });
  if (env.store.phone && env.store.phone !== '-') {
    doc.text(`Telp: ${env.store.phone}`, { align: 'center' });
  }
  drawDivider();

  // Info transaksi
  doc.fontSize(7.5).font('Helvetica');
  doc.text(`No. Transaksi : ${tx.nomor_transaksi}`);
  doc.text(`Tanggal       : ${formatDateId(tx.tgl_transaksi)}`);
  doc.text(`Kasir         : ${tx.nama_kasir || '-'}`);
  if (tx.nama_pelanggan) {
    doc.text(`Pelanggan     : ${tx.nama_pelanggan}`);
  }
  drawDivider();

  // Item transaksi
  for (const it of tx.items || []) {
    doc.font('Helvetica-Bold').fontSize(7.8).text(it.nama_produk);
    const left = `${it.jumlah} x ${formatRupiahPlain(it.harga_satuan)}`;
    const right = formatRupiahPlain(it.subtotal);
    const y = doc.y;
    doc.font('Helvetica').fontSize(7.5).text(left, 12, y, { width: 115 });
    doc.text(right, 12, y, { width: widthPt - 24, align: 'right' });
    doc.moveDown(0.25);
  }
  drawDivider();

  // Total & pembayaran
  const row = (label, value, bold = false) => {
    const y = doc.y;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 8.5 : 7.8);
    doc.text(label, 12, y, { width: 100 });
    doc.text(value, 12, y, { width: widthPt - 24, align: 'right' });
    doc.moveDown(0.15);
  };

  row('TOTAL', formatRupiahPlain(tx.total), true);
  row('Metode Bayar', tx.metode_bayar === 'tunai' ? 'Tunai' : 'Transfer');
  row('Uang Diterima', formatRupiahPlain(tx.jumlah_bayar));
  row('Kembalian', formatRupiahPlain(tx.kembalian), true);

  drawDivider();
  doc.font('Helvetica').fontSize(7.2).text('Terima kasih telah berbelanja di', { align: 'center' });
  doc.font('Helvetica-Bold').fontSize(7.6).text(env.store.name, { align: 'center' });
  doc.font('Helvetica').fontSize(6.8).text('Barang yang sudah dibeli tidak dapat', { align: 'center' });
  doc.text('dikembalikan tanpa struk ini.', { align: 'center' });

  doc.end();
}

/**
 * Resi Pengiriman PDF - format A6 (UI-13)
 * Nomor resi dikelola manual oleh Admin (bukan integrasi API ekspedisi).
 */
function streamShippingLabelPdf(res, order, { download = false } = {}) {
  const doc = new PDFDocument({
    size: 'A6',
    margins: { top: 18, bottom: 18, left: 18, right: 18 },
  });

  const disposition = download ? 'attachment' : 'inline';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="resi-${order.kode_pesanan}.pdf"`
  );
  doc.pipe(res);

  const pageW = doc.page.width - 36;

  // Header brand
  doc
    .rect(18, 18, pageW, 40)
    .fill('#14284B');
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(env.store.name.toUpperCase(), 26, 26, { width: pageW - 16 });
  doc
    .font('Helvetica')
    .fontSize(7.5)
    .text(`RESI PENGIRIMAN • ${order.kode_pesanan}`, 26, 42, { width: pageW - 16 });

  doc.fillColor('#111827');
  doc.y = 68;

  // Ekspedisi & Nomor Resi box
  const ekspedisi = order.pengiriman?.ekspedisi || order.nama_metode || '-';
  const noResi = order.pengiriman?.no_resi || 'BELUM DIINPUT';

  doc
    .rect(18, doc.y, pageW, 42)
    .lineWidth(0.8)
    .strokeColor('#E87A3E')
    .stroke();
  const boxY = doc.y;
  doc.font('Helvetica').fontSize(7).fillColor('#5B6472').text('EKSPEDISI / METODE', 26, boxY + 6);
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#14284B').text(ekspedisi, 26, boxY + 16);

  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#5B6472')
    .text('NOMOR RESI (MANUAL)', 140, boxY + 6, { width: pageW - 128, align: 'right' });
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#E87A3E')
    .text(noResi, 140, boxY + 16, { width: pageW - 128, align: 'right' });

  doc.fillColor('#111827');
  doc.y = boxY + 52;

  // Pengirim
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#5B6472').text('PENGIRIM');
  doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#111827').text(env.store.name);
  doc.font('Helvetica').fontSize(7.5).text(env.store.address);
  doc.text(`Telp: ${env.store.phone}`);
  doc.moveDown(0.6);

  // Penerima
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#5B6472').text('PENERIMA');
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111827').text(order.nama_penerima);
  doc.font('Helvetica').fontSize(8).text(`Telp: ${order.hp_penerima}`);
  doc.text(`${order.alamat_kirim}, ${order.kodepos_penerima}`);
  doc.moveDown(0.6);

  // Garis pemisah
  doc.strokeColor('#CBD5E1').lineWidth(0.6).moveTo(18, doc.y).lineTo(18 + pageW, doc.y).stroke();
  doc.moveDown(0.45);

  // Daftar barang
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#5B6472').text('DAFTAR BARANG');
  doc.moveDown(0.15);
  doc.fillColor('#111827').fontSize(7.8);
  for (const it of order.items || []) {
    const y = doc.y;
    doc.font('Helvetica').text(it.nama_produk, 18, y, { width: pageW - 42 });
    doc.font('Helvetica-Bold').text(`${it.jumlah}x`, 18, y, { width: pageW, align: 'right' });
    doc.moveDown(0.15);
  }
  doc.moveDown(0.4);
  doc.strokeColor('#CBD5E1').lineWidth(0.6).moveTo(18, doc.y).lineTo(18 + pageW, doc.y).stroke();
  doc.moveDown(0.4);

  // Ongkir & total
  const ongkirY = doc.y;
  doc.font('Helvetica').fontSize(8).text('Biaya Pengiriman', 18, ongkirY);
  doc
    .font('Helvetica-Bold')
    .text(
      Number(order.biaya_kirim) === 0 ? 'Gratis' : formatRupiahPlain(order.biaya_kirim),
      18,
      ongkirY,
      { width: pageW, align: 'right' }
    );
  doc.moveDown(0.2);

  const totalY = doc.y;
  doc.font('Helvetica-Bold').fontSize(8.5).text('Total Pesanan', 18, totalY);
  doc.text(formatRupiahPlain(order.total), 18, totalY, { width: pageW, align: 'right' });
  doc.moveDown(0.6);

  doc
    .font('Helvetica')
    .fontSize(6.5)
    .fillColor('#64748B')
    .text(
      'Dicetak melalui CP-BMS. Nomor resi dan status pengiriman dikelola manual oleh Admin toko.',
      { align: 'center' }
    );

  doc.end();
}

module.exports = { streamThermalReceiptPdf, streamShippingLabelPdf };
