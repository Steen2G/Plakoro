// Provisionar una sola vez con la cuenta administrativa local. No imprimir errores SQL.
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  assert = require('assert/strict');
const { open, query, root } = require('./migrar1912');
const dir = path.join(process.env.LOCALAPPDATA, 'Plakoro19');
const catalogos =
  'elementos ataques personajes personaje_ataque personaje_chip personaje_chip_predeterminado personaje_dado_cara_fija personaje_debilidad roles'.split(
    ' ',
  );
const permisos = {
  usuarios: 'INSERT(nombre_usuario,correo,password_hash),UPDATE(nombre_usuario)',
  usuario_rol: 'INSERT',
  usuario_personaje: 'INSERT',
  perfil_personaje: 'INSERT,UPDATE(mote,fecha_actualizacion)',
  perfil_chip: 'INSERT,DELETE',
  perfil_ataque: 'INSERT,DELETE',
  usuario_ataque_favorito: 'INSERT,DELETE',
  salas: 'INSERT,DELETE,UPDATE(ultimo_numero_partida,estado)',
  sala_participante:
    'INSERT,DELETE,UPDATE(id_perfil,estado_preparacion,conectado,version_conexion,desconexion_desde,vence_lobby)',
  partidas:
    'INSERT,DELETE,UPDATE(estado,estado_operativo,resultado,id_ganador,fecha_fin,motivo_expiracion,version_temporal,transicion_utc,recuperacion_hasta)',
  partida_jugador:
    'INSERT,UPDATE(estado_participacion,conectado,consumo_ms,desconexion_desde,vence_reconexion,version_conexion)',
  partida_jugador_activo: 'INSERT,DELETE',
  partida_evento: 'INSERT',
  servidor_estado: 'INSERT,UPDATE(heartbeat_utc,apagado_utc)',
};
async function main() {
  assert(fs.statSync(dir).isDirectory());
  const db = await open('plakoro', true);
  try {
    const sql = (s, a) => query(db, s, a);
    const key = (await sql("SHOW STATUS LIKE 'Caching_sha2_password_rsa_public_key'"))[0].Value;
    assert(key.includes('BEGIN PUBLIC KEY'));
    const suffix = crypto.randomBytes(6).toString('hex'),
      test = 'plakoro_test19_' + suffix;
    const config = fs.readFileSync('.env', 'utf8');
    fs.writeFileSync(path.join(dir, 'admin.env'), config, { flag: 'wx' });
    fs.writeFileSync(path.join(dir, 'server.pem'), key);
    await sql('CREATE DATABASE ' + test + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    await sql('USE ' + test);
    for (const s of fs.readFileSync(path.join(root, 'schema.sql'), 'utf8').split(/;\s*(?:\n|$)/))
      if (s.trim()) await sql(s);
    for (const t of catalogos) await sql('INSERT INTO ' + t + ' SELECT * FROM plakoro.' + t);
    for (const [base, role] of [
      [test, 'qa'],
      ['plakoro', 'app'],
    ]) {
      const name = 'pk_' + role + '_' + suffix,
        pass = crypto.randomBytes(32).toString('hex') + 'Aa9!';
      const file =
        config
          .replace(
            /^JWT_SECRET=.*$/m,
            'JWT_SECRET=' +
              (role === 'qa'
                ? crypto.randomBytes(48).toString('hex')
                : require('dotenv').parse(config).JWT_SECRET),
          )
          .replace(/^DB_USER=.*$/m, 'DB_USER=' + name)
          .replace(/^DB_PASSWORD=.*$/m, 'DB_PASSWORD=' + pass)
          .replace(/^DB_NAME=.*$/m, 'DB_NAME=' + base) +
        '\nPLAKORO_RSA_FILE=' +
        path.join(dir, 'server.pem').replaceAll('\\', '/') +
        '\n';
      fs.writeFileSync(path.join(dir, role + '.env'), file, { flag: 'wx' });
      const account = "'" + name + "'@'localhost'";
      await sql('CREATE USER ' + account + ' IDENTIFIED BY ?', [pass]);
      for (const t of [...catalogos, ...Object.keys(permisos)])
        await sql(
          'GRANT SELECT' +
            (permisos[t] ? ',' + permisos[t] : '') +
            ' ON ' +
            base +
            '.' +
            t +
            ' TO ' +
            account,
        );
      await require('./permisosCierre19')(db, base, name);
      await require('./permisos20')(db, base, name);
      console.log(role, (await sql('SHOW GRANTS FOR ' + account)).length);
    }
  } finally {
    await db.end();
  }
}
main().catch((e) => {
  console.error(
    e.code,
    e.stack.split('\n').filter((x) => x.includes('entorno19.js')),
  );
  process.exitCode = 1;
});
