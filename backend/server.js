const app = require('./app');
const env = require('./config/env');
const { testConnection } = require('./config/db');

async function startServer() {
  try {
    await testConnection();
    console.log(`[DB] Terhubung ke MySQL (${env.db.database}@${env.db.host}:${env.db.port})`);
  } catch (err) {
    console.error('[DB] Gagal terhubung ke MySQL:', err.message);
    console.error('[DB] Pastikan MySQL aktif dan file database/cp_bms.sql sudah di-import.');
    process.exit(1);
  }

  app.listen(env.port, () => {
    console.log(`[API] CP-BMS Backend berjalan di http://localhost:${env.port}`);
  });
}

startServer();
