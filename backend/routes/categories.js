import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { ah, ok, validate, HttpError } from '../utils/http.js';
import { staffOnly, adminOnly } from '../middleware/auth.js';

const r = Router();
const body = z.object({ nama_kategori: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(100), deskripsi: z.string().trim().optional().default('') });

// Publik: dipakai filter katalog
r.get('/', ah(async (_req, res) => {
  const [rows] = await pool.query(`SELECT k.*, COUNT(p.id_produk) AS jumlah_produk FROM kategori k LEFT JOIN produk p ON p.id_kategori = k.id_kategori GROUP BY k.id_kategori ORDER BY k.nama_kategori`);
  ok(res, rows);
}));
r.post('/', adminOnly, validate(body), ah(async (req, res) => {
  const [x] = await pool.query('INSERT INTO kategori (nama_kategori, deskripsi) VALUES (?,?)', [req.body.nama_kategori, req.body.deskripsi || null]);
  ok(res, { id_kategori: x.insertId }, 'Kategori ditambahkan.', 201);
}));
r.put('/:id', adminOnly, validate(body), ah(async (req, res) => {
  const [x] = await pool.query('UPDATE kategori SET nama_kategori=?, deskripsi=? WHERE id_kategori=?', [req.body.nama_kategori, req.body.deskripsi || null, req.params.id]);
  if (!x.affectedRows) throw new HttpError(404, 'Kategori tidak ditemukan.');
  ok(res, null, 'Kategori diperbarui.');
}));
r.delete('/:id', adminOnly, ah(async (req, res) => {
  const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM produk WHERE id_kategori = ?', [req.params.id]);
  if (c.n) throw new HttpError(409, 'Kategori masih dipakai oleh produk. Pindahkan produknya terlebih dahulu.');
  await pool.query('DELETE FROM kategori WHERE id_kategori = ?', [req.params.id]);
  ok(res, null, 'Kategori dihapus.');
}));
export default r;
