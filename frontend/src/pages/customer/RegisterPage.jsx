import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../services/api';
import { useToast } from '../../components/Toast';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ nama: '', email: '', no_hp: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      showToast('Registrasi berhasil! Silakan login.', 'success');
      navigate('/login');
    } catch (err) {
      setError(getApiError(err, 'Registrasi gagal.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800 }}>Daftar Akun Pelanggan</h1>
          <p className="page-subtitle">Buat akun untuk berbelanja dan melacak pesanan Anda.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="nama">Nama Lengkap</label>
            <input
              id="nama"
              name="nama"
              className="form-input"
              required
              minLength={2}
              value={form.nama}
              onChange={handleChange}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              className="form-input"
              required
              value={form.email}
              onChange={handleChange}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="no_hp">Nomor HP</label>
            <input
              id="no_hp"
              name="no_hp"
              className="form-input"
              required
              minLength={8}
              value={form.no_hp}
              onChange={handleChange}
              placeholder="08xxxxxxxxxx"
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password (min. 6 karakter)</label>
            <input
              id="password"
              name="password"
              type="password"
              className="form-input"
              required
              minLength={6}
              value={form.password}
              onChange={handleChange}
            />
          </div>

          <button type="submit" className="btn btn-accent" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Mendaftarkan...' : 'Daftar'}
          </button>
        </form>

        <p style={{ marginTop: 16, fontSize: '0.88rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Sudah punya akun?{' '}
          <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
