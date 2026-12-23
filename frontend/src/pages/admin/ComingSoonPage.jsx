import React from 'react';

export default function ComingSoonPage({ title, sprint }) {
  return (
    <div className="card empty-state" style={{ padding: '48px 24px' }}>
      <span className="badge badge-accent" style={{ marginBottom: 12 }}>
        Dijadwalkan pada {sprint}
      </span>
      <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>
        {title}
      </h1>
      <p style={{ maxWidth: 460, margin: '0 auto' }}>
        Halaman ini sudah terhubung dalam struktur navigasi CP-BMS dan akan diimplementasikan
        penuh bersama backend REST API pada tahap berikutnya.
      </p>
    </div>
  );
}
