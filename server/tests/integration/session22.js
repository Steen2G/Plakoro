const assert = require('node:assert/strict');
module.exports = function session(response, body) {
  assert(!Object.hasOwn(body, 'token'));
  const cookie = response.headers.get('set-cookie');
  assert(
    cookie?.startsWith('plakoro_session=') &&
      cookie.includes('HttpOnly') &&
      cookie.includes('SameSite=Strict'),
  );
  return cookie.split(';')[0].split('=')[1];
};
