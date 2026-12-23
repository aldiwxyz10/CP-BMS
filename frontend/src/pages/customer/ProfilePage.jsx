import React, { useState } from 'react';
import api, { getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';

export default function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    nama: user?.nama || '',
    email: user?.email || '',
    no_hp: user?.no_hp || '',
    alamat: user?.alamat || '',
    kodepos: user?.kodepos || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    password_lama: '',
    password_baru: '',
    konfirmasi_password: '',
  });
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put('/auth/profile', profileForm);
      await refreshMe();
      showToast('Profil berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.password_baru !== pwdForm.konfirmasi_password) {
      showToast('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      await api.put('/auth/password', pwdForm);
      setPwdForm({ password_lama: '', password_baru: '', konfirmasi_password: '' });
      showToast('Password berhasil diubah.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <div className="page-header">
        <div>
          <h1>Profil Akun</h1>
          <p className="page-subtitle">Perbarui biodata pengiriman (UI-28) dan keamanan password (UI-29).</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
        <div className="card">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 14 }}>Data Diri</h2>
          <form onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label className="form-label">Nama Lengkap</label>
              <input
                className="form-input"
                required
                value={profileForm.nama}
                onChange={(e) => setProfileForm({ ...profileForm, nama: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-input"
                required
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Nomor HP</label>
              <input
                className="form-input"
                required
                value={profileForm.no_hp}
                onChange={(e) => setProfileForm({ ...profileForm, no_hp: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Alamat</label>
              <textarea
                className="form-textarea"
                value={profileForm.alamat}
                onChange={(e) => setProfileForm({ ...profileForm, alamat: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Kode Pos</label>
              <input
                className="form-input"
                value={profileForm.kodepos}
                onChange={(e) => setProfileForm({ ...profileForm, kodepos: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 14 }}>Ubah Password</h2>
          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label className="form-label">Password Saat Ini</label>
              <input
                type="password"
                className="form-input"
                required
                value={pwdForm.password_lama}
                onChange={(e) => setPwdForm({ ...pwdForm, password_lama: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password Baru (min. 6 karakter)</label>
              <input
                type="password"
                className="form-input"
                required
                minLength={6}
                value={pwdForm.password_baru}
                onChange={(e) => setPwdForm({ ...pwdForm, password_baru: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Konfirmasi Password Baru</label>
              <input
                type="password"
                className="form-input"
                required
                minLength={6}
                value={pwdForm.konfirmasi_password}
                onChange={(e) => setPwdForm({ ...pwdForm, konfirmasi_password: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-accent" disabled={savingPwd}>
              {savingPwd ? 'Memproses...' : 'Perbarui Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
