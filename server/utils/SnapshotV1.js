'use strict';

// Contrato interno. No enviar el objeto completo al adversario.
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const positive = x => Number.isSafeInteger(x) && x>0;
const name = x => typeof x==='string' && x.trim().length>0;
const list = (x,n) => Array.isArray(x) && x.length===n && Object.keys(x).length===n;
function check(ok) {
    if(!ok) throw new Error('SNAPSHOT_V1_INVALIDO');
}
function validarSnapshotV1(s, origen) {
    check(object(s) && s.version===1 && object(origen));
    check(name(s.captura) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s.captura) &&
        Number.isFinite(Date.parse(s.captura)) && new Date(s.captura).toISOString()===s.captura);
    for(const k of ['id_usuario','id_perfil','id_pj']) check(positive(s[k]) && s[k]===origen[k]);
    check(name(s.personaje) && name(s.elemento) && name(s.debilidad) && positive(s.ps_maximos_base));
    check(s.mote===null || (name(s.mote) && [...s.mote].length<=60));
    check(list(s.ataques,4) && list(s.enekoro,3));
    const ids=new Set(), chips=new Set(), complementos=new Set();
    for(const [i,a] of s.ataques.entries()) {
        check(object(a) && a.posicion===i+1 && positive(a.id_ataque) && !ids.has(a.id_ataque));
        ids.add(a.id_ataque);
        check(name(a.nombre) && name(a.elemento) && ['DANIO','EFECTO'].includes(a.tipo));
        check(Number.isSafeInteger(a.dano_base) && a.dano_base>=0 && object(a.costes));
        check(Object.entries(a.costes).every(([k,n])=>name(k) && positive(n)));
        check(Array.isArray(a.condiciones) && a.condiciones.every(x=>object(x)||name(x)));
        check(Array.isArray(a.efectos) && a.efectos.every(e=>object(e)&&name(e.tipo)&&object(e.configuracion)
            && Array.isArray(e.orientaciones) && e.orientaciones.every(name)));
        check(a.tipo!=='EFECTO' || a.efectos.length>0);
    }
    for(const [i,d] of s.enekoro.entries()) {
        check(object(d) && d.numero===i+1 && list(d.caras,6));
        for(const [j,f] of d.caras.entries()) {
            check(object(f) && f.numero===j+1 && list(f.energias,j<4?1:2));
            check(f.energias.every(x=>name(x)&&x.trim().toUpperCase()!=='NORMAL'));
            if(j===0) check(f.energias[0]===s.elemento);
            if(j===1) {
                const codigo=f.energias[0];
                check(codigo!==s.elemento && !complementos.has(codigo));
                complementos.add(codigo);
            }
            if(j<2) check(f.id_chip===null);
            else {
                check(positive(f.id_chip) && !chips.has(f.id_chip));
                if(j%2) check(d.caras[j-1].id_chip<f.id_chip);
                chips.add(f.id_chip);
            }
        }
    }
    return true;
}
module.exports={validarSnapshotV1};
