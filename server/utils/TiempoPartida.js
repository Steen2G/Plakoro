'use strict';
// Reloj inyectado en milisegundos UTC. La conexión se evalúa al instante
// efectivo, antes de aceptar nuevas reconexiones en ese mismo instante.
const plazos=Object.freeze({lobby:120000,partida:60000,recuperacion:60000,heartbeat:10000});
function recuperar({inicio,consumo,heartbeat,transicion,limiteAnterior},ahora) {
    if(limiteAnterior!=null) return {consumo,limite:limiteAnterior};
    const acreditado=Math.min(ahora,Math.max(heartbeat,transicion));
    const gastado=Math.min(plazos.partida,consumo+Math.max(0,acreditado-inicio));
    return {consumo:gastado,limite:ahora+plazos.recuperacion};
}
function resolver(jugadores,ahora,version,esperada) {
    if(version!==esperada) return 'OBSOLETO';
    const vence=j=>j.desde+plazos.partida-j.consumo;
    const expirados=jugadores.filter(j=>j.desde!=null && vence(j)<=ahora &&
        (j.reconexion==null || j.reconexion>=vence(j))).sort((a,b)=>vence(a)-vence(b));
    if(!expirados.length) return null;
    const primero=expirados[0], instante=vence(primero);
    const rival=jugadores.find(j=>j.id!==primero.id);
    if(rival.desde!=null && rival.desde<=instante &&
       (rival.reconexion==null || rival.reconexion>=instante)) return 'CANCELAR_Y_ELIMINAR';
    return {ganador:rival.id,eliminar:primero.host===true};
}
module.exports={plazos,recuperar,resolver};
