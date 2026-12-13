'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validarSnapshotV1}=require('../utils/SnapshotV1');
const {recuperar,resolver,plazos}=require('../utils/TiempoPartida');
const snap=require('./integration/snapshotSintetico');
const origin={id_usuario:1,id_perfil:2,id_pj:3};
test('IN19 límites por cursor',()=>{
    const {historial,eventos}=require('../utils/CursorPartida');
    assert.equal(historial(1,2)[1].at(-1),20);
    assert.equal(historial(1,2,9,51)[1].at(-1),50);
    assert.equal(eventos(1)[1].at(-1),100);
    assert.equal(eventos(1,null,201)[1].at(-1),200);
    assert.throws(()=>eventos(1,null,-1));
});
test('VS19 V1 independiente del perfil y PS sin techo de 120',()=>{
    const s=JSON.parse(snap(1,2,3,180));
    s.ataques[0].efectos=[{tipo:'DANIO_ADICIONAL',orientaciones:['DE_PIE'],
        configuracion:{objetivo:'RIVAL',cantidad:10}}];
    assert(validarSnapshotV1(s,origin));
    delete s.ataques[0].efectos[0].orientaciones;
    assert.throws(()=>validarSnapshotV1(s,origin),/SNAPSHOT/);
});
for(const [i,mutate] of [
    s=>s.id_perfil++,s=>s.version++,s=>s.ps_maximos_base=0,s=>s.mote=1,s=>s.captura='fecha',
    s=>s.ataques.pop(),s=>s.ataques.reverse(),s=>s.ataques[0].id_ataque=2,
    s=>s.ataques[1].costes.A=-1,s=>s.ataques[3].efectos=null,s=>s.enekoro.pop(),
    s=>s.enekoro[0].caras.pop(),s=>s.enekoro[0].caras[2].id_chip=5,
    s=>s.enekoro[1].caras[4].energias.pop(),s=>s.enekoro[0].caras[0].energias=['NORMAL'],
    s=>s.enekoro[1].caras[1].energias=['B']
].entries())test('VS19 rechazo '+i,()=>{
    const s=JSON.parse(snap(1,2,3));
    mutate(s);assert.throws(()=>validarSnapshotV1(s,origin),/SNAPSHOT/);
});
test('PE19 vencimientos simultáneos, desordenados, anteriores y obsoletos',()=>{
    const host={id:1,host:true,desde:0,consumo:20000};
    const guest={id:2,desde:0,consumo:0};
    const outcome=(r,v=1)=>resolver([r,host],80000,1,v);
    assert.equal(outcome(guest),'CANCELAR_Y_ELIMINAR');
    assert.equal(outcome({...guest,consumo:20000}),'CANCELAR_Y_ELIMINAR');
    assert.equal(outcome({...guest,reconexion:40000}),'CANCELAR_Y_ELIMINAR');
    assert.deepEqual(outcome({...guest,reconexion:39999}),{ganador:2,eliminar:true});
    assert.deepEqual(resolver([{...host,desde:null},guest],60000,2,2),{ganador:1,eliminar:false});
    assert.equal(outcome(guest,2),'OBSOLETO');
    assert.equal(resolver([guest,host],39999,1,1),null);
});
test('PE19 sin cobro de intervalo incierto ni extensión al reiniciar',()=>{
    assert.deepEqual(plazos,{lobby:120000,partida:60000,recuperacion:60000,heartbeat:10000});
    const s={inicio:10000,consumo:3000,heartbeat:15000,transicion:21000};
    const r=recuperar(s,120000);
    assert.deepEqual(r,{consumo:14000,limite:180000});
    assert.deepEqual(recuperar({...s,consumo:r.consumo,limiteAnterior:r.limite},170000),r);
});
test('PM19 rechazo local de destino desconocido o principal sin llave',async()=>{
    const {open,migrate}=require('../scripts/migrar1912');
    await assert.rejects(open('otro'));
    await assert.rejects(migrate({},'plakoro',{production:true}));
});
