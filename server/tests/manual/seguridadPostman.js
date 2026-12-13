// Ejecutar desde server con node --test tests/manual/seguridadPostman.js
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const p = require('./prepararEntornoPostman.mysql');
const r = require('./retirarEntornoPostman.mysql');
const sufijo = 'a'.repeat(24);
const db = 'test_postman_' + sufijo;
const user = 'pm_' + sufijo;
const escaped = 'test\\_postman\\_' + sufijo;
const scope = s => '`' + s + '`.*';
const eq = assert.deepEqual;
const datos = { prueba: true };
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'plakoro-acl-'));
const dir = path.join(tmp,'.postman-local');
const file = path.join(dir,'entorno.json');
const src = fs.readFileSync(require.resolve('./prepararEntornoPostman.mysql'),'utf8');
// Ejecutar las mismas funciones con __dirname temporal y dependencias inyectadas.
function cargar(dep = {}) {
    const mod = {};
    new Function('module','require','__dirname',src)(mod,
        id => id === 'dotenv' ? {config() {}} : dep[id] || require(id),tmp);
    return mod.exports;
}
const local = cargar();
after(() => {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    if (fs.existsSync(dir)) fs.rmdirSync(dir);
    fs.rmdirSync(tmp);
});
function acl(ruta) {
    const script = `
    $ErrorActionPreference='Stop'
    $acl=Get-Acl -LiteralPath $env:TARGET
    $ids=@([Security.Principal.WindowsIdentity]::GetCurrent().User.Value,'S-1-5-18','S-1-5-32-544')
    $rules=@($acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))
    $exact=$rules.Count -eq 3
    foreach($id in $ids){
        if (@($rules | Where-Object {$_.IdentityReference.Value -eq $id}).Count -ne 1){ $exact=$false }
    }
    [pscustomobject]@{exact=$exact;protected=$acl.AreAccessRulesProtected;
        inherited=@($rules | Where-Object IsInherited).Count;
        full=@($rules | Where-Object {$_.AccessControlType -eq 'Allow' -and $_.FileSystemRights -eq 'FullControl' -and $_.PropagationFlags -eq 'None'}).Count
    } | ConvertTo-Json -Compress`;
    return JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],
        {windowsHide:true,env:{SystemRoot:process.env.SystemRoot,TARGET:ruta}}));
}
const fake = (extra = []) => ({ async query(sql) {
    if (sql.includes('DATABASE()')) return [[{db,fk:1,iso:'REPEATABLE-READ'}]];
    if (sql.includes('CURRENT_USER()')) return [[{cuenta:user+'@localhost'}]];
    if (sql.includes('partial_revokes')) return [[{valor:0}]];
    if (sql.startsWith('SHOW GRANTS')) return [[...['GRANT USAGE ON *.*',
        'GRANT SELECT, INSERT, UPDATE, DELETE ON '+scope(escaped), ...extra]
        .map(g => ({g:g+' TO `'+user+'`@`localhost`'}))]];
    assert(sql.includes('plakoro'));
    throw Object.assign(new Error(),{code:'ER_TABLEACCESS_DENIED_ERROR'});
}});
test('A01 gitignore',p.verificarGitignore);
test('A02 esquema válido',()=>p.verificarNombreEsquema(db));
test('A03 cuenta válida',()=>p.verificarNombreCuenta(user));
test('A04 cuenta inválida',()=>assert.throws(()=>p.verificarNombreCuenta([user])));
test('A05 destino distinto',()=>assert.rejects(p.verificarConexion(fake(),'otro')));
test('A06 claves desactivadas',()=>assert.rejects(p.verificarConexion({query:async()=>[[{db,fk:0}]]},db)));
test('B01 OFF',()=>eq(p.ambitoPermisos(db,false),scope(escaped)));
test('B02 ON',()=>eq(p.ambitoPermisos(db,true),scope(db)));
test('B03 esquemas inválidos',()=>{for(const x of ['plakoro',db+'%',db+'x',[db],null])assert.throws(()=>p.ambitoPermisos(x,true));});
test('B04 indicador inválido',()=>{for(const x of [null,0,1,'false',undefined])assert.throws(()=>p.ambitoPermisos(db,x));});
test('B05 concesión única',async()=>{
    eq((src.match(/await concederPermisos\(/g)||[]).length,1);
    eq((src.match(/await query\(\s*admin,\s*'GRANT/g)||[]).length,1);
    for(const modo of [true,false]){
        const sql=[];
        await p.concederPermisos({query:async s=>{sql.push(s);return [[]];}},db,user,modo);
        eq(sql,["GRANT SELECT, INSERT, UPDATE, DELETE ON "+scope(modo?db:escaped)+" TO '"+user+"'@'localhost'"]);
    }
});
test('B06 sin comodines',()=>assert(!/(?<!\\)[_%]/.test(p.ambitoPermisos(db,false))));
test('B07 grants exactos',async()=>eq((await p.verificarCuentaRestringida(fake(),db,user,false)).length,2));
test('B08 privilegio adicional',()=>assert.rejects(p.verificarCuentaRestringida(fake(['GRANT CREATE ON *.*']),db,user,false),/PRIVILEGIOS/));
let carpeta,archivo;
test('C01 creación Windows',async()=>{await local.prepararDirectorioPrivado();carpeta=acl(dir);assert(fs.statSync(dir).isDirectory());});
test('C02 tres SID únicos',()=>assert(carpeta.exact));
test('C03 permisos completos',()=>eq(carpeta.full,3));
test('C04 herencia protegida',()=>assert(carpeta.protected && !carpeta.inherited));
test('C05 directorio exclusivo',()=>assert.rejects(local.prepararDirectorioPrivado(),{code:'EEXIST'}));
test('C06 archivo heredado',async()=>{await local.guardarManifiesto(datos);archivo=acl(file);eq(archivo.inherited,3);});
test('C07 SID de archivo',()=>assert(archivo.exact));
test('C08 permisos de archivo',()=>eq(archivo.full,3));
test('D01 archivo regular',()=>assert(fs.lstatSync(file).isFile()));
test('D02 enlace único',()=>eq(fs.statSync(file).nlink,1));
test('D03 contenido persistido',()=>eq(JSON.parse(fs.readFileSync(file)),datos));
test('D04 sobrescritura rechazada',()=>assert.rejects(local.guardarManifiesto({otro:true}),{code:'EEXIST'}));
test('D05 original conservado',()=>eq(JSON.parse(fs.readFileSync(file)),datos));
test('D06 sin residuos',()=>eq(fs.readdirSync(dir),['entorno.json']));
const roto = cargar({'node:child_process':{execFileSync(){throw Error('CONTROLADO');}}});
test('E01 fallo de ACL de archivo',async()=>{
    fs.unlinkSync(file);
    await assert.rejects(roto.guardarManifiesto(datos),/PROTECCION_ACL/);
    assert(!fs.existsSync(file));fs.rmdirSync(dir);
});
test('E02 fallo de ACL de directorio',async()=>{
    await assert.rejects(roto.prepararDirectorioPrivado(),/PROTECCION_ACL/);
    assert(!fs.existsSync(dir));
});
for(const [i,cuenta,esquema,falla] of [[3,false,false],[4,true,false],[5,false,true],[6,true,true],[7,true,true,'USER'],[8,true,true,'DATABASE']]){
    test('E0'+i+' limpieza simulada',async()=>{
        const llamadas=[];
        const errores=await p.limpiarRecursos({query:async sql=>{
            const tipo=sql.split(' ')[1]; llamadas.push(tipo);
            if(tipo===falla)throw Error('CONTROLADO');
            return [[]];
        }},db,user,esquema,cuenta);
        eq(llamadas,[...(cuenta?['USER']:[]),...(esquema?['DATABASE']:[])]);
        eq(errores.length,falla?1:0);
    });
}
test('F01 diagnóstico',()=>eq(r.obtenerModo(['--dry-run']).efectivo,false));
test('F02 sin opciones',()=>assert.throws(()=>r.obtenerModo([])));
test('F03 sin confirmación',()=>assert.throws(()=>r.obtenerModo(['--retirar'])));
test('F04 confirmación exacta',()=>eq(r.obtenerModo(['--retirar','--confirmar-esquema='+db]).esquemaConfirmado,db));
test('F05 origen prohibido',()=>assert.throws(()=>r.verificarNombreEsquema('plakoro')));
test('F06 sufijos distintos',()=>assert.throws(()=>r.verificarCorrespondencia(db,user.replace(/a$/,'b'))));
test('F07 cuenta ajena',()=>assert.throws(()=>r.verificarNombreCuenta('otro')));
test('F08 identificador inválido',()=>assert.throws(()=>r.identificador('a.b')));
test('F09 ámbito compatible',()=>{for(const m of [true,false])eq(r.ambitoPermisos(db,m),p.ambitoPermisos(db,m));});
test('F10 error saneado',()=>eq(r.codigoError(Error('detalle interno')),'ERROR_INTERNO'));
