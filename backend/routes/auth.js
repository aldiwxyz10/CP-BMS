import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { ah, ok, validate, HttpError } from '../utils/http.js';
import { authenticate, signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';

const r = Router();
const pw = z.string({ required_error: 'Kata sandi wajib diisi.' }).min(6, 'Kata sandi minimal 6 karakter.');

const publicUser = (u, role) => ({
  id: role === 'pelanggan' ? u.id_pelanggan : u.id_akun,
  nama: u.nama, email: u.email, role, mode_tampilan: u.mode_tampilan,
  ...(role === 'pelanggan' && { no_hp: u.no_hp, alamat: u.alamat, kodepos: u.kodepos }),
});
const table = (role) => (role === 'pelanggan' ? ['pelanggan', 'id_pelanggan'] : ['admin', 'id_akun']);

r.post('/register', validate(z.object({
  nama: z.string().trim().min(1, 'Nama wajib diisi.'),
  email: z.string().trim().email('Format email tidak valid.'),
  no_hp: z.string().trim().regex(/^[0-9+]{8,15}$/, 'Nomor HP tidak valid.'),
  password: pw,
})), ah(async (req, res) => {
  const { nama, email, no_hp, password } = req.body;
  const hash = await bcrypt.hash(password, 10);
  try {
    await pool.query('INSERT INTO pelanggan (nama, email, password, no_hp) VALUES (?,?,?,?)', [nama, email, hash, no_hp]);
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email sudah terdaftar.'); throw e; }
  ok(res, null, 'Registrasi berhasil, silakan login.', 201);
}));

// Satu endpoint login untuk Admin/Kasir dan Pelanggan
r.post('/login', validate(z.object({ email: z.string().trim().min(1, 'Email wajib diisi.'), password: z.string().min(1, 'Kata sandi wajib diisi.') })),
  ah(async (req, res) => {
    const { email, password } = req.body;
    let role = 'admin';
    let [[u]] = await pool.query('SELECT * FROM admin WHERE email = ?', [email]);
    if (u) role = u.role; else { [[u]] = await pool.query('SELECT * FROM pelanggan WHERE email = ?', [email]); role = 'pelanggan'; }
    if (!u || !(await bcrypt.compare(password, u.password))) throw new HttpError(401, 'Email atau kata sandi salah.');
    const user = publicUser(u, role);
    setAuthCookie(res, signToken({ id: user.id, role }));
    ok(res, user, 'Login berhasil.');
  }));

r.post('/logout', (_req, res) => { clearAuthCookie(res); ok(res, null, 'Logout berhasil.'); });

r.get('/me', authenticate, ah(async (req, res) => {
  const [t, k] = table(req.user.role);
  const [[u]] = await pool.query(`SELECT * FROM ${t} WHERE ${k} = ?`, [req.user.id]);
  if (!u) throw new HttpError(401, 'Akun tidak ditemukan.');
  ok(res, publicUser(u, req.user.role));
}));

r.patch('/theme', authenticate, validate(z.object({ mode_tampilan: z.enum(['terang', 'gelap']) })), ah(async (req, res) => {
  const [t, k] = table(req.user.role);
  await pool.query(`UPDATE ${t} SET mode_tampilan = ? WHERE ${k} = ?`, [req.body.mode_tampilan, req.user.id]);
  ok(res, req.body, 'Tema disimpan.');
}));

r.put('/profile', authenticate, validate(z.object({
  nama: z.string().trim().min(1, 'Nama wajib diisi.'),
  no_hp: z.string().trim().regex(/^[0-9+]{8,15}$/, 'Nomor HP tidak valid.'),
  alamat: z.string().trim().optional().default(''),
  kodepos: z.string().trim().max(10).optional().default(''),
})), ah(async (req, res) => {
  if (req.user.role !== 'pelanggan') throw new HttpError(403, 'Hanya untuk akun pelanggan.');
  const { nama, no_hp, alamat, kodepos } = req.body;
  await pool.query('UPDATE pelanggan SET nama=?, no_hp=?, alamat=?, kodepos=? WHERE id_pelanggan=?', [nama, no_hp, alamat || null, kodepos || null, req.user.id]);
  ok(res, null, 'Profil diperbarui.');
}));

r.put('/password', authenticate, validate(z.object({ password_lama: z.string().min(1, 'Password saat ini wajib diisi.'), password_baru: pw })),
  ah(async (req, res) => {
    const [t, k] = table(req.user.role);
    const [[u]] = await pool.query(`SELECT password FROM ${t} WHERE ${k} = ?`, [req.user.id]);
    if (!(await bcrypt.compare(req.body.password_lama, u.password))) throw new HttpError(422, 'Password saat ini salah.');
    await pool.query(`UPDATE ${t} SET password = ? WHERE ${k} = ?`, [await bcrypt.hash(req.body.password_baru, 10), req.user.id]);
    ok(res, null, 'Password diperbarui.');
  }));

export default r;
