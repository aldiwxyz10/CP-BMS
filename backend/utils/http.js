import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const ok = (res, data = null, message = 'OK', status = 200) => res.status(status).json({ success: true, message, data });

export const validate = (schema, src = 'body') => (req, _res, next) => {
  try { req[src] = schema.parse(req[src]); next(); }
  catch (e) {
    if (e instanceof ZodError) {
      const msg = e.issues.map((i) => i.message).join('; ');
      return next(new HttpError(422, msg, e.issues));
    }
    next(e);
  }
};

export function errorHandler(err, _req, res, _next) {
  if (err.code === 'LIMIT_FILE_SIZE') err = new HttpError(422, 'Ukuran file terlalu besar.');
  if (err.code === 'ER_DUP_ENTRY') err = new HttpError(409, 'Data sudah terdaftar.');
  if (err.code === 'ER_ROW_IS_REFERENCED_2') err = new HttpError(409, 'Data masih digunakan oleh data lain dan tidak dapat dihapus.');
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ success: false, message: status === 500 ? 'Terjadi kesalahan pada server.' : err.message, details: err.details });
}
