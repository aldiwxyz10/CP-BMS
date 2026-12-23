import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../services/api';
import { useToast } from '../../components/Toast';

export default function AdminLoginPage() {
  const { adminLogin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await adminLogin(email, password);
      showToast(`Login berhasil sebagai ${user.role}.`, 'success');
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Email atau password admin salah.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ minHeight: '100vh' }}>
      <div className="auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <span className="brand-mark">CP</span>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Login Admin CP-BMS</h1>
            <p className="page-subtitle">Panel Operasional Toko Cahaya Purnama</p>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              className="form-input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@cahayapurnama.id"
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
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

        <p style={{ marginTop: 16, fontSize: '0.84rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Link to="/">Kembali ke Website Pelanggan</Link>
        </p>
      </div>
    </div>
  );
}
