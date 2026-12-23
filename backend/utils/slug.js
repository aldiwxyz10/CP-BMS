function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'item';
}

async function generateUniqueSlug(connOrPool, table, name, excludeIdCol = null, excludeId = null) {
  const base = slugify(name);
  let candidate = base;
  let counter = 1;

  while (true) {
    let sql = `SELECT 1 FROM ${table} WHERE slug = ?`;
    const params = [candidate];
    if (excludeIdCol && excludeId) {
      sql += ` AND ${excludeIdCol} != ?`;
      params.push(excludeId);
    }
    sql += ' LIMIT 1';
    const [rows] = await connOrPool.query(sql, params);
    if (rows.length === 0) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

module.exports = { slugify, generateUniqueSlug };
