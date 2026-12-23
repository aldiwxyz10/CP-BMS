import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api, { unwrap, errMsg } from '../../services/api';
import { Modal, Confirm, Field, Spinner, Empty, ErrorBox, useToast } from '../../components/ui';

export default function Categories() {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);     // null | {id?, nama_kategori, deskripsi}
  const [del, setDel] = useState(null);
  const [fe, setFe] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => { setErr(''); unwrap(api.get('/categories')).then(setRows).catch((e) => setErr(errMsg(e))); };
  useEffect(load, []);

  const save = async (e) => {
    e.preventDefault(); setFe(''); setBusy(true);
    const body = { nama_kategori: form.nama_kategori, deskripsi: form.deskripsi || '' };
    try {
      form.id_kategori ? await api.put(`/categories/${form.id_kategori}`, body) : await api.post('/categories', body);
      toast('Kategori disimpan.'); setForm(null); load();
    } catch (x) { setFe(errMsg(x)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/categories/${del.id_kategori}`); toast('Kategori dihapus.'); setDel(null); load(); }
    catch (x) { toast(errMsg(x), 'er'); setDel(null); } finally { setBusy(false); }
  };

  const list = (rows || []).filter((r) => r.nama_kategori.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="page-h row sp"><div><h1>Kategori</h1><p>Kelompokkan produk agar mudah dicari pelanggan.</p></div>
        <button className="btn" onClick={() => setForm({ nama_kategori: '', deskripsi: '' })}><Plus size={17} />Tambah kategori</button></div>
      <div className="card">
        <input style={{ maxWidth: 300, marginBottom: '.8rem' }} placeholder="Cari kategori" value={q} onChange={(e) => setQ(e.target.value)} />
        {err ? <ErrorBox message={err} onRetry={load} /> : !rows ? <Spinner /> : !list.length ? <Empty title="Belum ada kategori" hint="Tambahkan kategori pertama Anda." /> : (
          <div className="table-wrap"><table><thead><tr><th>Nama</th><th>Deskripsi</th><th className="num">Produk</th><th></th></tr></thead><tbody>
            {list.map((c) => <tr key={c.id_kategori}><td><b>{c.nama_kategori}</b></td><td className="muted">{c.deskripsi || '-'}</td><td className="num">{c.jumlah_produk}</td>
              <td className="row" style={{ justifyContent: 'flex-end' }}><button className="icon-btn" aria-label="Ubah" onClick={() => setForm(c)}><Pencil size={17} /></button>
                <button className="icon-btn" aria-label="Hapus" onClick={() => setDel(c)}><Trash2 size={17} /></button></td></tr>)}
          </tbody></table></div>
        )}
      </div>
      {form && <Modal title={form.id_kategori ? 'Ubah kategori' : 'Tambah kategori'} onClose={() => setForm(null)}>
        <form onSubmit={save}>{fe && <div className="form-err" role="alert">{fe}</div>}
          <Field label="Nama kategori"><input required autoFocus value={form.nama_kategori} onChange={(e) => setForm({ ...form, nama_kategori: e.target.value })} /></Field>
          <Field label="Deskripsi"><textarea rows={3} value={form.deskripsi || ''} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} /></Field>
          <div className="row end"><button type="button" className="btn ghost" onClick={() => setForm(null)}>Batal</button><button className="btn" disabled={busy}>Simpan</button></div>
        </form></Modal>}
      {del && <Confirm danger title="Hapus kategori" message={`Hapus kategori "${del.nama_kategori}"? Tindakan ini tidak dapat dibatalkan.`} confirmText="Hapus" busy={busy} onConfirm={remove} onClose={() => setDel(null)} />}
    </>
  );
}
