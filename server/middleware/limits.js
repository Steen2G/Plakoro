const runtime = require('../config/runtime');
function limiter(max, window = 60000) {
  const buckets = new Map();
  return (key, now = Date.now()) => {
    if (!buckets.has(key) && buckets.size >= 1024) {
      for (const [k, v] of buckets) if (v.at(-1) <= now - window) buckets.delete(k);
      if (buckets.size >= 1024) return false;
    }
    const hits = buckets.get(key) || [];
    while (hits.length && hits[0] <= now - window) hits.shift();
    if (hits.length >= max) return false;
    hits.push(now);
    buckets.set(key, hits);
    return true;
  };
}
function local(req) {
  const { host, origin } = req.headers;
  if (
    runtime.beta &&
    !(runtime.quick && host === runtime.host + ':' + runtime.port && runtime.client(req))
  )
    return (
      !!runtime.client(req) &&
      host === runtime.authority &&
      (origin === runtime.origin ||
        (origin === undefined && ['GET', 'HEAD'].includes(req.method))) &&
      (!req.headers['sec-fetch-site'] ||
        ['same-origin', 'none'].includes(req.headers['sec-fetch-site']))
    );
  return (
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host || '') &&
    (origin === undefined || origin === (req.socket.encrypted ? 'https://' : 'http://') + host) &&
    (!req.headers['sec-fetch-site'] ||
      ['same-origin', 'none'].includes(req.headers['sec-fetch-site']))
  );
}
function bounded(value, depth = 0) {
  if (depth > 10) return false;
  if (typeof value === 'string') return value.length <= 4096;
  if (!value || typeof value !== 'object') return true;
  const keys = Object.keys(value);
  return (
    keys.length <= 128 &&
    keys.every(
      (k) =>
        k.length <= 128 &&
        !['__proto__', 'constructor', 'prototype'].includes(k) &&
        bounded(value[k], depth + 1),
    )
  );
}
module.exports = { limiter, local, bounded };
