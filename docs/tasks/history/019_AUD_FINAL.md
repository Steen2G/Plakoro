# AUD-19 · Auditoría técnica final de la etapa 19

13 de diciembre de 2026. Main limpia al inicio. HEAD, origin/main y git ls-remote origin refs/heads/main coincidieron con 3954511d2c1d13ed7d8f6baddf4ba7f5edbb6bc6. Alcance limitado a los cuatro hallazgos, servicios relacionados y regresión local. Sin cambios de mecánicas ni de esquema.

El informe anterior ya estaba archivado en docs/tasks/history/019_24.md. Antes de reemplazarlo se comprobaron ambas copias con SHA-256 0653B5224EE674CB97B730C7939BEA6F5A9A53E4FEE6EF66B71223EDAB17B958.

## AUD-19-01 · Confirmado y corregido

Las 18 participaciones antiguas corresponden a la intervención anterior. Se investigó el patrón sobre datos sintéticos nuevos. MySQL 26.7.0 con foreign_key_checks activo y 54 FK efectivas, 33 CASCADE, 18 RESTRICT y 3 SET NULL. Se comprobó la denegación 1451 al intentar borrar un perfil referenciado. Queda descartada la ausencia de la FK de participante como explicación. No se identificó la causa interna del motor.

Se usó una sala con tres partidas, seis jugadores de partida, dos reservas, seis turnos, seis ataques, doce tiradas, tres estados, seis efectos, trece eventos y dos miembros. Se compararon las operaciones sobre la misma sala revirtiendo cada variante.

| Operación | Restos en la transacción |
|---|---|
| DELETE directo de sala | 4 jugadores, 4 turnos, 5 ataques y 10 tiradas |
| DELETE del conjunto de partidas y luego sala | 3 ataques y 6 tiradas |
| Una partida por clave y luego sala, implementación publicada | 3 ataques y 6 tiradas |
| Ataques por clave antes de cada partida y verificación de dependencias | Ninguno |

BattleService.removeRoom comprueba tiradas antes de perder las claves de ataque, verifica todas las ramas por partida y comprueba las membresías. Una excepción inducida tras el borrado completo recuperó los conteos originales. El abandono real del host en QA confirmó la victoria del invitado, el borrado íntegro y la conservación de los perfiles. Los objetos de combate son solo fixtures SQL. Se retiraron por el servicio corregido las salas sintéticas de reproducciones interrumpidas.

## AUD-19-02 · Carreras confirmadas y corregidas

Antes del ajuste, demorar la obtención de una conexión tras descubrir la sala permitió a sweep revertir una desconexión de lobby confirmada. También resolvió una derrota al conseguir el bloqueo después del plazo pese a una reconexión efectiva un milisegundo antes. En partida, el control de versión existente sí rechazó un barrido obsoleto después de una transición ya persistida.

Live congela usuarios e instante al observar la presencia. Presence revisa versiones y participantes bajo bloqueo. Coordinar.timeline intercala barreras entre lotes concurrentes de solicitudes de sala y las observaciones de sockets. Espera también las emisiones, incluso después de fallos. La interfaz vuelve a consultar actual al recibir estado y descarta respuestas HTTP superadas. En el servidor local una operación lenta puede retrasar la conciliación de otras salas. No se midió escalado distribuido.

Se verificó con barreras que una vista retenida y una salida HTTP no se invierten. Tras salir, los dos canales entregaron null y se rechazó la lectura de la partida. No se demostró una filtración anterior de información privada. Las pruebas de regresión verificaron identidad, suspensión y expiración de JWT, pertenencia, control de host, varias pestañas, reingreso, historial, privacidad de Enekoro, inicio duplicado y rollback. RoomService y el guardado estratégico mediante ProfileGuard conservaron sus contratos sin cambios directos.

## AUD-19-03 · Confirmado y corregido

ms.find elegía por posición cuando ya habían vencido ambos plazos. Se ordenan los vencimientos efectivos y se detiene el proceso al cerrar el host. Si ambos vencen a la vez, el cierre absorbe la salida del invitado. Si solo vence el invitado se procesa en la misma transacción la reconexión o desconexión del host. Se verificaron los dos vencidos con el invitado primero, empate, regreso anterior al límite y host sin conexión al reiniciar. El retorno al lobby de un jugador ausente usa el mismo reloj para inicio y vencimiento. Se corrigió la mezcla de UTC de MySQL y el instante inyectado que reprodujo la restricción 3819 en QA.

## AUD-19-04 · Confirmado y corregido

Con el código publicado pasó el punto anterior al límite. El instante exacto y los posteriores podían renovar los 60 segundos especiales. Se conserva el límite original durante la misma interrupción, incluso como marca vencida mientras falte alguien. Se oculta la marca vencida en la vista. La siguiente interrupción puede recibir un nuevo periodo cuando ambos hayan vuelto a OPERATIVA. El gasto se acredita hasta la última transición o heartbeat confirmado. No se presume que el intervalo entre heartbeats limite la incertidumbre.

Se verificaron los desplazamientos −1, 0, +1 y +14000 ms. En MySQL se conservaron 5000 ms iniciales de gasto, que pasaron a 19000 tras 14000 ms acreditados fuera de la ventana, sin mover el vencimiento individual. Al reiniciar en el límite personal con el host conectado se confirmó TIEMPO_AGOTADO, se liberaron las reservas y se recuperó al host en lobby sin socket. Al vencer su plazo se eliminó la sala. También se ejecutó el reinicio real del backend en Chrome.

## Verificación y seguridad

- Local desde server. npm test aprobó 561 pruebas, incluidas nueve nuevas. Antes de la corrección fallaron seis de los siete casos temporales iniciales. npm audit informó cero vulnerabilidades. git diff --check sin errores.
- MySQL aislado. npm run test:19 terminó con código 0. Incluye qa19, matrix19, cascadas19, presencia19, security19, browser19 e integridad19. Pasaron C19-01 a 36, incluida la emisión fallida tras COMMIT en security19. SALAS INTERNO y EMISION_FALLIDA corresponden a fallos inducidos. La revisión de las 54 FK no encontró huérfanos. Cero salas, reservas y partidas activas en QA al terminar. Los scripts requieren el entorno privado Windows ya preparado y Chrome. Las escrituras de prueba, incluidas las administrativas, se limitaron a QA.
- Privilegios locales. Bajo la autorización vigente se añadieron a las cuentas de servicio y QA, cada una en su propio esquema, SELECT solo de los identificadores necesarios en cinco tablas y DELETE sobre partida_ataque. Sin acceso de escritura directo a capturas, DDL ni privilegios globales nuevos. La operación se incorporó al aprovisionamiento. verificar19.js confirmó 29 entradas de SHOW GRANTS del servicio, sin roles activos. La cuenta QA no pudo leer usuarios de la principal ni modificar capturas.
- Principal. Sin DML de prueba, cambios de tablas, migraciones ni borrados. migrar1912.js --verificar-plakoro con identidad administrativa separada confirmó 29 tablas, 16 pasos, 54 FK íntegras, 108 asociaciones y la huella de las 305 filas originales df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd. Las 322 filas totales conservan la huella publicada 494d8ac671ca2bf8abc794c098ee188ccd1c2ba2c31e04512093857d4ca718e4.

## Archivos y dictamen

Modificados en server los servicios BattleService, Live y Presence, utils/Coordinar, routes/salas, public/app, scripts/entorno19 y verificar19, package.json y tests/integration/security19. Nuevos scripts/permisosCierre19.js, tests/Auditoria19.test.js y tests/integration/cascadas19.js y presencia19.js. Actualizados arquitectura, base, plan, estado, tarea e informe. Sin eliminar archivos ni modificar reglas. Se conserva el informe en docs/tasks/history/019_AUD_FINAL.md.

Auditoría técnica local favorable para AUD-19-01 a 04. Permanece la limitación de cascadas directas fuera del servicio. El árbol de trabajo conserva los cambios en main sin commit, push ni cambio de rama. Siguiente actividad prevista, publicación de los ajustes por el propietario y revisión externa para cierre formal de 19.24.7. Etapa 20 sin iniciar.

## GitHub Desktop

**Summary**

Corregir cascadas de revanchas, presencia concurrente y plazos de recuperación de la etapa 19

**Description**

Eliminar y verificar las dependencias de cada partida bajo bloqueo. Ordenar los barridos y las vistas frente a solicitudes de sala, resolver vencimientos cronológicamente y conservar los presupuestos en reinicios sucesivos. Incorporar regresiones de MySQL y Socket.IO y registrar la auditoría AUD-19-01 a 04.
