'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../database');
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const version = '019_12_salas';
const sql = fs.readFileSync(path.join(root,'migrations',version+'.sql'),'utf8').replace(/\r\n/g,'\n');
const steps = sql.trim().split(/;\s*(?:\n|$)/).filter(Boolean);
const checksum = sha(sql);
const isolated = /^plakoro_test_1912_(fresh|upgrade|failure|load)(_[a-f0-9]{8})?$/;
const instance = 'ca0396ffea7b0ae63ffc40fd2d650af8d37199ab511550708e3c4724198e69fb';
const baseline = 'df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd';
const query = async (db,s,p=[]) => (await db.query(s,p))[0];
const ident = name => { assert(/^[a-z0-9_]+$/.test(name)); return mysql.escapeId(name); };

async function open(database,admin=false) {
    assert(isolated.test(database) || database==='plakoro' || (admin && database==='information_schema'));
    const e=require('dotenv').parse(fs.readFileSync(process.env.PLAKORO_MIGRATION_ENV || path.resolve(__dirname,'../.env')));
    assert(['localhost','127.0.0.1','::1'].includes(e.DB_HOST) && e.DB_NAME==='plakoro');
    const opts={host:e.DB_HOST,port:Number(e.DB_PORT),user:e.DB_USER,password:e.DB_PASSWORD,database};
    const key=process.env.PLAKORO_RSA_FILE || e.PLAKORO_RSA_FILE;
    if(key) opts.serverPublicKey=fs.readFileSync(key,'utf8');
    const db=await mysql.createConnection(opts);
    try {
        const [m]=await query(db,'SELECT DATABASE() db,SHA2(@@server_uuid,256) uuid,@@foreign_key_checks fk,@@autocommit ac,@@sql_mode mode');
        assert(m.db===database && m.uuid===instance && m.fk===1 && m.ac===1 && m.mode.includes('STRICT'));
        if(admin) {
            const grants=(await query(db,'SHOW GRANTS')).map(x=>Object.values(x)[0]).find(s=>s.includes(' ON *.* '));
            for(const perm of ['CREATE','SELECT','INSERT','UPDATE','DELETE','ALTER','DROP','INDEX','REFERENCES','TRIGGER','PROCESS'])
                assert(grants && (grants.includes('ALL PRIVILEGES') || grants.split(' ON ')[0].slice(6).split(', ').includes(perm)));
        }
        return db;
    } catch(e) { await db.end(); throw e; }
}
async function structure(db) {
    const defs={};
    for(const t of (await query(db,'SHOW TABLES')).map(x=>Object.values(x)[0]).sort()) {
        const [row]=await query(db,'SHOW CREATE TABLE '+ident(t));
        defs[t]=row['Create Table'].replace(/ AUTO_INCREMENT=\d+/g,'').replaceAll(' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',' COLLATE utf8mb4_unicode_ci');
    }
    for(const row of await query(db,'SELECT TRIGGER_NAME n,ACTION_STATEMENT s,ACTION_TIMING timing,EVENT_MANIPULATION ev,EVENT_OBJECT_TABLE t FROM information_schema.triggers WHERE trigger_schema=DATABASE() ORDER BY TRIGGER_NAME'))
        defs['@'+row.n]='CREATE TRIGGER '+row.n+' '+row.timing+' '+row.ev+' ON '+row.t+' FOR EACH ROW '+row.s;
    return defs;
}
function ordered(defs) {
    const result=[], done=new Set();
    while(done.size<Object.keys(defs).length) {
        const t=Object.keys(defs).find(k=>!done.has(k) && [...defs[k].matchAll(/REFERENCES .(\w+). /g)].every(m=>done.has(m[1])));
        assert(t); done.add(t); result.push(defs[t]);
    }
    return result;
}
async function fingerprint(db,legacy=false) {
    const a={};
    await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    try {
        for(const t of (await query(db,'SHOW TABLES')).map(x=>Object.values(x)[0]).sort()) {
            if(legacy && ['schema_migrations','servidor_estado','partida_jugador_activo'].includes(t)) continue;
            const r=await query(db,'SELECT * FROM '+ident(t));
            if(legacy && t==='personajes') for(const x of r) delete x.ps_maximos_base;
            a[t]={filas:r.length,sha256:sha(JSON.stringify(r.map(x=>JSON.stringify(x)).sort()))};
        }
        return {hash:sha(JSON.stringify(a)),tables:Object.keys(a).length,rows:Object.values(a).reduce((n,x)=>n+x.filas,0),chips:a.perfil_chip};
    } finally {await db.rollback();}
}
// InnoDB puede retirar el índice implícito de la FK al crear uq_miembro.
// El manifiesto se obtuvo de una instalación con el índice explícito.
// Solo para la firma, representar ambas variantes como en el manifiesto.
function digest(defs) {
    const sala=defs.sala_participante;
    const extra='  KEY `fk_participante_usuario` (`id_usuario`),';
    const anchor='  KEY `fk_participante_perfil_usuario`';
    if(sala?.includes('UNIQUE KEY `uq_miembro` (`id_usuario`)') &&
       sala.includes('CONSTRAINT `fk_participante_usuario` FOREIGN KEY (`id_usuario`)') &&
       !sala.includes(extra)) {
        defs={...defs,sala_participante:sala.replace(anchor,extra+'\n'+anchor)};
    }
    // Un índice implícito puede adoptar el nombre de la FK que lo reemplaza.
    for(const [table,actual,prev] of [
        ['partida_estado','fk_estado_origen','fk_estado_aplicador'],
        ['partida_efecto_temporal','fk_efecto_origen','fk_efecto_temporal_aplicador']
    ]) {
        const key = n=>'  KEY '+ident(n)+' (`id_partida`,`id_usuario_aplicador`),';
        if(defs[table]?.includes(key(actual)))
            defs={...defs,[table]:defs[table].replace(key(actual),key(prev))
                .replace(/(  KEY `fk_efecto_temporal_ataque` .*\n)(  KEY `fk_efecto_temporal_aplicador` .*\n)/,'$2$1')};
    }
    return sha(JSON.stringify(defs));
}
async function quiet(db) {
    const [check]=await query(db,"SELECT @@performance_schema ps, @@read_only ro, (SELECT COUNT(*) FROM information_schema.processlist WHERE ID<>CONNECTION_ID() AND USER<>'event_scheduler') other_sessions");
    assert(check.ps===1 && !check.ro && !check.other_sessions,'SIN_VENTANA_EXCLUSIVA');
    const [r]=await query(db,"SELECT COUNT(*) n FROM performance_schema.threads WHERE type='FOREGROUND' AND processlist_id<>CONNECTION_ID() AND processlist_user IS NOT NULL AND processlist_user<>'event_scheduler'");
    assert.equal(r.n,0,'SESIONES_EXTERNAS');
}
async function migrate(db,dbName,{resume=false,fail=0,production=false}={}) {
    const main=dbName==='plakoro';
    assert(isolated.test(dbName) || (main && production===productionKey && !fail));
    const [actual]=await query(db,'SELECT DATABASE() db,SHA2(@@server_uuid,256) uuid');
    assert(actual.db===dbName && actual.uuid===instance);
    const lock='plakoro:ddl:'+dbName;
    const [l]=await query(db,'SELECT GET_LOCK(?,0) ok',[lock]);
    assert(l.ok===1,'EJECUTOR_ACTIVO');
    try {
        const manifest=JSON.parse(fs.readFileSync(path.join(root,'migrations/019_12_checksums.json'),'utf8'));
        assert.equal(manifest.checksum,checksum,'CHECKSUM');
        const points=manifest.points;
        let defs=await structure(db);
        const reg=!!defs.schema_migrations;
        const history=reg?await query(db,'SELECT * FROM schema_migrations WHERE version=? ORDER BY paso',[version]):[];
        assert(!history.length || resume,'DUPLICADA_O_PARCIAL');
        assert(!reg || resume,'REGISTRO_PREVIO');
        history.forEach((r,i)=>assert(r.checksum===checksum && r.paso===i+1 && (i===history.length-1 || r.estado==='APLICADA'),'REGISTRO_INVALIDO'));
        let next=history.filter(x=>x.estado==='APLICADA').length;
        assert(next<steps.length,'DUPLICADA');
        if(main) {
            await quiet(db);
            assert.equal((await fingerprint(db,true)).hash,baseline);
            assert.deepEqual((await query(db,'SELECT nombre FROM personajes ORDER BY nombre')).map(r=>r.nombre),['Blastoise','Charizard','Venusaur']);
        }
        for(const t of Object.keys(defs).filter(k=>/^(sala|partida)/.test(k)))
            assert.equal((await query(db,'SELECT 1 FROM '+ident(t)+' LIMIT 1')).length,0,'DATOS_DE_JUEGO_EXISTENTES');
        for(let i=next;i<steps.length;i++) {
            const applied=resume && (i===0 || history[i]) && digest(defs)===points[i+1];
            if(!applied) assert.equal(digest(defs),points[i],'ESTRUCTURA_INESPERADA');
            const params=[version,i+1];
            if(main) await quiet(db);
            const start=()=>query(db,"INSERT INTO schema_migrations(version,paso,checksum,estado,inicio) VALUES(?,?,?,'INICIADA',UTC_TIMESTAMP(6))",[...params,checksum]);
            if(i && !history[i]) await start();
            try {
                if(!applied) await db.query(steps[i]);
                if(!i && !history[i]) await start();
                defs=await structure(db);
                assert.equal(digest(defs),points[i+1],'DDL_INESPERADO');
                if(fail===i+1) throw Error('FALLO_CONTROLADO');
                await query(db,"UPDATE schema_migrations SET estado='APLICADA',fin=UTC_TIMESTAMP(6),diagnostico=NULL WHERE version=? AND paso=?",params);
            } catch(e) {
                if(i) await query(db,"UPDATE schema_migrations SET estado='ERROR',diagnostico=? WHERE version=? AND paso=?",[/^ER_\w+$/.test(e.code)?e.code:'PASO_INCOMPLETO',...params]);
                console.error('Paso',i+1,e.code||'INTERRUMPIDO');
                throw e;
            }
        }
        return {checksum,points};
    } finally {await query(db,'SELECT RELEASE_LOCK(?)',[lock]);}
}
const productionKey=Symbol();
module.exports={open,structure,ordered,query,sha,digest,fingerprint,migrate,ident,isolated,root,steps,checksum,baseline,quiet};

async function verificar(db) {
    const defs=await structure(db);
    const target=JSON.parse(fs.readFileSync(path.join(root,'migrations/019_12_checksums.json'),'utf8'));
    assert.equal(digest(defs),target.points.at(-1),'ESTRUCTURA_FINAL');
    const refs=await query(db,`SELECT TABLE_NAME t,CONSTRAINT_NAME fk,COLUMN_NAME col,
        REFERENCED_TABLE_NAME parent,REFERENCED_COLUMN_NAME ref
        FROM information_schema.key_column_usage WHERE table_schema=DATABASE()
        AND referenced_table_name IS NOT NULL ORDER BY table_name,constraint_name,ordinal_position`);
    const keys=Object.values(Object.groupBy(refs,r=>r.t+':'+r.fk));
    for(const group of keys) {
        const {t,parent,ref}=group[0];
        const join=group.map(r=>'c.'+ident(r.col)+'=p.'+ident(r.ref)).join(' AND ');
        const present=group.map(r=>'c.'+ident(r.col)+' IS NOT NULL').join(' AND ');
        assert.equal((await query(db,'SELECT 1 FROM '+ident(t)+' c LEFT JOIN '+ident(parent)+
            ' p ON '+join+' WHERE '+present+' AND p.'+ident(ref)+' IS NULL LIMIT 1')).length,0,'HUERFANO');
    }
    const legacy=await fingerprint(db,true);
    assert.equal(legacy.hash,baseline,'DATOS_ANTERIORES');
    const [ps]=await query(db,'SELECT COUNT(*) n FROM personajes WHERE ps_maximos_base=120');
    assert.equal(ps.n,3);
    const [log]=await query(db,"SELECT COUNT(*) n FROM schema_migrations WHERE version=? AND checksum=? AND estado='APLICADA' AND fin IS NOT NULL",[version,checksum]);
    assert.equal(log.n,steps.length);
    return {estructura:digest(defs),fk:keys.length,ps:ps.n,pasos:log.n,legacy,actual:await fingerprint(db)};
}
async function main() {
    const args=process.argv.slice(2);
    const [action,backup]=args;
    const inspect=action==='--verificar-plakoro';
    assert(inspect || ['--aplicar-plakoro-1912','--reanudar-plakoro-1912'].includes(action),'DESTINO_NO_AUTORIZADO');
    if(!inspect) {
        // La autorización corresponde exclusivamente a la copia restaurada en 19.12.
        assert(args.length===2 && path.isAbsolute(backup));
        assert.equal(sha(fs.readFileSync(backup)),'4f3c099faf999224a6180d9135bb4e9f5c55ddc8d54a1a1c6af48374eb32c69c','RESPALDO_NO_VERIFICADO');
    }
    const db=await open('plakoro',true);
    try {
        if(!inspect) {
            await db.query('SET SESSION lock_wait_timeout=5');
            await db.query('SET SESSION innodb_lock_wait_timeout=5');
            await migrate(db,'plakoro',{production:productionKey,resume:action==='--reanudar-plakoro-1912'});
        }
        console.log(JSON.stringify(await verificar(db)));
    } finally {await db.end();}
}
if(require.main===module) main().catch(e=>{
    console.error('1912',e.code||'ERROR',e.message?.match(/^[A-Z_]{5,}/)?.[0]||'',e.stack.split('\n').filter(x=>x.includes('migrar1912.js:')).map(x=>x.match(/js:(\d+)/)?.[1]));
    process.exitCode=1;
});
