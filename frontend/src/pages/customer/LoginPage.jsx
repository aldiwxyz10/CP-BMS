import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../services/api';
import { useToast } from '../../components/Toast';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      showToast(`Selamat datang, ${user.nama}!`, 'success');
      if (user.actorType === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        const dest = location.state?.from?.pathname || '/katalog';
        navigate(dest, { replace: true });
      }
    } catch (err) {
      setError(getApiError(err, 'Email atau password salah.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800 }}>Masuk ke CP-BMS</h1>
          <p className="page-subtitle">Gunakan email dan password akun Anda.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className="form-input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.id"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="form-input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Memverifikasi...' : 'Masuk'}
          </button>
        </form>

        <p style={{ marginTop: 16, fontSize: '0.88rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Belum punya akun?{' '}
          <Link to="/daftar" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
