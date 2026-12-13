'use strict';
const assert = require('node:assert/strict');
const { abrir } = require('./servidorPostman');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
let paso = 'INICIO';
async function main() {
    const {pool,usuarios} = await abrir();
    const sql = async s => (await pool.query(s))[0];
    const caso = async (id, fn) => {
        paso = id;
        await fn();
        console.log(id,'OK');
    };
    try {
        for (const [id,tabla] of [['B09','plakoro.usuarios'],['B10','mysql.user']]) {
            await caso(id, () => assert.rejects(sql('SELECT 1 FROM ' + tabla + ' LIMIT 1'),
                e => ['ER_TABLEACCESS_DENIED_ERROR','ER_DBACCESS_DENIED_ERROR'].includes(e.code)));
        }
        const [meta] = await sql('SELECT DATABASE() db, CURRENT_USER() cuenta, @@GLOBAL.partial_revokes pr');
        await caso('G01',()=>assert(/^test_postman_[a-f0-9]{24}$/.test(meta.db)));
        await caso('G02',()=>assert(meta.cuenta === 'pm_' + meta.db.slice(13) + '@localhost'));
        await caso('G03',async()=>{
            const actuales = (await sql('SHOW GRANTS FOR CURRENT_USER')).map(x=>Object.values(x)[0]);
            const ambito = meta.pr ? meta.db : meta.db.split('_').join('\\_');
            const destino = ' TO `' + meta.cuenta.replace('@','`@`') + '`';
            assert(actuales.length === 2 && actuales.includes('GRANT USAGE ON *.*' + destino) &&
                actuales.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON `' + ambito + '`.*' + destino));
        });
        await caso('G04',async()=>assert((await sql('SHOW TABLES')).length === 26));
        for(const [id,tabla,n] of [['G05','usuarios',4],['G06','perfil_personaje',12],['G07','perfil_chip',144]]) {
            await caso(id,async()=>assert((await sql('SELECT COUNT(*) n FROM '+tabla))[0].n===n));
        }
        await caso('G08',async()=>{
            const dice = require('../../services/DiceService');
            let total = 0;
            for(const p of await sql('SELECT id_perfil,id_usuario FROM perfil_personaje')){
                const d = await dice.obtenerDadosPerfil(p.id_usuario,p.id_perfil);
                assert(d.configuracion_completa && d.total_equipados===12);
                total += d.dados.filter(x=>x.completo && x.caras.length===6).length;
            }
            assert(total===36);
        });
        const estados = await sql('SELECT j.id_usuario,p.estado FROM partida_jugador j JOIN partidas p USING(id_partida)');
        for (const [id,letra,estado] of [['G09','c','PREPARACION'],['G10','d','EN_CURSO']]) {
            await caso(id,()=>assert(estados.length===2 && estados.some(x=>x.estado===estado &&
                x.id_usuario===usuarios.find(u=>u.letra===letra).id_usuario)));
        }
        await caso('G11',()=>{
            const script = `
            $ErrorActionPreference='Stop'
            $ids=@([Security.Principal.WindowsIdentity]::GetCurrent().User.Value,'S-1-5-18','S-1-5-32-544')
            foreach($p in $env:DIR,(Join-Path $env:DIR 'entorno.json')){
                $a=Get-Acl -LiteralPath $p
                if($a.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin $ids){throw 'OWNER'}
                $dir=Test-Path -LiteralPath $p -PathType Container
                if($dir -ne $a.AreAccessRulesProtected){throw 'PROTECTION'}
                $rules=@($a.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))
                if($rules.Count -ne 3){throw 'COUNT'}
                foreach($id in $ids){
                    $ok=@($rules | Where-Object { $_.IdentityReference.Value -eq $id -and
                        $_.IsInherited -ne $dir -and $_.AccessControlType -eq 'Allow' -and
                        $_.FileSystemRights -eq 'FullControl' -and $_.PropagationFlags -eq 'None' })
                    if($ok.Count -ne 1){throw 'ACL'}
                }
            }`;
            execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{
                env:{SystemRoot:process.env.SystemRoot,DIR:path.join(__dirname,'.postman-local')},
                stdio:'ignore',windowsHide:true});
        });
        await caso('G12',async()=>{
            assert((await sql('SELECT COUNT(*) n FROM personaje_chip_predeterminado'))[0].n===36);
            assert((await sql('SELECT COUNT(*) n FROM perfil_chip c JOIN perfil_personaje p USING(id_perfil) ' +
                'JOIN personaje_chip_predeterminado t ON t.id_pj=p.id_pj AND t.numero_dado=c.numero_dado ' +
                'AND t.id_chip=c.id_chip'))[0].n===144);
        });
    } finally { await pool.end(); }
}
main().catch(()=>{console.error('FALLO',paso);process.exitCode=1;});
