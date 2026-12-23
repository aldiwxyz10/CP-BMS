import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import { ah, ok, validate, HttpError } from '../utils/http.js';
import { adminOnly, staffOnly } from '../middleware/auth.js';
import { imageUpload, uploadsRoot } from '../middleware/upload.js';
import { changeStock } from '../services/stock.js';

export const publicRouter = Router();
export const adminRouter = Router();
const upload = imageUpload('products');

const SORT = { terbaru: 'p.id_produk DESC', termurah: 'p.harga ASC', termahal: 'p.harga DESC', nama: 'p.nama_produk ASC' };
const page = (q) => { const limit = Math.min(Number(q.limit) || 12, 100), pg = Math.max(Number(q.page) || 1, 1); return { limit, offset: (pg - 1) * limit, pg }; };

async function list(req, res, onlyActive) {
  const { q = '', kategori, sort = 'terbaru' } = req.query;
  const { limit, offset, pg } = page(req.query);
  const where = [], args = [];
  if (onlyActive) where.push("p.status = 'aktif'");
  if (q) { where.push('p.nama_produk LIKE ?'); args.push(`%${q}%`); }
  if (kategori) { where.push('p.id_kategori = ?'); args.push(kategori); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM produk p ${w}`, args);
  const [rows] = await pool.query(
    `SELECT p.*, k.nama_kategori FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori ${w} ORDER BY ${SORT[sort] || SORT.terbaru} LIMIT ? OFFSET ?`, [...args, limit, offset]);
  ok(res, { items: rows, total, page: pg, pages: Math.ceil(total / limit) || 1 });
}

publicRouter.get('/', ah((req, res) => list(req, res, true)));
publicRouter.get('/:id', ah(async (req, res) => {
  const [[p]] = await pool.query("SELECT p.*, k.nama_kategori FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori WHERE p.id_produk = ? AND p.status = 'aktif'", [req.params.id]);
  if (!p) throw new HttpError(404, 'Produk tidak ditemukan.');
  ok(res, p);
}));

adminRouter.get('/', staffOnly, ah((req, res) => list(req, res, false)));

const schema = z.object({
  nama_produk: z.string().trim().min(1, 'Nama produk wajib diisi.').max(100),
  id_kategori: z.coerce.number({ invalid_type_error: 'Kategori wajib dipilih.' }).int().positive('Kategori wajib dipilih.'),
  harga: z.coerce.number({ invalid_type_error: 'Harga tidak valid.' }).positive('Harga harus lebih dari 0.'),
  stok: z.coerce.number({ invalid_type_error: 'Stok tidak valid.' }).int().min(0, 'Stok tidak boleh negatif.'),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
  deskripsi: z.string().trim().optional().default(''),
});
const removeFile = (name) => name && fs.promises.unlink(path.join(uploadsRoot, 'products', name)).catch(() => {});

adminRouter.post('/', adminOnly, upload.single('gambar'), validate(schema), ah(async (req, res) => {
  const d = req.body;
  try {
    const id = await withTransaction(async (c) => {
      const [x] = await c.query('INSERT INTO produk (id_kategori, nama_produk, harga, stok, status, deskripsi, gambar) VALUES (?,?,?,0,?,?,?)',
        [d.id_kategori, d.nama_produk, d.harga, d.status, d.deskripsi || null, req.file?.filename || null]);
      if (d.stok > 0) await changeStock(c, { idProduk: x.insertId, jenis: 'masuk', jumlah: d.stok, idAkun: req.user.id, keterangan: 'Stok awal' });
      return x.insertId;
    });
    ok(res, { id_produk: id }, 'Produk ditambahkan.', 201);
  } catch (e) { await removeFile(req.file?.filename); throw e; }
}));

adminRouter.put('/:id', adminOnly, upload.single('gambar'), validate(schema), ah(async (req, res) => {
  const d = req.body;
  try {
    const old = await withTransaction(async (c) => {
      const [[p]] = await c.query('SELECT gambar, stok FROM produk WHERE id_produk = ? FOR UPDATE', [req.params.id]);
      if (!p) throw new HttpError(404, 'Produk tidak ditemukan.');
      await c.query('UPDATE produk SET id_kategori=?, nama_produk=?, harga=?, status=?, deskripsi=?, gambar=? WHERE id_produk=?',
        [d.id_kategori, d.nama_produk, d.harga, d.status, d.deskripsi || null, req.file?.filename || p.gambar, req.params.id]);
      const delta = d.stok - p.stok;   // perubahan stok dari form produk tetap masuk riwayat
      if (delta) await changeStock(c, { idProduk: Number(req.params.id), jenis: delta > 0 ? 'masuk' : 'keluar', jumlah: Math.abs(delta), idAkun: req.user.id, keterangan: 'Penyesuaian dari ubah produk' });
      return p.gambar;
    });
    if (req.file) await removeFile(old);
    ok(res, null, 'Produk diperbarui.');
  } catch (e) { await removeFile(req.file?.filename); throw e; }
}));

adminRouter.delete('/:id', adminOnly, ah(async (req, res) => {
  const [[p]] = await pool.query('SELECT gambar FROM produk WHERE id_produk = ?', [req.params.id]);
  if (!p) throw new HttpError(404, 'Produk tidak ditemukan.');
  const [[u]] = await pool.query('SELECT (SELECT COUNT(*) FROM detail_pesanan WHERE id_produk=?) + (SELECT COUNT(*) FROM detail_transaksi_kasir WHERE id_produk=?) AS n', [req.params.id, req.params.id]);
  if (u.n) throw new HttpError(409, 'Produk sudah pernah terjual, tidak dapat dihapus. Ubah statusnya menjadi nonaktif.');
  await withTransaction(async (c) => {
    await c.query('DELETE FROM mengelola WHERE id_produk = ?', [req.params.id]);
    await c.query('DELETE FROM produk WHERE id_produk = ?', [req.params.id]);
  });
  await removeFile(p.gambar);
  ok(res, null, 'Produk dihapus.');
}));
