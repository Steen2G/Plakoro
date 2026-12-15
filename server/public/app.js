const $ = (s) => document.querySelector(s),
  main = $('main'),
  note = (t) => ($('#notice').textContent = t);
let signedIn,
  me,
  socket,
  profiles = [],
  current,
  revision = 0,
  latest;
function el(parent, tag, text = '') {
  const n = document.createElement(tag);
  n.textContent = text;
  parent.append(n);
  return n;
}
function button(p, t, f, danger = false) {
  const b = el(p, 'button', t);
  if (danger) b.className = 'danger';
  b.onclick = async () => {
    if (danger && !confirm(t + '?')) return;
    note('Procesando…');
    document.body.classList.add('busy');
    try {
      note((await f()) || '');
    } catch (e) {
      note(e.message);
    } finally {
      document.body.classList.remove('busy');
    }
  };
}
function input(p, label, type = 'text') {
  const v = el(p, 'input');
  v.placeholder = label;
  v.type = type;
  v.setAttribute('aria-label', label);
  return v;
}
function select(p, list, id) {
  const s = el(p, 'select');
  for (const [v, t] of list) {
    const o = el(s, 'option', t);
    o.value = v;
    o.selected = v === id;
  }
  return s;
}
async function api(path, data, method = 'POST', sample) {
  const sent = performance.now();
  const r = await fetch('/api/' + path, {
    method: data ? method : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(me ? { 'X-Plakoro-User': String(me.id_usuario) } : {}),
    },
    body: JSON.stringify(data),
  });
  const received = performance.now();
  const stamp = Number(r.headers.get('X-Plakoro-Time'));
  if (stamp > 0) sample?.(stamp - (sent + received) / 2);
  const j = await r.json();
  if (!r.ok) {
    if (r.status === 401 && signedIn) logout(false, true);
    throw Error(j.mensaje || j.codigo || 'Sin acceso');
  }
  return Object.hasOwn(j, 'datos') ? j.datos : j;
}
let readVersion = 0,
  offset = NaN;
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && signedIn) refresh().catch((e) => note(e.message));
});
async function refresh() {
  const version = ++readVersion;
  let sample;
  const r = await api('salas/actual', undefined, 'GET', (v) => {
    sample = v;
  });
  if (version === readVersion) {
    if (Number.isFinite(sample)) offset = sample;
    render(r);
  }
}
async function act(path, args = {}) {
  const result = await api('salas/' + path, args);
  if (result?.resultado) latest = result;
  await refresh();
  return latest ? summary(latest) : '';
}
function summary(p) {
  return (
    p.resultado +
    ' · ' +
    (p.id_ganador ? (p.id_ganador === me.id_usuario ? 'Ganaste' : 'Ganó tu rival') : 'Sin ganador')
  );
}
async function logout(all = false, invalid = false) {
  if (!invalid) {
    const res = await fetch('/api/auth/' + (all ? 'logout-all' : 'logout'), {
      method: 'POST',
      headers: { 'X-Plakoro-User': String(me.id_usuario) },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok && res.status !== 401) throw Error('No se pudo cerrar la sesión.');
  }
  signedIn = null;
  socket?.disconnect();
  location.reload();
}
function login() {
  el(main, 'h1', 'Juega en una sala privada');
  const p = el(main, 'article'),
    name = input(p, 'Usuario o correo'),
    pass = input(p, 'Contraseña', 'password');
  button(p, 'Entrar', async () => {
    const j = await api('auth/login', { identificador: name.value, password: pass.value });
    signedIn = true;
    me = j.usuario;
    pass.value = '';
    profiles = (await api('auth/personajes')).personajes;
    $('#session').textContent = me.nombre_usuario;
    button($('#session'), 'Cerrar sesión', logout);
    button($('#session'), 'Cerrar todas las sesiones', () => logout(true), true);
    socket = io({ auth: { user: String(me.id_usuario) } });
    socket.on('estado', () => refresh().catch((e) => note(e.message)));
    socket.on('resultado', (p) => {
      latest = p;
      note(summary(p));
    });
    socket.on('disconnect', (reason) =>
      reason === 'io server disconnect'
        ? logout(false, true)
        : note('Sin conexión. Recuperando sala…'),
    );
    socket.on('connect', () => {
      note('');
      refresh().catch((e) => note(e.message));
    });
    socket.on('connect_error', (e) =>
      e.message === 'ACCESO_DENEGADO'
        ? logout(false, true)
        : note('Conexión rechazada. Vuelve a iniciar sesión.'),
    );
    await refresh();
  });
  el(p, 'h2', 'Cuenta nueva');
  const email = input(p, 'Correo de registro', 'email');
  button(p, 'Registrar', async () => {
    await api('auth/register', {
      nombre_usuario: name.value,
      correo: email.value,
      password: pass.value,
    });
    return 'Registro correcto. Pulsa Entrar.';
  });
}
async function configure(parent, p, rev) {
  const id = p.id_perfil;
  const [a, b, c, d] = await Promise.all(
    [
      'ataques/personaje/' + p.id_pj,
      'ataques/perfil/' + id,
      'dados/personaje/' + p.id_pj,
      'dados/perfil/' + id,
    ].map((k) => api(k)),
  );
  if (rev !== revision) return;
  el(parent, 'h2', 'Cuatro ataques');
  const attacks = b.posiciones.map((v) =>
    select(
      parent,
      a.ataques.map((i) => [i.id_ataque, i.nombre]),
      v.ataque?.id_ataque ?? a.ataques[v.posicion - 1]?.id_ataque,
    ),
  );
  button(parent, 'Guardar ataques', async () => {
    await api('ataques/perfil/' + id, { ataques: attacks.map((s) => +s.value) }, 'PUT');
    return 'Ataques guardados';
  });
  el(parent, 'h2', 'Enekoro · dos caras fijas y cuatro chips por dado');
  const dice = d.dados.map((k) => {
    const row = el(parent, 'div');
    el(
      row,
      'p',
      'Dado ' +
        k.numero_dado +
        ' · ' +
        k.caras
          .slice(0, 2)
          .map((f) => f.energias)
          .join(' / '),
    );
    return k.caras.slice(2).map((f, i) =>
      select(
        row,
        c.chips
          .filter((z) => z.tipo_chip === (i < 2 ? 'CIRCULAR' : 'CUADRADO'))
          .map((z) => [z.id_chip, z.energias.join('+') + ' #' + z.id_chip]),
        f.id_chip,
      ),
    );
  });
  button(parent, 'Guardar Enekoro', async () => {
    await api(
      'dados/perfil/' + id,
      { dados: dice.map((ss, i) => ({ numero_dado: i + 1, chips: ss.map((s) => +s.value) })) },
      'PUT',
    );
    return 'Enekoro guardados';
  });
}
function timer(p, t) {
  if (t) el(p, 'time').dateTime = t;
}
setInterval(
  () =>
    document
      .querySelectorAll('time')
      .forEach(
        (n) =>
          (n.textContent =
            Math.max(0, Math.ceil((Date.parse(n.dateTime) - (performance.now() + offset)) / 1000)) +
            ' s'),
      ),
  250,
);
function showGame(p, b) {
  el(p, 'h2', 'Partida ' + b.numero_partida + ' · ' + b.estado_operativo);
  timer(p, b.recuperacion_hasta);
  const t = b.turno;
  if (t) {
    const actor = b.jugadores.find((j) => j.id_usuario === t.activo);
    el(
      p,
      'h3',
      'Turno ' + t.numero + ' · ' + actor.usuario + ' · ' + t.dados + ' Enekoro · ' + t.fase,
    );
    if (t.posicion) el(p, 'p', 'Ataque declarado · ' + actor.ataques[t.posicion - 1].nombre);
    timer(p, t.limite);
    if (t.saldo != null) el(p, 'p', 'Reloj en pausa · ' + Math.ceil(t.saldo / 1000) + ' s');
    if (t.puede_tirar)
      button(p, 'Lanzar dados', () =>
        act('tirar', {
          sala: current.id_sala,
          partida: b.id_partida,
          turno: t.numero,
          version: t.version,
        }),
      );
    if (b.ultima) {
      const u = b.ultima;
      el(p, 'h3', 'Tirada del turno ' + u.turno + ' · ' + u.estado);
      el(
        p,
        'p',
        u.dados.map((d) => 'Enekoro ' + d.numero + ' · ' + d.energias.join('+')).join(' / '),
      );
      el(
        p,
        'p',
        'Pokédado ' +
          u.pokedado.cara +
          ' · ' +
          u.pokedado.orientacion +
          (u.moneda ? ' · Moneda ' + u.moneda : ''),
      );
      el(
        p,
        'p',
        'Energía ' +
          (u.energia.suficiente ? 'suficiente' : 'insuficiente') +
          ' · ' +
          u.energia.obtenida.join(' + ') +
          ' · Daño directo ' +
          u.total +
          ' · Debilidad +' +
          u.debilidad,
      );
    }
    for (const posicion of t.permitidas)
      button(p, 'Declarar ' + actor.ataques[posicion - 1].nombre, () =>
        act('declarar', {
          sala: current.id_sala,
          partida: b.id_partida,
          turno: t.numero,
          version: t.version,
          posicion,
        }),
      );
  }
  const row = el(p, 'section');
  for (const j of b.jugadores) {
    const box = el(row, 'article');
    el(box, 'h2', j.usuario + (j.id_usuario === b.id_usuario_inicial ? ' · Inicia' : ''));
    el(
      box,
      'p',
      j.personaje + ' ' + (j.mote || '') + ' · ' + j.ps_actual + '/' + j.ps_maximos + ' PS',
    );
    el(box, 'p', j.elemento + ' · Debilidad ' + j.debilidad);
    const bar = el(box, 'progress');
    bar.max = j.ps_maximos;
    bar.value = j.ps_actual;
    for (const e of j.estados ?? []) {
      const counter =
        e.restantes != null
          ? ' · Restan ' + e.restantes
          : e.expira != null
            ? ' · Expira al iniciar el turno ' + e.expira
            : '';
      const badge = el(
        box,
        'p',
        e.categoria + ' · ' + e.tipo + ' desde el turno ' + e.turno + counter,
      );
      badge.className = 'estado';
      badge.dataset.categoria = e.categoria;
    }
    for (const a of j.ataques)
      el(
        box,
        'p',
        a.nombre +
          ' · ' +
          Object.entries(a.costes)
            .map(([k, n]) => n + ' ' + k)
            .join(' + ') +
          (a.condiciones.length ? ' · ' + a.condiciones.map((c) => c.tipo).join(', ') : '') +
          (a.bloqueado ? ' · Regla pendiente' : ''),
      );

    for (const d of j.enekoro || [])
      el(
        box,
        'p',
        'Dado ' + d.numero + ' · ' + d.caras.map((f) => f.energias.join('+')).join(' / '),
      );
    if (!j.conectado) {
      el(box, 'p', 'Desconectado');
      timer(box, j.vence_reconexion);
    }
  }
  if (b.resultado) el(p, 'p', summary(b));
  const list = el(p, 'details');
  list.open = true;
  el(list, 'summary', 'Registro de combate');
  const url = 'salas/eventos?sala=' + current.id_sala + '&partida=' + b.id_partida;
  async function log(after = '') {
    const rows = await api(url + '&limite=101' + after);
    if (!list.isConnected) return;
    list.replaceChildren(list.firstElementChild);
    const more = rows.length > 100;
    if (more) rows.pop();
    for (const e of rows) {
      const d = e.detalle;
      el(
        list,
        'p',
        e.tipo_evento +
          (d
            ? ' · ' +
              [
                d.nombre,
                d.motivo,
                d.estado,
                d.fuente,
                d.cantidad,
                d.moneda,
                d.pokedado?.orientacion,
              ]
                .filter((v) => v != null)
                .join(' ')
            : ''),
      );
    }
    if (after) button(list, 'Desde el inicio', () => log());
    if (more) {
      const last = rows.at(-1);
      button(list, 'Página siguiente', () =>
        log('&fecha=' + encodeURIComponent(last.fecha) + '&evento=' + last.id),
      );
    }
  }
  log().catch((e) => note(e.message));
}
function members(row, r) {
  row.replaceChildren();
  for (const m of r.miembros) {
    const box = el(row, 'article');
    el(box, 'h2', m.nombre + (m.es_host ? ' · Host' : ' · Invitado'));
    el(box, 'p', (m.conectado ? 'En línea' : 'Sin conexión') + ' · ' + m.estado_preparacion);
    timer(box, m.vence_lobby);
  }
}
function render(r) {
  if (!signedIn || (current !== undefined && JSON.stringify(r) === JSON.stringify(current))) return;
  // Una actualización del rival no debe descartar el formulario en edición.
  const prepared = (data) =>
    data.miembros.find((m) => m.id_usuario === me.id_usuario).estado_preparacion;
  if (
    r &&
    current &&
    !r.partida &&
    !current.partida &&
    r.id_sala === current.id_sala &&
    r.ultimo_numero_partida === current.ultimo_numero_partida &&
    r.id_perfil === current.id_perfil &&
    prepared(r) === prepared(current)
  ) {
    current = r;
    members(main.querySelector('section'), r);
    return;
  }
  current = r;
  const rev = ++revision;
  main.replaceChildren();
  if (!r) {
    el(main, 'h1', 'Salas privadas');
    button(main, 'Crear sala', () => act('crear'));
    const code = input(main, 'Código de invitación');
    button(main, 'Ingresar', () => act('ingresar', { codigo: code.value }));
    return;
  }
  const sala = r.id_sala,
    numero = r.ultimo_numero_partida,
    host = r.id_host === me.id_usuario;
  el(main, 'code', r.codigo_invitacion);
  if (r.partida) {
    latest = null;
    showGame(main, r.partida);
    for (const [label, k] of [
      ['Rendirse', 'rendirse'],
      ['Abandonar', 'abandonar'],
    ])
      button(main, label, () => act(k, { sala, partida: r.partida.id_partida }), true);
    return;
  }
  members(el(main, 'section'), r);
  const own = r.miembros.find((m) => m.id_usuario === me.id_usuario);
  const s = select(
    main,
    [[0, 'Sin selección'], ...profiles.map((p) => [p.id_perfil, p.nombre])],
    r.id_perfil || 0,
  );
  button(main, 'Seleccionar', () => act('perfil', { sala, perfil: +s.value || null }));
  const ready = own.estado_preparacion === 'PREPARADO';
  button(main, ready ? 'Retirar preparación' : 'Prepararme', () =>
    act('preparar', { sala, listo: !ready }),
  );
  if (host) button(main, 'Iniciar partida', () => act('iniciar', { sala, numero: numero + 1 }));
  button(
    main,
    host ? 'Cerrar sala' : 'Salir',
    () => act(host ? 'cerrar' : 'salir', { sala, numero }),
    true,
  );
  if (r.id_perfil)
    configure(
      el(main, 'article'),
      profiles.find((p) => p.id_perfil === r.id_perfil),
      rev,
    ).catch((e) => note(e.message));
  const history = el(main, 'div');
  async function load(before) {
    const rows = await api('salas/historial?sala=' + sala + (before ? '&antes=' + before : ''));
    history.replaceChildren();
    for (const b of rows)
      button(history, 'Partida ' + b.numero_partida + ' · ' + b.resultado, async () => {
        const detail = await api('salas/partida?sala=' + sala + '&partida=' + b.id_partida);
        history.replaceChildren();
        showGame(history, detail);
      });
    if (rows.length === 20) button(history, 'Anteriores', () => load(rows.at(-1).numero_partida));
  }
  button(main, 'Historial', () => load());
  if (numero)
    api('salas/historial?sala=' + sala + '&limite=1')
      .then(([p]) => {
        if (p?.numero_partida === numero)
          return api('salas/partida?sala=' + sala + '&partida=' + p.id_partida);
      })
      .then((b) => {
        if (rev === revision && b) el(main, 'p', summary(b));
      })
      .catch(() => {});
}
login();
