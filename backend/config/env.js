const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'cp_bms',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev_only_secret_ganti_di_env_minimal_32_karakter',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    cookieName: process.env.COOKIE_NAME || 'cpbms_token',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
  },

  lowStockThreshold: Number(process.env.LOW_STOCK_THRESHOLD || 5),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 2),

  store: {
    name: process.env.STORE_NAME || 'Toko Cahaya Purnama',
    address: process.env.STORE_ADDRESS || 'Bekasi, Jawa Barat',
    phone: process.env.STORE_PHONE || '-',
    bankName: process.env.BANK_NAME || 'BCA',
    bankAccountNumber: process.env.BANK_ACCOUNT_NUMBER || '-',
    bankAccountHolder: process.env.BANK_ACCOUNT_HOLDER || 'Farhan Purnomo',
  },
};

module.exports = env;
