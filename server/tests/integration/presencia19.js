const assert = require('node:assert/strict');
const { pair, pool, run, report, ready } = require('./qa19');
const { room } = require('../../utils/Coordinar');
const presence = require('../../services/Presence');

async function delayed(f, before) {
  const orig = pool.getConnection.bind(pool);
  const entered = Promise.withResolvers(),
    go = Promise.withResolvers();
  pool.getConnection = async () => {
    pool.getConnection = orig;
    entered.resolve();
    await go.promise;
    return orig();
  };
  const task = f();
  try {
    await Promise.race([task, entered.promise]);
    await before();
  } finally {
    pool.getConnection = orig;
    go.resolve();
  }
  await task;
}
async function test() {
  const { h, g, sala } = await pair();
  const H = h.id_usuario,
    G = g.id_usuario;
  const real = Date.now;
  let t = real();
  const tick = (ids, restart) =>
    room(null, { sala }, (x) => presence.sync(x, (id) => ids.includes(id), t, restart));
  const state = () => run(h, 'actual');
  const errors = [];
  Date.now = () => t;
  try {
    // El barrido ya descubrió la sala. Después se confirma la desconexión.
    await delayed(
      () =>
        presence.sweep(
          () => true,
          () => {},
        ),
      async () => {
        t += 100;
        await tick([H]);
      },
    );
    if ((await state()).miembros[1].conectado) errors.push('lobby obsoleto');
    await tick([H, G]);
    const { id_partida: partida } = await run(h, 'iniciar', { sala, numero: 1 });
    await delayed(
      () =>
        presence.sweep(
          () => true,
          () => {},
        ),
      async () => {
        t += 100;
        await tick([H]);
      },
    );
    assert.equal((await state()).partida.jugadores[1].conectado, 0);
    // El barrido se bloquea antes del plazo y solo obtiene conexión después.
    // El invitado vuelve un milisegundo antes del límite.
    t += 59998;
    await delayed(
      () =>
        presence.sweep(
          (id) => id === H,
          () => {},
        ),
      async () => {
        t += 3;
      },
    );
    t -= 2;
    await tick([H, G]);
    const game = (await state()).partida;
    if (!game) errors.push('vencimiento prematuro');
    else {
      assert.equal(game.jugadores[1].consumo_ms, 59999);
      await run(g, 'rendirse', { sala, partida });
    }
    assert.deepEqual(errors, []);
    console.log('AUD-19-02 barridos y vencimiento OK');
    await ready(h, sala);
    await ready(g, sala);
    const b = (await run(h, 'iniciar', { sala, numero: 2 })).id_partida;
    await tick([H]);
    const begin = t;
    t += 15000;
    await tick([], { heartbeat: begin + 5000 });
    const limit = t + 60000;
    for (const offset of [-1, 0, 1, 14000]) {
      t = limit + offset;
      await tick([], { heartbeat: t });
      const p = (await state()).partida;
      assert.equal(p.id_partida, b);
      assert.equal(p.estado_operativo, offset < 0 ? 'RECUPERACION_SERVIDOR' : 'PAUSADA_DESCONEXION');
      assert.equal(+p.recuperacion_hasta, offset < 0 ? limit : 0);
      assert.equal(p.jugadores[1].consumo_ms, 5000 + Math.max(0, offset));
      assert.equal(+p.jugadores[1].vence_reconexion, limit + 55000);
    }
    await tick([H]);
    t = limit + 55000;
    await tick([], { heartbeat: t });
    const terminal = await run(h, 'partida', { sala, partida: b });
    assert.equal(terminal.id_ganador, H);
    assert.equal(terminal.resultado, 'TIEMPO_AGOTADO');
    const host = (await state()).miembros[0];
    assert.equal(host.conectado, 0);
    assert.equal(+host.vence_lobby, t + 120000);
    t += 120000;
    await tick([], { heartbeat: t - 1 });
    assert.equal(await state(), null);
    console.log('AUD-19-03/04 plazos y reinicios OK');
  } finally {
    Date.now = real;
    const s = await state();
    if (s?.partida) await run(h, 'rendirse', { sala, partida: s.partida.id_partida });
    if (s) await run(h, 'cerrar', { sala, numero: s.ultimo_numero_partida });
  }
}
test()
  .catch(report)
  .finally(() => pool.end());
