const { timingSafeEqual } = require('node:crypto');
const { isIP } = require('node:net');
function settings(env) {
  const mode = env.PLAKORO_MODE ?? 'local';
  const host = env.PLAKORO_HOST ?? '127.0.0.1';
  const port = Number(env.PORT ?? 3000);
  if (
    !['local', 'beta'].includes(mode) ||
    !['127.0.0.1', '::1'].includes(host) ||
    !Number.isInteger(port) ||
    port < 0 ||
    (port === 0 && (mode === 'beta' || env.PORT !== '0')) ||
    port > 65535
  )
    throw Error('CONFIG_LOCAL_INVALIDA');
  if (mode === 'local') return { host, port, beta: false };
  const origin = env.BETA_ORIGIN;
  const secret = Buffer.from(env.BETA_INVITE || '');
  if (
    !/^https:\/\/[a-z0-9.-]+(:[0-9]+)?$/.test(origin) ||
    new URL(origin).origin !== origin ||
    !/^plakoro_beta(_[a-z0-9]+)?$/.test(env.DB_NAME) ||
    !env.DB_USER ||
    !env.DB_PASSWORD ||
    !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST) ||
    !(Number(env.DB_PORT) > 0) ||
    secret.length < 32 ||
    secret.length > 128 ||
    !(env.JWT_SECRET?.length >= 32) ||
    env.JWT_SECRET === env.BETA_INVITE
  )
    throw Error('CONFIG_BETA_INVALIDA');
  return {
    host,
    port,
    beta: true,
    origin,
    authority: new URL(origin).host,
    invited(value) {
      const input = Buffer.from(typeof value === 'string' ? value : '');
      return input.length === secret.length && timingSafeEqual(input, secret);
    },
  };
}
const runtime = settings(process.env);
function client(req) {
  if (module.exports.quick) {
    if (req.socket.remoteAddress !== runtime.host) return null;
    const cf = req.headers['cf-connecting-ip'];
    if (
      req.headers.host === runtime.host + ':' + runtime.port &&
      !cf &&
      !req.headers['x-forwarded-proto']
    )
      return runtime.host;
    return module.exports.authority &&
      req.headers.host === module.exports.authority &&
      req.headers['x-forwarded-proto'] === 'https' &&
      isIP(cf)
      ? cf
      : null;
  }
  const ip = req.headers['x-forwarded-for'];
  return runtime.beta
    ? req.socket.remoteAddress === runtime.host &&
      req.headers['x-forwarded-proto'] === 'https' &&
      isIP(ip)
      ? ip
      : null
    : req.socket.remoteAddress;
}
module.exports = { ...runtime, client, settings };
