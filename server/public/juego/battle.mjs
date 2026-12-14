import { el, button, card, error } from './ui.mjs';
import { zones, summary, badge, label, unique, seconds, latest } from './model.mjs';
import { api, now } from './net.mjs';
import { mount } from './arena.mjs';
function describe(e, b) {
  const d = e.detalle || {};
  return [
    label(e.tipo_evento).replace('DANIO', 'DAÑO'),
    b.jugadores.find((j) => j.id_usuario === d.usuario)?.usuario,
    d.numero,
    d.nombre,
    d.motivo,
    d.estado,
    d.fuente,
    d.cantidad,
    d.moneda,
    d.dados?.map((x) => x.energias.join('+')).join(' / '),
    d.pokedado?.orientacion,
  ]
    .filter((v) => v != null)
    .join(' · ');
}
export function battle(parent, sala, id, act) {
  const layout = el(parent, 'div', '', 'layout'),
    left = el(layout, 'div'),
    top = el(left, 'div', '', 'turn'),
    stage = el(left, 'div'),
    controls = el(left, 'div'),
    info = el(left, 'div'),
    side = el(layout, 'aside');
  el(side, 'h3', 'Registro de combate');
  const log = el(side, 'div', '', 'log'),
    start = latest();
  let b,
    chosen,
    timer,
    retry = false;
  const board = mount(stage, id, choose);
  function choose(n) {
    if (!b.turno?.permitidas.includes(n) || document.body.matches('.offline')) return;
    chosen = n;
    actions();
    board.show(b, n);
  }
  function actions() {
    controls.replaceChildren();
    if (b.resultado) return;
    const t = b.turno,
      args = { sala, partida: b.id_partida, turno: t.numero, version: t.version };
    const local = zones(b, id)[1];
    for (const n of t.permitidas)
      button(
        controls,
        local.ataques[n - 1].nombre,
        () => choose(n),
        chosen === n ? 'selected' : 'quiet',
      );
    if (chosen)
      button(controls, 'Declarar ' + local.ataques[chosen - 1].nombre, () =>
        act('declarar', { ...args, posicion: chosen }),
      );
    if (t.puede_tirar) button(controls, 'Lanzar dados', () => act('tirar', args));
  }
  async function events() {
    const valid = start(),
      rows = [];
    let cursor = '';
    while (valid()) {
      const next = await api('salas/eventos?sala=' + sala + '&partida=' + b.id_partida + cursor);
      rows.push(...next);
      if (next.length < 100) break;
      const last = next.at(-1);
      cursor = '&fecha=' + encodeURIComponent(last.fecha) + '&evento=' + last.id;
    }
    if (!valid()) return;
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 12,
      scroll = log.scrollTop;
    const seen = log.lastElementChild?.dataset.id;
    log.replaceChildren();
    for (const e of unique(rows)) {
      const line = el(log, 'p', describe(e, b));
      line.dataset.id = e.id;
      if (e.detalle?.moneda && (!seen || BigInt(e.id) > BigInt(seen))) line.className = 'coin';
    }
    log.scrollTop = stick ? log.scrollHeight : scroll;
  }
  function show(game) {
    b = game;
    chosen = null;
    clearInterval(timer);
    const t = b.turno,
      u = b.ultima;
    top.replaceChildren();
    info.replaceChildren();
    if (b.resultado) el(top, 'strong', summary(b, id), 'finish');
    else {
      el(
        top,
        'b',
        'T' +
          t.numero +
          ' · ' +
          (t.activo === id ? 'Tu turno' : 'Turno rival') +
          ' · ' +
          t.dados +
          ' Enekoro · ' +
          label(t.fase) +
          ' · ' +
          label(b.estado_operativo),
      );
      const clock = el(top, 'time');
      function tick() {
        clock.textContent =
          t.saldo != null
            ? 'Pausa · ' + seconds(t, now()) + ' s'
            : t.limite
              ? '≈ ' + seconds(t, now()) + ' s'
              : 'En espera';
      }
      tick();
      timer = setInterval(tick, 250);
    }
    board.show(b);
    actions();
    if (u)
      el(
        info,
        'p',
        'Tirada del turno ' +
          u.turno +
          ' · ' +
          label(u.estado) +
          ' · Daño ' +
          u.total +
          ' · Debilidad +' +
          u.debilidad +
          ' · ' +
          (u.efecto ? 'Con efecto' : 'Sin efecto') +
          ' · ' +
          u.energia.obtenida.join(' + ') +
          ' ' +
          u.energia.modificadores.map(label).join(' '),
      );
    for (const j of zones(b, id)) {
      const box = el(info, 'div');
      el(
        box,
        'b',
        j.usuario +
          ' · ' +
          j.personaje +
          ' · ' +
          j.ps_actual +
          '/' +
          j.ps_maximos +
          ' PS' +
          (j.conectado || b.resultado ? '' : ' · Desconectado'),
      );
      for (const e of j.estados ?? []) el(box, 'span', badge(e), 'badge');
      const more = el(box, 'details');
      el(more, 'summary', 'Ver cartas' + (j.enekoro ? ' y mis dados' : ''));
      const grid = el(more, 'div', '', 'grid');
      j.ataques.forEach((a) => card(grid, a));
      for (const d of j.enekoro ?? [])
        el(
          more,
          'p',
          'Dado ' + d.numero + ' · ' + d.caras.map((f) => f.energias.join('+')).join(' / '),
        );
    }
    retry = false;
    events().catch((e) => {
      retry = true;
      error(e);
    });
  }
  return {
    show,
    retry() {
      if (retry) {
        retry = false;
        events().catch((e) => {
          retry = true;
          error(e);
        });
      }
    },
    destroy() {
      start();
      clearInterval(timer);
      board.destroy();
      layout.remove();
    },
  };
}
