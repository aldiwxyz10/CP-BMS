import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import api from '../../services/api';
import { formatRupiah, getStockBadge } from '../../utils/format';

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/products?limit=4&sort=terbaru'),
      api.get('/categories'),
    ])
      .then(([prodRes, catRes]) => {
        setProducts(prodRes.data.data || []);
        setCategories(catRes.data.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      {/* Sesuai wireframe User 03/15: Heading + subheading + 1 banner lebar penuh */}
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2rem)', fontWeight: 800, marginBottom: 4 }}>
          Selamat datang di Cahaya Purnama
        </h1>
        <p className="page-subtitle">
          Temukan produk pilihan dan lakukan pemesanan dengan mudah.
        </p>
      </div>

      <section
        style={{
          background: 'linear-gradient(135deg, #14284B 0%, #1F3E72 100%)',
          color: '#FFFFFF',
          borderRadius: 16,
          padding: '44px 32px',
          textAlign: 'center',
          marginBottom: 34,
          boxShadow: 'var(--shadow)',
        }}
      >
        <div
          style={{
            fontSize: '0.78rem',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            opacity: 0.85,
            marginBottom: 8,
          }}
        >
          Informasi Toko Cahaya Purnama
        </div>
        <h2 style={{ fontSize: 'clamp(1.25rem, 2.4vw, 1.7rem)', fontWeight: 800, marginBottom: 10 }}>
          Kebutuhan Harian Lengkap — Kirim Reguler atau Ambil di Toko
        </h2>
        <p style={{ maxWidth: 620, margin: '0 auto 20px', opacity: 0.9 }}>
          Pesan langsung dari katalog online, bayar via transfer manual terverifikasi, dan pantau
          status pengiriman Anda kapan saja.
        </p>
        <Link to="/katalog" className="btn btn-accent">
          Belanja Sekarang
        </Link>
      </section>

      {/* Kategori Produk — grid 4 kolom sejajar sesuai wireframe */}
      <section style={{ marginBottom: 34 }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 14 }}>Kategori Produk</h2>
        {categories.length === 0 ? (
          <div className="card empty-state" style={{ padding: 20 }}>
            Belum ada kategori produk.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 14,
            }}
          >
            {categories.slice(0, 4).map((cat) => (
              <Link
                key={cat.id_kategori}
                to={`/katalog?category=${cat.slug}`}
                className="card"
                style={{
                  textAlign: 'center',
                  fontWeight: 700,
                  padding: '22px 16px',
                  transition: 'border-color 0.15s ease, transform 0.15s ease',
                }}
              >
                <div>{cat.nama_kategori}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-muted)', marginTop: 4 }}>
                  {cat.jumlah_produk} produk
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Produk Pilihan — grid 4 kolom dengan tombol Lihat Produk & Lihat Katalog */}
      <section>
        <div className="page-header" style={{ marginBottom: 14 }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Produk Pilihan</h2>
          <Link to="/katalog" className="btn btn-outline btn-sm">
            Lihat Katalog
          </Link>
        </div>

        {loading ? (
          <div className="empty-state">Memuat produk...</div>
        ) : products.length === 0 ? (
          <div className="card empty-state">Belum ada produk tersedia.</div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
              gap: 18,
            }}
          >
            {products.map((p) => {
              const badge = getStockBadge(p.stok_status);
              return (
                <div key={p.id_produk} className="product-card">
                  <Link to={`/produk/${p.slug}`} className="product-thumb">
                    {p.gambar_url ? (
                      <img src={p.gambar_url} alt={p.nama_produk} />
                    ) : (
                      <Package size={40} />
                    )}
                  </Link>
                  <div className="product-body">
                    <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{p.nama_produk}</div>
                    <div className="product-price">{formatRupiah(p.harga)}</div>
                    <div>
                      <span className={`badge ${badge.cls}`}>Stok: {p.stok}</span>
                    </div>
                    <Link
                      to={`/produk/${p.slug}`}
                      className="btn btn-outline btn-sm"
                      style={{ marginTop: 'auto', width: '100%' }}
                    >
                      Lihat Produk
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
