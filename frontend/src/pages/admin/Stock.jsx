import { useEffect, useState } from 'react';
import api, { unwrap, errMsg } from '../../services/api';
import { tanggal } from '../../utils/format';
import { Field, Spinner, Empty, ErrorBox, Badge, useToast } from '../../components/ui';

const SUMBER = { manual: 'Manual', pos: 'Kasir (POS)', online: 'Pesanan online', pembatalan: 'Pembatalan' };

export default function Stock() {
  const toast = useToast();
  const [stock, setStock] = useState(null);
  const [hist, setHist] = useState(null);
  const [err, setErr] = useState('');
  const [fe, setFe] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ id_produk: '', jenis: 'masuk', jumlah: '', keterangan: '' });
  const [fj, setFj] = useState('');

  const load = () => {
    setErr('');
    Promise.all([unwrap(api.get('/admin/stock')), unwrap(api.get('/admin/stock/history', { params: { jenis: fj || undefined } }))])
      .then(([s, h]) => { setStock(s); setHist(h); setF((x) => ({ ...x, id_produk: x.id_produk || s.items[0]?.id_produk || '' })); }).catch((e) => setErr(errMsg(e)));
  };
  useEffect(load, [fj]);

  const save = async (e) => {
    e.preventDefault(); setFe('');
    if (!(Number(f.jumlah) > 0)) return setFe('Jumlah harus lebih dari 0.');
    setBusy(true);
    try { await api.post('/admin/stock/adjust', f); toast('Stok diperbarui.'); setF({ ...f, jumlah: '', keterangan: '' }); load(); }
    catch (x) { setFe(errMsg(x)); } finally { setBusy(false); }
  };

  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!stock || !hist) return <Spinner />;
  return (
    <>
      <div className="page-h"><h1>Stok barang</h1><p>Stok berkurang otomatis saat ada penjualan. Penyesuaian manual selalu masuk ke riwayat.</p></div>
      <div className="grid g-2">
        <div className="card"><h2 style={{ marginBottom: '.6rem' }}>Stok saat ini</h2>
          {!stock.items.length ? <Empty title="Belum ada produk" /> : <div className="table-wrap" style={{ maxHeight: 360 }}><table><thead><tr><th>Produk</th><th className="num">Stok</th><th>Status</th></tr></thead><tbody>
            {stock.items.map((i) => <tr key={i.id_produk}><td>{i.nama_produk}</td><td className="num">{i.stok}</td><td><Badge tone={i.status_stok === 'aman' ? 'ok' : 'er'}>{i.status_stok === 'aman' ? 'Aman' : 'Menipis'}</Badge></td></tr>)}</tbody></table></div>}
          <p className="muted" style={{ marginTop: '.6rem', fontSize: '.85rem' }}>Stok dianggap menipis jika sama dengan atau kurang dari {stock.batas_menipis}.</p></div>
        <form className="card" onSubmit={save}><h2 style={{ marginBottom: '.8rem' }}>Sesuaikan stok</h2>
          {fe && <div className="form-err" role="alert">{fe}</div>}
          <Field label="Produk"><select value={f.id_produk} onChange={(e) => setF({ ...f, id_produk: e.target.value })}>{stock.items.map((i) => <option key={i.id_produk} value={i.id_produk}>{i.nama_produk} (stok {i.stok})</option>)}</select></Field>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}><Field label="Jenis"><select value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })}><option value="masuk">Stok masuk</option><option value="keluar">Stok keluar</option></select></Field></div>
            <div style={{ flex: 1 }}><Field label="Jumlah"><input type="number" min="1" value={f.jumlah} onChange={(e) => setF({ ...f, jumlah: e.target.value })} /></Field></div></div>
          <Field label="Keterangan"><input placeholder="Contoh: barang datang dari supplier" value={f.keterangan} onChange={(e) => setF({ ...f, keterangan: e.target.value })} /></Field>
          <button className="btn" disabled={busy || !f.id_produk}>{busy ? 'Menyimpan...' : 'Simpan penyesuaian'}</button></form>
      </div>
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="row sp"><h2>Riwayat perubahan stok</h2>
          <select style={{ width: 'auto' }} value={fj} onChange={(e) => setFj(e.target.value)}><option value="">Semua jenis</option><option value="masuk">Stok masuk</option><option value="keluar">Stok keluar</option></select></div>
        {!hist.length ? <Empty title="Belum ada riwayat" /> : <div className="table-wrap"><table><thead><tr><th>Tanggal</th><th>Produk</th><th>Jenis</th><th className="num">Jumlah</th><th>Sumber</th><th>Keterangan</th></tr></thead><tbody>
          {hist.map((h) => <tr key={h.id_kelola}><td>{tanggal(h.tanggal)}</td><td>{h.nama_produk}</td><td><Badge tone={h.jenis === 'masuk' ? 'ok' : 'wr'}>{h.jenis === 'masuk' ? 'Masuk' : 'Keluar'}</Badge></td>
            <td className="num">{h.jumlah}</td><td>{SUMBER[h.sumber]}</td><td className="muted">{h.keterangan || '-'}</td></tr>)}</tbody></table></div>}
      </div>
    </>
  );
}
