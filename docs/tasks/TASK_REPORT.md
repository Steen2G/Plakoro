# 021_02 · Resolución de auditoría y validación final de etapa 21

14 de diciembre de 2026. Node 24.20.0, npm 11.19.0, MySQL 26.7.0. Inicio en main con árbol limpio y HEAD igual a origin/main, ba4bffcfba108f7feec0e0de4bb67f6d3bbe99d5. Implementación previa b02fe03434b9242b8214af7f3c189c6b34e0fae6. D21-01 a 04 permiten la intervención técnica continua y gráficos provisionales. Principal solo de lectura. Se mantienen el diagnóstico, D20-01 a 11 y las resoluciones de auditoría del motor.

## Resultados y trazabilidad

El análisis completo de reproducción, impacto, evidencia, limitaciones y matriz consta en docs/AUDITORIA_ETAPA_21.md. El seguimiento incremental se conserva en docs/tasks/CURRENT_TASK.md.

| Hallazgo | Resolución y comprobación |
|---|---|
| AUD-21-01 | Referencia HTTP de milisegundos y punto medio de RTT. Pruebas de desfase, demora, respuestas obsoletas, pausa y vencimiento |
| AUD-21-02 | Antes quedaban cero temporizadores al desconectar durante fetch. Cancelación y reintento único independiente. Pausa visible por HTTP con controles inactivos y reanudación sin repetir declaración |
| AUD-21-03 | Cursor incremental de microsegundos e ID decimal. Tres páginas de 204 filas en total y una lectura posterior para recuperar la fila 205. Retry, repetición y cancelación probados |
| AUD-21-04 | Riesgo residual documentado. JWT por pestaña, limpieza de sesión y transporte. Pruebas de texto hostil, autorización, 401, 403 y cierre sin filtración observada |
| AUD-21-05 | Se elimina la simulación de ataques fallidos. Monedas, dados, fichas, PS, estados, turno y resultado coordinados con vistas y eventos confirmados. Movimiento reducido y reconstrucción sin reanimar monedas antiguas |
| AUD-21-06 | Actor y turno opcionales, selección válida preservada, cartas consultables y dados con turno de origen |
| AUD-21-07 | Lecturas de historial por generación, navegación y foco, destrucción al dejar la página |
| AUD-21-08 | Primer intento ampliado interrumpido por SERVIDOR_ACTIVO y segundo cierre de conexión ya destruida. Se espera el cierre de Socket.IO y la liberación del bloqueo MySQL en la conexión propietaria. IS_FREE_LOCK verificado antes del reinicio |

## Archivos

- En server/public/juego se actualizaron net.mjs, model.mjs, battle.mjs, arena.mjs, app.mjs, arena.css e index.html. Se creó events.mjs. Se revisaron ui.mjs y profiles.mjs sin necesidad de cambios.
- server/routes/salas.js añade X-Plakoro-Time solo al GET actual correcto. server/services/Live.js y Presence.js coordinan el apagado. Sin alteración de respuestas JSON, comandos, eventos o duración de turnos. Se conservaron la escucha local, CSP, privacidad, endpoints y credenciales.
- Se creó server/tests/Auditoria21.test.js y se amplió server/tests/integration/browser21.js. Se revisaron Cliente21.test.js, matrix19.js, server.js, package.json y package-lock.json. Sin dependencias nuevas ni cambios del diagnóstico, motor, reglas o SQL.
- Se creó docs/AUDITORIA_ETAPA_21.md. Se actualizaron API.md, ARCHITECTURE.md, PLAN_ETAPA_21.md, PROJECT_STATUS.md y las capturas arena21.png, compacta21.png y perfil21.png en docs. Seguimiento en docs/tasks/CURRENT_TASK.md, TASK_REPORT.md e histórico nuevo history/021_02.md. Sin archivos eliminados. AGENTS.md, DECISIONS.md y DATABASE.md siguen aplicables sin nuevas decisiones funcionales o cambios de esquema.

## Pruebas ejecutadas en 021_02

| Comprobación | Resultado |
|---|---|
| npm test inicial | 617 aprobadas, 0 fallidas, 0 omitidas |
| npm test final | 630 aprobadas, 0 fallidas, 0 omitidas. Incluye las 617 previas y 13 de Auditoria21 |
| registro.mysql.js --mysql-aislado | 29 casos hasta C04, salida 0, esquema retirado |
| integralDados.mysql.js --mysql-aislado | 36 casos hasta R06, salida 0, esquema retirado |
| auditoriaDados.mysql.js --solo-lectura | 42 casos hasta V42, salida 0 |
| npm run test:19 | Salida 0. Concurrencia, cascadas, desconexión, vencimientos, reinicios, seguridad, diagnóstico y 54 FK |
| npm run test:20 | Salida 0. Combate, estados, expiración, daño letal, HTTP y Socket.IO, diagnóstico y 54 FK |
| npm run test:21 | Salida 0. Dos contextos, servidor real de QA, reinicio en el mismo puerto, historial multipágina, revancha e integridad |
| npm audit y npm ls --depth=0 | 0 vulnerabilidades informadas y árbol instalado válido |
| Sintaxis y formato | node --check, Prettier con comillas simples y ancho 100, git diff --check sin errores |

Los scripts de integración comparten casos y no se suman a las unitarias. Los mensajes ERROR_INTERNO, SALAS INTERNO y EMISION_FALLIDA de inyección de fallos se contrastaron con el resultado de las suites. Se observó una interrupción de transporte durante el reinicio deliberado. La muestra temporal final dio 48,4 ms de ida y vuelta y 666 ms entre cabeceras. El HTTP 409 al restablecer dados durante el combate es el rechazo esperado de ProfileGuard.

### Chrome y verificación visual

Se probaron registro, acceso, sesión restaurada, mote, validación de cuatro posiciones, guardado, restauración y edición de Enekoro, sala, selección privada, preparación e inicio por host. Un fixture interceptado en el navegador añadió una ficha bloqueada con marcado de imagen porque la instancia tenía tres personajes activos iniciales. Se verificó que el texto no se interpretó como HTML ni se habilitó la selección. Se confirmó una sola configuración de dados visible.

Con el primer turno de dos Enekoro y los siguientes de tres se comprobaron doble clic, tirada, PS, quemado, reloj y registro. Se desconectó el socket durante la lectura de actual, conservando el desplazamiento a 41 píxeles. Se recargó al rival y se reinició el servicio. Se descartó la respuesta de una tirada confirmada. Se gestionaron favoritos en partida. El historial mostró siete tiradas en siete turnos, cero PS para el perdedor y eventos sin duplicados tras añadir 105 filas OTRO en la partida sintética. Se verificaron victoria, derrota, destrucción del canvas, consulta del registro terminal, revancha sin estados previos, rendición, salida, cierre y eliminación de la sesión.

Se inspeccionaron las pantallas principales y el tablero en Chrome a 1440 × 900 y 1080 × 900, con comprobación adicional a 1280 × 720. Se probaron Tab, desplazamiento, foco y preferencia de movimiento reducido. Las imágenes versionadas usan cuentas sintéticas sin datos de acceso. No se atribuye al navegador cobertura de los siete estados ni de todas las combinaciones. La escena simulada y las pruebas de dominio complementan la partida real.

### MySQL y seguridad

Se verificaron instancia, host, DATABASE(), CURRENT_USER(), roles y concesiones antes de las escrituras. QA local plakoro_test19_dc24ea5799c2, cuenta pk_qa_dc24ea5799c2 limitada al esquema y USAGE global. La cuenta de aprovisionamiento se verificó sin base seleccionada y con permisos de creación y retirada para los ensayos temporales. Los scripts de 18 se ejecutaron con node -r dotenv/config y DOTENV_CONFIG_PATH privado. No se publicaron valores de configuración.

La sala residual 596 del primer intento se procesó únicamente en QA, bajo bloqueo ordinario, después de verificar ambos vencimientos y desconexiones. Presence.expire devolvió CANCELADA. Cero salas antes de la regresión compartida. Al finalizar, 54 FK verificadas en QA sin huérfanos, cero salas, reservas ni partidas activas. Las cuentas sintéticas permanecen bajo la política existente de QA. No se borraron datos ajenos.

Principal plakoro en transacción de solo lectura antes y después. Se concatenaron SHOW CREATE TABLE y las filas serializadas en JSON ordenadas por tabla con el método de 021_01. En ambas mediciones, 29 tablas, 322 registros, 54 claves foráneas, cero huérfanos, cero salas, reservas y partidas activas. SHA-256 93323cfe7486687da742cb5c05ee14cd13499b425b1def2d0d8e06806904a334. scripts/verificar19.js corroboró identidad, 29 concesiones y 108 asociaciones de chips. Sin DDL, DML, migraciones ni cambios de usuarios o privilegios en principal.

## Reproducción, límites y entrega

Desde server instalar con npm ci y ejecutar npm start únicamente con la configuración privada del entorno autorizado. No se requiere compilación. Arrancar el servidor registra presencia. Para pruebas usar solo el esquema aislado, sin otro proceso de presencia. Acceso local en http://127.0.0.1:3000/juego/ con el puerto configurado y diagnóstico en /. Con Chrome y QA provisionados ejecutar npm test y, en secuencia, npm run test:19, npm run test:20 y npm run test:21. CAPTURE21 activa las tres capturas documentales y VISUAL21 permite indicar un directorio privado para las comprobaciones visuales adicionales.

Limitaciones de V1. El reloj es una aproximación. sessionStorage es accesible a JavaScript del origen y cerrar sesión no revoca una copia externa. Los gráficos son provisionales y el registro en memoria crece con la partida. Se mantiene la deuda del plan 20. No se realizaron pruebas masivas, perfilado continuo de memoria, despliegue público, validación móvil definitiva ni auditoría externa.

Se preservaron los 24 históricos anteriores, contrastados con HEAD. Antes del reemplazo se comprobó que TASK_REPORT y history/021_01.md tenían el mismo SHA-256 D406C57D854B7DB1BFA12B070688FEC986158C1F9585CA016C821402693254C4. Se verificó la igualdad SHA-256 de este informe y su copia 021_02. Revisión final del diff, archivos nuevos, seguridad y contratos. main con cambios locales para revisión del propietario. Sin commit, push ni cambio de rama.

## Matriz de aceptación

| ID | Criterio | Evidencia y resultado | Archivo o prueba | Límite | Estado |
|---|---|---|---|---|---|
| 1 | Arranque documentado | Chrome abre /juego/ por HTTP local | ARCHITECTURE.md y browser21 | Requiere servicio configurado | Cumple |
| 2 | Phaser integrado | Un canvas por combate y cero tras salir | arena.mjs y browser21 | Geometría provisional | Cumple |
| 3 | Autenticación | Registro de dos cuentas, acceso, recarga y cierre | browser21 y Auditoria21 | JWT por pestaña | Cumple |
| 4 | Perfiles | Mote guardado, ficha bloqueada sin controles | profiles.mjs y browser21 | Bloqueo simulado en respuesta | Cumple |
| 5 | Ataques | Cuatro posiciones válidas, favoritos en combate | browser21 | Catálogo existente | Cumple |
| 6 | Enekoro | Tres dados, restauración, guardado y 409 en partida | browser21 e integralDados | Chips por instancia | Cumple |
| 7 | Salas y lobby | Ingreso privado y preparación de ambos antes de iniciar | matrix19 y browser21 | Solo 1 contra 1 | Cumple |
| 8 | Privacidad | Mote ausente en lobby, solo un juego de caras visible | security19 y browser21 | Vista por participante | Cumple |
| 9 | Escenario | Tablero, controles y registro simultáneos | arena21.png | Escritorio | Cumple |
| 10 | Partida completa | Siete turnos y derrota a cero PS | browser21 | Caras deterministas de QA | Cumple |
| 11 | Cartas y dados | Ocho cartas, dos y tres Enekoro, orientación confirmada | compacta21.png y browser21 | Última tirada publicada | Cumple |
| 12 | Animaciones | Sin ejecución visual ante fallo de energía o confusión | Auditoria21 y arena.mjs | Interrumpibles | Cumple |
| 13 | Siete estados | Siete insignias contrastadas con StatusService | Cliente21 y Rules20 | Tres sin ataques emisores | Cumple |
| 14 | Reloj | Referencia de milisegundos, pausa y vencimiento | Auditoria21 y combat20 | Estimación por RTT | Cumple |
| 15 | Registro | Más de cien eventos, cursor sin duplicados y desplazamiento conservado | events.mjs y browser21 | Temporal por sala | Cumple |
| 16 | Reconexión | Recarga, socket cortado, reinicio y respuesta perdida | browser21 y presencia19 | Una autoridad por esquema | Cumple |
| 17 | Finalización y revancha | Victoria, historial, nueva partida sin estados, rendición y salida | browser21 | Sin historial permanente | Cumple |
| 18 | Diagnóstico | Ciclo en / sin sustituir archivos | browser19 | Interfaz anterior | Cumple |
| 19 | Regresiones | Línea base conservada, suites 18 a 20 aprobadas | TASK_REPORT.md | Sin sumar cobertura repetida | Cumple |
| 20 | Casos nuevos | 13 unitarias nuevas y recorrido ampliado aprobados | Auditoria21 y browser21 | Chrome local | Cumple |
| 21 | Errores impeditivos | Sin fallos pendientes en comprobaciones obligatorias | Informe 021_02 | Alcance V1 | Cumple |
| 22 | Seguridad | Cero avisos npm, CSP, contenido dinámico literal y sesiones aisladas | security19 y browser21 | Riesgo de XSS residual | Cumple |
| 23 | Principal | Huella y conteos conservados | Verificación de lectura 021_02 | Sin DDL ni DML | Cumple |
| 24 | Reglas | Motor, catálogos y reglas intactos | Diff y Rules20 | D20 vigente | Cumple |
| 25 | Coherencia documental | Referencia temporal, arranque y pruebas documentados | API.md y ARCHITECTURE.md | Sin cierre formal | Cumple |
| 26 | Históricos | Informes anteriores intactos y copias verificadas | SHA-256 y Git | Solo se añade 021_02 | Cumple |
| 27 | Preparación | Diff y archivos nuevos revisados | Git y plan 21 | Publicación reservada | Cumple |

## Dictamen

Subetapas 21.1 a 21.29 verificadas. Sin bloqueos técnicos conocidos. 21.30 queda reservada a las actividades externas. Sin inicio de etapa 22.

Etapa 21 técnicamente completada. Hallazgos de auditoría atendidos. Pendiente de publicación de 021_02, auditoría externa definitiva y aprobación formal del propietario.

## GitHub Desktop

**Summary** — Resolver la auditoría del cliente gráfico y validar etapa 21

**Description** — Sincronizar el reloj y la recuperación HTTP, paginar el registro incrementalmente y ajustar las animaciones a resultados confirmados. Coordinar la liberación del bloqueo en reinicios, ampliar pruebas de sesión y navegador y registrar la matriz de aceptación, capturas y verificación de MySQL.
