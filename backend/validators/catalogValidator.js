const { z } = require('zod');

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID harus berupa angka bulat positif.'),
});

const categoryBodySchema = z.object({
  nama_kategori: z.string().trim().min(2, 'Nama kategori minimal 2 karakter.').max(100),
  deskripsi: z.string().trim().max(500).optional().nullable(),
});

const productCreateSchema = z.object({
  id_kategori: z.coerce.number().int().positive('Kategori wajib dipilih.'),
  nama_produk: z.string().trim().min(2, 'Nama produk minimal 2 karakter.').max(150),
  deskripsi: z.string().trim().max(2000).optional().nullable(),
  harga: z.coerce.number().nonnegative('Harga tidak boleh negatif.').max(999999999),
  stok: z.coerce.number().int().min(0, 'Stok tidak boleh negatif.').default(0),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

const productUpdateSchema = z.object({
  id_kategori: z.coerce.number().int().positive('Kategori wajib dipilih.'),
  nama_produk: z.string().trim().min(2, 'Nama produk minimal 2 karakter.').max(150),
  deskripsi: z.string().trim().max(2000).optional().nullable(),
  harga: z.coerce.number().nonnegative('Harga tidak boleh negatif.').max(999999999),
  stok: z.coerce.number().int().min(0, 'Stok tidak boleh negatif.').optional(),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

const productStatusSchema = z.object({
  status: z.enum(['aktif', 'nonaktif']),
});

const stockAdjustSchema = z.object({
  id_produk: z.coerce.number().int().positive('Produk wajib dipilih.'),
  jenis: z.enum(['masuk', 'keluar', 'penyesuaian'], {
    errorMap: () => ({ message: 'Jenis transaksi stok harus masuk, keluar, atau penyesuaian.' }),
  }),
  jumlah: z.coerce.number().int().min(0, 'Jumlah tidak boleh negatif.'),
  keterangan: z.string().trim().min(2, 'Keterangan wajib diisi.').max(500),
  tanggal: z.string().trim().optional().nullable(),
}).superRefine((data, ctx) => {
  if (data.jenis !== 'penyesuaian' && data.jumlah < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Jumlah stok masuk/keluar minimal 1.',
      path: ['jumlah'],
    });
  }
});

module.exports = {
  idParamSchema,
  categoryBodySchema,
  productCreateSchema,
  productUpdateSchema,
  productStatusSchema,
  stockAdjustSchema,
};
