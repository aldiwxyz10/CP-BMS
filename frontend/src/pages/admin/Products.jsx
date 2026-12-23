import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, ImageOff, Search } from 'lucide-react';
import api, { unwrap, errMsg } from '../../services/api';
import { rupiah, imgUrl } from '../../utils/format';
import { Modal, Confirm, Field, Spinner, Empty, ErrorBox, Badge, Pager, useToast } from '../../components/ui';

const blank = { nama_produk: '', id_kategori: '', harga: '', stok: 0, status: 'aktif', deskripsi: '' };

export default function Products() {
  const toast = useToast();
  const [cats, setCats] = useState([]);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null);
  const [file, setFile] = useState(null);
  const [fe, setFe] = useState('');
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { unwrap(api.get('/categories')).then(setCats).catch(() => {}); }, []);
  useEffect(() => { const id = setTimeout(() => { setDq(q); setPage(1); }, 300); return () => clearTimeout(id); }, [q]);
  const load = () => { setErr(''); unwrap(api.get('/admin/products', { params: { q: dq, page, limit: 10 } })).then(setData).catch((e) => setErr(errMsg(e))); };
  useEffect(load, [dq, page]);

  const open = (p) => { setFe(''); setFile(null); setForm(p ? { ...p } : { ...blank, id_kategori: cats[0]?.id_kategori || '' }); };
  const pick = (e) => {
    const f = e.target.files[0]; if (!f) return setFile(null);
    if (!['image/jpeg', 'image/png'].includes(f.type) || f.size > 2 * 1024 * 1024) { setFe('Format/Ukuran file tidak didukung. Gunakan JPG atau PNG, maksimal 2 MB.'); e.target.value = ''; return; }
    setFe(''); setFile(f);
  };
  const save = async (e) => {
    e.preventDefault(); setFe('');
    if (!(Number(form.harga) > 0)) return setFe('Harga harus lebih dari 0.');
    if (Number(form.stok) < 0 || form.stok === '') return setFe('Stok tidak boleh kosong atau negatif.');
    const fd = new FormData();
    ['nama_produk', 'id_kategori', 'harga', 'stok', 'status', 'deskripsi'].forEach((k) => fd.append(k, form[k] ?? ''));
    if (file) fd.append('gambar', file);
    setBusy(true);
    try {
      form.id_produk ? await api.put(`/admin/products/${form.id_produk}`, fd) : await api.post('/admin/products', fd);
      toast('Produk disimpan.'); setForm(null); load();
    } catch (x) { setFe(errMsg(x)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/admin/products/${del.id_produk}`); toast('Produk dihapus.'); setDel(null); load(); }
    catch (x) { toast(errMsg(x), 'er'); setDel(null); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <div className="page-h row sp"><div><h1>Produk</h1><p>Atur harga, stok, foto, dan status tayang di katalog.</p></div>
        <button className="btn" onClick={() => open()} disabled={!cats.length} title={!cats.length ? 'Buat kategori terlebih dahulu' : ''}><Plus size={17} />Tambah produk</button></div>
      <div className="card">
        <div style={{ position: 'relative', maxWidth: 320, marginBottom: '.8rem' }}><Search size={17} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--mu)' }} />
          <input style={{ paddingLeft: 38 }} placeholder="Cari nama produk" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {err ? <ErrorBox message={err} onRetry={load} /> : !data ? <Spinner /> : !data.items.length ? <Empty title="Produk tidak ditemukan" hint="Tambahkan produk atau ubah kata kunci." /> : (
          <>
            <div className="table-wrap"><table><thead><tr><th></th><th>Nama</th><th>Kategori</th><th className="num">Harga</th><th className="num">Stok</th><th>Status</th><th></th></tr></thead><tbody>
              {data.items.map((p) => <tr key={p.id_produk}>
                <td>{p.gambar ? <img className="thumb" src={imgUrl(p.gambar)} alt="" /> : <div className="thumb"><ImageOff size={18} /></div>}</td>
                <td><b>{p.nama_produk}</b></td><td className="muted">{p.nama_kategori}</td><td className="num">{rupiah(p.harga)}</td>
                <td className="num"><Badge tone={p.stok <= 5 ? 'er' : 'neutral'}>{p.stok}</Badge></td>
                <td><Badge tone={p.status === 'aktif' ? 'ok' : 'neutral'}>{p.status === 'aktif' ? 'Aktif' : 'Nonaktif'}</Badge></td>
                <td className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}><button className="icon-btn" aria-label="Ubah" onClick={() => open(p)}><Pencil size={17} /></button>
                  <button className="icon-btn" aria-label="Hapus" onClick={() => setDel(p)}><Trash2 size={17} /></button></td></tr>)}
            </tbody></table></div>
            <Pager page={data.page} pages={data.pages} onChange={setPage} />
          </>
        )}
      </div>
      {form && <Modal wide title={form.id_produk ? 'Ubah produk' : 'Tambah produk'} onClose={() => setForm(null)}>
        <form onSubmit={save}>{fe && <div className="form-err" role="alert">{fe}</div>}
          <div className="grid g-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
            <Field label="Nama produk"><input required value={form.nama_produk} onChange={set('nama_produk')} /></Field>
            <Field label="Kategori"><select required value={form.id_kategori} onChange={set('id_kategori')}>{cats.map((c) => <option key={c.id_kategori} value={c.id_kategori}>{c.nama_kategori}</option>)}</select></Field>
            <Field label="Harga (Rp)"><input type="number" min="1" required value={form.harga} onChange={set('harga')} /></Field>
            <Field label={form.id_produk ? 'Stok (perubahan tercatat di riwayat)' : 'Stok awal'}><input type="number" min="0" required value={form.stok} onChange={set('stok')} /></Field>
            <Field label="Status"><select value={form.status} onChange={set('status')}><option value="aktif">Aktif (tampil di katalog)</option><option value="nonaktif">Nonaktif</option></select></Field>
            <Field label="Foto produk (JPG/PNG, maks 2 MB)"><input type="file" accept=".jpg,.jpeg,.png" onChange={pick} /></Field>
          </div>
          <Field label="Deskripsi"><textarea rows={3} value={form.deskripsi || ''} onChange={set('deskripsi')} /></Field>
          <div className="row end"><button type="button" className="btn ghost" onClick={() => setForm(null)}>Batal</button><button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button></div>
        </form></Modal>}
      {del && <Confirm danger title="Hapus produk" message={`Hapus produk "${del.nama_produk}"? Produk yang sudah pernah terjual tidak dapat dihapus, ubah statusnya menjadi nonaktif.`} confirmText="Hapus" busy={busy} onConfirm={remove} onClose={() => setDel(null)} />}
    </>
  );
}
