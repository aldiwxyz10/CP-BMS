import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Package, Send, ShoppingCart } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah, getStockBadge } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';

export default function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { user, isCustomer } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const loadComments = (productId) => {
    setCommentLoading(true);
    api
      .get(`/comments/product/${productId}`)
      .then((res) => setComments(res.data.data || []))
      .catch(() => setComments([]))
      .finally(() => setCommentLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    setError('');
    setComments([]);
    api
      .get(`/products/${idOrSlug}`)
      .then((res) => {
        const data = res.data.data;
        setProduct(data);
        setQty(data?.stok > 0 ? 1 : 0);
        if (data?.id_produk) {
          loadComments(data.id_produk);
        }
      })
      .catch((err) => setError(getApiError(err, 'Produk tidak ditemukan.')))
      .finally(() => setLoading(false));
  }, [idOrSlug]);

  const handleQtyChange = (val) => {
    const n = Number(val);
    if (!product || Number.isNaN(n)) return;
    if (n < 1) setQty(1);
    else if (n > product.stok) setQty(product.stok);
    else setQty(n);
  };

  const ensureCustomerLogin = () => {
    if (!user) {
      showToast('Silakan login sebagai pelanggan terlebih dahulu.', 'warning');
      navigate('/login');
      return false;
    }
    if (!isCustomer) {
      showToast('Fitur belanja hanya tersedia untuk akun Pelanggan.', 'error');
      return false;
    }
    return true;
  };

  const handleAddToCart = async () => {
    if (!ensureCustomerLogin()) return;
    if (!product || product.stok <= 0 || qty < 1) {
      showToast('Stok produk sedang habis.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/cart', { id_produk: product.id_produk, jumlah: qty });
      showToast(`"${product.nama_produk}" ditambahkan ke keranjang.`, 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyNow = () => {
    if (!ensureCustomerLogin()) return;
    if (!product || product.stok <= 0 || qty < 1) {
      showToast('Stok produk sedang habis.', 'error');
      return;
    }
    navigate('/checkout', {
      state: {
        directItem: {
          id_produk: product.id_produk,
          nama_produk: product.nama_produk,
          harga: product.harga,
          jumlah: qty,
          gambar_url: product.gambar_url,
          stok: product.stok,
        },
      },
    });
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Silakan login sebagai pelanggan untuk menulis komentar.', 'warning');
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      showToast('Hanya akun Pelanggan yang dapat mengirim komentar produk.', 'error');
      return;
    }
    const trimmed = commentText.trim();
    if (trimmed.length < 3) {
      showToast('Komentar minimal 3 karakter.', 'warning');
      return;
    }

    setCommentSubmitting(true);
    try {
      const res = await api.post(`/comments/product/${product.id_produk}`, {
        isi_komentar: trimmed,
      });
      setComments((prev) => [res.data.data, ...prev]);
      setCommentText('');
      showToast('Komentar berhasil dikirim.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setCommentSubmitting(false);
    }
  };

  if (loading) return <div className="container empty-state">Memuat detail produk...</div>;
  if (error || !product) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        <div className="alert alert-error">{error || 'Produk tidak ditemukan.'}</div>
        <Link to="/katalog" className="btn btn-outline">
          <ArrowLeft size={16} /> Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const badge = getStockBadge(product.stok_status);

  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 40 }}>
      <Link to="/katalog" className="btn btn-outline btn-sm" style={{ marginBottom: 18 }}>
        <ArrowLeft size={15} /> Kembali ke Katalog
      </Link>

      <div className="card detail-grid">
        <div className="product-thumb" style={{ borderRadius: 'var(--radius)' }}>
          {product.gambar_url ? (
            <img src={product.gambar_url} alt={product.nama_produk} />
          ) : (
            <Package size={64} />
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <span className="badge badge-accent">{product.nama_kategori}</span>
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{product.nama_produk}</h1>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)' }}>
            {formatRupiah(product.harga)}
          </div>
          <div>
            <span className={`badge ${badge.cls}`}>
              Stok tersedia: {product.stok} ({badge.label})
            </span>
          </div>
          <p style={{ color: 'var(--text-muted)', whiteSpace: 'pre-line' }}>
            {product.deskripsi || 'Tidak ada deskripsi tambahan untuk produk ini.'}
          </p>

          <div className="form-group" style={{ maxWidth: 180, marginTop: 8 }}>
            <label className="form-label" htmlFor="qty">Jumlah Pembelian</label>
            <input
              id="qty"
              type="number"
              className="form-input"
              min={1}
              max={Math.max(1, product.stok)}
              value={qty}
              disabled={product.stok <= 0}
              onChange={(e) => handleQtyChange(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={product.stok <= 0 || submitting}
              onClick={handleAddToCart}
            >
              <ShoppingCart size={16} /> Tambah ke Keranjang
            </button>
            <button
              type="button"
              className="btn btn-accent"
              disabled={product.stok <= 0 || submitting}
              onClick={handleBuyNow}
            >
              Beli Sekarang
            </button>
          </div>
        </div>
      </div>

      {/* Bagian Komentar Produk */}
      <div className="card" style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <MessageSquare size={18} color="var(--primary)" />
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
            Komentar & Pertanyaan ({comments.length})
          </h2>
        </div>

        <form onSubmit={handleCommentSubmit} style={{ marginBottom: 20 }}>
          <div className="form-group" style={{ marginBottom: 10 }}>
            <textarea
              className="form-input"
              rows={3}
              placeholder={
                isCustomer
                  ? 'Tulis komentar atau pertanyaan Anda tentang produk ini...'
                  : 'Login sebagai pelanggan untuk menulis komentar...'
              }
              value={commentText}
              disabled={commentSubmitting || (!user ? false : !isCustomer)}
              onChange={(e) => setCommentText(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={commentSubmitting || (user && !isCustomer)}
          >
            <Send size={14} /> {commentSubmitting ? 'Mengirim...' : 'Kirim Komentar'}
          </button>
        </form>

        {commentLoading ? (
          <div className="empty-state" style={{ padding: '16px 0' }}>Memuat komentar...</div>
        ) : comments.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            Belum ada komentar untuk produk ini. Jadilah yang pertama berkomentar!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {comments.map((c) => (
              <div
                key={c.id_komentar}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-soft, var(--bg))',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 4,
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ fontSize: '0.92rem' }}>{c.nama_pelanggan}</strong>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {formatDateTime(c.created_at)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.92rem', whiteSpace: 'pre-line' }}>
                  {c.isi_komentar}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
