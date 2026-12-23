import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../services/api';
import { Field } from '../components/ui';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const u = await login(f.email, f.password); nav(u.role === 'pelanggan' ? '/' : '/admin', { replace: true }); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <div className="auth"><form className="card" onSubmit={submit}>
      <div className="brand"><i>☾</i><span>Cahaya Purnama</span></div>
      <h1>Masuk ke akun Anda</h1><p className="muted" style={{ margin: '.3rem 0 1.2rem' }}>Pelanggan dan admin toko masuk dari halaman yang sama.</p>
      {err && <div className="form-err" role="alert">{err}</div>}
      <Field label="Email"><input type="email" required autoFocus placeholder="email@contoh.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="Kata sandi"><input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <button className="btn" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>{busy ? 'Memproses...' : 'Masuk'}</button>
      <p className="muted" style={{ marginTop: '1rem', textAlign: 'center' }}>Belum punya akun? <Link to="/daftar" style={{ color: 'var(--ac)', fontWeight: 700 }}>Daftar</Link></p>
    </form></div>
  );
}
