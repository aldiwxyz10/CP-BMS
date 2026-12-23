import { useEffect, useState } from 'react';
import { Search, ImageOff } from 'lucide-react';
import api, { unwrap, errMsg } from '../../services/api';
import { rupiah, imgUrl } from '../../utils/format';
import { Spinner, Empty, ErrorBox, Badge, Pager } from '../../components/ui';

export default function Catalog() {
  const [cats, setCats] = useState([]);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [kategori, setKategori] = useState('');
  const [sort, setSort] = useState('terbaru');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => { unwrap(api.get('/categories')).then(setCats).catch(() => {}); }, []);
  useEffect(() => { const id = setTimeout(() => { setDebounced(q); setPage(1); }, 300); return () => clearTimeout(id); }, [q]);
  const load = () => {
    setErr(''); setData(null);
    unwrap(api.get('/products', { params: { q: debounced, kategori, sort, page, limit: 12 } })).then(setData).catch((e) => setErr(errMsg(e)));
  };
  useEffect(load, [debounced, kategori, sort, page]);

  return (
    <>
      <section className="hero">
        <h1>Perlengkapan rumah, tinggal pilih.</h1>
        <p>Ember, wadah, alat kebersihan, dan alat tulis dari Toko Cahaya Purnama. Pesan dari rumah, kami siapkan dan kirim.</p>
        <div className="row">
          <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: 420 }}>
            <Search size={17} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mu)' }} />
            <input style={{ paddingLeft: 38 }} placeholder="Cari nama produk" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select style={{ width: 'auto' }} value={kategori} onChange={(e) => { setKategori(e.target.value); setPage(1); }}>
            <option value="">Semua kategori</option>{cats.map((c) => <option key={c.id_kategori} value={c.id_kategori}>{c.nama_kategori}</option>)}
          </select>
          <select style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="terbaru">Terbaru</option><option value="termurah">Harga terendah</option><option value="termahal">Harga tertinggi</option><option value="nama">Nama A-Z</option>
          </select>
        </div>
      </section>
      {err ? <ErrorBox message={err} onRetry={load} /> : !data ? <Spinner /> : !data.items.length ? <Empty title="Produk tidak ditemukan" hint="Coba kata kunci atau kategori lain." /> : (
        <>
          <div className="grid g-prod">
            {data.items.map((p) => (
              <article key={p.id_produk} className="pc">
                <div className="img">{p.gambar ? <img src={imgUrl(p.gambar)} alt={p.nama_produk} loading="lazy" /> : <ImageOff size={30} />}</div>
                <div className="body">
                  <span className="muted" style={{ fontSize: '.8rem' }}>{p.nama_kategori}</span>
                  <h3>{p.nama_produk}</h3>
                  <div className="row sp" style={{ marginTop: 'auto' }}><span className="price">{rupiah(p.harga)}</span>
                    {p.stok > 0 ? <Badge tone={p.stok <= 5 ? 'wr' : 'ok'}>Stok {p.stok}</Badge> : <Badge tone="er">Habis</Badge>}</div>
                </div>
              </article>
            ))}
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}
