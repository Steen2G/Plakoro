const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
// Sustituir únicamente la fuente de caras en este proceso de QA.
const energy = require('../../services/Energy');
energy.roll = (actor, t) =>
  actor.enekoro.slice(0, energy.count(t)).map((d) => ({
    numero: d.numero,
    energias: d.caras.find((c) => c.energias.includes('FUEGO')).energias,
  }));
energy.poke = () => ({ cara: 1, orientacion: 'DE_PIE' });
const { sql, pool, report } = require('./qa19');
// Simula solo las cabeceras del conector en el proceso de QA aislado.
const tls = process.argv.includes('--quick-local');
const runtime = require('../../config/runtime');
let certificate, invitation;
if (tls) {
  invitation = crypto.randomUUID();
  const pem = require('node:child_process')
    .execFileSync(
      process.env.OPENSSL_EXE || 'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=127.0.0.1',
        '-keyout',
        '-',
        '-out',
        '-',
      ],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
    )
    .toString();
  certificate = { key: pem, cert: pem };
  Object.assign(runtime, { quick: true, beta: true, invited: (value) => value === invitation });
}
const app = require('../../server');
let http;
async function launch(port = 0) {
  http = tls
    ? require('node:https').createServer(certificate, app)
    : require('node:http').createServer(app);
  stop = await require('../../services/Live').attach(app, http);
  if (tls) {
    // Igual que el anfitrion, cerrar tambien transportes TLS en espera.
    const sockets = new Set();
    http.on('connection', (socket) => {
      sockets.add(socket);
      socket.once('close', () => sockets.delete(socket));
    });
    const closeLive = stop;
    stop = async () => {
      for (const socket of sockets) socket.destroy();
      await closeLive();
    };
    for (const event of ['request', 'upgrade'])
      http.prependListener(event, (req) => {
        req.headers['cf-connecting-ip'] = '192.0.2.10';
        req.headers['x-forwarded-proto'] = 'https';
      });
  }
  await new Promise((resolve) => http.listen(port, '127.0.0.1', resolve));
  if (tls) {
    runtime.authority = '127.0.0.1:' + http.address().port;
    runtime.origin = 'https://' + runtime.authority;
  }
}
let stop,
  browser,
  restarting = false;
const errors = [];
async function click(p, name) {
  await p.locator('body:not([aria-busy])').waitFor();
  await p.getByRole('button', { name, exact: true }).click();
  await p.locator('body:not([aria-busy])').waitFor();
}
const wait = (p, text) => p.getByText(text, { exact: false }).first().waitFor();
async function shot(p, name) {
  if (process.env.CAPTURE21)
    await (name === 'perfil21' ? p : p.locator('.layout')).screenshot({
      path: '../docs/' + name + '.png',
    });
}
async function inspect(p, name) {
  if (process.env.VISUAL21)
    await p.screenshot({
      path: require('path').join(process.env.VISUAL21, name + '.png'),
      mask: [p.locator('code')],
    });
}
async function account(width) {
  const p = await browser.newPage({ ignoreHTTPSErrors: tls, viewport: { width, height: 900 } });
  p.setDefaultTimeout(18000);
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => {
    errors.push(e.name);
    console.error(e.name, e.stack.split('\n')[1]);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      if (restarting && /net::ERR_CONNECTION_(REFUSED|RESET|CLOSED)/.test(m.text())) {
        console.log('Transporte interrumpido durante reinicio previsto');
        return;
      }
      if (m.text().includes('409') && m.location().url.includes('/restablecer')) return;
      errors.push(m.type());
      console.log('Error de consola en el navegador');
    }
  });
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
  });
  await p.route('**/juego/phaser.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        '\n;Phaser.Game=class extends Phaser.Game{constructor(config){super(config);window.qaGame=this}}',
    });
  });
  await p.route('**/socket.io/socket.io.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        '\n;const originalIO=window.io;window.io=(...args)=>(window.qaSocket=originalIO(...args));',
    });
  });
  await p.route('**/api/personajes', async (route) => {
    const response = await route.fetch(),
      json = await response.json();
    json.personajes.push({
      ...json.personajes[0],
      id_perfil: null,
      nombre: 'Reserva',
      nombre_visible: '<img src=x onerror=alert(1)>',
      desbloqueado: false,
    });
    await route.fulfill({ response, json });
  });
  let wss = false;
  p.on('websocket', (socket) => {
    if (socket.url().startsWith('wss://')) wss = true;
  });
  await p.goto((tls ? runtime.origin : 'http://127.0.0.1:' + http.address().port) + '/juego/');
  await inspect(p, 'acceso');
  await p.keyboard.press('Tab');
  assert(
    await p.getByPlaceholder('Usuario o correo').evaluate((n) => n === document.activeElement),
  );
  const name = 'Web' + crypto.randomUUID().slice(0, 12);
  for (const [key, v] of [
    ['Usuario o correo', name],
    ['Contraseña', crypto.randomUUID()],
    ['Correo de registro', name + '@example.invalid'],
  ])
    await p.getByPlaceholder(key).fill(v);
  if (tls) await p.getByPlaceholder('Invitación de beta').fill(invitation);
  await click(p, 'Registrar');
  await wait(p, 'Registro correcto');
  await click(p, 'Entrar');
  await wait(p, 'En línea');
  if (tls) {
    await p.waitForFunction(() => window.qaSocket?.io.engine?.transport.name === 'websocket');
    assert(wss);
    assert(
      (await p.context().cookies()).some(
        (c) => c.name === 'plakoro_session' && c.secure && c.httpOnly && c.sameSite === 'Strict',
      ),
    );
    console.log('WSS y cookie segura en QA');
  }
  await inspect(p, 'menu');
  await click(p, 'Mis personajes');
  const locked = p.locator('dialog article').filter({ hasText: 'Bloqueado' });
  assert.equal(await locked.locator('button,img').count(), 0);
  assert.match(await locked.innerText(), /<img/);
  await inspect(p, 'catalogo');
  await click(p, 'Configurar Charizard');
  await p.getByPlaceholder('Mote').fill('Brasa');
  await click(p, 'Guardar mote');
  await wait(p, 'Mote guardado');
  await click(p, 'Guardar ataques');
  await wait(p, 'Elige cuatro ataques distintos');
  await inspect(p, 'validacion');
  for (const [i, label] of ['Giro Fuego', 'Ascuas', 'Puño Fuego', 'Lanzallamas'].entries())
    await p.locator('dialog select').nth(i).selectOption({ label });
  await click(p, 'Guardar ataques');
  await wait(p, 'Ataques guardados');
  await click(p, 'Restablecer dados');
  await wait(p, 'Dados restablecidos');
  await click(p, 'Guardar Enekoro');
  await wait(p, 'Enekoro guardados');
  await inspect(p, 'cartas');
  await p.locator('dialog').evaluate((n) => (n.scrollTop = 0));
  await shot(p, 'perfil21');
  await click(p, 'Volver');
  console.log('perfil', width);
  return p;
}
async function test() {
  const [db] = await sql('SELECT DATABASE() db,CURRENT_USER() u');
  assert.equal(db.db, process.env.DB_NAME);
  assert.equal(db.u, process.env.DB_USER + '@localhost');
  for (const row of await sql('SHOW GRANTS')) {
    const grant = Object.values(row)[0];
    assert(grant.startsWith('GRANT USAGE ON *.* ') || grant.includes(' ON `' + db.db + '`.'));
  }
  await launch();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const h = await account(1440),
    g = await account(1080);
  await click(h, 'Crear sala');
  const code = await h.locator('code').innerText();
  await g.getByPlaceholder('Código de invitación').fill(code);
  await click(g, 'Ingresar');
  await wait(h, 'INVITADO');
  for (const p of [h, g]) {
    await p.locator('main select').selectOption({ label: 'Charizard' });
    await click(p, 'Seleccionar');
    await click(p, 'Prepararme');
    await wait(p, 'Retirar preparación');
  }
  assert.equal(await h.getByText('Brasa').count(), 0);
  await inspect(h, 'lobby');
  assert.equal(await g.getByRole('button', { name: 'Iniciar partida' }).count(), 0);
  await click(h, 'Iniciar partida');
  for (const p of [h, g]) {
    await wait(p, '2 Enekoro');
    await p.locator('canvas').waitFor();
    await p.locator('.log p').first().waitFor();
  }
  const actor = (await h.getByRole('button', { name: 'Ascuas' }).count()) ? h : g,
    other = actor === h ? g : h;
  const [match] = await sql(
    'SELECT id_partida FROM partidas JOIN salas USING(id_sala) WHERE codigo_invitacion=?',
    code,
  );
  await sql(
    'INSERT INTO partida_evento (id_partida,tipo_evento,descripcion) VALUES ?',
    Array.from({ length: 305 }, () => [match.id_partida, 'OTRO', 'QA paginación']),
  );
  const [plan] = await sql(
    'EXPLAIN FORMAT=TRADITIONAL SELECT id_evento FROM partida_evento WHERE id_partida=? ORDER BY fecha_evento,id_evento LIMIT 100',
    match.id_partida,
  );
  const [columns] = await sql('SELECT * FROM partidas WHERE id_partida=?', match.id_partida);
  console.log(
    'SQL QA',
    plan.key,
    plan.type,
    plan.Extra,
    Object.keys(columns).length,
    Buffer.byteLength(JSON.stringify(columns)),
    Buffer.byteLength(JSON.stringify({ id_partida: columns.id_partida })),
  );
  const sample = await actor.evaluate(async () => {
    const { session } = await import('./net.mjs');
    const headers = { 'X-Plakoro-User': session() };
    if (document.cookie.includes('plakoro_session') || !/^\d+$/.test(session()))
      throw Error('Credencial visible');
    const sent = performance.now();
    const response = await fetch('/api/salas/actual', { headers });
    const rtt = performance.now() - sent;
    const { datos } = await response.json();
    const blocked = await fetch('/api/dados/perfil/' + datos.id_perfil + '/restablecer', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: '{}',
    });
    return {
      rtt,
      precision:
        Number(response.headers.get('X-Plakoro-Time')) - Date.parse(response.headers.get('date')),
      status: blocked.status,
      private: datos.partida.jugadores.filter((j) => j.enekoro).length,
    };
  });
  console.log('muestra', sample);
  assert.equal(sample.status, 409);
  assert.equal(sample.private, 1);
  assert(Math.abs(sample.precision) < 1100);
  await actor.locator('time').waitFor();
  await click(actor, 'Ascuas');
  await actor.getByRole('button', { name: 'Declarar Ascuas' }).evaluate((b) => {
    b.click();
    b.click();
  });
  await wait(actor, 'Lanzar dados');
  await actor.locator('.log p').nth(199).waitFor();
  await actor.locator('.log p').filter({ hasText: 'ATAQUE DECLARADO' }).last().waitFor();
  await actor.locator('.log').evaluate((n) => (n.scrollTop = 41));
  // Cortar el socket mientras el siguiente GET periódico aún está en vuelo.
  await actor.evaluate(() => {
    const real = window.fetch;
    window.fetch = async (...args) => {
      if (args[0] !== '/api/salas/actual') return real(...args);
      window.fetch = real;
      const response = await real(...args);
      window.qaSocket.disconnect();
      await new Promise((resolve) => setTimeout(resolve, 100));
      return response;
    };
  });
  await wait(actor, 'Reconectando');
  await wait(actor, 'PAUSADA DESCONEXION');
  assert(await actor.locator('main').evaluate((n) => n.inert));
  assert.equal(await actor.locator('.log').evaluate((n) => n.scrollTop), 41);
  await actor.evaluate(() => window.qaSocket.connect());
  await wait(actor, 'En línea');
  await wait(actor, 'Lanzar dados');
  await other.reload();
  await wait(other, 'En línea');
  const port = http.address().port;
  restarting = true;
  await stop();
  stop = undefined;
  const [lease] = await sql("SELECT IS_FREE_LOCK(CONCAT('pk19:',SHA2(DATABASE(),224))) available");
  assert.equal(lease.available, 1);
  await launch(port);
  for (const p of [actor, other]) {
    await p.locator('.log').getByText('RECUPERACION', { exact: true }).first().waitFor();
    await wait(p, 'OPERATIVA');
  }
  await wait(actor, 'Lanzar dados');
  restarting = false;
  await actor.evaluate(() => {
    const fetchReal = window.fetch;
    window.fetch = async (...args) => {
      const r = await fetchReal(...args);
      if (args[0] === '/api/salas/tirar') {
        window.fetch = fetchReal;
        if (r.ok) throw new TypeError('Respuesta perdida');
      }
      return r;
    };
  });
  await click(actor, 'Lanzar dados');
  await wait(actor, 'No se pudo completar');
  for (const p of [actor, other]) {
    await wait(p, 'Tirada del turno 1');
    await wait(p, '3 Enekoro');
    await p.locator('.badge').first().waitFor();
    assert.equal(await p.locator('canvas').count(), 1);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
  await click(other, 'Ascuas');
  await click(other, 'Declarar Ascuas');
  await click(other, 'Lanzar dados');
  await wait(h, 'Tirada del turno 2');
  await wait(g, 'Tirada del turno 2');
  await h.waitForTimeout(650);
  await actor.mouse.move(5, 5);
  await other.mouse.move(5, 5);
  for (const p of [h, g]) {
    const visual = await p.evaluate(() => {
      const game = window.qaGame,
        scene = game.scene.scenes[0],
        nodes = scene.children.list;
      const actors = nodes.filter((n) => n.type === 'Sprite').sort((a, b) => a.depth - b.depth);
      return [
        game.canvas.width,
        game.canvas.height,
        nodes.filter((n) => n.type === 'Graphics').length,
        actors.map((a) => [
          a.x,
          a.flipX,
          a.depth,
          a.texture.key.startsWith('plakoro-pixel-v1-'),
          a.y > 290 && a.y < 425,
        ]),
        nodes.filter((n) => n.type === 'Text' && n.text.includes('daño ·')).length,
        nodes.filter(
          (n) => n.type === 'Rectangle' && n.width === 180 && n.originX === 0 && n.scaleX <= 1,
        ).length,
        nodes.some((n) => n.type === 'Text' && n.text.includes('POKÉDADO')),
        scene.tweens.getTweens().length >= 2,
      ];
    });
    assert.deepEqual(visual, [
      1280,
      720,
      1,
      [
        [736, false, 15, true, true],
        [544, true, 19, true, true],
      ],
      8,
      2,
      true,
      true,
    ]);
  }
  await shot(h, 'arena21');
  await shot(g, 'compacta21');
  await g.emulateMedia({ reducedMotion: 'reduce' });
  await g.setViewportSize({ width: 1280, height: 720 });
  await inspect(g, 'mediana');
  assert(
    await g.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        getComputedStyle(document.querySelector('.badge')).animationName === 'none',
    ),
  );
  await click(h, 'Cartas');
  await h.getByRole('button', { name: '☆ Favorito' }).first().click();
  await click(h, '★ Quitar favorito');
  await click(h, 'Volver');
  for (let turn = 3; turn <= 7; turn++) {
    const p = turn % 2 ? actor : other;
    await click(p, 'Lanzallamas');
    await click(p, 'Declarar Lanzallamas');
    await click(p, 'Lanzar dados');
  }
  await actor.locator('.finish').filter({ hasText: 'Victoria' }).waitFor();
  await other.locator('.finish').filter({ hasText: 'Derrota' }).waitFor();
  for (const p of [actor, other]) assert.equal(await p.locator('canvas').count(), 0);
  for (const p of [actor, other])
    assert.equal(await p.evaluate(() => window.qaGame.scene.scenes[0].children.list.length), 0);
  await inspect(actor, 'resultado');
  await click(h, 'Historial');
  await h.getByRole('button', { name: /Partida 1/ }).click();
  await h.locator('.log p').first().waitFor();
  await wait(h, ' · 0/120 PS');
  await h.locator('.log p').filter({ hasText: 'PARTIDA FINALIZADA' }).waitFor();
  const ids = await h.locator('.log p').evaluateAll((nodes) => nodes.map((n) => n.dataset.id));
  assert.equal(ids.length, 200);
  await click(h, 'Desde el inicio');
  const recovered = [];
  for (;;) {
    recovered.push(
      ...(await h.locator('.past p').evaluateAll((nodes) => nodes.map((n) => n.dataset.id))),
    );
    if (!(await h.getByRole('button', { name: 'Página siguiente', exact: true }).isVisible()))
      break;
    await click(h, 'Página siguiente');
  }
  const expected = await sql(
    'SELECT CAST(id_evento AS CHAR) id FROM partida_evento WHERE id_partida=? ORDER BY fecha_evento,id_evento',
    match.id_partida,
  );
  assert.deepEqual(
    recovered,
    expected.map((r) => r.id),
  );
  assert.deepEqual(ids, recovered.slice(-200));
  await click(h, 'Últimos eventos');
  assert.equal(new Set(ids).size, ids.length);
  await inspect(h, 'historial');
  assert.equal(await h.locator('.log p').filter({ hasText: 'DADOS LANZADOS' }).count(), 7);
  if (process.env.PROFILE22 === '1') {
    const cdp = await h.context().newCDPSession(h);
    const start = performance.now();
    async function sample() {
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize } = await cdp.send('Runtime.getHeapUsage');
      const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
      console.log(
        'Chrome',
        Math.round(performance.now() - start),
        usedSize,
        nodes,
        jsEventListeners,
        await h.locator('canvas').count(),
      );
    }
    await sample();
    for (let i = 0; i < 12; i++) {
      await click(h, 'Desde el inicio');
      await click(h, 'Página siguiente');
      await click(h, 'Últimos eventos');
      await click(h, 'Volver al lobby');
      await click(h, 'Historial');
      await h.getByRole('button', { name: /Partida 1/ }).click();
      await h.locator('.log p').filter({ hasText: 'PARTIDA FINALIZADA' }).waitFor();
      assert.equal(await h.locator('.log p').count(), 200);
      if (i % 3 === 2) await sample();
      await h.waitForTimeout(4000);
    }
    await cdp.detach();
  }
  await click(h, 'Volver al lobby');
  for (const p of [h, g]) await click(p, 'Prepararme');
  await click(h, 'Revancha');
  await wait(g, '2 Enekoro');
  assert.equal(await g.locator('.badge').count(), 0);
  await click(g, 'Rendirse');
  await click(g, 'Salir');
  await click(h, 'Cerrar sala');
  await wait(h, 'Crear sala');
  assert.equal((await sql('SELECT id_sala FROM salas WHERE codigo_invitacion=?', code)).length, 0);
  await click(h, 'Cerrar sesión');
  await wait(h, 'Registrar');
  assert.equal(await h.evaluate(() => sessionStorage.length), 0);
  assert(!(await h.context().cookies()).some((c) => c.name === 'plakoro_session'));
  assert.deepEqual(errors, []);
  console.log('E2E 21 OK');
}
test()
  .catch(async (e) => {
    console.error(e.message.split('\n')[0]);
    for (const c of browser?.contexts() ?? [])
      for (const p of c.pages())
        console.log(
          await p
            .locator('[role=status]')
            .textContent()
            .catch(() => ''),
          await p.locator('.turn').allTextContents(),
        );
    report(e);
  })
  .finally(async () => {
    await browser?.close();
    await stop?.();
    await pool.end();
  });
