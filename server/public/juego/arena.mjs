import { canChoose, executedBy, changes, cost, label, zones, summary } from './model.mjs';
const palette = { FUEGO: 0xff956a, AGUA: 0x70dafe, PLANTA: 0x86e7ac, NORMAL: 0xffd778 };
const tint = (k) => palette[k] ?? 0xd3bdff;
function pulse(scene, target, props) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    scene.tweens.add({ targets: target, ...props, duration: 340, ease: 'Sine.Out' });
}
function draw(s, b, id, old, pick, selected) {
  s.tweens.killAll();
  // DisplayList.removeAll(true) omite callbacks y deja texturas vivas.
  for (const child of [...s.children.list]) child.destroy();
  const events = changes(old, b),
    turn = b.turno,
    u = b.ultima;
  const text = (x, y, value, size = 18, color = '#ffffff', max = 940) => {
    const n = s.add
      .text(x, y, String(value), {
        fontFamily: 'Arial',
        fontSize: size + 'px',
        fontStyle: 'bold',
        color,
      })
      .setOrigin(0.5);
    if (n.width > max) n.setScale(max / n.width);
    return n;
  };
  const rect = (x, y, w, h, c) => s.add.rectangle(x, y, w, h, c);
  const flash = (target, kind) => {
    if (events.includes(kind))
      pulse(s, target, { alpha: { from: 0.25, to: 1 }, scaleY: { from: 0.3, to: target.scaleY } });
  };
  rect(500, 250, 1000, 500, 0x102639);
  s.add.circle(500, 250, 220).setStrokeStyle(2, 0x2b4958);
  for (const [i, j] of zones(b, id).entries()) {
    const y = i ? 406 : 94,
      c = tint(j.elemento),
      active = j.id_usuario === turn?.activo;
    const prev =
      old?.id_partida === b.id_partida && old.jugadores.find((p) => p.id_usuario === j.id_usuario);
    const token = s.add.container(76, y);
    token.add([
      s.add.circle(0, 0, 52, 0x1f394c).setStrokeStyle(active ? 5 : 2, c),
      s.add.star(0, 0, 6, 25, 43, c),
      text(0, 0, j.personaje.slice(0, 2), 24, '#102639'),
    ]);
    if (executedBy(old, b, j.id_usuario)) pulse(s, token, { x: { from: 128, to: 76 } });
    text(228, y - 44, j.mote || j.personaje, 23, '#ffffff', 184);
    text(228, y - 14, j.elemento + ' / débil a ' + j.debilidad, 16, '#c0dce4', 194);
    rect(228, y + 16, 180, 10, 0x375162);
    const bar = rect(138, y + 16, 180, 10, c).setOrigin(0, 0.5);
    bar.scaleX = j.ps_actual / j.ps_maximos;
    const delta = prev ? j.ps_actual - prev.ps_actual : 0;
    if (delta)
      pulse(s, token, {
        alpha: { from: 0.4, to: 1 },
        scale: { from: delta > 0 ? 0.7 : 1.16, to: 1 },
      });
    if (delta) pulse(s, bar, { scaleX: { from: prev.ps_actual / j.ps_maximos, to: bar.scaleX } });
    text(
      228,
      y + 45,
      j.ps_actual +
        ' / ' +
        j.ps_maximos +
        ' PS' +
        (delta ? '  ' + (delta > 0 ? '+' : '') + delta : ''),
      18,
      delta < 0 ? '#ffad90' : '#a1f0cd',
    );
    for (const a of j.ataques) {
      const x = 416 + (a.posicion - 1) * 163,
        can = i && canChoose(b, id, a.posicion);
      const confirmed = !b.resultado && active && turn?.posicion === a.posicion;
      const tile = rect(x, y, 153, 126, confirmed ? 0x70432a : 0x203e52).setStrokeStyle(
        3,
        confirmed
          ? 0xffac62
          : can && selected === a.posicion
            ? 0xffdf6b
            : can
              ? 0x74efc7
              : 0x335468,
      );
      text(x, y - 38, a.nombre, 19, '#fff', 143);
      text(x, y - 8, cost(a), 16, '#94e6d0', 141);
      text(x, y + 19, a.dano_base + ' daño · ' + a.elemento, 15, '#e0eaff', 141);
      text(
        x,
        y + 44,
        confirmed
          ? 'DECLARADO'
          : can
            ? selected === a.posicion
              ? 'ELEGIDA'
              : 'ELEGIR'
            : '◆ ' + a.posicion,
        14,
        '#ffda7a',
      );
      if (confirmed && events.includes('declarar')) pulse(s, tile, { scale: { from: 0.7, to: 1 } });
      if (can)
        tile.setInteractive({ useHandCursor: true }).on('pointerdown', () => pick(a.posicion));
    }
    const status = text(
      500,
      i ? 323 : 177,
      j.estados?.map((e) => label(e.tipo)).join('  ◆  ') || '—',
      17,
      '#ffc47f',
    );
    if (prev && JSON.stringify(prev.estados) !== JSON.stringify(j.estados)) {
      pulse(s, status, { alpha: { from: 0, to: 1 } });
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const state of prev.estados ?? [])
          if (!j.estados?.some((e) => e.tipo === state.tipo)) {
            const gone = text(828, i ? 323 : 177, '− ' + label(state.tipo), 16, '#ffe2b8', 180);
            s.tweens.add({
              targets: gone,
              alpha: 0,
              duration: 440,
              onComplete: () => gone.destroy(),
            });
          }
      }
    }
  }
  const actor = b.jugadores.find((j) => j.id_usuario === turn?.activo);
  const starter = b.jugadores.find((j) => j.id_usuario === b.id_usuario_inicial);
  const coin = s.add.circle(50, 250, 33, 0xffcc61);
  if (events.includes('inicio') && turn?.numero === 1 && !turn.posicion && !b.resultado)
    pulse(s, coin, { scaleX: { from: 0.05, to: 1 }, y: { from: 207, to: 250 } });
  text(50, 250, '1º', 26, '#142738');
  text(196, 225, 'Inicia · ' + (starter?.usuario ?? '—'), 16, '#ffda77', 206);
  flash(
    text(
      196,
      252,
      b.resultado
        ? summary(b, id)
        : turn
          ? 'Turno ' + turn.numero + ' · ' + (actor?.usuario ?? '—')
          : 'En espera',
      20,
      '#ffffff',
      210,
    ),
    b.resultado ? 'fin' : 'turno',
  );
  flash(
    text(
      196,
      280,
      !b.resultado && turn?.posicion
        ? '◆ ' + (actor?.ataques?.[turn.posicion - 1]?.nombre ?? '—')
        : '',
      18,
      '#ffc486',
      204,
    ),
    'declarar',
  );
  const dice = u ? u.dados.map((d) => d.energias.join(' + ')) : Array(turn?.dados ?? 0).fill('—');
  dice.forEach((v, i) => {
    const x = 380 + i * 126;
    const die = rect(x, 250, 116, 78, 0xd2faee);
    if (events.includes('tirar'))
      pulse(s, die, { angle: { from: -20, to: 0 }, scale: { from: 0.6, to: 1 } });
    text(x, 233, (u ? 'T' + u.turno + ' · ' : '') + 'ENEKORO ' + (i + 1), 13, '#326766');
    flash(text(x, 263, v, 18, '#15334a', 109), 'tirar');
  });
  const poke = rect(845, 250, 253, 78, 0xffd191);
  if (events.includes('tirar')) pulse(s, poke, { scaleX: { from: 0.15, to: 1 } });
  text(845, 233, u ? 'T' + u.turno + ' · POKÉDADO ' + u.pokedado.cara : 'POKÉDADO', 16, '#4f341a');
  flash(
    text(
      845,
      263,
      u ? label(u.pokedado.orientacion) + (u.moneda ? ' · ' + u.moneda : '') : '—',
      18,
      '#422518',
      240,
    ),
    'tirar',
  );
}
// Phaser instala observadores globales al crear Game. Conservar un solo motor
// por documento, sin referencias a la vista de partida cuando está inactivo.
let engine;
function createEngine() {
  const host = globalThis.document?.createElement?.('div');
  const state = { host };
  state.game = new Phaser.Game({
    type: Phaser.CANVAS,
    width: 1000,
    height: 500,
    parent: host,
    banner: false,
    audio: { noAudio: true },
    scene: {
      create() {
        if (state.closed) return;
        state.scene = this;
        state.paint?.();
      },
    },
  });
  return state;
}
export function mount(parent, id, pick) {
  const state = (engine ??= createEngine());
  if (state.host) parent.append(state.host);
  let current,
    previous,
    chosen,
    closed = false;
  const paint = () => {
    if (state.scene && current && !closed) {
      draw(state.scene, current, id, previous, pick, chosen);
      previous = current;
    }
  };
  state.paint = paint;
  if (state.scene) {
    state.game.loop?.wake();
    state.game.scale?.refresh();
  }
  return {
    show(b, n) {
      if (closed) return;
      current = b;
      chosen = n;
      paint();
    },
    destroy() {
      if (closed) return;
      closed = true;
      state.paint = null;
      current = previous = pick = null;
      state.host?.remove();
      if (!state.scene || !state.game.loop) {
        state.closed = true;
        state.game.destroy(true);
        engine = null;
        return;
      }
      state.scene.tweens.killAll();
      for (const child of [...state.scene.children.list]) child.destroy();
      state.game.loop.sleep();
    },
  };
}
