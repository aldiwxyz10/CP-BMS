export function formatRupiah(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function getStockBadge(status) {
  if (status === 'habis') return { label: 'Habis', cls: 'badge-danger' };
  if (status === 'menipis') return { label: 'Menipis', cls: 'badge-warning' };
  return { label: 'Aman', cls: 'badge-success' };
}

export function getOrderBadge(status) {
  switch (status) {
    case 'selesai':
      return { label: 'Selesai', cls: 'badge-success' };
    case 'dikirim':
      return { label: 'Dikirim', cls: 'badge-accent' };
    case 'diproses':
      return { label: 'Diproses', cls: 'badge-warning' };
    case 'dibatalkan':
      return { label: 'Dibatalkan', cls: 'badge-danger' };
    default:
      return { label: 'Menunggu', cls: 'badge-neutral' };
  }
}

export function getPaymentBadge(status) {
  switch (status) {
    case 'valid':
      return { label: 'Valid', cls: 'badge-success' };
    case 'ditolak':
      return { label: 'Ditolak', cls: 'badge-danger' };
    case 'menunggu':
      return { label: 'Menunggu Konfirmasi', cls: 'badge-warning' };
    default:
      return { label: 'Belum Bayar', cls: 'badge-neutral' };
  }
}

export const SHIPPING_STEPS = [
  { key: 'diproses', label: 'Pesanan diproses' },
  { key: 'diserahkan_kurir', label: 'Paket diserahkan ke kurir' },
  { key: 'dalam_perjalanan', label: 'Dalam perjalanan' },
  { key: 'diterima', label: 'Paket diterima' },
];
