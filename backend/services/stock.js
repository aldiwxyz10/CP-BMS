// Satu-satunya tempat stok diubah, agar stok tidak berkurang dua kali dan riwayat selalu tercatat.
// Dipanggil di dalam transaction (conn) oleh modul stok, POS, dan pesanan online.
import { HttpError } from '../utils/http.js';

export async function changeStock(conn, { idProduk, jenis, jumlah, idAkun = null, sumber = 'manual', keterangan = null }) {
  const [[p]] = await conn.query('SELECT id_produk, nama_produk, stok FROM produk WHERE id_produk = ? FOR UPDATE', [idProduk]);
  if (!p) throw new HttpError(404, 'Produk tidak ditemukan.');
  const next = jenis === 'masuk' ? p.stok + jumlah : p.stok - jumlah;
  if (next < 0) throw new HttpError(409, `Stok tidak mencukupi untuk "${p.nama_produk}" (tersedia ${p.stok}).`);
  await conn.query('UPDATE produk SET stok = ? WHERE id_produk = ?', [next, idProduk]);
  await conn.query(
    'INSERT INTO mengelola (id_akun, id_produk, jenis, jumlah, sumber, keterangan) VALUES (?,?,?,?,?,?)',
    [idAkun, idProduk, jenis, jumlah, sumber, keterangan]);
  return next;
}
