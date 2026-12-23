import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { Field, useToast } from '../components/ui';

export default function Register() {
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ nama: '', email: '', no_hp: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.password.length < 6) return setErr('Kata sandi minimal 6 karakter.');
    setBusy(true);
    try { await api.post('/auth/register', f); toast('Registrasi berhasil, silakan login.'); nav('/masuk'); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <div className="auth"><form className="card" onSubmit={submit}>
      <div className="brand"><i>☾</i><span>Cahaya Purnama</span></div>
      <h1>Buat akun pelanggan</h1><p className="muted" style={{ margin: '.3rem 0 1.2rem' }}>Akun dibutuhkan untuk berbelanja dan memantau pesanan.</p>
      {err && <div className="form-err" role="alert">{err}</div>}
      <Field label="Nama lengkap"><input required value={f.nama} onChange={set('nama')} /></Field>
      <Field label="Email"><input type="email" required value={f.email} onChange={set('email')} /></Field>
      <Field label="Nomor HP"><input required inputMode="tel" placeholder="08xxxxxxxxxx" value={f.no_hp} onChange={set('no_hp')} /></Field>
      <Field label="Kata sandi (minimal 6 karakter)"><input type="password" required value={f.password} onChange={set('password')} /></Field>
      <button className="btn" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>{busy ? 'Memproses...' : 'Daftar'}</button>
      <p className="muted" style={{ marginTop: '1rem', textAlign: 'center' }}>Sudah punya akun? <Link to="/masuk" style={{ color: 'var(--ac)', fontWeight: 700 }}>Masuk</Link></p>
    </form></div>
  );
}
