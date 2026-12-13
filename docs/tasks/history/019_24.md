# Plakoro · Informe integral de la etapa 19

13 de diciembre de 2026 · 19.12 a 19.24 · Entrega técnica local para auditoría

## Mandato y línea base

Implementar y validar el multijugador privado 1v1 hasta el inicio técnico, sin combate. El propietario autorizó ejecución continua, pruebas aisladas, cuentas y configuración local. Main limpia al inicio en 2c612b27b5d6643045a08e030653155137680505. HEAD, origin/main y la consulta directa de la referencia remota coincidieron. RoomService y BattleService estaban vacíos. Había persistencia y utilidades pero faltaban coordinación, transporte y vistas de sala. No se modificaron las reglas funcionales.

Antes de sustituir el informe de 19.12 se comprobó que [la copia histórica](/docs/tasks/history/019_12.md) ya era idéntica al original. SHA-256 de ambos 72F498167CE123725BEAC43EEC1ED4EB8FB2BECC07B8678AC6DCD4D67A87127C. Históricos cerrados intactos.

## Cambios y decisiones

- 19.13. Nuevo server/utils/Coordinar.js. Bloqueos ascendentes, redescubrimiento con READ COMMITTED y reintentos limitados previos a confirmación. Se integró ProfileGuard existente en el orden común desde AttackService y DiceService. Registro en AuthService con locks compartidos de catálogo y lote de inicializarDadosPerfiles con usuarios primero. Ajustes de los dobles de pruebas AuthService, DiceService e inicializarDadosPerfiles para verificar las consultas nuevas.
- 19.14–18. Implementación de RoomService y BattleService. Códigos criptográficos, selección y preparación propias, invalidación atómica, captura V1 desde MySQL, contador por sala, dos reservas y PS base, efectivos y actuales. PREPARACION y activación EN_CURSO en una transacción sin primer turno. El cliente envía el número esperado para deduplicar. Se comprueba la partida exacta en rendición o abandono y la versión del lobby en cierre o salida. Finalización interna para futura integración. Historial filtrado al usuario y revocado al salir.
- 19.19–21. Nuevos routes/salas.js, services/Live.js y services/Presence.js. Controladores compartidos, JWT revalidado, canales por destinatario, expiración bajo bloqueo, ejecución única por esquema, presupuesto acumulado, pausa y recuperación. Modificados server.js y los controladores de autenticación, salud, personajes y ataques para limitar exposición y sanear errores. Contratos en [API](/docs/API.md). Colección tests/manual/Salas19.postman_collection.json sin credenciales.
- Interfaz provisional en server/public/index.html, style.css y app.js. Cuenta, sesiones en memoria, selección y edición de ataques y chips, lobby, estado autorizado, temporizadores informativos, eventos, resultados, historial y revancha. DOM con textContent y CSP. Sin datos simulados.
- 19.22–23. Nuevos tests/Salas19.test.js y tests/integration/{qa19,matrix19,security19,browser19,integridad19}.js. Scripts entorno19 y verificar19, soporte de clave pública en config/database.js y configuración administrativa separada en migrar1912.js. Actualizados .env.example y los dos manifiestos npm. Desarrollo con node --watch en vez de nodemon por dos avisos moderados de minimatch. Playwright Core, cliente Socket.IO y Prettier son dependencias de desarrollo.
- 19.24. AGENTS, documentación de reglas, arquitectura, base, decisiones, API, plan, estado, tarea e informe. Ningún archivo eliminado. No se editaron schema.sql, los pasos 019_12 ni sus checksums.

## Evidencia local

Node 24.20.0. npm test ejecutó 552 pruebas, todas aprobadas sin omisiones. Incluye las regresiones existentes, validación de código, privacidad del lobby, lector de versión desconocida y COMMIT incierto. npm audit informó cero vulnerabilidades. Se verificaron los 13 contratos de la colección mediante lectura JSON y sustitución de variables. No se ejecutó la aplicación Postman.

## Evidencia MySQL principal

La autenticación inicial de mysql2 exigía clave pública. La conexión local por TLS permitió verificar la instancia y obtener la clave RSA del servidor para conexiones posteriores. No se habilitó recuperación de claves arbitrarias. La comprobación administrativa de 19.12 antes y después validó 29 tablas, 16 pasos aplicados, 54 claves foráneas mediante antiuniones, cero huérfanos y tres personajes con base 120. Huella estructural b0f11d931ce39b9aa0c4c3983a1cda999ae39f2238c1b16dcbd736e20a04ca83. La proyección de 305 filas en 26 tablas, incluidas las 108 asociaciones perfil_chip, conservó df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd.

No fue necesario aplicar DDL sobre las tablas principales. No se generó un respaldo nuevo ni se contabiliza la restauración histórica. Se crearon dos identidades localhost con contraseñas aleatorias y concesiones separadas. La cuenta administrativa permanece sin cambios y fuera del arranque normal. Se restringió la ACL de .env al propietario, administradores locales y SYSTEM. Los ficheros externos de configuración son privados del propietario. La identidad de servicio configurada en el .env ignorado y la de QA tienen 24 entradas de SHOW GRANTS cada una, sin roles activos ni privilegios globales efectivos. La auditoría de QA comprobó denegación de lectura sobre plakoro y de modificación de snapshot. No hubo pruebas de escritura sobre datos principales.

Al arrancar la aplicación con la conexión restringida, web, salud y cliente Socket.IO devolvieron 200 y actual sin JWT devolvió 401. Se registró una ejecución normal en servidor_estado. El total pasó de 321 a 322 filas, huella final 494d8ac671ca2bf8abc794c098ee188ccd1c2ba2c31e04512093857d4ca718e4. Sin fixtures de juego en principal. SEC-18.8-01 resuelto para la instalación local.

## Evidencia MySQL aislada

- Se repitió preparar1912 para fresh_7d48bd85, upgrade_35210d2a, failure_aebc95f1 y load_7821d11d con prefijo plakoro_test_1912_. Todos alcanzaron la huella estructural principal. Se interrumpió el paso 6 en el destino de fallo, se comprobó detección de registro incorrecto y reanudación. estructura1912 verificó restricciones, cascadas, espera 1205 y rollback. carga1912 alcanzó 10, 100 y 1000 salas con 100, 1000 y 10000 partidas respectivamente. Son pruebas de persistencia local.
- QA separada con catálogos copiados sin cuentas personales. Las pruebas usan IDs recuperados de la instancia. Los esquemas aislados se conservan. La prueba de suspensión emplea una conexión administrativa solo en QA y restaura la cuenta sintética. La auditoría de todas las FK requiere lectura administrativa porque las cuentas de juego no leen tablas de combate futuro.
- C19-01 a 14 cubren capacidad, duplicados, configuración, cierre, inicialización y dos salas. C19-15 a 19 verifican rollback de participantes y capturas, interbloqueo real provocado mediante orden inverso en el test, pérdida de respuesta al confirmar y reconexión. C19-20 se prueba en security19 interrumpiendo la emisión tras confirmar. C19-21 a 29 cubren resultados excluyentes, salidas, eliminación, rollback y reintentos. C19-30 a 36 cubren vencimientos, pérdida de conexión, reconexiones, callback obsoleto, recuperación y revocación. Se usaron barreras de conexiones con threadId distintos en las carreras, reloj controlado para límites y orden de eventos, e inyección de errores antes y después del COMMIT. Los casos deterministas no pretenden agotar todos los intercalados posibles.
- SEC-19-01 a 03 y 11. Se denegaron accesos horizontales, suplantación del host, lectura tras salir, perfil ajeno e historial de un invitado anterior. Se comprobó la recuperación propia al reingresar, la vista privada de Enekoro y los cursores. SEC-19-04 a 06 se cruzaron con C19-01 a 10. SEC-19-07 verificó formato y HTTP 429. SEC-19-08 y 09 cubrieron suscripción ajena, varias pestañas, JWT vencido y suspensión en caliente. SEC-19-10 retuvo una transacción antes de forzar rollback sin evento visible y provocó un fallo posterior a COMMIT. SALAS INTERNO y EMISION_FALLIDA son los diagnósticos inducidos. SEC-19-12 incluye reinicio real y reloj controlado. SEC-19-13 cubre JSON malformado, tipos, campos de resultado y código inválido. Además se probaron 32 lecturas concurrentes.
- Chrome local con dos contextos separados. Registro, inicio de sesión, creación, ingreso, selección, guardado de ataques y Enekoro, preparación, inicio, privacidad, desconexión, reanudación, terminación y nuevo proceso Node sobre el mismo puerto, rendición, resultado, historial, segunda partida, salida y cierre. Se comprobó el evento de recuperación en la partida de prueba.

## Fallos corregidos

Los dobles antiguos presuponían un orden de consultas anterior. Se ajustaron manteniendo la denegación del perfil ajeno. Las altas y configuraciones simultáneas reprodujeron interbloqueos. Se redujeron bloqueos de rango mediante READ COMMITTED y se protegió el cambio de orden de ataques que inicialmente conservaba la preparación. Se ajustaron los casos de dos códigos diferentes y la reconexión previa a revancha para respetar los requisitos reales. El envío fallido de una vista se vuelve a intentar al sincronizar.

Las comprobaciones iniciales de cierre por sala no bastaron. La revisión general encontró 14 participaciones sintéticas sin padre en QA. Un caso de tres partidas reprodujo cuatro restos adicionales al borrar solo la sala. Se implementó eliminación secuencial por clave y verificación previa al COMMIT. La repetición con tres partidas produjo cero restos. Se retiraron exclusivamente las 18 participaciones huérfanas identificadas de cuentas @example.invalid en la QA creada por esta intervención. Se incorporó DELETE sobre partidas en cada esquema para su cuenta específica. El permiso directo de borrado sobre partida_jugador sigue ausente. La causa interna del comportamiento de la cascada anidada no está determinada. No usar borrado directo de salas fuera del servicio.

## Reproducción y límites

Desde server con las dependencias del lockfile y la configuración local ya preparada, usar npm start y abrir http://127.0.0.1:3000 con el puerto predeterminado. Para probar dos cuentas usar dos sesiones. Conservar una conexión válida por jugador. Detener con Ctrl+C. Usar npm test, npm audit y node scripts/verificar19.js para comprobaciones locales y lectura de la identidad principal. npm run test:19 requiere el entorno privado descrito en [DATABASE](/docs/DATABASE.md), Chrome instalado y la instancia de QA disponible. Ejecutar la suite en serie. Para la regresión de persistencia usar el entorno administrativo de migración y node tests/integration/preparar1912.js --mysql-aislado seguido de estructura1912.js y carga1912.js con el mismo argumento y sus respectivos nombres nuevos de fresh y load.

Las comprobaciones de esta intervención no incluyen las antiguas colecciones manuales ni todas las suites históricas de 18.x. Las cifras anteriores no se suman. El transporte local usa una autoridad por esquema y conciliación periódica. La notificación transitoria tras eliminar la sala no tiene entrega durable. La recuperación depende de los últimos instantes confirmados. No se evaluó despliegue público ni capacidad distribuida. El motor futuro debe conservar los bloqueos, extender la verificación de dependencias y usar la finalización interna. No se inició la etapa 20.

## Resultado y continuidad

Tras corregir el borrado, qa19, los 35 casos de matrix19 y el caso 20 de security19 terminaron correctamente. En esa ejecución conjunta, Chrome agotó la espera al guardar ataques del invitado. Un aviso de preparación del rival podía reemplazar el formulario antes de guardar la selección. Se separó el refresco de miembros del editor y se añadió una aserción sobre el borrador. Se repitió browser19 dos veces consecutivas con éxito y se verificó de nuevo la integridad. Los resultados corresponden a esas ejecuciones por componente. La repetición final de npm run test:19 terminó con código 0, incluidos los 36 casos, los controles SEC-19-01 a 13, Chrome y la verificación independiente de las 54 FK sin huérfanos. QA quedó sin salas, partidas activas ni reservas.

Dictamen técnico local favorable para los 37 objetivos de software y verificación de la consigna. La [planificación](/docs/PLAN_ETAPA_19.md) reserva 19.24.7 y la aprobación del criterio 15 de 19.29 para la auditoría posterior a publicación y la decisión expresa del propietario. La entrega queda en el árbol de trabajo de main con cambios sin commit. Sin push, cambio de rama ni exposición pública. Siguiente acción fuera de esta ejecución autónoma, revisión de notas y publicación por el propietario mediante GitHub Desktop para la auditoría externa. No comenzar otra etapa.

## GitHub Desktop

**Summary**

Integrar salas privadas 1v1, recuperación persistente y web local de la etapa 19

**Description**

Coordinar perfiles, preparación, inicio, snapshots y resultados con MySQL. Incorporar API y Socket.IO con vistas por jugador, presupuestos de reconexión, revanchas e historial autorizado. Separar cuentas del backend y QA, comprobar eliminación de dependencias y añadir pruebas de concurrencia, seguridad y navegador. Conservar informes y dejar el combate diferido.
