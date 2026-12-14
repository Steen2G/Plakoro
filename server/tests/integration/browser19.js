const { pool, report, sql } = require('./qa19');
const { chromium } = require('playwright-core');
const { spawn } = require('child_process');
const assert = require('assert/strict');
let child,
  browser,
  port = 0;
async function launch() {
  await new Promise((resolve, reject) => {
    child = spawn(process.execPath, ['server.js'], {
      windowsHide: true,
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    child.stdout.on('data', (d) => {
      const m = /Plakoro local (\d+)/.exec(d);
      if (m) {
        port = +m[1];
        resolve();
      }
    });
    child.on('exit', () => reject(Error('backend')));
  });
}
async function stop() {
  if (child?.exitCode === null && !child.killed)
    await new Promise((resolve) => {
      child.once('exit', resolve);
      child.kill();
    });
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
const wait = (p, text) => p.getByText(text, { exact: false }).first().waitFor();
async function account() {
  const p = await browser.newPage();
  p.setDefaultTimeout(11000);
  p.on('pageerror', (e) => console.error(e.name));
  p.on('dialog', (d) => d.accept());
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
  });
  await p.goto('http://127.0.0.1:' + port);
  const name = 'Web' + crypto.randomUUID().slice(0, 12);
  for (const [label, value] of [
    ['Usuario o correo', name],
    ['Contraseña', crypto.randomUUID()],
    ['Correo de registro', name + '@example.invalid'],
  ])
    await p.getByPlaceholder(label).fill(value);
  await click(p, 'Registrar');
  await wait(p, 'Registro correcto');
  await click(p, 'Entrar');
  await wait(p, 'Crear sala');
  return p;
}
async function prepare(p) {
  await p.locator('select').first().selectOption({ label: 'Charizard' });
  await click(p, 'Seleccionar');
  await wait(p, 'Cuatro ataques');
  for (const [i, label] of ['Giro Fuego', 'Ascuas', 'Puño Fuego', 'Lanzallamas'].entries())
    await p
      .locator('select')
      .nth(i + 1)
      .selectOption({ label });
  await click(p, 'Guardar ataques');
  await wait(p, 'Ataques guardados');
  await click(p, 'Guardar Enekoro');
  await wait(p, 'Enekoro guardados');
  await click(p, 'Prepararme');
  await wait(p, 'Retirar preparación');
}
async function test() {
  await launch();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const h = await account(),
    g = await account();
  await click(h, 'Crear sala');
  const code = await h.locator('code').innerText();
  await g.getByPlaceholder('Código de invitación').fill(code);
  await click(g, 'Ingresar');
  await wait(h, 'Invitado');
  // Elegir antes de la notificación del rival y comprobar que el borrador sobrevive.
  const selection = g.locator('select').first();
  await selection.selectOption({ label: 'Charizard' });
  const draft = await selection.inputValue();
  await prepare(h);
  await g.waitForFunction(() => current.miembros[0].estado_preparacion === 'PREPARADO');
  assert.equal(await selection.inputValue(), draft);
  await prepare(g);
  await click(h, 'Iniciar partida');
  await wait(g, 'Partida 1 · OPERATIVA');
  assert.equal(await g.getByText('Dado 1 ·').count(), 1);
  console.log('web 1');
  await wait(h, 'Partida 1 · OPERATIVA');
  const actor = (await h.evaluate(() => current.partida.turno.permitidas.length)) ? h : g;
  const other = actor === h ? g : h;
  assert.equal(await other.getByRole('button', { name: /^Declarar / }).count(), 0);
  await actor
    .getByRole('button', { name: /^Declarar / })
    .first()
    .click();
  await wait(other, 'Ataque declarado');
  // Escenario sintético exclusivamente en la partida creada por estas dos sesiones de QA.
  const { id_partida: id, turno: first } = await actor.evaluate(() => current.partida);
  const source = await other.evaluate(() => me.id_usuario);
  assert.equal(first.numero, 1);
  assert.notEqual(first.activo, source);
  const [db] = await sql('SELECT DATABASE() db');
  assert(/^plakoro_test19_[a-f0-9]{12}$/.test(db.db));
  await sql(
    'INSERT INTO partida_estado(id_partida,id_usuario_afectado,id_usuario_aplicador,tipo_estado,turno_aplicacion,configuracion) VALUES ?',
    ['QUEMADO', 'CONFUNDIDO', 'DRENADORAS', 'ACUAARO'].map((tipo, i) => [
      id,
      first.activo,
      i === 3 ? first.activo : source,
      tipo,
      1,
      JSON.stringify(i >= 2 ? { restantes: 3 } : {}),
    ]),
  );
  const observed = (page) =>
    page.evaluate(
      (uid) => current.partida.jugadores.find((j) => j.id_usuario === uid).estados,
      first.activo,
    );
  async function categories(page) {
    await page.waitForFunction(() => document.querySelectorAll('.estado').length === 4);
    assert.deepEqual(
      await page.locator('.estado').evaluateAll((nodes) => nodes.map((n) => n.dataset.categoria)),
      ['PRINCIPAL', 'ESPECIAL', 'APLICADO', 'APLICADO'],
    );
    assert(await page.locator('time').count());
    const states = await observed(page);
    assert.deepEqual(
      states.map((e) => e.origen),
      [source, source, source, first.activo],
    );
    assert.deepEqual(
      states.slice(2).map((e) => e.restantes),
      [3, 3],
    );
  }
  for (const page of [h, g]) await categories(page);
  await g.evaluate(() => socket.disconnect());
  await wait(h, 'PAUSADA_DESCONEXION');
  await g.evaluate(() => socket.connect());
  await wait(h, 'OPERATIVA');
  const versionBefore = await h.evaluate(() => current.partida.turno.version);
  await stop();
  await launch();
  await h.waitForFunction(() => socket.connected);
  await g.waitForFunction(() => socket.connected);
  await h.waitForFunction(() => socket.connected && current?.partida?.estado_operativo === 'OPERATIVA');
  assert.equal(
    (
      await sql(
        'SELECT count(*) n FROM partida_evento WHERE tipo_evento=? AND id_partida=?',
        'RECUPERACION',
        await h.evaluate(() => current.partida.id_partida),
      )
    )[0].n,
    1,
  );
  console.log('web restart');
  for (const page of [h, g]) {
    await page.waitForFunction(
      (v) => current?.partida?.turno.version > v && current.partida.estado_operativo === 'OPERATIVA',
      versionBefore,
    );
    await wait(page, 'Ataque declarado');
    await categories(page);
    assert.equal(await page.getByRole('button', { name: /^Declarar / }).count(), 0);
  }
  await click(actor, 'Lanzar dados');
  for (const page of [h, g]) await wait(page, 'Tirada del turno 1');
  const confirmed = await h.evaluate(() => current.partida.ultima);
  const afterRoll = await observed(h);
  assert.equal(afterRoll.find((e) => e.tipo === 'QUEMADO').expira, 3);
  assert.deepEqual(
    afterRoll.filter((e) => e.categoria === 'APLICADO').map((e) => e.restantes),
    [2, 2],
  );
  const beforeRollRestart = await h.evaluate(() => current.partida.turno.version);
  await stop();
  await launch();
  for (const page of [h, g]) {
    await page.waitForFunction(
      (v) =>
        socket.connected &&
        current?.partida?.estado_operativo === 'OPERATIVA' &&
        current.partida.turno.version > v,
      beforeRollRestart,
    );
    assert.deepEqual(await page.evaluate(() => current.partida.ultima), confirmed);
    assert.deepEqual(await observed(page), afterRoll);
  }
  await click(other, 'Declarar Giro Fuego');
  await click(other, 'Lanzar dados');
  for (const page of [h, g]) {
    await page.waitForFunction(() => current.partida?.turno.numero === 3);
    assert.deepEqual(
      await observed(page),
      afterRoll.filter((e) => e.tipo !== 'QUEMADO'),
    );
  }
  console.log('D20-11 · tres categorías, recuperación y expiración OK');
  await click(g, 'Rendirse');
  await wait(h, 'Ganaste');
  await click(h, 'Historial');
  await click(h, 'Partida 1 · RENDICION');
  await wait(h, 'PARTIDA_FINALIZADA');
  await click(h, 'Prepararme');
  await click(g, 'Prepararme');
  await wait(g, 'Retirar preparación');
  await click(h, 'Iniciar partida');
  await wait(g, 'Partida 2 · OPERATIVA');
  await wait(h, 'Partida 2 · OPERATIVA');
  const used = new Set();
  let burned = false;
  for (let i = 0; i < 150; i++) {
    const game = await h.evaluate(() => current.partida);
    if (!game) break;
    const page = (await h.evaluate(() => me.id_usuario)) === game.turno.activo ? h : g;
    await page.waitForFunction((n) => current?.partida?.turno.numero === n, game.turno.numero);
    const name = await page.evaluate(() => {
      const { jugadores, turno } = current.partida;
      const attacks = jugadores.find((j) => j.id_usuario === turno.activo).ataques;
      return attacks.find((a) => turno.permitidas.includes(a.posicion) && a.nombre === 'Giro Fuego')
        .nombre;
    });
    used.add(page);
    await click(page, 'Declarar ' + name);
    await click(page, 'Lanzar dados');
    for (const p of [h, g])
      await p.waitForFunction(
        (n) => !current.partida || current.partida.turno.numero > n,
        game.turno.numero,
      );
    if (
      await h.evaluate(() =>
        current.partida?.jugadores.some((j) => j.estados.some((e) => e.tipo === 'QUEMADO')),
      )
    ) {
      for (const p of [h, g]) await wait(p, 'QUEMADO desde el turno');
      burned = true;
    }
  }
  assert(burned);
  assert.equal(used.size, 2);
  await wait(h, 'Prepararme');
  await click(h, 'Historial');
  await click(h, 'Partida 2 · VICTORIA');
  await wait(h, '0/120 PS');
  assert(await h.locator('progress[value="0"]').count());
  console.log('web ciclo completo OK');
  await click(h, 'Prepararme');
  await click(g, 'Prepararme');
  await wait(g, 'Retirar preparación');
  await click(h, 'Iniciar partida');
  await wait(g, 'Partida 3 · OPERATIVA');
  await click(g, 'Rendirse');
  await wait(h, 'Prepararme');
  await click(g, 'Salir');
  await wait(g, 'Crear sala');
  await click(h, 'Cerrar sala');
  await wait(h, 'Crear sala');
  assert.equal((await sql('SELECT id_sala FROM salas WHERE codigo_invitacion=?', code)).length, 0);
  console.log('web OK');
}
test()
  .catch(async (e) => {
    console.error(e.message.split('\n')[0]);
    report(e);
  })
  .finally(async () => {
    await browser?.close();
    await stop();
    await pool.end();
  });
