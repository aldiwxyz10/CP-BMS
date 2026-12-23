import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Package, Search } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatRupiah, getStockBadge } from '../../utils/format';

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'terbaru';
  const page = Number(searchParams.get('page') || 1);
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data.data || []));
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/products', {
        params: { search, category, sort, page, limit: 12 },
      });
      setProducts(res.data.data || []);
      setMeta(res.data.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, sort, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParam('search', searchInput.trim());
  };

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <div className="page-header">
        <div>
          <h1>Katalog Produk</h1>
          <p className="page-subtitle">Menampilkan {meta.total} produk aktif tersedia</p>
        </div>
      </div>

      <form className="filter-bar" onSubmit={handleSearchSubmit}>
        <div style={{ display: 'flex', gap: 8, flex: '1 1 260px' }}>
          <input
            type="text"
            className="form-input"
            style={{ width: '100%' }}
            placeholder="Cari nama produk atau deskripsi..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Search size={16} /> Cari
          </button>
        </div>

        <select
          className="form-select"
          value={category}
          onChange={(e) => updateParam('category', e.target.value)}
        >
          <option value="">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id_kategori} value={cat.slug}>
              {cat.nama_kategori}
            </option>
          ))}
        </select>

        <select
          className="form-select"
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value)}
        >
          <option value="terbaru">Terbaru</option>
          <option value="termurah">Harga Termurah</option>
          <option value="termahal">Harga Termahal</option>
          <option value="nama_asc">Nama A-Z</option>
          <option value="nama_desc">Nama Z-A</option>
        </select>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Memuat katalog produk...</div>
      ) : products.length === 0 ? (
        <div className="card empty-state">Produk tidak ditemukan. Coba ubah kata kunci atau filter.</div>
      ) : (
        <>
          <div className="product-grid">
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
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {p.nama_kategori}
                    </span>
                    <Link to={`/produk/${p.slug}`} style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                      {p.nama_produk}
                    </Link>
                    <div className="product-price">{formatRupiah(p.harga)}</div>
                    <div style={{ margin: '4px 0 8px' }}>
                      <span className={`badge ${badge.cls}`}>
                        Stok: {p.stok} ({badge.label})
                      </span>
                    </div>
                    <Link
                      to={`/produk/${p.slug}`}
                      className="btn btn-outline btn-sm"
                      style={{ marginTop: 'auto' }}
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 28 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page <= 1}
                onClick={() => updateParam('page', String(page - 1))}
              >
                Sebelumnya
              </button>
              <span style={{ alignSelf: 'center', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Halaman {page} dari {meta.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page >= meta.totalPages}
                onClick={() => updateParam('page', String(page + 1))}
              >
                Berikutnya
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
