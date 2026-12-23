function ok(res, data = null, message = 'Berhasil', statusCode = 200, meta = null) {
  const payload = { success: true, message, data };
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

function created(res, data = null, message = 'Data berhasil dibuat') {
  return ok(res, data, message, 201);
}

module.exports = { ok, created };
