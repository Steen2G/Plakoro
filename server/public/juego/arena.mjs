import { floor, platform } from './isometric.mjs';
import { createCharacterSprite } from './sprites.mjs';
import { pulse, animate } from './animations.mjs';
import { canChoose, executedBy, changes, cost, label, zones, summary } from './model.mjs';
const palette = { FUEGO: 0xff956a, AGUA: 0x70dafe, PLANTA: 0x86e7ac, NORMAL: 0xffd778 };
const tint = (k) => palette[k] ?? 0xd3bdff;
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
  rect(640, 360, 1280, 720, 0x102639);
  if (s.add.graphics) floor(s);
  for (const [i, j] of zones(b, id).entries()) {
    const y = i ? 622 : 94,
      c = tint(j.elemento),
      active = j.id_usuario === turn?.activo;
    const prev =
      old?.id_partida === b.id_partida && old.jugadores.find((p) => p.id_usuario === j.id_usuario);
    const token = s.add.sprite
      ? createCharacterSprite(s, j.personaje, platform(s, i, c, active))
      : s.add.container(76, y);
    const attack = executedBy(old, b, j.id_usuario);
    if (s.add.sprite) {
      // Las matrices suministradas tienen el rostro a la izquierda.
      token.setFlipX(Boolean(i));
      animate(s, token, {
        start: !prev,
        attack,
        delta: prev ? j.ps_actual - prev.ps_actual : 0,
        won: b.id_ganador ? b.id_ganador === j.id_usuario : null,
        finished: b.resultado,
        ended: events.includes('fin'),
        declare: active && events.includes('declarar'),
        own: i,
      });
      if (active && turn.posicion && !b.resultado) {
        const x = i ? 716 : 564,
          yy = i ? 450 : 270;
        rect(x, yy, 164, 36, 0x70432a).setStrokeStyle(2, 0xffac62);
        flash(
          text(
            x,
            yy,
            '◆ ' + j.ataques.find((a) => a.posicion === turn.posicion)?.nombre,
            18,
            '#fff',
            155,
          ),
          'declarar',
        );
      }
    } else if (attack) pulse(s, token, { x: { from: 128, to: 76 } });
    text(164, y - 44, j.mote || j.personaje, 23, '#ffffff', 184);
    text(164, y - 14, j.elemento + ' / débil a ' + j.debilidad, 16, '#c0dce4', 194);
    rect(164, y + 16, 180, 10, 0x375162);
    const bar = rect(74, y + 16, 180, 10, c).setOrigin(0, 0.5);
    bar.scaleX = j.ps_actual / j.ps_maximos;
    const delta = prev ? j.ps_actual - prev.ps_actual : 0;
    if (delta) pulse(s, bar, { scaleX: { from: prev.ps_actual / j.ps_maximos, to: bar.scaleX } });
    text(
      164,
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
      const x = 426 + (a.posicion - 1) * 233,
        can = i && canChoose(b, id, a.posicion);
      const confirmed = !b.resultado && active && turn?.posicion === a.posicion;
      const tile = rect(x, y, 220, 126, confirmed ? 0x70432a : 0x203e52).setStrokeStyle(
        3,
        confirmed
          ? 0xffac62
          : can && selected === a.posicion
            ? 0xffdf6b
            : can
              ? 0x74efc7
              : 0x335468,
      );
      text(x, y - 38, a.nombre, 19, '#fff', 208);
      text(x, y - 8, cost(a), 16, '#94e6d0', 208);
      text(x, y + 19, a.dano_base + ' daño · ' + a.elemento, 15, '#e0eaff', 208);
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
      640,
      i ? 526 : 184,
      j.estados?.map((e) => label(e.tipo)).join('  ◆  ') || '—',
      17,
      '#ffc47f',
      580,
    );
    if (prev && JSON.stringify(prev.estados) !== JSON.stringify(j.estados)) {
      pulse(s, status, { alpha: { from: 0, to: 1 } });
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const state of prev.estados ?? [])
          if (!j.estados?.some((e) => e.tipo === state.tipo)) {
            const gone = text(1100, i ? 526 : 184, '− ' + label(state.tipo), 16, '#ffe2b8', 180);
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
  const coin = s.add.circle(66, 360, 33, 0xffcc61);
  if (events.includes('inicio') && turn?.numero === 1 && !turn.posicion && !b.resultado)
    pulse(s, coin, { scaleX: { from: 0.05, to: 1 }, y: { from: 317, to: 360 } });
  text(66, 360, '1º', 26, '#142738');
  text(222, 325, 'Inicia · ' + (starter?.usuario ?? '—'), 16, '#ffda77', 206);
  flash(
    text(
      222,
      360,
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
      222,
      395,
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
    const x = 1002 + (i % 2) * 150,
      y = 260 + Math.floor(i / 2) * 92;
    const die = rect(x, y, 140, 78, 0xd2faee);
    if (events.includes('tirar'))
      pulse(s, die, { angle: { from: -20, to: 0 }, scale: { from: 0.6, to: 1 } });
    text(x, y - 17, (u ? 'T' + u.turno + ' · ' : '') + 'ENEKORO ' + (i + 1), 13, '#326766');
    flash(text(x, y + 13, v, 18, '#15334a', 109), 'tirar');
  });
  const poke = rect(1077, 450, 290, 78, 0xffd191);
  if (u?.moneda && events.includes('tirar')) pulse(s, coin, { scaleX: { from: 0.05, to: 1 } });
  if (events.includes('tirar')) pulse(s, poke, { scaleX: { from: 0.15, to: 1 } });
  text(1077, 433, u ? 'T' + u.turno + ' · POKÉDADO ' + u.pokedado.cara : 'POKÉDADO', 16, '#4f341a');
  flash(
    text(
      1077,
      463,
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
    width: 1280,
    height: 720,
    pixelArt: true,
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
