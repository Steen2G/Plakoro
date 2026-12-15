# 022_01 · Consolidación técnica, seguridad y rendimiento

14 de diciembre de 2026. Dictamen interno favorable para publicación y auditoría externa, limitado al código local y a los entornos verificados. 22.1 a 22.31 completadas técnicamente. 22.32 preparada y pendiente. Sin cierre formal, despliegue ni etapa 23.

## Mandato y alcance

main limpia al inicio, HEAD y remoto 0d3689fb2396c9fe8801c1decf58dda28f78ff22, técnica aprobada adff2ff58507582f7ec31b9518ce97c8f6e7fdc2. D22-01 a 05 autorizan continuidad técnica, protección de la sesión, rendimiento y pruebas aisladas. La principal permanece exclusivamente en lectura. No se modificaron reglas, ataques, plazos, estados, permisos, credenciales ni arquitectura de autoridad local. La planificación de 22.1–7 se contrastó con los archivos existentes.

El plan docs/PLAN_ETAPA_22.md contiene las 32 filas y criterios originales. La auditoría interna docs/AUDITORIA_ETAPA_22.md forma parte de este informe y conserva la matriz de nueve hallazgos con gravedad, corrección, riesgo residual y evidencia, las ocho filas de deuda con equivalencias DT20, los métodos, herramientas, límites y mediciones detalladas. 22.8–9 arquitectura y paquetes, 10–16 sesiones, HTTP y Socket.IO, 17–19 integridad y concurrencia, 20–24 memoria, reloj y recuperación, 25–28 pruebas, 29–31 correcciones, auditoría interna y consolidación.

## Archivos y decisiones

- Raíz. AGENTS.md, README.md y .gitignore para continuidad, arranque y exclusiones. docs/DECISIONS.md, PROJECT_STATUS.md, API.md, ARCHITECTURE.md, DATABASE.md, PLAN_ETAPA_22.md y AUDITORIA_ETAPA_22.md actualizan contratos, decisiones y alcance. docs/tasks/CURRENT_TASK.md, TASK_REPORT.md e history/022_01.md mantienen el seguimiento. Sin cambios de GAME_RULES ni de históricos cerrados.
- En server, controllers/authController.js, middleware/authMiddleware.js, routes/authRoutes.js y services/AuthService.js incorporan rotación, límite de bcrypt, cierre individual y global. Nuevo services/Sessions.js con transacción local SQLite v1 y huellas SHA-256. Solo se autoriza un JWT HS256 registrado, vigente y de cuenta habilitada. El login deja de devolver el token en JSON. Se mantienen clientes de API mediante almacén de cookies o transporte exclusivo de la misma sesión vigente. No se admiten JWT anteriores. El inicio sustituye la sesión presentada. Las pestañas comparten cookie y comprueban identidad. El almacén local debe permanecer privado y persistir en la misma instalación. Sin migración MySQL preparada o aplicada.
- server.js y nuevo middleware/limits.js restringen origen, Host, tamaños, estructura, cuotas y cabeceras. routes/salas.js revalida al despachar. services/Live.js comprueba las sesiones por conexión y emisión, desconecta al revocar, limita entradas y evita repetir lecturas en un mismo grupo del barrido. services/RoomService.js reduce la proyección al autorizar eventos. package.json y package-lock.json añaden comandos, eliminan cors directo y actualizan Prettier. npm audit inicial y final sin vulnerabilidades notificadas.
- public/app.js y public/juego/app.mjs, net.mjs, battle.mjs, arena.mjs y arena.css cambian la sesión, reloj y paginación. El tablero muestra 200 eventos recientes, conserva acceso completo por páginas de 100 y elimina objetos de escena al cambiar de vista. Se reutiliza el motor Phaser y se suspende fuera del tablero. Sin historial permanente adicional.
- Nuevos tests/Seguridad22.test.js, tests/integration/check22.js, session22.js, security22.js y load22.js. Adaptados tests/Auditoria21.test.js, Cliente21.test.js y authMiddleware.test.js. En tests/integration, qa19.js, security19.js, browser21.js, registro.mysql.js, autenticacion.mysql.js, bloqueoPerfilesHTTP.mysql.js, integralDados.mysql.js, inicializarDadosPerfiles.mysql.js y dadosHTTP.mysql.js. También tests/manual/coleccionPostman.js para registrar el JWT sintético. Se conservan las verificaciones de firma y roles extrayendo el JWT de Set-Cookie exclusivamente en el proceso de prueba. Se comprueba la ausencia de token en el JSON recibido. No se ejecutó la colección manual ni se aprovisionaron cuentas.
- Eliminados del árbol el .env raíz de cero bytes y los respaldos SQL históricos con datos de usuarios. Sin alterar server/.env. Antes de retirar los tres originales se verificó ausencia de cambios locales y se copiaron a LOCALAPPDATA/Plakoro19/resguardo_022_01 con acceso del propietario. SHA-256 coincidentes en origen y copia para .env E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855, database/backups/plakoro_20261212_081337.sql 64275548C0A932E213281B000D05E6D83A6DE8B53C6DCCF36E5E978C25FB57FF y database/backups/plakoro_20261212_083259.sql FF30FC22913634015BF61051B80969B5E9F89FA13FC5BCD9B1E1D10E0934E068. No se reescribió Git. Las revisiones anteriores conservan estos datos. Cualquier cambio de credenciales o del historial necesita decisión independiente.
- Durante el trabajo apareció .vscode/settings.json sin seguimiento, ajeno a esta intervención. Se dejó intacto y fuera de la entrega propuesta.

## Resultados reproducibles

Ejecutar desde server según la sección Reproducción de la auditoría. Las suites comparten casos, por lo que no se suman.

| Ejecución | Resultado obtenido |
|---|---|
| npm test antes | 630 de 630 en 2781,4777 ms. Sin fallos, cancelaciones ni omisiones |
| npm test final | 636 de 636 en 2367,399 ms. Sin fallos, cancelaciones ni omisiones |
| npm run test:19 | Base 137,33 s. Regresión 199,52 s, salida 0. Salas, matriz concurrente, cascadas, plazos, suspensión, privacidad y navegador provisional |
| npm run test:20 | Base 72,47 s. Regresión 99,63 s, salida 0. Combate, 17 ataques y categorías con unitarias, expiración y control de versiones. El navegador confirma reinicio y revancha |
| npm run test:21 | Base 42,09 s. E2E final con PROFILE22=1, dos contextos de Chrome, salida 0. Registro, desbloqueos, edición, equipos, selección privada, dados, PS, siete turnos, ataque repetido, transporte interrumpido, reinicio, respuesta perdida, favoritos, finalización, historial, revancha y salida |
| npm run test:22 | Salida 0. Límites, origen, identidad incorrecta, credenciales ambiguas o sin registro, rotación, salida local, global, rechazo posterior por ambos canales y máximo de conexiones. security19 repetida tras optimizar el barrido |
| registro e integralDados | 29 y 36 casos en esquemas temporales, incluidos importador y transacciones. Salida 0 |
| autenticacion, bloqueoPerfiles y bloqueoPerfilesHTTP | 29, 30 y 15 casos respectivamente, salida 0. Estado, roles, propiedad, bloqueo y competencia por recursos |
| inicializarDadosPerfiles | 28 casos hasta C03, salida 0. Inicialización concurrente y personalización con bloqueo efectivo |
| dadosHTTP | T01–T40 en Postman aislado, salida 0. Incluye rollback tras INSERT y carreras de configuración y restablecimiento |
| auditoriaDados | V01–V42 en lectura, salida 0. Consistencia con la instalación de referencia |
| Carga y estrés | 12 autenticaciones en 1.160 ms. En la última ráfaga de 48 conexiones para 12 cuentas se observaron 176 req/s, p50 157,40, p95 597,87 y p99 807,81 ms. Antes de compartir vistas se observaron 80 req/s y p95 1806,64 ms. Cero timeouts o errores de solicitud en las mediciones finales. Saturación máxima sin determinar |
| Estabilidad | 348,376 s en servidor, 10 ciclos, 20.394 lecturas durante las ventanas sostenidas. Heap usado 24.917 KiB al finalizar la primera ventana y 22.825 KiB tras recuperar. RSS final 213.176 KiB, no volvió a la base. Chrome tras doce reaperturas pasó de 9.408 nodos y 168 listeners en el ensayo original a 717 y 78 al corregirlo. No se afirman períodos superiores |

### Fallos y revalidación

Las suites heredadas de autenticación e inicialización no construían sala_participante y partida_jugador_activo. Al completarlas apareció una espera circular de la prueba C01. El observador esperaba la lectura de perfil cuando la operación ya estaba esperando al usuario. Se sincronizó con el primer FOR UPDATE real sin retirar el bloqueo. El doble de T27 no delegaba query para fijar aislamiento. Se corrigió y se confirmó tanto T27 como T28. En la transición de sesión se corrigieron el sombreado del token en registro, el mock de logout, la comprobación de cabeceras para origen rechazado y la coincidencia de logout-all con barra final. Se corrigió un error de sintaxis en la prueba de reinicio. Las inyecciones deliberadas de ERROR_INTERNO, SALAS INTERNO, EMISION_FALLIDA y el 409 al intentar editar en combate no se contabilizan como fallos.

Se detectó crecimiento de la escena aun tras retirar el canvas. Se midió una segunda vez con motor compartido, se identificó que removeAll(true) omitía la destrucción y se corrigieron los objetos y la cancelación de consultas del historial tras un 404 al salir. El perfil final cotejó la secuencia de IDs completa con SQL, incluidas 305 filas OTRO añadidas en QA, y terminó sin errores del navegador. La recuperación de la cuenta y la partida sigue dependiendo de una única autoridad por esquema. Carga masiva superior, períodos mayores, arte definitivo y adaptación móvil permanecen con los estados de la matriz DT21.

## Integridad y aislamiento MySQL

check22 verificó el host local, puerto, identidad efectiva, rol, huella de instancia y concesiones QA. El esquema de pruebas usa una cuenta restringida a su propio esquema. Las lecturas administrativas y las pruebas con privilegios auxiliares se separaron de la cuenta del juego. Se retiraron los seis esquemas efímeros propios mediante las rutinas de las suites. Se conservaron Postman y QA con cuentas sintéticas. Al final QA sin salas, reservas ni partidas activas, 54 FK comprobadas sin huérfanos. Procesos de prueba cerrados.

Principal plakoro, antes y después en snapshot de solo lectura. 29 tablas, 322 filas, 29 PK, 23 UNIQUE, 24 CHECK y 54 FK, cero huérfanos y cero salas, reservas o partidas activas. SHA-256 inicial y final 8b30598828eb7486c922a0fb4ef335800a83842730dc64f7615485b47160f8dd. Se ordenan nombres de tablas, se incorpora SHOW CREATE TABLE y después JSON del arreglo ordenado de filas serializadas con mysql2 en UTC. El procedimiento anterior no quedó versionado con la serialización exacta. No se reprodujo la huella 93323cfe7486687da742cb5c05ee14cd13499b425b1def2d0d8e06806904a334 de 021_02. La diferencia ya existía en la medición inicial. No se atribuye a cambios de datos ni se certifica equivalencia binaria entre etapas. No se ejecutaron DDL, DML, carga, migraciones, cambios de privilegios ni restauraciones sobre la principal.

## Matriz de aceptación y control

| Criterios del plan | Dictamen y evidencia |
|---|---|
| 1–4 | Cumplen. 636 unitarias vigentes pasan incluyendo la cobertura anterior |
| 5–8 | Cumplen dentro del alcance medido. Integración, concurrencia, carga aislada y perfiles anteriores |
| 9 | Cumple en la revisión del árbol entregable. Sin hallazgos críticos o altos aplicables abiertos. No implica garantía sobre revisión histórica o despliegue |
| 10–14 | Cumplen. Reglas y D20-11 intactas, principal en lectura, huellas internas idénticas y comprobación FK |
| 15 | Cumple para material nuevo. Revisados diff y archivos nuevos sin credenciales ni perfiles. Exposición histórica documentada en AUD-22-09 |
| 16–18 | Cumplen. Dos interfaces, dos contextos, motor y regresión real de ambas |
| 19 | Cumple. 26 informes previos contrastados con HEAD normalizando finales de línea. TASK_REPORT anterior y 021_03 idénticos por SHA-256 AB4EC008F7A1AC89125A075FD22E2BF67A278F3147E8C54C96AE2016355DD2F0. Informe actual y copia 022_01 verificados byte a byte y por SHA-256 |
| 20–21 | Cumplen. API, arquitectura, persistencia, decisiones, plan, auditoría, reproducción y mediciones |
| 22–23 | Cumplen en los escenarios ejecutados. Sin regresiones pendientes ni impedimento técnico identificado en ese alcance |
| 24–25 | Cumplen. Matriz DT21 y equivalencias, separación entre árbol, QA y despliegue |

Árbol main pendiente de registro. Se revisaron git diff --check, sintaxis Node, JSON, enlaces, inventario y cambios completos, incluidos archivos nuevos. No se ejecutó commit, push ni cambio de rama. La siguiente actividad es 22.32 a cargo del propietario y ChatGPT. No iniciar 23.

## GitHub Desktop

**Summary**

022_01 · Proteger sesiones y estabilizar el cliente y el servidor de Plakoro

**Description**

Añade cookies HttpOnly y revocación persistente compartida entre HTTP y Socket.IO. Acota entradas y registro visual, corrige recursos Phaser y sincronización, y optimiza consultas por cuenta. Incorpora regresión y carga reproducible en QA, retira respaldos del árbol y documenta las mediciones y límites. No aplica cambios a MySQL principal. Etapa 22 pendiente de publicación, auditoría y aprobación.
