export const label = (x) => String(x ?? '').replaceAll('_', ' ');
export const cost = (a) =>
  Object.entries(a.costes ?? a.costo_energetico ?? {})
    .map(([k, v]) => v + ' ' + label(k))
    .join(' + ');
export const summary = (b, id) =>
  !b.id_ganador
    ? 'Sin ganador · ' + label(b.resultado).replace('TIEMPO AGOTADO', 'Plazo de reconexión agotado')
    : (b.id_ganador === id ? 'Victoria' : 'Derrota') +
      ' · ' +
      (b.resultado === 'VICTORIA'
        ? 'PS agotados'
        : label(b.resultado).replace('TIEMPO AGOTADO', 'Plazo de reconexión agotado'));
export function seconds(t, now) {
  const ms = t?.saldo ?? (Number.isFinite(now) ? Date.parse(t?.limite) - now : NaN);
  return Number.isFinite(ms) ? Math.max(0, Math.ceil(ms / 1000)) : null;
}
export const badge = (e) =>
  ({ PRINCIPAL: '◆ Principal', ESPECIAL: '✦ Especial', APLICADO: '◎ Aplicado' })[e.categoria] +
  ' · ' +
  (e.tipo === 'ACUAARO' ? 'Aqua Aro' : label(e.tipo)) +
  ' · T' +
  e.turno +
  (e.restantes != null
    ? ' · quedan ' + e.restantes
    : e.expira != null
      ? ' · hasta T' + e.expira
      : '');
export const zones = (b, id) => [
  b.jugadores.find((j) => j.id_usuario !== id),
  b.jugadores.find((j) => j.id_usuario === id),
];
export const page = (r) => (r?.partida ? 'arena' : r ? 'sala' : 'inicio');
export function latest() {
  let n = 0;
  return () => {
    const key = ++n;
    return () => n === key;
  };
}
export function exclusive() {
  let busy = false;
  return async (fn) => {
    if (busy) return;
    busy = true;
    try {
      return await fn();
    } finally {
      busy = false;
    }
  };
}
export const unique = (rows) => [...new Map(rows.map((e) => [e.id, e])).values()];
export function changes(old, b) {
  if (old?.id_partida !== b.id_partida) return ['inicio'];
  const events = [];
  if (old.turno?.numero !== b.turno?.numero) events.push('turno');
  if (
    b.turno?.posicion &&
    (old.turno?.numero !== b.turno.numero || old.turno?.posicion !== b.turno.posicion)
  )
    events.push('declarar');
  if (old.ultima?.turno !== b.ultima?.turno) events.push('tirar');
  if (!old.resultado && b.resultado) events.push('fin');
  return events;
}

export function canChoose(b, id, n) {
  const t = b.turno;
  return (
    !b.resultado &&
    b.estado_operativo === 'OPERATIVA' &&
    t?.activo === id &&
    !t.posicion &&
    !!t.permitidas?.includes(n) &&
    !!zones(b, id)[1]?.ataques[n - 1]
  );
}
export function executedBy(old, b, id) {
  return (
    old?.id_partida === b.id_partida &&
    old.turno?.activo === id &&
    old.turno.numero === b.ultima?.turno &&
    b.ultima?.estado === 'EJECUTADO' &&
    old.ultima?.turno !== b.ultima.turno
  );
}
