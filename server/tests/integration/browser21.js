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
const app = require('../../server');
let http;
async function launch(port = 0) {
  http = require('node:http').createServer(app);
  stop = await require('../../services/Live').attach(app, http);
  await new Promise((resolve) => http.listen(port, '127.0.0.1', resolve));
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
async function account(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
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
      errors.push(m.type());
      console.log(m.text().slice(0, 65));
    }
  });
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
  });
  await p.goto('http://127.0.0.1:' + http.address().port + '/juego/');
  const name = 'Web' + crypto.randomUUID().slice(0, 12);
  for (const [key, v] of [
    ['Usuario o correo', name],
    ['Contraseña', crypto.randomUUID()],
    ['Correo de registro', name + '@example.invalid'],
  ])
    await p.getByPlaceholder(key).fill(v);
  await click(p, 'Registrar');
  await wait(p, 'Registro correcto');
  await click(p, 'Entrar');
  await wait(p, 'En línea');
  await click(p, 'Mis personajes');
  await click(p, 'Configurar Charizard');
  await p.getByPlaceholder('Mote').fill('Brasa');
  await click(p, 'Guardar mote');
  await wait(p, 'Mote guardado');
  for (const [i, label] of ['Giro Fuego', 'Ascuas', 'Puño Fuego', 'Lanzallamas'].entries())
    await p.locator('dialog select').nth(i).selectOption({ label });
  await click(p, 'Guardar ataques');
  await wait(p, 'Ataques guardados');
  await click(p, 'Restablecer dados');
  await wait(p, 'Dados restablecidos');
  await click(p, 'Guardar Enekoro');
  await wait(p, 'Enekoro guardados');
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
  await click(h, 'Iniciar partida');
  for (const p of [h, g]) {
    await wait(p, '2 Enekoro');
    await p.locator('canvas').waitFor();
    await p.locator('.log p').first().waitFor();
  }
  const actor = (await h.getByRole('button', { name: 'Ascuas' }).count()) ? h : g,
    other = actor === h ? g : h;
  await click(actor, 'Ascuas');
  await actor.getByRole('button', { name: 'Declarar Ascuas' }).evaluate((b) => {
    b.click();
    b.click();
  });
  await wait(actor, 'Lanzar dados');
  await other.reload();
  await wait(other, 'En línea');
  const port = http.address().port;
  restarting = true;
  await stop();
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
  await shot(h, 'arena21');
  await shot(g, 'compacta21');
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
  await click(h, 'Historial');
  await h.getByRole('button', { name: /Partida 1/ }).click();
  await h.locator('.log p').first().waitFor();
  await wait(h, ' · 0/120 PS');
  assert.equal(await h.locator('.log p').filter({ hasText: 'DADOS LANZADOS' }).count(), 7);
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
