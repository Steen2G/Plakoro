# 021_01 · Cliente gráfico V1 · 14 de diciembre de 2026

## Identificación y recuperación

Inicio en main limpio, 9a1401fe9601fbcbd0e6c41e3589ce650e7404ed, tras la aprobación técnica de 6e930e3bf37e5105233fe6d857637cc21f6b951e. Se revisaron los documentos de continuidad, matriz y plan 20, informes 019_24, 019_AUD_FINAL y 020_01 a 04, consigna original y contratos del código. Node 24.20.0, npm 11.19.0, MySQL 26.7.0, Chrome local mediante playwright-core 1.66.0.

Al reanudar, main limpio ya contenía b02fe03434b9242b8214af7f3c189c6b34e0fae6, First commit stage 21. El diff frente a 9a1401f incluía 24 archivos. Se conservaron íntegros los cambios existentes. El seguimiento anunciaba el resultado pero TASK_REPORT aún era 020_04 y faltaba history/021_01.md. Se corrigió el registro y se comprobó la salida real de la última regresión. No había procesos Node activos al retomar.

D21-01 a D21-04 autorizan desarrollo continuo, gráficos sustituibles y coexistencia del diagnóstico, con principal exclusivamente de lectura. Siguen vigentes D20-01 a 11 y las resoluciones AUD-20-01 y 02. No se alteraron mecánicas, contratos HTTP ni eventos, privilegios, estructura SQL o límites de red.

## Implementación, archivos y evidencia por bloque

El desglose individual de criterios y evidencias figura en docs/PLAN_ETAPA_21.md. Se completaron las subetapas técnicas 21.1 a 21.29.

- 21.1 a 21.5. Recuperación, alcance, plan y arquitectura. AGENTS.md, docs/DECISIONS.md, ARCHITECTURE.md, PROJECT_STATUS.md y tasks/CURRENT_TASK.md actualizados. Plan 21 nuevo. El directorio client tenía once archivos vacíos. Express servía realmente server/public, por lo que se eligió un subdirectorio independiente.
- 21.6 y 21.7. server/package.json y package-lock.json incorporan Phaser 3.90.0 exacto y eventemitter3 5.0.4 transitivo, ambos MIT. server/server.js sirve únicamente el bundle de Phaser y admite imágenes data para el cliente. Socket.IO local. Sin CDN, framework adicional ni compilación. Nuevos index.html, arena.css, app.mjs, net.mjs, model.mjs y ui.mjs en server/public/juego. Las solicitudes usan JWT, límite de espera de transporte, bloqueo de doble envío, lectura más reciente y recuperación desde salas/actual. Ningún comando de juego se reenvía al perder la respuesta.
- 21.8 a 21.15. Registro, acceso, consulta, salida y recuperación de sesión por pestaña. Menú y nuevo profiles.mjs para catálogo, bloqueos, mote, cuatro posiciones, favoritos incluso en combate, caras fijas, edición por tipo e identificadores recibidos y restauración. Lobby privado, preparación, host, invitados, conectividad e historial. Se mantiene ProfileGuard. El cliente no publica la selección rival.
- 21.16 a 21.23. Nuevos arena.mjs y battle.mjs. Canvas Phaser 1000 × 500 escalable con perspectiva local inferior, fichas geométricas, PS, ocho cartas, declaración confirmada, Enekoro y Pokédado. Moneda inicial representada por el jugador inicial comunicado. Se cancela la interpolación anterior al actualizar. La interfaz de acciones procede de permitidas y puede_tirar con turno y versión. Date HTTP y reloj monotónico dan una estimación. StatusService aporta categorías, que tienen símbolo y texto. Registro autorizado paginado por fecha e ID sin pérdida de precisión.
- 21.24 a 21.27. Reconexión, recarga, pausa, recuperación del servidor, resultado, consulta histórica, salida y revancha. Destrucción de escena, invalidación de lecturas y retirada del reloj al salir. Recursos propios con iniciales y paleta de respaldo. Capturas nuevas docs/perfil21.png, arena21.png y compacta21.png de cuentas sintéticas, sin correos, contraseñas, JWT ni invitaciones. Inspección en ventanas 1440 × 900 y 1080 × 900. Se revisaron cartas, acciones, PS, registro y estados en ambas perspectivas y se reorganizaron las caras del editor para evitar una cuarta posición aislada.
- 21.28 y 21.29. Nuevos server/tests/Cliente21.test.js y tests/integration/browser21.js, script test:21 y corrección de tiempo del fixture en tests/integration/matrix19.js. Se conservaron los archivos del diagnóstico y los 599 casos previos. No hubo eliminaciones.
- 21.30. Revisión interna documentada aquí y en docs/tasks/history/021_01.md. Quedan publicación de la entrega completa, auditoría externa y aprobación formal.

## Pruebas de esta intervención

| Ejecución | Resultado comprobado |
|---|---|
| npm test antes de cambios | 599 aprobadas, 0 fallidas, 0 omitidas |
| npm test final y repetición al reanudar | 617 aprobadas, 0 fallidas, 0 omitidas en cada ejecución. Incluye 18 nuevas |
| Registro, integralDados y auditoriaDados de etapa 18 | 29, 36 y 42 casos respectivamente, salida 0. Los dos esquemas temporales se retiraron. Auditoría de solo lectura sin diferencias DDL |
| npm run test:19 | Salida 0 tras corregir fixture. Matriz, concurrencia, cascadas, plazos, presencia, seguridad, navegador e integridad |
| npm run test:20 | Salida 0 inicial y final recuperada. Combate, D20-11, omisión, expiración, quemado letal, seguridad HTTP y Socket.IO, Chrome de diagnóstico, recuperación e integridad |
| npm run test:21 | Dos contextos independientes. Escenario E2E completo e integridad, salida 0 |
| npm audit y npm ls | 0 vulnerabilidades informadas y dependencias instaladas |
| Calidad | node --check de JS afectado, Prettier sobre cliente y pruebas nuevas, git diff --check sin errores |

Los scripts de integración comparten casos. Se informan por salida y no se suman a las unitarias. Los fallos internos inducidos por security19 verifican rollback y fallo de emisión. No representan errores residuales.

### Navegador y concurrencia

Dos registros e inicios de sesión, mote, cuatro ataques distintos, restauración y guardado de dados, creación e ingreso, selección privada, preparación e inicio por host. Se comprobó el primer turno de dos Enekoro y los siguientes de tres. Se duplicó el clic de declaración, se recargó al rival y se reiniciaron HTTP y Live en el mismo puerto. El registro confirmó RECUPERACION. Se descartó deliberadamente la respuesta HTTP tras confirmar una tirada. La siguiente vista y el historial coincidieron, con siete eventos de dados en siete turnos y un jugador a cero PS. Se observaron QUEMADO y los cambios de PS, se añadió y retiró un favorito en combate, se consultó el historial, se inició revancha sin estados anteriores y se verificaron rendición, salida, cierre, desaparición de sala y cierre de sesión.

El proceso exclusivo de browser21 selecciona caras existentes de fuego y orientación de pie sin exponer parámetros de azar en la aplicación. Las pruebas unitarias contrastan las siete insignias con StatusService, versión de lecturas, eventos repetidos, identidad de sesión, pausa, perspectiva, limpieza de escena y suscripciones. Las suites existentes cubren expiraciones, acciones obsoletas, conexiones simultáneas, reinicio de proceso y escenarios de estados que el catálogo no genera. No se atribuye a la partida gráfica la cobertura íntegra del motor.

### Hallazgos corregidos

La primera matriz heredó una referencia temporal de otra partida y alcanzó PLAZO_VENCIDO al preparar la revancha. Se renovó el origen temporal de la partida C19-33 sin cambiar límites ni aserciones. En el cliente se corrigieron el bloqueo de selección durante la propia pulsación y el contexto de jugadores que faltaba al traducir eventos. Se agregó indicación de operación pendiente y espera explícita en Playwright para evitar pulsaciones sobre acciones aún en trámite. La prueba de ACUAARO reconoce el texto Aqua Aro. Se distinguieron las interrupciones de transporte esperadas durante el reinicio de otros errores de consola. Se repitieron las comprobaciones afectadas.

## Integridad y seguridad

La identidad local pk_qa_dc24ea5799c2 solo dispone de USAGE global y concesiones en plakoro_test19_dc24ea5799c2. qa19 valida host, esquema y cuenta antes de cargar el pool. browser21 verifica además DATABASE(), CURRENT_USER() y SHOW GRANTS antes de iniciar el servidor. Los ensayos de 18 con escritura emplearon esquemas aleatorios test_authservice y test_integral con cuenta de aprovisionamiento y sin base predeterminada, tras comprobar identidad y permisos. Las credenciales privadas quedaron fuera del repositorio.

Principal plakoro en transacción de lectura. Antes y después, 29 tablas, 322 filas, 54 claves foráneas, cero huérfanos y cero salas activas. SHA-256 conjunto idéntico 93323cfe7486687da742cb5c05ee14cd13499b425b1def2d0d8e06806904a334, calculado sobre SHOW CREATE TABLE y filas JSON ordenadas por tabla. El método combinado difiere de las huellas separadas de 020_03. scripts/verificar19.js confirmó instancia, cuenta local, ausencia de roles activos, 29 concesiones y 108 asociaciones. No hubo DML, DDL ni cambios de usuarios en principal.

Los intentos interrumpidos dejaron salas en QA sujetas a vencimiento. Al retomar quedaba la sala de prueba 590 con dos reservas. Tras verificar que ambos jugadores seguían desconectados y ambos plazos habían vencido, se ejecutó Presence.expire bajo el bloqueo ordinario de esa sala. Resultado CANCELADA y cero salas. Sin borrado manual de filas ni cambios en el reloj. La repetición de test:21 al reanudar terminó con código 0, 54 FK verificadas, cero salas, cero reservas y cero partidas activas.

Se revisaron autenticación y pertenencia en los contratos, eventos falsos, aislamiento de snapshots, versiones y respuestas fuera de orden, CSP, recursos estáticos, control de clics y tratamiento como texto de entradas externas. No se agregaron inserciones HTML dinámicas ni registros de credenciales. La sesión usa sessionStorage por pestaña. El JWT sigue expuesto a scripts del mismo origen y el cierre local no invalida copias externas. Se conserva la revalidación del servidor.

## Acceso, deuda y dictamen

Desde server ejecutar npm ci y npm start con configuración privada del entorno autorizado. Abrir http://127.0.0.1:3000/juego/ o el puerto configurado. Diagnóstico en /. Usar QA para cualquier prueba mutable, incluida la presencia. Ver docs/ARCHITECTURE.md. No ejecutar servidores simultáneos sobre un esquema.

No se hicieron pruebas de carga masiva, validación móvil definitiva, recorrido manual integral de Postman ni despliegue público. Sigue la deuda DT20 del motor y la presentación provisional. Los siete estados se probaron con fixtures y dominio, sin añadir ataques. La desaparición de una sala elimina el acceso a su registro. Las limitaciones no impiden la aceptación técnica de la V1.

Se cotejaron los 23 históricos anteriores contra Git y la igualdad SHA-256 del informe sustituido con history/020_04.md, 38C1E09EF53C403FEDF29749F4D8A37B0AACBBB8DBF68B83DE439471189D584F. El informe vigente y la copia 021_01 se verifican por igualdad SHA-256. El árbol queda en main con el seguimiento de reanudación para revisión. Codex no ejecutó commits, push ni cambios de rama.

Criterios técnicos 1 a 27 satisfechos. Etapa 21 técnicamente completada y pendiente de publicación, auditoría externa y aprobación formal del propietario. No se inició la etapa 22.

## GitHub Desktop

**Summary** — Completar el informe y la verificación del cliente gráfico V1 de Plakoro

**Description** — Documentar la entrega de Phaser y sus pruebas sobre b02fe03. Registrar la recuperación de la intervención, la comprobación del entorno aislado, la regresión y el contraste de integridad de la principal. Conservar el informe 021_01 y dejar pendiente la revisión externa.
