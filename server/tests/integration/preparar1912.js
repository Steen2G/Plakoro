'use strict';
const assert=require('node:assert/strict');
const fs=require('fs'), path=require('path');
const {open,query,isolated,ident,migrate,structure,digest,root,checksum}=require('../../scripts/migrar1912');
const manifest=require('../../../database/migrations/019_12_checksums.json');
async function prepare(role) {
    const admin=await open('information_schema',true);
    let name='plakoro_test_1912_'+role;
    assert(isolated.test(name));
    try {
        if((await query(admin,'SELECT 1 FROM information_schema.schemata WHERE schema_name=?',[name])).length)
            name+='_'+require('crypto').randomBytes(4).toString('hex');
        await admin.query('CREATE DATABASE '+ident(name)+' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    } finally {await admin.end();}
    console.log('Destino',name);
    const db=await open(name,true);
    try {
        const legacy=['upgrade','failure'].includes(role);
        const file=legacy?path.join(__dirname,'base1912.sql'):path.join(root,'schema.sql');
        for(const ddl of fs.readFileSync(file,'utf8').trim().split(/;\s*(?:\n|$)/).filter(Boolean)){
            assert(/^CREATE (TABLE|TRIGGER) /.test(ddl));
            await db.query(ddl);
        }
        if(legacy) {
            await db.query("INSERT INTO elementos(nombre,codigo) VALUES('Prueba','TEST')");
            await db.query("INSERT INTO personajes(nombre,id_elemento) VALUES('Sintetico',1)");
            if(role==='failure') {
                await assert.rejects(migrate(db,name,{fail:6}),/FALLO_CONTROLADO/);
                await assert.rejects(migrate(db,name),/PARCIAL/);
                await db.query("UPDATE schema_migrations SET checksum=REPEAT('0',64) WHERE paso=2");
                await assert.rejects(migrate(db,name,{resume:true}),/REGISTRO_INVALIDO/);
                await db.execute('UPDATE schema_migrations SET checksum=? WHERE paso=2',[checksum]);
            }
            await migrate(db,name,{resume:role==='failure'});
            await assert.rejects(migrate(db,name),/DUPLICADA/);
            assert.equal((await query(db,'SELECT ps_maximos_base FROM personajes'))[0].ps_maximos_base,120);
        }
        const hash=digest(await structure(db));
        console.log(name,hash);
        assert.equal(hash,manifest.points.at(-1));
        return name;
    }finally{await db.end();}
}
module.exports={prepare};
if(require.main===module && process.argv[2]==='--mysql-aislado')
    Promise.all(['fresh','upgrade','failure','load'].map(prepare)).catch(e=>{
        console.error(e.code,e.sqlMessage?.slice(0,120),e.stack.split('\n').filter(l=>l.includes('1912')));process.exitCode=1;
    });
