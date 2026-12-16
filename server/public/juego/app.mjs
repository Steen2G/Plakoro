import { api, session, remember, logout, watch } from './net.mjs';
import { button, el, field, select, $, note, error, modal } from './ui.mjs';
import { page, summary, latest } from './model.mjs';
import { catalogue, collection } from './profiles.mjs';
import { battle } from './battle.mjs';
const main = $('main'),
  nav = $('nav'),
  dialog = $('dialog'),
  notice = $('[role=status]'),
  begin = latest();
let me,
  profiles,
  sync,
  room,
  arena,
  historyRequest,
  leaving = false,
  online = false;
$('#close').onclick = () => dialog.close();
dialog.onclose = () => document.body.insertBefore(notice, main);
new MutationObserver(() => {
  if (dialog.open) dialog.prepend(notice);
}).observe(dialog, { attributes: true, attributeFilter: ['open'] });
function login() {
  const box = el(main, 'article', '', 'login');
  el(box, 'small', 'ARENA PRIVADA   /   1 CONTRA 1');
  el(box, 'h1', 'Entra en juego');
  const name = field(box, 'Usuario o correo'),
    pass = field(box, 'Contraseña', 'password');
  const invitation = field(box, 'Invitación de beta (solo acceso privado)', 'password');
  const auth = (path, body) => api(path, body, 'POST', { invite: invitation.value });
  button(box, 'Entrar', async () => {
    const res = await auth('auth/login', { identificador: name.value, password: pass.value });
    pass.value = '';
    remember(res.usuario.id_usuario);
    await boot();
  });
  el(box, 'h3', '¿Primera partida?');
  const mail = field(box, 'Correo de registro', 'email');
  button(
    box,
    'Registrar',
    async () => {
      await auth('auth/register', {
        nombre_usuario: name.value,
        password: pass.value,
        correo: mail.value,
      });
      return 'Registro correcto. Pulsa Entrar.';
    },
    'quiet',
  );
}
function status(ok) {
  online = ok;
  document.body.classList.toggle('offline', !ok);
  $('#link').textContent = ok ? '● En línea' : '○ Reconectando…';
  main.inert = !ok;
}
async function boot() {
  me = (await api('auth/verify')).usuario;
  profiles = (await api('auth/personajes')).personajes;
  main.replaceChildren();
  nav.replaceChildren();
  button(
    nav,
    me.nombre_usuario,
    async () => {
      const u = (await api('auth/verify')).usuario;
      return u.nombre_usuario + ' · ' + u.roles.join(', ');
    },
    'quiet',
  );
  button(
    nav,
    'Cartas',
    async () => {
      const p = modal('Cartas y favoritos');
      await collection(p, (await api('ataques')).ataques);
    },
    'quiet',
  );
  button(nav, 'Cerrar sesión', logout, 'quiet');
  button(nav, 'Cerrar todas las sesiones', () => logout(true), 'danger');
  status(false);
  sync = watch(render, status, error, (b) => {
    if (
      room?.partida?.id_partida === b.id_partida &&
      ['ABANDONO', 'TIEMPO_AGOTADO'].includes(b.resultado)
    )
      note(summary(b, me.id_usuario));
  });
  await sync();
}
async function act(path, args = {}) {
  if (!online) throw Error('Espera a recuperar la conexión');
  leaving = ['cerrar', 'salir', 'abandonar'].includes(path);
  if (leaving) historyRequest?.abort();
  try {
    const res = await api('salas/' + path, args);
    if (res?.resultado === 'ABANDONO') return summary(res, me.id_usuario);
  } finally {
    await sync();
    leaving = false;
  }
}
function menu() {
  el(main, 'small', 'DUELO PRIVADO   /   1 CONTRA 1');
  el(main, 'h1', 'Elige tu equipo');
  button(main, 'Mis personajes', catalogue);
  const help = el(main, 'details');
  el(help, 'summary', 'Ayuda · Cómo jugar');
  el(
    help,
    'p',
    'En Mis personajes configura cuatro ataques y tres Enekoro. Crea una sala y comparte el código en privado. Cada jugador elige su perfil y pulsa Prepararme. El anfitrión inicia. En tu turno elige una carta, declara y lanza los dados. Consulta el registro para ver los efectos.',
  );
  const grid = el(main, 'div', '', 'grid');
  for (const j of profiles) {
    const a = el(grid, 'article');
    el(a, 'small', '◆ DESBLOQUEADO');
    el(a, 'h2', j.nombre);
  }
  const box = el(main, 'article');
  el(box, 'h2', 'Sala privada');
  button(box, 'Crear sala', () => act('crear'));
  const code = field(box, 'Código de invitación');
  button(box, 'Ingresar', () => act('ingresar', { codigo: code.value }), 'quiet');
}
function reset() {
  historyRequest?.abort();
  begin();
  arena?.destroy();
  arena = null;
  dialog.close();
  dialog.querySelector('section').replaceChildren();
  main.replaceChildren();
}
let animatedResult;
function lobby(r) {
  historyRequest?.abort();
  const valid = begin(),
    sala = r.id_sala,
    numero = r.ultimo_numero_partida,
    host = r.id_host === me.id_usuario;
  el(main, 'h2', 'Código de invitación');
  el(main, 'code', r.codigo_invitacion);
  const row = el(main, 'div', '', 'grid');
  for (const m of r.miembros) {
    const box = el(row, 'article');
    el(box, 'small', m.es_host ? 'HOST' : 'INVITADO');
    el(box, 'h2', m.nombre);
    el(
      box,
      'p',
      (m.conectado ? 'En línea' : 'Desconectado') +
        ' · ' +
        m.estado_preparacion.replaceAll('_', ' '),
    );
  }
  const ready =
    r.miembros.find((m) => m.id_usuario === me.id_usuario).estado_preparacion === 'PREPARADO';
  const s = select(
    main,
    'Selección privada',
    [[0, 'Sin selección'], ...profiles.map((j) => [j.id_perfil, j.nombre])],
    r.id_perfil || 0,
  );
  s.disabled = ready;
  button(main, 'Seleccionar', () => act('perfil', { sala, perfil: +s.value || null })).disabled =
    ready;
  button(main, 'Mis personajes', catalogue, 'quiet').disabled = ready;
  button(main, ready ? 'Retirar preparación' : 'Prepararme', () =>
    act('preparar', { sala, listo: !ready }),
  ).disabled = !r.id_perfil;
  if (host)
    button(main, numero ? 'Revancha' : 'Iniciar partida', () =>
      act('iniciar', { sala, numero: numero + 1 }),
    ).disabled =
      r.miembros.length !== 2 ||
      !r.miembros.every((m) => m.conectado && m.estado_preparacion === 'PREPARADO');
  button(
    main,
    host ? 'Cerrar sala' : 'Salir',
    () => act(host ? 'cerrar' : 'salir', { sala, numero }),
    'danger',
  );
  if (!numero) return;
  const list = el(main, 'article'),
    beginPage = latest();
  async function detail(id) {
    const b = await api('salas/partida?sala=' + sala + '&partida=' + id);
    if (!valid()) return;
    reset();
    button(main, 'Volver al lobby', () => {
      reset();
      lobby(room);
    });
    arena = battle(main, sala, me.id_usuario, act);
    arena.show(b);
  }
  async function history(before) {
    if (leaving) return;
    historyRequest?.abort();
    historyRequest = new AbortController();
    const { signal } = historyRequest;
    try {
      await loadHistory(before, signal);
    } catch (e) {
      if (!signal.aborted) throw e;
    }
  }
  async function loadHistory(before, signal) {
    const current = beginPage();
    const rows = await api(
      'salas/historial?sala=' + sala + (before ? '&antes=' + before : ''),
      undefined,
      'GET',
      { signal },
    );
    if (!valid() || !current()) return;
    list.replaceChildren();
    el(list, 'h3', 'Historial de la sala');
    for (const b of rows)
      button(
        list,
        'Partida ' + b.numero_partida + ' · ' + b.resultado,
        () => detail(b.id_partida),
        'quiet',
      );
    if (rows.length === 20) button(list, 'Anteriores', () => history(rows.at(-1).numero_partida));
    if (!before && rows[0]) {
      const b = await api(
        'salas/partida?sala=' + sala + '&partida=' + rows[0].id_partida,
        undefined,
        'GET',
        { signal },
      );
      if (valid() && current()) {
        const result = el(list, 'h2', summary(b, me.id_usuario), 'finish');
        if (animatedResult !== b.id_partida) {
          animatedResult = b.id_partida;
          result.classList.add(
            !b.id_ganador ? 'cancelled' : b.id_ganador === me.id_usuario ? 'win' : 'loss',
          );
        }
      }
    }
  }
  button(main, 'Historial', () => history());
  history().catch(error);
}
function render(r) {
  const old = room;
  if (JSON.stringify(old) === JSON.stringify(r)) {
    arena?.retry();
    return;
  }
  room = r;
  if (r?.partida && old?.partida?.id_partida === r.partida.id_partida && arena) {
    arena.show(r.partida);
    return;
  }
  const same =
    r &&
    old &&
    !r.partida &&
    !old.partida &&
    r.id_sala === old.id_sala &&
    r.id_perfil === old.id_perfil;
  const draft = same && main.querySelector('select')?.value;
  if (same && !arena) {
    begin();
    main.replaceChildren();
    if (
      r.miembros.some((m) => m.id_usuario === me.id_usuario && m.estado_preparacion === 'PREPARADO')
    )
      dialog.close();
  } else reset();
  switch (page(r)) {
    case 'inicio':
      animatedResult = null;
      menu();
      break;
    case 'sala':
      lobby(r);
      if (draft && !main.querySelector('select').disabled)
        main.querySelector('select').value = draft;
      break;
    case 'arena': {
      const args = { sala: r.id_sala, partida: r.partida.id_partida };
      arena = battle(main, args.sala, me.id_usuario, act);
      arena.show(r.partida);
      button(main, 'Rendirse', () => act('rendirse', args), 'danger');
      button(main, 'Abandonar', () => act('abandonar', args), 'danger');
    }
  }
}
addEventListener('pagehide', () => {
  sync?.destroy();
  reset();
});
addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
if (session())
  boot().catch((e) => {
    error(e);
    button(main, 'Reintentar', boot);
    button(main, 'Cerrar sesión', logout);
  });
else login();
