import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import { ah, ok, validate } from '../utils/http.js';
import { staffOnly, adminOnly } from '../middleware/auth.js';
import { changeStock } from '../services/stock.js';

const r = Router();
const LOW = () => Number(process.env.LOW_STOCK_LIMIT || 5);

r.get('/', staffOnly, ah(async (req, res) => {
  const { q = '' } = req.query;
  const [rows] = await pool.query(
    `SELECT id_produk, nama_produk, stok, IF(stok <= ?, 'menipis', 'aman') AS status_stok FROM produk WHERE nama_produk LIKE ? ORDER BY stok ASC, nama_produk`, [LOW(), `%${q}%`]);
  ok(res, { items: rows, batas_menipis: LOW() });
}));

r.get('/history', staffOnly, ah(async (req, res) => {
  const { produk, jenis, limit = 50 } = req.query, args = [], w = [];
  if (produk) { w.push('m.id_produk = ?'); args.push(produk); }
  if (jenis) { w.push('m.jenis = ?'); args.push(jenis); }
  const [rows] = await pool.query(
    `SELECT m.*, p.nama_produk, a.nama AS nama_admin FROM mengelola m JOIN produk p ON p.id_produk = m.id_produk LEFT JOIN admin a ON a.id_akun = m.id_akun
     ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY m.tanggal DESC, m.id_kelola DESC LIMIT ?`, [...args, Math.min(Number(limit) || 50, 200)]);
  ok(res, rows);
}));

r.post('/adjust', adminOnly, validate(z.object({
  id_produk: z.coerce.number().int().positive('Produk wajib dipilih.'),
  jenis: z.enum(['masuk', 'keluar'], { errorMap: () => ({ message: 'Jenis harus masuk atau keluar.' }) }),
  jumlah: z.coerce.number().int().positive('Jumlah harus lebih dari 0.'),
  keterangan: z.string().trim().optional().default(''),
})), ah(async (req, res) => {
  const d = req.body;
  const stok = await withTransaction((c) => changeStock(c, { idProduk: d.id_produk, jenis: d.jenis, jumlah: d.jumlah, idAkun: req.user.id, keterangan: d.keterangan || null }));
  ok(res, { stok }, 'Stok diperbarui.');
}));

export default r;
