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
  await p.locator('select').first().selectOption({ index: 1 });
  await click(p, 'Seleccionar');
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
  await selection.selectOption({ index: 1 });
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
  await g.evaluate(() => socket.disconnect());
  await wait(h, 'PAUSADA_DESCONEXION');
  await g.evaluate(() => socket.connect());
  await wait(h, 'OPERATIVA');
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
    await wait(page, 'Ataque declarado');
    assert.equal(await page.getByRole('button', { name: /^Declarar / }).count(), 0);
  }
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
