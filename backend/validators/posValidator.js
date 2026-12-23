const { z } = require('zod');

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID harus berupa angka bulat positif.'),
});

const createPosTransactionSchema = z.object({
  items: z
    .array(
      z.object({
        id_produk: z.coerce.number().int().positive('ID produk tidak valid.'),
        jumlah: z.coerce.number().int().min(1, 'Jumlah minimal 1.').max(999),
      })
    )
    .min(1, 'Keranjang kasir tidak boleh kosong.'),
  metode_bayar: z.enum(['tunai', 'transfer'], {
    errorMap: () => ({ message: 'Metode pembayaran harus tunai atau transfer.' }),
  }),
  jumlah_bayar: z.coerce.number().min(0, 'Nominal pembayaran tidak boleh negatif.'),
  id_pelanggan: z.coerce.number().int().positive().optional().nullable(),
  catatan: z.string().trim().max(500).optional().nullable(),
});

module.exports = { idParamSchema, createPosTransactionSchema };
