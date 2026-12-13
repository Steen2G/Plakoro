'use strict';
const assert=require('node:assert/strict');
const {open,query,structure,digest}=require('../../scripts/migrar1912');
const {prepare}=require('./preparar1912');
const snapshot=require('./snapshotSintetico');
const {historial,eventos}=require('../../utils/CursorPartida');
const manifest=require('../../../database/migrations/019_12_checksums.json');
async function test(name){
    assert(/^plakoro_test_1912_fresh(_[a-f0-9]{8})?$/.test(name));
    const a=await open(name), b=await open(name);
    const q=(s,p)=>query(a,s,p);
    const reject=(sql,codes=[3819,1062,1452,1048])=>assert.rejects(q(sql),e=>codes.includes(e.errno));
    try {
        assert.equal(digest(await structure(a)),manifest.points.at(-1));
        assert.equal((await q('SELECT COUNT(*) n FROM usuarios'))[0].n,0);
        await a.beginTransaction();
        await q("INSERT INTO elementos(id_elemento,nombre,codigo) VALUES(1,'Prueba','A')");
        await q("INSERT INTO personajes(id_pj,nombre,id_elemento) VALUES(1,'Prueba',1)");
        await reject('UPDATE personajes SET ps_maximos_base=0');
        await q('UPDATE personajes SET ps_maximos_base=160');
        await q("INSERT INTO ataques(id_ataque,nombre,id_elemento,costo_energetico,tipo) VALUES(1,'Prueba',1,'{}','DANIO')");
        for(let i=1;i<=4;i++){
            await q("INSERT INTO usuarios(id_usuario,nombre_usuario,correo,password_hash) VALUES(?,?,?,'x')",[i,'test'+i,i+'@example.invalid']);
            await q('INSERT INTO usuario_personaje(id_usuario,id_pj) VALUES(?,1)',[i]);
            await q('INSERT INTO perfil_personaje(id_perfil,id_usuario,id_pj) VALUES(?,?,1)',[i,i]);
        }
        await q('INSERT INTO usuario_ataque_favorito(id_usuario,id_ataque) VALUES(1,1)');
        await reject("INSERT INTO salas(codigo_invitacion,id_host) VALUES('OOOOOOOOOOOO',1)");
        await q("INSERT INTO salas(id_sala,codigo_invitacion,id_host) VALUES(1,'AAAAAAAAAAAA',1),(2,'BBBBBBBBBBBB',3)");
        await reject('UPDATE salas SET id_host=2 WHERE id_sala=1');
        const member='INSERT INTO sala_participante(id_sala,id_usuario,id_host,posicion,es_host,id_perfil) VALUES';
        await q(member+'(1,1,1,1,1,1),(1,2,1,2,0,2),(2,3,3,1,1,3)');
        for(const bad of ['(1,4,1,3,0,4)','(1,4,1,2,0,4)','(2,2,3,2,0,2)','(2,4,3,2,1,4)','(2,4,3,2,0,1)','(2,4,1,2,0,4)'])
            await reject(member+bad);
        async function game(room) {
            const [r]=await q('SELECT ultimo_numero_partida n FROM salas WHERE id_sala=? FOR UPDATE',[room]);
            const n=r.n+1;
            await q('UPDATE salas SET ultimo_numero_partida=? WHERE id_sala=?',[n,room]);
            const result=await q('INSERT INTO partidas(id_sala,numero_partida) VALUES(?,?)',[room,n]);
            return [n,result.insertId];
        }
        await q('SAVEPOINT intento');
        assert.equal((await game(1))[0],1);
        await q('ROLLBACK TO intento');
        const [num,id]=await game(1);
        assert.equal(num,1);
        assert.equal((await game(2))[0],1);
        await reject("INSERT INTO partidas(id_sala,numero_partida,estado) VALUES(1,2,'EN_CURSO')");
        for(const i of [1,2]){
            await q('INSERT INTO partida_jugador(id_partida,id_usuario,id_perfil,orden_jugador,ps_actual,ps_maximos,snapshot_version,snapshot_json) VALUES(?,?,?,?,160,160,1,?)',[id,i,i,i,snapshot(i,i,1,160)]);
            await q('INSERT INTO partida_jugador_activo(id_partida,id_sala,id_usuario) VALUES(?,1,?)',[id,i]);
        }
        await reject('UPDATE partida_jugador_activo SET id_sala=2 WHERE id_usuario=1');
        await reject('UPDATE partida_jugador SET consumo_ms=60001');
        await reject('UPDATE partida_jugador SET ps_actual=-1');
        await reject('UPDATE partida_jugador SET ps_actual=161');
        await reject("UPDATE partida_jugador SET snapshot_json=JSON_SET(snapshot_json,'$.mote','otro')");
        await q('UPDATE partida_jugador SET ps_maximos=200,ps_actual=180');
        await q("INSERT INTO partida_turno(id_turno,id_partida,numero_turno,id_usuario_activo,fecha_limite) VALUES(1,?,1,1,UTC_TIMESTAMP(6))",[id]);
        await q('INSERT INTO partida_ataque(id_partida_ataque,id_partida,id_turno,id_usuario,id_ataque) VALUES(1,?,1,1,1)',[id]);
        await q("INSERT INTO partida_tirada_dado(id_partida_ataque,tipo_dado,resultado) VALUES(1,'POKE','{}')");
        await q("INSERT INTO partida_estado(id_partida,id_usuario_afectado,id_usuario_aplicador,tipo_estado,turno_aplicacion) VALUES(?,1,2,'DORMIDO',1)",[id]);
        await q("INSERT INTO partida_efecto_temporal(id_partida,id_usuario_afectado,id_usuario_aplicador,tipo_efecto,configuracion,turno_aplicacion) VALUES(?,2,1,'OTRO','{}',1)",[id]);
        await q("INSERT INTO partida_evento(id_partida,id_turno,id_usuario,tipo_evento,descripcion) VALUES(?,1,1,'OTRO','test')",[id]);
        await q("INSERT INTO partida_evento(id_partida,tipo_evento,descripcion,fecha_evento) SELECT id_partida,'OTRO','empate',fecha_evento FROM partida_evento WHERE id_partida=?",[id]);
        const [cursor]=await q(...eventos(id,null,1));
        const [siguiente]=await q(...eventos(id,cursor,1));
        assert.equal(cursor.fecha,siguiente.fecha);
        assert.notEqual(cursor.id,siguiente.id);
        assert.equal((await q(...historial(1,1))).length,1);
        assert.equal((await q(...historial(1,3))).length,0);
        await q("INSERT INTO servidor_estado(id_ejecucion,inicio_utc,heartbeat_utc) VALUES(UUID(),'2026-12-13 01:00:00','2026-12-13 01:00:10')");
        await reject("UPDATE servidor_estado SET apagado_utc='2026-12-12 00:00:00'");
        await q("UPDATE partidas SET estado_operativo='RECUPERACION_SERVIDOR',recuperacion_hasta='2026-12-13 01:01:00.123456',turno_restante_ms=3000,version_temporal=version_temporal+1 WHERE id_partida=?",[id]);
        await q("UPDATE partida_jugador SET conectado=0,consumo_ms=5000,desconexion_desde='2026-12-13 01:00:00' WHERE id_usuario=1");
        const [tiempo]=await q("SELECT MICROSECOND(recuperacion_hasta) us,consumo_ms,version_temporal FROM partidas JOIN partida_jugador USING(id_partida) WHERE id_usuario=1");
        assert.deepEqual(tiempo,{us:123456,consumo_ms:5000,version_temporal:1});
        const state=async()=>Promise.all(['partida_ataque','partida_turno','partida_jugador','partida_evento','partida_tirada_dado','partida_estado','partida_efecto_temporal','partida_jugador_activo'].map(async t=>(await q('SELECT COUNT(*) n FROM '+t))[0].n));
        const before=await state();
        await q('SAVEPOINT borrado');
        await q('DELETE FROM partida_jugador_activo WHERE id_sala=1');
        await q('DELETE FROM salas WHERE id_sala=1');
        assert.deepEqual(await state(),before.map(()=>0));
        assert.equal((await q('SELECT COUNT(*) n FROM perfil_personaje'))[0].n,4);
        assert.equal((await q('SELECT COUNT(*) n FROM usuario_ataque_favorito'))[0].n,1);
        await q('ROLLBACK TO borrado');
        assert.deepEqual(await state(),before);
        await q('DELETE FROM partida_jugador_activo WHERE id_sala=1');
        await q("UPDATE partidas SET estado='CANCELADA',estado_operativo='TERMINADA' WHERE id_partida=?",[id]);
        await q('DELETE FROM sala_participante WHERE id_usuario=2');
        await q(member+'(1,4,1,2,0,4)');
        assert.equal((await game(1))[0],2);
        await a.rollback();
        console.log('VE19 PE19 rollback y reservas OK');

        // Una fila confirmada permite probar dos sesiones y una reconexión real.
        await a.beginTransaction();
        await q("INSERT INTO usuarios(id_usuario,nombre_usuario,correo,password_hash) VALUES(1,'prueba','a@example.invalid','x')");
        await q("INSERT INTO salas(id_sala,codigo_invitacion,id_host) VALUES(1,'CCCCCCCCCCCC',1)");
        const [n1,match]=await game(1);
        assert.equal(n1,1);
        await a.commit();
        await a.beginTransaction();
        await q('SELECT id_sala FROM salas WHERE id_sala=1 FOR UPDATE');
        await b.query('SET SESSION innodb_lock_wait_timeout=1');
        await assert.rejects(b.query('UPDATE salas SET ultimo_numero_partida=2 WHERE id_sala=1'),e=>e.errno===1205);
        await a.rollback();
        await b.beginTransaction();
        await b.execute("UPDATE partidas SET estado='CANCELADA',estado_operativo='TERMINADA' WHERE id_partida=?",[match]);
        await b.commit();
        const c=await open(name);
        try {
            assert.equal((await query(c,'SELECT ultimo_numero_partida n FROM salas'))[0].n,1);
            await a.beginTransaction();
            assert.equal((await game(1))[0],2);
            await a.rollback();
        }finally{await c.end();}
        console.log('PI19 cancelación confirmada, reconexión y espera 1205 OK');
    }finally{await a.rollback();await b.rollback();await a.end();await b.end();}
}
if(process.argv[2]==='--mysql-aislado') (async()=>test(process.argv[3]||await prepare('fresh')))().catch(e=>{
    console.error(e.code,e.errno,e.sqlMessage?.slice(0,150),e.stack.split('\n').filter(l=>l.includes('1912')));process.exitCode=1;
});
