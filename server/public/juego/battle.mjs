import { el, button, card, error } from './ui.mjs';
import { zones, summary, badge, label, seconds, canChoose } from './model.mjs';
import { stream } from './events.mjs';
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
  const log = el(side, 'div', '', 'log');
  log.tabIndex = 0;
  log.setAttribute('aria-label', 'Registro de combate');
  let b, chosen, timer;
  // Conservar la ventana en vivo mientras se consulta una página anterior.
  const history = el(side, 'div', '', 'past');
  const first = button(side, 'Desde el inicio', () => page());
  const next = button(side, 'Página siguiente', () => page(after));
  const live = button(side, 'Últimos eventos', () => toggle(false));
  let after,
    overflow = false,
    reading = false;
  const controller = new AbortController();
  function toggle(past) {
    reading = past;
    log.hidden = past;
    history.hidden = !past;
    first.hidden = !overflow;
    live.hidden = !past;
    next.hidden = !past || !after;
    if (!past) {
      history.replaceChildren();
      log.scrollTop = log.scrollHeight;
    }
  }
  toggle(false);
  async function page(cursor) {
    const query = cursor
      ? '&fecha=' + encodeURIComponent(cursor.fecha) + '&evento=' + cursor.id
      : '';
    const rows = await api(
      'salas/eventos?sala=' + sala + '&partida=' + b.id_partida + '&limite=101' + query,
      undefined,
      'GET',
      { signal: controller.signal },
    );
    controller.signal.throwIfAborted();
    history.replaceChildren();
    for (const row of rows.slice(0, 100)) el(history, 'p', describe(row, b)).dataset.id = row.id;
    after = rows.length > 100 ? rows[99] : null;
    toggle(true);
    history.scrollTop = 0;
  }
  const feed = stream(
    (cursor, signal) =>
      api('salas/eventos?sala=' + sala + '&partida=' + b.id_partida + cursor, undefined, 'GET', {
        signal,
      }),
    (rows, continuation) => {
      const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 12;
      const fragment = document.createDocumentFragment();
      for (const e of rows) {
        const line = el(fragment, 'p', describe(e, b));
        line.dataset.id = e.id;
        if (continuation && !b.resultado && e.detalle?.moneda) line.className = 'coin';
      }
      log.append(fragment);
      const previous = log.scrollTop;
      while (log.childElementCount > 200) {
        log.firstElementChild.remove();
        overflow = true;
      }
      if (overflow) first.hidden = false;
      if (!stick && !reading) log.scrollTop = previous;
      if (stick) log.scrollTop = log.scrollHeight;
    },
    error,
  );
  const board = mount(stage, id, choose);
  function choose(n) {
    if (!canChoose(b, id, n) || document.body.matches('.offline')) return;
    chosen = n;
    actions();
    board.show(b, n);
  }
  function actions() {
    controls.replaceChildren();
    if (b.resultado || b.turno?.activo !== id || b.estado_operativo !== 'OPERATIVA') return;
    const t = b.turno,
      args = { sala, partida: b.id_partida, turno: t.numero, version: t.version };
    const local = zones(b, id)[1];
    for (const n of t.permitidas ?? [])
      if (canChoose(b, id, n))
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
  function show(game) {
    const expanded = [...info.querySelectorAll('details')].map((d) => d.open);
    if (b?.turno?.numero !== game.turno?.numero || !canChoose(game, id, chosen)) chosen = null;
    b = game;
    clearInterval(timer);
    const t = b.turno,
      u = b.ultima;
    top.replaceChildren();
    info.replaceChildren();
    if (b.resultado) el(top, 'strong', summary(b, id), 'finish');
    else if (!t) el(top, 'b', label(b.estado_operativo) || 'En espera');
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
        const remaining = seconds(t, now());
        clock.textContent =
          remaining === null
            ? 'En espera'
            : (t.saldo != null ? 'Pausa · ' : '≈ ') + remaining + ' s';
      }
      tick();
      timer = setInterval(tick, 250);
    }
    board.show(b, chosen);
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
    for (const [index, j] of zones(b, id).entries()) {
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
      more.open = !!expanded[index];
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
    feed.update();
  }
  return {
    show,
    retry: feed.retry,
    destroy() {
      controller.abort();
      feed.destroy();
      clearInterval(timer);
      board.destroy();
      layout.remove();
    },
  };
}
