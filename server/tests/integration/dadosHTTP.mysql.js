'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { iniciar } = require('../manual/servidorPostman');
const eq = assert.deepEqual;
const base = 'http://127.0.0.1:3001/api/';
let paso = 'inicio';

async function main() {
    const { pool, usuarios, cerrar } = await iniciar();
    const obtener = pool.getConnection.bind(pool);
    const observador = await obtener();
    const sql = async (s,p=[]) => (await observador.execute(s,p))[0];
    const [meta] = await sql('SELECT DATABASE() db,CURRENT_USER() cuenta');
    const verificar = async () => {
        assert(/^test_postman_[a-f0-9]{24}$/.test(meta.db));
        assert(meta.cuenta === 'pm_'+meta.db.slice(13)+'@localhost');
        eq((await sql('SELECT DATABASE() db'))[0].db,meta.db);
    };
    const caso = async (id,fn) => {
        paso = id;
        await verificar();
        const inicio = performance.now();
        await fn();
        console.log(id,'OK',Math.round(performance.now()-inicio));
    };
    const filas = () => sql('SELECT * FROM perfil_chip ORDER BY id_perfil,id_chip');
    const estado = async () => [await filas(), await sql('SELECT * FROM perfil_personaje ORDER BY id_perfil')];
    const igual = async fn => {
        const antes = await estado();
        await fn();
        eq(await estado(),antes);
    };
    const tokens = [];
    async function http(url, status, indice=0, metodo='GET', cuerpo, tipo='application/json') {
        const headers = {};
        if (tokens[indice]) headers.Authorization = 'Bearer '+tokens[indice];
        if (tipo) headers['Content-Type'] = tipo;
        const res = await fetch(base+url,{method:metodo,headers,redirect:'error',body:cuerpo});
        eq(res.status,status);
        const body = await res.json();
        if(status>=400){
            eq(body.estado,'ERROR');
            assert(!/SELECT |INSERT |mysql|CONTROLADO|stack|password_hash|Bearer /i.test(JSON.stringify(body)));
            return body.codigo;
        }
        eq(body.estado,'OK');
        if(url==='auth/login')tokens.push(require('./session22')(res,body));
        return body.datos || body;
    }
    const perfil = i => usuarios[i].perfiles[0].id_perfil;
    const ruta = i => 'dados/perfil/'+perfil(i);
    const cat = 'dados/personaje/'+usuarios[0].perfiles[0].id_pj;
    const get = i => http(ruta(i),200,i);
    const put = (i,x,s=200,j=i) => http(ruta(i),s,j,'PUT',JSON.stringify({dados:x}));
    const reset = (i,s=200,j=i) => http(ruta(i)+'/restablecer',s,j,'POST');
    const entrada = d => d.dados.map(x=>({numero_dado:x.numero_dado,
        chips:x.caras.filter(f=>f.id_chip!==null).map(f=>f.id_chip)}));
    const pares = d => d.flatMap(x=>x.chips.map(id=>[id,x.numero_dado])).sort((a,b)=>a[0]-b[0]);
    const persistido = async (i,d) => eq((await filas()).filter(x=>x.id_perfil===perfil(i))
        .map(x=>[x.id_chip,x.numero_dado]),pares(d));
    let fallo = false, ejecutado = false;
    // Solo en este proceso de prueba. Interrumpir después del INSERT efectivo.
    pool.getConnection = async () => {
        const c = await obtener();
        const [rows] = await c.query('SELECT DATABASE() db');
        if(rows[0].db!==meta.db){c.destroy();throw Error('BASE');}
        if(!fallo) return c;
        return {
            query:(...args)=>c.query(...args),beginTransaction:()=>c.beginTransaction(),commit:()=>c.commit(),
            rollback:()=>c.rollback(),release:()=>c.release(),
            async execute(s,args) {
                const res=await c.execute(s,args);
                if (/INSERT INTO perfil_chip/.test(s) && res[0].affectedRows===12) {
                    ejecutado=true;
                    throw Error('CONTROLADO');
                }
                return res;
            }
        };
    };
    async function revertir(fn) {
        fallo=true;
        ejecutado=false;
        try { await igual(async()=>eq(await fn(),'ERROR_INTERNO')); assert(ejecutado); }
        finally { fallo=false; }
    }
    try {
        await caso('T01',()=>{
            execFileSync('powershell.exe',['-NoProfile','-Command',
                "$l=@(Get-NetTCPConnection -State Listen -LocalPort 3001 -ErrorAction Stop); if($l.Count -ne 1 -or $l[0].LocalAddress -ne '127.0.0.1' -or $l[0].OwningProcess -ne "+process.pid+"){exit 1}"],
                {windowsHide:true,stdio:'ignore'});
        });
        await caso('T02',async()=>{
            for(const u of usuarios){
                const body=await http('auth/login',200,-1,'POST',JSON.stringify({
                    identificador:u.nombre_usuario,password:u.password}));
                assert(body.usuario.id_usuario===u.id_usuario && !body.token);

            }
        });
        await caso('T03',()=>http(ruta(0),401,-1));
        await caso('T04',async()=>eq((await http(cat,200)).total_chips,18));
        let plantilla;
        await caso('T05',async()=>{
            plantilla=await http(cat+'/predeterminados',200);
            assert(plantilla.configuracion_completa);
        });
        const D=entrada(plantilla);
        const variante=id=>{const d=structuredClone(D);d[0].chips[0]=id;return d;};
        const [x,y]=plantilla.chips_sin_equipar.filter(c=>c.tipo_chip==='CIRCULAR');
        const X=variante(x.id_chip), Y=variante(y.id_chip);
        await caso('T06',async()=>{assert((await put(0,X)).configuracion_completa);await persistido(0,X);});
        await caso('T07',async()=>eq(pares(entrada(await get(0))),pares(X)));
        await caso('T08',()=>igual(()=>put(0,X)));
        await caso('T09',()=>igual(()=>put(0,Y,404,1)));
        await caso('T10',()=>igual(()=>reset(0,404,1)));
        await caso('T11',()=>igual(()=>http(ruta(0),404,1)));
        await caso('T12',()=>igual(()=>put(0,variante(D[0].chips[1]),400)));
        await caso('T13',()=>igual(()=>put(0,D.slice(1),400)));
        await caso('T14',()=>igual(()=>put(0,variante(false),400)));
        await caso('T15',()=>igual(async()=>{
            const otro=await http('dados/personaje/'+usuarios[0].perfiles[1].id_pj,200);
            await put(0,variante(otro.chips[0].id_chip),422);
        }));
        await caso('T16',()=>igual(()=>put(0,variante(plantilla.chips_sin_equipar.find(c=>c.tipo_chip==='CUADRADO').id_chip),422)));
        for(const [id,tipo,cuerpo,status] of [
            ['T17','text/plain','{}',415],['T18','application/x-www-form-urlencoded','a=b',415],
            ['T19',null,Buffer.from('{}'),415],['T20','application/octet-stream',Buffer.from('abc'),415],
            ['T21','application/json','{',400],['T22','application/json','{"extra":1}',400],
            ['T23','application/json','[]',400],['T24','application/json','"'+ 'a'.repeat(110000)+'"',413],
            ['T25','text/plain',(async function*(){yield 'texto';})(),415]
        ]){
            await caso(id,()=>igual(async()=>{
                if(id==='T25'){
                    const res=await fetch(base+ruta(0)+'/restablecer',{method:'POST',duplex:'half',body:cuerpo,
                        headers:{Authorization:'Bearer '+tokens[0],'Content-Type':tipo}});
                    eq(res.status,status);
                    await res.text();
                } else eq(await http(ruta(0)+'/restablecer',status,0,'POST',cuerpo,tipo),'CONFIGURACION_DADOS_INVALIDA');
            }));
        }
        await caso('T26',()=>igual(()=>http(ruta(0),415,0,'PUT','{}','text/plain')));
        await caso('T27',()=>revertir(()=>put(0,Y,500)));
        await caso('T28',()=>revertir(()=>reset(0,500)));
        await caso('T29',async()=>{await reset(0);await persistido(0,D);});
        await caso('T30',async()=>{
            await put(0,X);
            await http(ruta(0)+'/restablecer',200,0,'POST','{}');
            await persistido(0,D);
        });
        for(const [i,n] of [[2,31],[3,34]]){
            await caso('T'+n,()=>igual(()=>put(i,X,409)));
            await caso('T'+(n+1),()=>igual(()=>reset(i,409)));
            await caso('T'+(n+2),async()=>assert((await get(i)).configuracion_completa));
        }
        await caso('T37',async()=>{
            await Promise.all([put(0,X),put(1,Y)]);
            await persistido(0,X);await persistido(1,Y);
        });
        await caso('T38',async()=>{
            await Promise.all([put(0,Y),reset(0)]);
            const actual=pares(entrada(await get(0)));
            assert([D,Y].some(d=>JSON.stringify(pares(d))===JSON.stringify(actual)));
            await persistido(1,Y);
        });
        await caso('T39',()=>igual(()=>Promise.all([put(2,Y,409),reset(3,409),put(0,D,404,1)])));
        await caso('T40',async()=>{
            await reset(0);await reset(1);
            await persistido(0,D);await persistido(1,D);
            eq((await filas()).length,144);
        });
    } finally {
        observador.release();
        await cerrar();
    }
}
if(process.argv[2]==='--mysql-aislado') main().catch(e=>{
    console.error('FALLO',paso,e.code || 'INTERNO',Number.isInteger(e.actual)?e.actual:'');
    process.exitCode=1;
});
