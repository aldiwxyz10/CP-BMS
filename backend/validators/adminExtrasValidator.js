const { z } = require('zod');

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID harus berupa angka bulat positif.'),
});

const commentBodySchema = z.object({
  isi_komentar: z.string().trim().min(2, 'Komentar minimal 2 karakter.').max(1000),
});

const commentStatusSchema = z.object({
  status: z.enum(['tampil', 'disembunyikan']),
});

const adminCreateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(120),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(100),
  role: z.enum(['admin']).default('admin'),
  mode_tampilan: z.enum(['light', 'dark']).default('light'),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

const adminUpdateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(120),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(100).optional().or(z.literal('')),
  role: z.enum(['admin']).default('admin'),
  mode_tampilan: z.enum(['light', 'dark']).default('light'),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

module.exports = {
  idParamSchema,
  commentBodySchema,
  commentStatusSchema,
  adminCreateSchema,
  adminUpdateSchema,
};
