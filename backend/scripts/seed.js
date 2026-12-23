/**
 * Seed akun demo CP-BMS dengan hash bcrypt asli (idempotent).
 * Jalankan setelah mengimpor database/cp_bms.sql:
 *   cd backend && npm run seed
 */
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');

const SALT_ROUNDS = 10;

async function runSeed() {
  try {
    const adminPassword = await bcrypt.hash('Admin123!', SALT_ROUNDS);

    // Admin (Pemilik Toko)
    await pool.query(
      `INSERT INTO admin (nama, email, password, role, mode_tampilan, status)
       VALUES (?, ?, ?, 'admin', 'light', 'aktif')
       ON DUPLICATE KEY UPDATE nama = VALUES(nama), password = VALUES(password), role = VALUES(role), status = 'aktif'`,
      ['Farhan Purnomo', 'farhan@cpur.id', adminPassword]
    );

    console.log('Seed akun admin berhasil:');
    console.log('  - Admin     : farhan@cpur.id / Admin123!');
  } catch (err) {
    console.error('Gagal menjalankan seed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runSeed();
