const { pool, report } = require('./qa19');
const assert = require('node:assert/strict');
const app = require('../../server');
const http = require('node:http').createServer(app);
const { once } = require('node:events');
const wait = require('node:timers/promises').setTimeout;
const clients = [];
let stop;
async function main() {
  stop = await require('../../services/Live').attach(app, http);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const url = 'ws://127.0.0.1:' + http.address().port + '/socket.io/?transport=websocket&EIO=';
  const counts = app.locals.live.counts;
  function connect(protocol = 4) {
    return new Promise((resolve, reject) => {
      const s = new WebSocket(url + protocol);
      clients.push(s);
      const t = setTimeout(() => reject(Error('TIMEOUT')), 4000);
      function done(ok) {
        clearTimeout(t);
        resolve(ok);
      }
      s.onmessage = () => done(true);
      s.onerror = () => done(false);
      s.onclose = () => done(false);
    });
  }
  assert.equal(await connect(3), false);
  assert.equal(counts().pending, 0);
  const outcomes = await Promise.all(Array.from({ length: 140 }, () => connect()));
  assert.equal(outcomes.filter(Boolean).length, 128);
  assert.equal(counts().transports, 128);
  clients.forEach((s) => s.close());
  for (let i = 0; i < 100 && counts().transports; i++) await wait(25);
  assert.deepEqual(Object.values(counts()), [0, 0, 0, 0]);
  assert(await connect());
  await stop();
  stop = null;
  assert.deepEqual(Object.values(counts()), [0, 0, 0, 0]);
  console.log('Transportes 128 de 140, cancelación, reapertura y apagado OK');
}
main()
  .catch(report)
  .finally(async () => {
    clients.forEach((s) => s.close());
    await stop?.();
    await pool.end();
  });
