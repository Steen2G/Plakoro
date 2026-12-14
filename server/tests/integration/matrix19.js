const assert = require('node:assert/strict');
const { pool, sql, run, create, ready, pair, report } = require('./qa19');
const { transaction, room } = require('../../utils/Coordinar');
const { sync } = require('../../services/Presence');
const dice = require('../../services/DiceService');
const attack = require('../../services/AttackService');
const batch = require('../../scripts/inicializarDadosPerfiles');
const ok = (n) => console.log('C19-' + String(n).padStart(2, '0'), 'OK');
// Detener los dos contendientes tras reservar conexiones distintas.
async function race(...tasks) {
  const original = pool.getConnection.bind(pool);
  const ids = new Set();
  const gate = Promise.withResolvers();
  const timeout = setTimeout(() => gate.reject(Error('BARRERA')), 5000);
  pool.getConnection = async () => {
    const c = await original();
    if (ids.size < tasks.length) {
      ids.add(c.threadId);
      if (ids.size === tasks.length) gate.resolve();
      await gate.promise;
    }
    return c;
  };
  try {
    const results = await Promise.allSettled(tasks.map((f) => f()));
    assert.equal(ids.size, tasks.length);
    for (const r of results)
      if (
        r.status === 'rejected' &&
        ![403, 404, 409].includes(r.reason.status) &&
        r.reason.message !== 'USUARIO_EN_PARTIDA'
      )
        throw r.reason;
    assert(results.some((r) => r.status === 'fulfilled'));
    return results.map((r) => r.value);
  } finally {
    pool.getConnection = original;
    clearTimeout(timeout);
  }
}
async function inject(pattern, count, fn, after = false) {
  const orig = pool.getConnection.bind(pool);
  pool.getConnection = async () => {
    const c = await orig();
    const method = after ? 'commit' : 'execute';
    const exec = c[method].bind(c);
    c[method] = async (...args) => {
      const result = await exec(...args);
      if ((after || pattern.test(args[0])) && !--count) throw Error('INJECT');
      return result;
    };
    return c;
  };
  try {
    await assert.rejects(fn, /INJECT/);
  } finally {
    pool.getConnection = orig;
  }
}
async function test() {
  const [h, g, v, w] = await Promise.all(Array.from({ length: 4 }, () => create()));
  const H = h.id_usuario,
    G = g.id_usuario;
  let sala, codigo, partida;
  const state = () => run(h, 'actual');
  const close = async () => {
    const s = await state();
    if (!s) return;
    if (s.partida) await run(h, 'rendirse', { sala, partida: s.partida.id_partida });
    await run(h, 'cerrar', { sala, numero: s.ultimo_numero_partida });
  };
  const open = async () => {
    ({ sala, codigo } = await pair(h, g));
  };
  const start = () => run(h, 'iniciar', { sala, numero: 1 });
  const game = async () => {
    await open();
    partida = (await start()).id_partida;
  };
  const quit = () => run(g, 'salir', { sala, numero: 0 });
  const drop = () => run(h, 'cerrar', { sala, numero: 0 });
  const resign = (u = g) => run(u, 'rendirse', { sala, partida });
  const join = (u, c = codigo) => run(u, 'ingresar', { codigo: c });
  const tick = (ids, t, restart) =>
    room(null, { sala }, (x) => sync(x, (id) => ids.includes(id), t, restart));
  const equip = async () => {
    const prev = await attack.obtenerAtaquesPerfil(H, h.id_perfil);
    return attack.configurarAtaquesPerfil(
      H,
      h.id_perfil,
      prev.posiciones.map((p) => p.ataque.id_ataque).reverse(),
    );
  };
  const changeDice = async () => {
    const d = await dice.obtenerDadosPerfil(H, h.id_perfil);
    const next = d.dados.map((f) => ({
      numero_dado: f.numero_dado,
      chips: f.caras.slice(2).map((c) => c.id_chip),
    }));
    [next[0].chips[0], next[1].chips[0]] = [next[1].chips[0], next[0].chips[0]];
    return dice.configurarDadosPerfil(H, h.id_perfil, next);
  };
  const reset = () => dice.restablecerDadosPerfil(H, h.id_perfil);
  const [a, b] = await race(
    () => run(h, 'crear'),
    () => run(h, 'crear'),
  );
  assert.deepEqual(a, b);
  sala = a.id_sala;
  codigo = (await state()).codigo_invitacion;
  assert.equal(
    (
      await race(
        () => join(g),
        () => join(v),
      )
    ).filter(Boolean).length,
    1,
  );
  assert.equal((await state()).miembros.length, 2);
  await close();
  ok(1);
  await open();
  await attack.configurarAtaquesPerfil(H, h.id_perfil, h.ids);
  await reset();
  assert.equal((await state()).miembros[0].estado_preparacion, 'PREPARADO');
  await equip();
  assert.equal((await state()).miembros[0].estado_preparacion, 'NO_PREPARADO');
  await ready(h, sala);
  await changeDice();
  assert.equal((await state()).miembros[0].estado_preparacion, 'NO_PREPARADO');
  await ready(h, sala);
  const starts = await race(start, start);
  assert.deepEqual(starts[0], starts[1]);
  await close();
  ok(2);
  for (const [n, f] of [
    [3, equip],
    [4, changeDice],
    [5, reset],
    [6, () => run(h, 'perfil', { sala, perfil: null })],
    [7, () => run(g, 'preparar', { sala, listo: false })],
    [8, quit],
    [10, drop],
    [13, () => batch.ejecutar(['--apply', '--database=' + process.env.DB_NAME], pool, dice)],
  ]) {
    await open();
    if (n === 5) {
      await changeDice();
      await ready(h, sala);
    }
    const [started, other] = await race(start, f);
    const r = await state();
    if (n === 13)
      assert(other.resultado === 'OK' || other.errores.some((e) => e.codigo === 'USUARIO_EN_PARTIDA'));
    if (started) {
      assert.equal(r.partida.id_partida, started.id_partida);
      if (n !== 13) assert.equal(other, undefined);
    } else assert(!r?.partida);
    await close();
    ok(n);
  }
  sala = (await run(h, 'crear')).id_sala;
  codigo = (await state()).codigo_invitacion;
  await run(v, 'crear');
  const s2 = await run(v, 'actual');
  assert.equal(
    (
      await race(
        () => join(g),
        () => join(g, s2.codigo_invitacion),
      )
    ).filter(Boolean).length,
    1,
  );
  await close();
  await run(v, 'cerrar', { sala: s2.id_sala, numero: 0 });
  ok(9);
  await game();
  await race(() => resign(), equip);
  assert(!(await state()).partida);
  await close();
  ok(11);
  await game();
  await race(() => tick([G], Date.now()), equip);
  assert.equal((await state()).partida.estado_operativo, 'PAUSADA_DESCONEXION');
  await close();
  ok(12);
  await open();
  const other = await pair(v, w);
  assert((await race(start, () => run(v, 'iniciar', { sala: other.sala, numero: 1 }))).every(Boolean));
  await run(v, 'abandonar', { sala: other.sala, partida: (await run(v, 'actual')).partida.id_partida });
  await close();
  ok(14);
  await open();
  for (const n of [15, 16]) {
    await inject(/INSERT INTO partida_jugador\(/, n - 14, start);
    assert.equal((await state()).ultimo_numero_partida, 0);
    assert.equal((await sql('SELECT * FROM partidas WHERE id_sala=?', sala)).length, 0);
    assert.equal((await sql('SELECT * FROM partida_jugador_activo WHERE id_sala=?', sala)).length, 0);
    ok(n);
  }
  let tries = 0;
  const barrier = Promise.withResolvers();
  const lock = (a, b) =>
    transaction(async (c) => {
      await c.execute('SELECT id_usuario FROM usuarios WHERE id_usuario=? FOR UPDATE', [a]);
      if (++tries >= 2) barrier.resolve();
      await barrier.promise;
      await c.execute('SELECT id_usuario FROM usuarios WHERE id_usuario=? FOR UPDATE', [b]);
      return true;
    });
  assert(
    (
      await race(
        () => lock(H, G),
        () => lock(G, H),
      )
    ).every(Boolean),
  );
  assert(tries >= 3);
  ok(17);
  await inject(null, 1, start, true);
  partida = (await start()).id_partida;
  assert.equal((await state()).ultimo_numero_partida, 1);
  ok(18);
  let t = Date.now();
  await tick([H], t);
  await race(
    () => tick([H, G], t + 500),
    () => tick([H, G], t + 500),
  );
  assert.equal((await state()).partida.jugadores[1].consumo_ms, 500);
  ok(19);
  await race(
    () => resign(),
    () => resign(h),
  );
  assert(!(await state()).partida);
  await close();
  ok(21);
  await game();
  await race(
    () => resign(),
    () => run(g, 'abandonar', { sala, partida }),
  );
  assert(!(await state()).partida);
  await close();
  ok(22);
  await open();
  await race(quit, drop);
  assert.equal(await state(), null);
  ok(23);
  await open();
  await quit();
  await race(drop, () => join(g));
  assert.equal(await state(), null);
  ok(24);
  await game();
  await tick([H], t);
  await race(
    () => tick([H, G], t + 60000),
    () => tick([H], t + 60000),
  );
  assert.equal((await state()).miembros.length, 1);
  await close();
  ok(25);
  for (const [n, f] of [
    [26, () => tick([H, G], t + 5)],
    [27, equip],
    [29, drop],
    [36, () => run(g, 'historial', { sala })],
  ]) {
    await open();
    if (n === 26) await tick([H], t);
    await race(drop, f);
    assert.equal(await state(), null);
    ok(n);
  }
  await game();
  await inject(/DELETE FROM salas/, 1, () => run(h, 'abandonar', { sala, partida }));
  assert.equal((await state()).partida.id_partida, partida);
  await close();
  ok(28);
  for (const diff of [0, 500]) {
    await game();
    await tick([H], t);
    await tick([], t + diff);
    await tick([], t + 60000);
    assert.equal(await state(), null);
    assert.equal((await sql('SELECT * FROM partida_jugador WHERE id_partida=?', partida)).length, 0);
  }
  ok(30);
  for (const dt of [59999, 60000]) {
    await game();
    await tick([H], t);
    await tick([], t + 1000);
    await tick([H], t + dt);
    await tick([H], t + 60001);
    if (dt === 60000) assert.equal(await state(), null);
    else {
      assert.equal((await state()).miembros.length, 1);
      await close();
    }
  }
  ok(31);
  await open();
  await race(
    () => tick([H], t),
    () => run(h, 'iniciar', { sala, numero: 1 }, (id) => id === H),
  );
  assert(!(await state()).partida);
  await close();
  ok(32);
  await game();
  // La desconexión de esta partida debe partir de su propio instante,
  // incluso si las pruebas anteriores tardaron más que el presupuesto.
  t = Date.now();
  await tick([], t);
  await race(...[1, 2, 3].map(() => () => tick([H, G], t + 250)));
  assert.equal((await state()).partida.jugadores[0].consumo_ms, 250);
  ok(33);
  await tick([H], t + 300);
  await resign();
  await tick([H, G], t + 400);
  await ready(h, sala);
  await ready(g, sala);
  const next = await run(h, 'iniciar', { sala, numero: 2 });
  await tick([H, G], t + 70000);
  await assert.rejects(resign);
  assert.equal((await state()).partida.id_partida, next.id_partida);
  ok(34);
  await tick([H], t + 71000);
  await tick([], t + 150000, { heartbeat: t + 72000 });
  const recovery = (await state()).partida;
  assert.equal(recovery.jugadores[1].consumo_ms, 1000);
  await tick([], t + 155000, { heartbeat: t + 151000 });
  assert.equal(+(await state()).partida.recuperacion_hasta, +recovery.recuperacion_hasta);
  await tick([H, G], t + 158000);
  await close();
  for (const gameId of [partida, next.id_partida]) {
    for (const table of ['partidas', 'partida_jugador', 'partida_jugador_activo', 'partida_evento'])
      assert.equal((await sql('SELECT 1 FROM ' + table + ' WHERE id_partida=?', gameId)).length, 0);
  }
  ok(35);
  await open();
  await tick([H], t);
  await tick([H], t + 120000);
  assert.equal((await state()).miembros.length, 1);
  await tick([], t + 121000);
  await tick([], t + 241000);
  assert.equal(await state(), null);
  await game();
  await room(null, { sala }, (x) =>
    require('../../services/BattleService').finish(x, 'CANCELADA', null),
  );
  assert.equal((await run(h, 'partida', { sala, partida })).id_ganador, null);
  await close();
  await game();
  const win = await run(h, 'abandonar', { sala, partida });
  assert.equal(win.id_ganador, G);
  assert.equal(await run(g, 'actual'), null);
  console.log('Lobby, cancelacion y abandono OK');
}
test()
  .catch((e) => {
    console.log(e.name, e.operator);
    report(e);
  })
  .finally(() => pool.end());
