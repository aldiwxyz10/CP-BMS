const ApiError = require('../utils/ApiError');

/**
 * Middleware validasi request memakai skema Zod.
 * Contoh: validate({ body: registerSchema })
 */
function validate(schemas = {}) {
  return (req, _res, next) => {
    const details = {};

    for (const key of ['body', 'query', 'params']) {
      if (!schemas[key]) continue;
      const result = schemas[key].safeParse(req[key]);
      if (!result.success) {
        details[key] = result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
      } else {
        req[key] = result.data;
      }
    }

    if (Object.keys(details).length > 0) {
      return next(new ApiError(400, 'Data yang dikirim tidak valid.', details));
    }

    return next();
  };
}

module.exports = validate;
