import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { unwrap, errMsg } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Spinner, ErrorBox, Badge, Empty } from '../../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const [stock, setStock] = useState(null);
  const [prod, setProd] = useState(null);
  const [err, setErr] = useState('');
  const load = () => {
    setErr('');
    Promise.all([unwrap(api.get('/admin/stock')), unwrap(api.get('/admin/products', { params: { limit: 1 } }))])
      .then(([s, p]) => { setStock(s); setProd(p); }).catch((e) => setErr(errMsg(e)));
  };
  useEffect(load, []);
  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!stock) return <Spinner />;
  const low = stock.items.filter((i) => i.status_stok === 'menipis');
  return (
    <>
      <div className="page-h"><h1>Halo, {user.nama.split(' ')[0]}</h1><p>Ringkasan operasional toko hari ini.</p></div>
      <div className="grid g-stats">
        <div className="card stat"><span className="muted">Total produk</span><b>{prod.total}</b></div>
        <div className="card stat"><span className="muted">Produk stok menipis</span><b style={{ color: low.length ? 'var(--er)' : 'inherit' }}>{low.length}</b></div>
        <div className="card stat"><span className="muted">Penjualan, pesanan, dan pembayaran</span><b style={{ fontSize: '1rem', marginTop: '.5rem' }}>Menyusul di Sprint 2 dan 3</b></div>
      </div>
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="row sp"><h2>Produk dengan stok menipis</h2><Link to="/admin/stok" className="btn ghost sm">Kelola stok</Link></div>
        {!low.length ? <Empty title="Semua stok aman" /> : (
          <div className="table-wrap"><table><thead><tr><th>Produk</th><th className="num">Stok</th><th>Status</th></tr></thead>
            <tbody>{low.map((i) => <tr key={i.id_produk}><td>{i.nama_produk}</td><td className="num">{i.stok}</td><td><Badge tone="er">Menipis</Badge></td></tr>)}</tbody></table></div>
        )}
      </div>
    </>
  );
}
