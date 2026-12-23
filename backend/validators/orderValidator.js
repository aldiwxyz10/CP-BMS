const { z } = require('zod');

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID harus berupa angka bulat positif.'),
});

const idPesananParamSchema = z.object({
  idPesanan: z.coerce.number().int().positive('ID pesanan harus berupa angka bulat positif.'),
});

const addCartItemSchema = z.object({
  id_produk: z.coerce.number().int().positive('Produk wajib dipilih.'),
  jumlah: z.coerce.number().int().min(1, 'Jumlah minimal 1.').max(999),
});

const updateCartItemSchema = z.object({
  jumlah: z.coerce.number().int().min(1, 'Jumlah minimal 1.').max(999),
});

const createOrderSchema = z.object({
  nama_penerima: z.string().trim().min(2, 'Nama penerima minimal 2 karakter.').max(100),
  hp_penerima: z.string().trim().min(8, 'Nomor HP penerima tidak valid.').max(20),
  email_penerima: z.string().trim().toLowerCase().email('Email penerima tidak valid.').max(120),
  alamat_kirim: z.string().trim().min(5, 'Alamat lengkap wajib diisi.').max(1000),
  kodepos_penerima: z.string().trim().min(4, 'Kode pos tidak valid.').max(10),
  id_metode_pengiriman: z.coerce.number().int().positive('Metode pengiriman wajib dipilih.'),
  catatan: z.string().trim().max(500).optional().nullable(),
  from_cart: z.boolean().optional().default(true),
  direct_item: z
    .object({
      id_produk: z.coerce.number().int().positive(),
      jumlah: z.coerce.number().int().min(1).max(999),
    })
    .optional()
    .nullable(),
});

const updateOrderStatusSchema = z.object({
  status_pesanan: z.enum(['menunggu', 'diproses', 'dikirim', 'selesai', 'dibatalkan'], {
    errorMap: () => ({ message: 'Status pesanan tidak valid.' }),
  }),
});

const updateShippingSchema = z.object({
  ekspedisi: z.string().trim().min(2, 'Nama ekspedisi wajib diisi.').max(100).optional(),
  no_resi: z.string().trim().max(100).optional().nullable(),
  status_kirim: z
    .enum(['diproses', 'diserahkan_kurir', 'dalam_perjalanan', 'diterima'])
    .optional(),
  catatan_kirim: z.string().trim().max(500).optional().nullable(),
});

const submitPaymentSchema = z.object({
  nama_bank: z.string().trim().min(2, 'Nama bank pengirim wajib diisi.').max(80),
  nama_pengirim: z.string().trim().min(2, 'Nama pemilik rekening pengirim wajib diisi.').max(100),
  jumlah_bayar: z.coerce.number().positive('Nominal transfer harus lebih dari 0.'),
});

const verifyPaymentSchema = z.object({
  status_bayar: z.enum(['valid', 'ditolak'], {
    errorMap: () => ({ message: 'Status verifikasi harus "valid" atau "ditolak".' }),
  }),
  alasan_tolak: z.string().trim().max(500).optional().nullable(),
});

module.exports = {
  idParamSchema,
  idPesananParamSchema,
  addCartItemSchema,
  updateCartItemSchema,
  createOrderSchema,
  updateOrderStatusSchema,
  updateShippingSchema,
  submitPaymentSchema,
  verifyPaymentSchema,
};
