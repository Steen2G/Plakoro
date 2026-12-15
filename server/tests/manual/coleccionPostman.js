// Colección local de Postman. Ningún secreto se incluye en la colección.
const { iniciar } = require('./servidorPostman');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');
const prefijo = 'http://127.0.0.1:3001/api/dados';
function item(name,method,url,status,body,auth=true) {
    return {
        name,
        request: { method, url: prefijo + url,
            header: [...(auth ? [{key:'Authorization',value:'Bearer {{jwtLocal}}'}] : []),
                ...(body ? [{key:'Content-Type',value:'application/json'}] : [])],
            ...(body ? {body:{mode:'raw',raw:body}} : {}) },
        event:[{listen:'test',script:{type:'text/javascript',exec:[
            'pm.test("HTTP ' + status + '", () => pm.response.to.have.status(' + status + '));',
            'pm.test("Estado", () => pm.expect(pm.response.json().estado).to.eql("' +
                (status===200?'OK':'ERROR') + '"));'
        ]}}]
    };
}
const perfil = '/perfil/{{perfil}}';
const reset = perfil + '/restablecer';
const coleccion = {info:{name:'Plakoro local',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},
    item:[
        item('Sin JWT','GET',perfil,401,null,false),
        item('Catálogo','GET','/personaje/{{pj}}',200),
        item('Plantilla','GET','/personaje/{{pj}}/predeterminados',200),
        item('Perfil','GET',perfil,200),
        item('Ajeno','GET','/perfil/{{ajeno}}',404),
        item('Configuración incompleta','PUT',perfil,400,'{"dados":[]}'),
        item('Configurar','PUT',perfil,200,'{{configuracion}}'),
        item('Restablecimiento inválido','POST',reset,400,'{"otro":true}'),
        item('Restablecer','POST',reset,200,'{}')
    ]};
async function main(){
    const {usuarios,cerrar} = await iniciar();
    const [a,b] = usuarios;
    const p = a.perfiles[0];
    const base = path.join(__dirname,'.postman-local',crypto.randomUUID());
    const archivos = [];
    try {
        const d = await require('../../services/DiceService').obtenerDadosPredeterminados(p.id_pj);
        const dados = d.dados.map(x=>({numero_dado:x.numero_dado,chips:x.caras.filter(f=>f.id_chip).map(f=>f.id_chip)}));
        dados[0].chips[0]=d.chips_sin_equipar.find(c=>c.tipo_chip==='CIRCULAR').id_chip;
        const jwtLocal = jwt.sign({id_usuario:a.id_usuario,nombre_usuario:a.nombre_usuario,roles:['JUGADOR']},
            process.env.JWT_SECRET,{expiresIn:90});
        require('../../services/Sessions').register(jwtLocal);
        const vars = {jwtLocal,perfil:p.id_perfil,pj:p.id_pj,ajeno:b.perfiles[0].id_perfil,
            configuracion:JSON.stringify({dados})};
        const entorno = {name:'Local',values:Object.entries(vars).map(([key,value])=>({key,value:String(value),enabled:true}))};
        for (const [ext,datos] of [['.postman_collection.json',coleccion],['.postman_environment.json',entorno]]) {
            const f = await fs.open(base+ext,'wx',0o600);
            archivos.push(base+ext);
            try { await f.writeFile(JSON.stringify(datos)); } finally { await f.close(); }
        }
        const env = { ...process.env };
        for (const k of Object.keys(env)) if (/^(DB_|JWT_|POSTMAN_|.*PROXY)/i.test(k)) delete env[k];
        env.NO_PROXY = '127.0.0.1';
        const {stdout} = await promisify(execFile)('postman.exe',['collection','run',archivos[0],'-e',archivos[1],
            '--no-report-events','--ignore-redirects','--bail'],{env,windowsHide:true,timeout:60000});
        if(!stdout.includes('Restablecer')) throw Error();
        console.log('Postman CLI OK',coleccion.item.length);
    } finally {
        try { for(const f of archivos) await fs.unlink(f); } finally { await cerrar(); }
    }
}
main().catch(e=>{
    console.error('FALLO_POSTMAN',Number.isInteger(e.code)?e.code:'LOCAL',
        e.stack?.split('\n').find(x=>x.includes('coleccionPostman.js:') && x.trim().startsWith('at '))?.match(/js:(\d+)/)?.[1],
        e.stderr?.match(/unknown option|not logged in|ENOENT|unrecognized|unsupported/i)?.[0]);
    process.exitCode=1;
});
