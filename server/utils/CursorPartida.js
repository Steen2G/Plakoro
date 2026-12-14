'use strict';
// SQL interno. La autorización del participante corresponde al llamador.
// Mantener fecha_evento como texto UTC con los seis decimales de MySQL.
function pagina(tipo, limite) {
    const reglas = {historial:[20,50], eventos:[100,200]};
    if (!Object.hasOwn(reglas,tipo)) throw new TypeError('TIPO_INVALIDO');
    const [normal,maximo]=reglas[tipo];
    if (limite===undefined) return normal;
    if (!Number.isSafeInteger(limite) || limite<1) throw new TypeError('LIMITE_INVALIDO');
    return Math.min(limite,maximo);
}
function historial(idSala,idUsuario,antes=null,limite) {
    const args=[idSala,idUsuario];
    if(antes!==null) args.push(antes);
    args.push(pagina('historial',limite));
    return [`SELECT p.id_partida,p.numero_partida,p.estado,p.resultado
        FROM partidas p JOIN partida_jugador j USING(id_partida)
        JOIN sala_participante m ON m.id_usuario=j.id_usuario AND m.id_sala=p.id_sala
        WHERE p.id_sala=? AND j.id_usuario=? ${antes!==null?'AND p.numero_partida<?':''}
        ORDER BY p.numero_partida DESC LIMIT ?`,args];
}
function eventos(idPartida,despues=null,limite) {
    const args=[idPartida];
    if(despues) args.push(despues.fecha,despues.fecha,despues.id);
    args.push(pagina('eventos',limite));
    return [`SELECT CAST(id_evento AS CHAR) id, DATE_FORMAT(fecha_evento,'%Y-%m-%d %H:%i:%s.%f') fecha,tipo_evento,
        CASE WHEN tipo_evento IN ('TURNO_INICIADO','ATAQUE_DECLARADO','DADOS_LANZADOS','DANIO_APLICADO','CAMBIO_PS','ESTADO_APLICADO','ESTADO_ELIMINADO','TURNO_FINALIZADO') THEN datos
        WHEN tipo_evento='OTRO' AND JSON_EXTRACT(datos,'$.moneda') IS NOT NULL THEN JSON_OBJECT('moneda',datos->>'$.moneda','estado',datos->>'$.estado') END detalle
        FROM partida_evento WHERE id_partida=?
        ${despues?'AND (fecha_evento>? OR (fecha_evento=? AND id_evento>?))':''}
        ORDER BY fecha_evento,id_evento LIMIT ?`,args];
}
module.exports={historial,eventos};
