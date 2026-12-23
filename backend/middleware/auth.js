const { pool } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { verifyAuthToken } = require('../utils/jwt');

function extractToken(req) {
  const cookieToken = req.cookies && req.cookies[env.jwt.cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function resolveUserFromPayload(payload) {
  if (payload.actorType === 'admin') {
    const [rows] = await pool.query(
      `SELECT id_akun AS id, nama, email, role, mode_tampilan, status
       FROM admin WHERE id_akun = ? LIMIT 1`,
      [payload.sub]
    );
    if (!rows.length || rows[0].status !== 'aktif') return null;
    return {
      ...rows[0],
      id_akun: rows[0].id,
      actorType: 'admin',
    };
  }

  if (payload.actorType === 'pelanggan') {
    const [rows] = await pool.query(
      `SELECT id_pelanggan AS id, nama, email, no_hp, alamat, kodepos, mode_tampilan
       FROM pelanggan WHERE id_pelanggan = ? LIMIT 1`,
      [payload.sub]
    );
    if (!rows.length) return null;
    return {
      ...rows[0],
      id_pelanggan: rows[0].id,
      role: 'pelanggan',
      actorType: 'pelanggan',
    };
  }

  return null;
}

async function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw new ApiError(401, 'Silakan login terlebih dahulu.');

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new ApiError(401, 'Sesi tidak valid atau telah berakhir. Silakan login kembali.');
    }

    const user = await resolveUserFromPayload(payload);
    if (!user) throw new ApiError(401, 'Akun tidak ditemukan atau sudah dinonaktifkan.');

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = verifyAuthToken(token);
    const user = await resolveUserFromPayload(payload);
    if (user) req.user = user;
  } catch {
    // Abaikan token tidak valid untuk endpoint publik
  }
  return next();
}

function requireAdmin(req, _res, next) {
  if (!req.user || req.user.actorType !== 'admin') {
    return next(new ApiError(403, 'Akses ditolak. Khusus Admin/Kasir.'));
  }
  return next();
}

function requireRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user || req.user.actorType !== 'admin' || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Anda tidak memiliki hak akses untuk tindakan ini.'));
    }
    return next();
  };
}

function requireCustomer(req, _res, next) {
  if (!req.user || req.user.actorType !== 'pelanggan') {
    return next(new ApiError(403, 'Akses ditolak. Khusus Pelanggan.'));
  }
  return next();
}

module.exports = {
  authenticate,
  optionalAuth,
  requireAdmin,
  requireRoles,
  requireCustomer,
};
