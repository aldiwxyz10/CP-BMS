const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * Payload JWT selalu membawa `actorType` ('admin' | 'pelanggan') agar ID numerik
 * dari tabel `admin.id_akun` dan `pelanggan.id_pelanggan` tidak pernah tertukar.
 */
function signAuthToken({ id, actorType, role, email }) {
  return jwt.sign(
    { sub: id, actorType, role, email },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

function verifyAuthToken(token) {
  return jwt.verify(token, env.jwt.secret);
}

function setAuthCookie(res, token) {
  res.cookie(env.jwt.cookieName, token, {
    httpOnly: true,
    secure: env.jwt.cookieSecure,
    sameSite: env.isProd ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 hari
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie(env.jwt.cookieName, {
    httpOnly: true,
    secure: env.jwt.cookieSecure,
    sameSite: env.isProd ? 'strict' : 'lax',
    path: '/',
  });
}

module.exports = { signAuthToken, verifyAuthToken, setAuthCookie, clearAuthCookie };
