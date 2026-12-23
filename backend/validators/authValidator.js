const { z } = require('zod');

const registerSchema = z.object({
  nama: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(120),
  no_hp: z.string().trim().min(8, 'Nomor HP tidak valid.').max(20),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(100),
  alamat: z.string().trim().max(500).optional().nullable(),
  kodepos: z.string().trim().max(10).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

const updateProfileSchema = z.object({
  nama: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(120),
  no_hp: z.string().trim().min(8, 'Nomor HP tidak valid.').max(20),
  alamat: z.string().trim().max(500).optional().nullable(),
  kodepos: z.string().trim().max(10).optional().nullable(),
});

const changePasswordSchema = z
  .object({
    password_lama: z.string().min(1, 'Password saat ini wajib diisi.'),
    password_baru: z.string().min(6, 'Password baru minimal 6 karakter.').max(100),
    konfirmasi_password: z.string().min(6, 'Konfirmasi password wajib diisi.'),
  })
  .refine((d) => d.password_baru === d.konfirmasi_password, {
    message: 'Konfirmasi password baru tidak cocok.',
    path: ['konfirmasi_password'],
  });

const themeSchema = z.object({
  mode_tampilan: z.enum(['light', 'dark'], {
    errorMap: () => ({ message: 'Mode tampilan harus "light" atau "dark".' }),
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  themeSchema,
};
