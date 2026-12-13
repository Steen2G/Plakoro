// Permisos para recorrer las dependencias sin leer configuraciones ni resultados.
async function grantClosure(db, base, user) {
  const permissions = {
    partida_ataque: 'SELECT(id_partida,id_partida_ataque), DELETE',
    partida_tirada_dado: 'SELECT(id_partida_ataque)',
    partida_turno: 'SELECT(id_partida)',
    partida_estado: 'SELECT(id_partida)',
    partida_efecto_temporal: 'SELECT(id_partida)',
  };
  for (const [table, grant] of Object.entries(permissions)) {
    await db.query('GRANT ' + grant + " ON ??.?? TO ?@'localhost'", [base, table, user]);
  }
}
module.exports = grantClosure;
