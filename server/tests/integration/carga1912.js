'use strict';
const assert=require('node:assert/strict');
const {open,query}=require('../../scripts/migrar1912');
const {prepare}=require('./preparar1912');
const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function code(n) {
    let s='';
    for(let i=0;i<12;i++){ s=alphabet[n%32]+s; n=Math.floor(n/32); }
    return s;
}
async function load(name) {
    assert(/^plakoro_test_1912_load(_[a-f0-9]{8})?$/.test(name));
    const db=await open(name);
    const q=(s,p)=>query(db,s,p);
    try {
        assert.equal((await q('SELECT COUNT(*) n FROM usuarios'))[0].n,0);
        await db.beginTransaction();
        await q("INSERT INTO usuarios(nombre_usuario,correo,password_hash) VALUES('carga','carga@example.invalid','x')");
        let previous=0;
        for(const n of [10,100,1000]) {
            const rooms=Array.from({length:n-previous},(_,i)=>previous+i+1);
            await q('INSERT INTO salas(id_sala,codigo_invitacion,id_host,ultimo_numero_partida) VALUES ?', [rooms.map(i=>[i,code(i),1,10])]);
            for(let i=0;i<rooms.length;i+=100) {
                const rows=rooms.slice(i,i+100).flatMap(k=>Array.from({length:10},(_,j)=>[(k-1)*10+j+1,k,j+1,'FINALIZADA','TERMINADA']));
                await q('INSERT INTO partidas(id_partida,id_sala,numero_partida,estado,estado_operativo) VALUES ?', [rows]);
                await q('INSERT INTO partida_evento(id_partida,tipo_evento,descripcion) VALUES ?', [rows.map(([id])=>[id,'OTRO','carga'])]);
            }
            previous=n;
            await db.commit();
            await q('ANALYZE TABLE salas,partidas,partida_evento');
            const metrics=await q("SELECT table_name t,index_length bytes FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('salas','partidas','partida_evento')");
            console.log('IN19',n,await q('SELECT COUNT(*) partidas FROM partidas'),metrics);
            for(const [sql,params] of [
                ['SELECT id_partida FROM partidas WHERE id_sala=? AND numero_partida<? ORDER BY numero_partida DESC LIMIT 20',[n,11]],
                ['SELECT id_evento FROM partida_evento WHERE id_partida=? ORDER BY fecha_evento,id_evento LIMIT 100',[n*10]],
                ['SELECT id_sala FROM salas WHERE codigo_invitacion=?',[code(n)]]]) {
                const rows=await q('EXPLAIN ANALYZE '+sql,params);
                const start=performance.now();
                await q(sql,params);
                console.log((performance.now()-start).toFixed(2),Object.values(rows[0])[0].trim());
                console.log(await q("SELECT rows_examined,lock_time FROM performance_schema.events_statements_history WHERE thread_id=PS_CURRENT_THREAD_ID() AND sql_text LIKE 'SELECT id%' ORDER BY event_id DESC LIMIT 1"));
            }
            await db.beginTransaction();
        }
    } finally {await db.rollback();await db.end();}
}
if(process.argv[2]==='--mysql-aislado') (async()=>load(process.argv[3]||await prepare('load')))().catch(e=>{console.error(e.code,e.stack.split('\n').filter(l=>l.includes('carga1912')));process.exitCode=1;});
