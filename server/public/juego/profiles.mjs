import { el, button, field, select, card, modal } from './ui.mjs';
import { api } from './net.mjs';
export async function collection(parent, items) {
  const fav = new Set((await api('ataques/favoritos')).ataques.map((a) => a.id_ataque));
  const grid = el(parent, 'div', '', 'grid');
  for (const a of items) {
    const id = a.id_ataque,
      title = () => (fav.has(id) ? '★ Quitar favorito' : '☆ Favorito');
    const b = button(card(grid, a), title(), async () => {
      const remove = fav.has(id);
      await api('ataques/favoritos/' + id, {}, remove ? 'DELETE' : 'POST');
      if (remove) fav.delete(id);
      else fav.add(id);
      b.textContent = title();
    });
  }
}
export async function catalogue() {
  const p = modal('Mis personajes');
  const grid = el(p, 'div', '', 'grid');
  for (const j of (await api('personajes')).personajes) {
    const box = el(grid, 'article');
    el(box, 'small', j.elemento + ' · Debilidad ' + j.debilidad);
    el(box, 'h3', j.nombre_visible);
    el(box, 'p', j.descripcion);
    if (j.desbloqueado) button(box, 'Configurar ' + j.nombre, () => edit(j));
    else el(box, 'b', '◇ Bloqueado');
  }
}
async function edit(j) {
  const p = modal(j.nombre),
    id = j.id_perfil,
    path = 'dados/perfil/' + id;
  button(p, 'Catálogo', catalogue, 'quiet');
  const name = field(p, 'Mote');
  name.maxLength = 60;
  name.value = j.mote ?? '';
  button(p, 'Guardar mote', async () => {
    await api('personajes/' + j.id_pj + '/mote', { mote: name.value.trim() || null }, 'PUT');
    j.mote = name.value.trim();
    return 'Mote guardado';
  });
  const [a, b, c, d] = await Promise.all(
    [
      'ataques/personaje/' + j.id_pj,
      'ataques/perfil/' + id,
      'dados/personaje/' + j.id_pj,
      path,
    ].map((k) => api(k)),
  );
  el(p, 'h3', 'Ataques equipados');
  const slots = b.posiciones.map((v) =>
    select(
      p,
      'Posición ' + v.posicion,
      [[0, 'Vacía'], ...a.ataques.map((x) => [x.id_ataque, x.nombre])],
      v.ataque?.id_ataque ?? 0,
    ),
  );
  button(p, 'Guardar ataques', async () => {
    const ataques = slots.map((s) => +s.value);
    if (ataques.includes(0) || new Set(ataques).size !== 4)
      throw Error('Elige cuatro ataques distintos.');
    await api('ataques/perfil/' + id, { ataques }, 'PUT');
    return 'Ataques guardados';
  });
  el(p, 'h3', 'Enekoro');
  const dice = d.dados.map((k) => {
    const row = el(p, 'article', '', 'die');
    el(
      row,
      'b',
      'Dado ' +
        k.numero_dado +
        ' · Fijas ◆ ' +
        k.caras
          .slice(0, 2)
          .map((f) => f.energias.join('+'))
          .join(' / '),
    );
    return k.caras.slice(2).map((f, i) =>
      select(
        row,
        (i < 2 ? '○ Circular ' : '□ Cuadrado ') + ((i % 2) + 1),
        c.chips
          .filter((z) => z.tipo_chip === (i < 2 ? 'CIRCULAR' : 'CUADRADO'))
          .map((z) => [z.id_chip, z.energias.join('+') + ' #' + z.id_chip]),
        f.id_chip,
      ),
    );
  });
  button(p, 'Guardar Enekoro', async () => {
    await api(
      path,
      {
        dados: dice.map((ss, i) => ({
          numero_dado: d.dados[i].numero_dado,
          chips: ss.map((s) => +s.value),
        })),
      },
      'PUT',
    );
    return 'Enekoro guardados';
  });
  button(
    p,
    'Restablecer dados',
    async () => {
      await api(path + '/restablecer', {});
      await edit(j);
      return 'Dados restablecidos';
    },
    'danger',
  );
  el(p, 'h3', 'Cartas compatibles');
  await collection(p, a.ataques);
}
