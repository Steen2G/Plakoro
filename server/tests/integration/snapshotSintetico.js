'use strict';
const {validarSnapshotV1}=require('../../utils/SnapshotV1');
module.exports=function snapshot(id_usuario,id_perfil,id_pj=1,ps_maximos_base=10) {
    const s={version:1,captura:'2026-12-13T00:00:00.000Z',id_usuario,id_perfil,id_pj,
        personaje:'Prueba',mote:null,elemento:'A',debilidad:'B',ps_maximos_base,
        ataques:Array.from({length:4},(_,i)=>({posicion:i+1,id_ataque:i+1,nombre:'Accion '+i,
            elemento:'A',tipo:'DANIO',costes:{A:1},dano_base:1,condiciones:[],efectos:[]})),
        enekoro:Array.from({length:3},(_,i)=>({numero:i+1,caras:Array.from({length:6},(_,j)=>({
            numero:j+1,energias:j<4?[j===1?'BCD'[i]:'A']:['A','B'],id_chip:j<2?null:i*4+j-1
        }))}))};
    validarSnapshotV1(s,{id_usuario,id_perfil,id_pj});
    return JSON.stringify(s);
};
