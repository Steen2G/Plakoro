import { exclusive, label, cost } from './model.mjs';
export const $ = (s) => document.querySelector(s);
export const note = (t) => ($('[role=status]').textContent = t);
export const error = (e) =>
  note(
    ['TypeError', 'TimeoutError'].includes(e.name)
      ? 'No se pudo completar la solicitud. Comprueba la conexión.'
      : e.message,
  );
const run = exclusive();
export function el(p, tag, text = '', cls = '') {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  p.append(n);
  return n;
}
export function button(p, title, fn, cls = '') {
  const b = el(p, 'button', title, cls);
  b.onclick = () =>
    run(async () => {
      if (!b.isConnected || b.disabled || (cls === 'danger' && !confirm(title + '?'))) return;
      document.body.classList.add('busy');
      document.body.setAttribute('aria-busy', 'true');
      note('Procesando…');
      try {
        const msg = await fn();
        note(typeof msg === 'string' ? msg : '');
      } catch (e) {
        error(e);
      } finally {
        document.body.classList.remove('busy');
        document.body.removeAttribute('aria-busy');
      }
    });
  return b;
}
export function field(p, title, type = 'text') {
  const n = el(p, 'input');
  n.type = type;
  n.placeholder = title;
  n.setAttribute('aria-label', title);
  return n;
}
export function select(p, title, items, value) {
  const s = el(el(p, 'label', title), 'select');
  for (const [id, name] of items) s.add(new Option(name, id, false, id === value));
  return s;
}
export function card(p, a) {
  const box = el(p, 'article');
  el(box, 'small', (a.codigo_elemento ?? a.elemento) + ' · ' + a.dano_base + ' daño base');
  el(box, 'h3', a.nombre);
  el(box, 'b', cost(a));
  el(box, 'p', a.descripcion);
  const effect = a.efectos?.[0];
  el(
    box,
    'small',
    [
      effect?.tipo ?? a.configuracion_efecto?.tipo,
      ...(effect?.orientaciones ?? a.orientaciones_efecto ?? []),
      ...(a.condiciones ?? a.restricciones ?? []).map((x) => x.tipo),
    ]
      .map(label)
      .join(' · '),
  );
  return box;
}
export function modal(title) {
  const p = $('dialog section');
  p.replaceChildren();
  el(p, 'h2', title);
  $('dialog').showModal();
  return p;
}
