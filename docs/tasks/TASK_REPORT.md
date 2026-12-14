# 020_03 · Resolución de hallazgos de combate · 14 de diciembre de 2026

**Etapa 20 técnicamente completada y pendiente de publicación, auditoría externa definitiva y aprobación formal del propietario.**

## Base y dictamen

Rama main inicialmente limpia y sincronizada con origin/main en 7fe8152197ebd55c26b6422d1b08e83479a5dca3. El dictamen externo sobre 020_02 fue favorable condicionado. El propietario resolvió las dos cuestiones funcionales. Se comprobó su correspondencia con código, esquema y catálogo. Se mantuvieron D20-01 a D20-10 y se incorporó [D20-11](../DECISIONS.md). No se añadió ninguna mecánica, ataque ni estado. Sin hallazgos críticos o altos pendientes en el alcance auditado.

| Hallazgo | Resolución | Evidencia |
|---|---|---|
| AUD-20-01 | Aprobada la independencia de CONFUNDIDO. ESPECIAL puede coexistir con cualquiera de los cuatro PRINCIPAL y con ambos APLICADO. | Pruebas con órdenes de inserción opuestos, conservación de instancias y recuperación de cuatro estados en dos sesiones Chrome |
| AUD-20-02 | Ratificada una sola aplicación de parálisis o quemado durante el turno propio afectado. Expiran al comenzar el siguiente turno propio. | Omisión sin dados, 20 PS al cierre, persistencia durante turno rival, expiración tras reinicio y victoria inmediata por quemado letal |

La [matriz de coexistencia](../GAME_RULES.md#d20-11--coexistencia-de-estados) y la [matriz de ataques](../MATRIZ_ATAQUES_20.md) distinguen reglas de categoría y excepciones. Solo puede haber un principal. La confusión no se duplica. Descanso sustituye expresamente el principal, quita confusión y conserva aplicados. Aqua Aro reinicia su duración al usarlo y Drenadoras conserva la anterior. La prioridad sigue siendo principal, Drenadoras y Aqua Aro, con corte al primer cero.

## Implementación y revisión

- server/services/StatusService.js concentra los siete códigos en un registro inmutable. Valida claves propias exactas y resuelve la exclusividad. No presupone incompatibilidad entre especiales distintos. Las tablas no almacenan una segunda clasificación.
- server/services/AttackRules.js consulta el registro en la validación, aplicación, cierre y expiración. Antes, el auxiliar de aplicación admitía identificadores desconocidos y una bandera genérica de sustitución. Se corrigieron ambos límites internos. Solo los manejadores validados de Aqua Aro y Descanso pueden sustituir. El intento directo con parálisis o sueño se rechaza antes del azar. El cierre no repite el efecto de un principal que ya tiene su expiración programada.
- server/services/CombatStore.js deriva categoria a partir del código persistido. server/public/app.js y style.css muestran todas las entradas con texto, color, origen temporal, contador o turno de expiración disponible. Contrato aditivo en lecturas y Socket.IO, sin nuevos campos de entrada.
- server/tests/Rules20.test.js, tests/integration/combat20.js y browser19.js amplían dominio, persistencia y navegador. Solo se escribieron escenarios sintéticos en QA. No se añadieron controles de prueba a producción.
- Actualizados AGENTS.md y docs/GAME_RULES.md, ARCHITECTURE.md, DATABASE.md, API.md, DECISIONS.md, PROJECT_STATUS.md, PLAN_ETAPA_20.md, MATRIZ_ATAQUES_20.md, tasks/CURRENT_TASK.md y TASK_REPORT.md. Creado tasks/history/020_03.md. Sin archivos eliminados ni dependencias nuevas.

La revisión complementaria de 020_02 abarcó selección de dados, coste, Pokédado, validación del catálogo, daño, cierre, reloj, presencia y eliminación. Se mantienen el bloqueo de sala, el control de versión y la confirmación transaccional antes de publicar. La fase del turno y sus plazos siguen en MySQL. El salto de dos turnos globales representa el siguiente propio en la alternancia estricta. Se comprueba la expiración del titular entrante. La configuración rival sigue filtrada y no se aceptan resultados del cliente.

## Evidencia de esta intervención

Desde server, con el entorno privado local de QA y Chrome. Se ejecutaron en secuencia las suites que comparten esquema. No se suman casos compartidos ni resultados históricos.

| Comprobación | Resultado |
|---|---|
| npm test | 599 aprobadas, 0 fallidas, 0 omitidas. Rules20 incluye 33, con 11 nuevas y los 17 ataques |
| npm run test:20 | Código 0. Combate, seguridad HTTP y Socket.IO, navegador e integridad |
| npm run test:19 | Código 0 tras corregir el lote de prueba. C19-01 a 36, cascadas, presencia, seguridad, navegador e integridad |
| Etapa 18 | registro.mysql.js 29 casos, integralDados.mysql.js 36 y auditoriaDados.mysql.js 42. Los tres terminaron con código 0 |
| npm audit | 0 vulnerabilidades informadas |
| Sintaxis y formato | node --check de JavaScript cambiado, Prettier sobre los JS y CSS afectados y git diff --check sin errores |

Para reproducir las comprobaciones de 18, usar el entorno administrativo privado solo en el proceso de prueba con DOTENV_CONFIG_PATH y node -r dotenv/config. Ejecutar registro e integralDados desde tests/integration con --mysql-aislado y auditoriaDados con --solo-lectura. Los dos primeros crean y retiran sus esquemas de prueba.

**Dominio.** Se probaron los siete códigos y el rechazo de valores desconocidos, los doce pares ordenados de principales distintos y las cuatro reaplicaciones. Se comprobó que rechazar un principal no modifica origen, vigencia ni estados independientes. Se verificaron falta de energía, monedas, omisión sin azar, expiración de aplicados sin quitar veneno ni confusión, renovación individual, Descanso con varias categorías, retroceso y cancelación de efectos posteriores al daño letal.

**MySQL aislado.** Dos escenarios reversibles combinaron parálisis o quemado con confusión y ambos aplicados. Una segunda alta principal fue rechazada por la restricción única. La parálisis omitió el turno 2 sin ataque, permaneció en el 3 y desapareció al inicio del 4. Los aplicados pasaron de tres a dos cierres y después a uno al vencer el turno. El quemado sobre 20 PS produjo victoria sin turno adicional, drenaje, curación ni reservas. Se comprobó la reversión de ambos escenarios. La regresión cubrió ocho declaraciones y seis tiradas concurrentes, interrupción durante escritura, vencimiento, rendición, estabilidad de snapshots y aislamiento de revanchas. Se repitió combat20 con la comparación adicional de los dos perfiles equipados, ocho asociaciones de ataques y 24 de chips antes de iniciar y después de cerrar la sala.

**Chrome.** Dos sesiones independientes mostraron simultáneamente QUEMADO, CONFUNDIDO, DRENADORAS y ACUAARO, introducidos en una partida nueva de QA porque el catálogo no origina todas las combinaciones. Se verificaron reloj visible, desconexión, reconexión, declaración recuperada, origen y contadores, reinicio posterior a la tirada, coincidencia de resultados y retirada exclusiva de quemado al empezar el tercer turno. En otra partida se usó Giro Fuego con el catálogo real hasta victoria por daño, se consultó el historial y se inició revancha. No se atribuyen a Chrome todas las combinaciones de dominio.

**Incidencias.** En la primera ejecución de navegador el lote sintético tenía un nivel adicional de anidación. MySQL devolvió 1136 antes del alta. Se retiró la sala de prueba con BattleService.removeRoom, se corrigió la lista de filas y se repitieron las suites. SALAS INTERNO y EMISION_FALLIDA corresponden a errores inducidos de la regresión. Las comparaciones de cascada directa pertenecen exclusivamente al ensayo reversible de QA de la etapa 19. El camino funcional sigue usando BattleService.

## Integridad, permisos y límites

- QA comprobó las 54 claves foráneas sin huérfanos. Al finalizar no quedaron salas, participantes, partidas, jugadores de partida, reservas, turnos, ataques, tiradas, estados, efectos temporales ni eventos. El entorno reutilizable conserva sus cuentas y perfiles de ensayo según el protocolo de 19.
- Principal en solo lectura. node scripts/verificar19.js confirmó identidad local, ausencia de roles activos, 29 entradas de permisos y 108 asociaciones de chips. Las huellas coinciden con 020_02 para las 29 tablas y 322 filas. Datos 494d8ac671ca2bf8abc794c098ee188ccd1c2ba2c31e04512093857d4ca718e4. Estructura b0f11d931ce39b9aa0c4c3983a1cda999ae39f2238c1b16dcbd736e20a04ca83. No se ejecutaron migraciones, DML, restauraciones ni cambios de permisos en principal.
- La clasificación es ampliable en dominio. Cualquier código nuevo requerirá revisar el enum persistente y las restricciones antes de habilitarlo. No se añadieron emisores artificiales de estados. Se conserva la incertidumbre temporal entre el último instante persistido y una caída abrupta, ya documentada en 020_02.

## Archivo y entrega

El informe 020_02 coincidió antes de sustituirlo con history/020_02.md mediante SHA-256 0811ED93CD1B51D712D163652BDF1F21802FF35C7DE8F6479C3F47848A6A30CD. Informe actual preservado en history/020_03.md con igualdad SHA-256 comprobada. Sin cambios en históricos anteriores. Revisado el diff completo contra 7fe8152 y el archivo nuevo. Árbol local en main con cambios pendientes de registro por el propietario. Sin commit, push ni cambio de rama. [Plan de 24 subetapas](../PLAN_ETAPA_20.md) preparado para auditoría externa definitiva. No se declara el cierre formal ni se inicia 21.

**Summary**

Formalizar los estados de combate D20-11 y cerrar AUD-20-01 y AUD-20-02

**Description**

Centralizar categorías y exclusividad, mostrar estados compatibles y verificar su duración, recuperación y daño letal. Ampliar pruebas de dominio, MySQL y Chrome y completar la regresión sin modificar la base principal. Preparar la etapa 20 para auditoría externa definitiva.
