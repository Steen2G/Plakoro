# 022_03 · Plakoro Beta 0.1.0 · Informe de intervención

15 de diciembre de 2026. Dictamen favorable como candidata local para revisión. Implementación de los bloques autorizados completada. Pruebas en local y QA favorables. Quedan separadas la validación técnica del entorno beta real, la publicación y la aprobación del propietario. Ninguna de esas tres se ha producido en esta intervención.

## Punto de partida y autorización

main en 895543d5f05190210957271c95a95dfe322122e8. Node 24.20.0, npm 11.19.0, Phaser 3.90 y MySQL 26.7.0. Único cambio ajeno inicial, server/public/juego/sprites.mjs sin seguimiento. Se inspeccionó y conservó íntegro. El isometric.mjs mencionado no figuraba en el árbol ni en Git. CURRENT_TASK describía 022_02 interrumpida y TASK_REPORT correspondía a 022_01. Antes de sustituirlo se verificó igualdad binaria con history/022_01.md y SHA-256 219A123495C3462EEEEC277F00BD754C6B40EA1689AFDB3BB9BA7CBC15CEA622. Sin informe independiente de 022_02 que archivar.

La consigna habilita 22.33.1–8 y preparación acelerada de 23–27. Siguen reservados los cierres, 22.32, la publicación y las decisiones sensibles. Conservados los 17 ataques, reglas, categorías de StatusService, selección privada, inventario, condiciones de inicio, reloj y autoridad del servidor. No se introdujeron mecánicas espaciales.

## Implementación e inventario

Rutas de código relativas a server. No se eliminaron archivos ni se cambiaron dependencias.

- A. Live.js y Sessions.js ya incluían reserva concurrente, liberación y mantenimiento periódico de SQLite. Se revisaron límites, validación HS256, caducidad, cookies, revocación, protección del directorio, autorización y reconexión sin duplicar esas funciones.
- B–E. Nuevos public/juego/isometric.mjs y animations.mjs. Modificados public/juego/arena.mjs y arena.css. Integración del sprites.mjs del propietario, que debe incluirse al publicar. Cámara fija, matriz visual 8 × 8, textura reutilizable, 1280 × 720, sombras, profundidad, dos plataformas, paneles de ataques y resultados. La primera inspección gráfica reveló orientación natural izquierda y poco margen junto al dado. Se corrigieron el espejo y la separación. Transiciones por eventos y diferencias de PS y estados, reposo, declaración, ejecución, impacto, curación, dados, moneda y turno. Se conserva el resultado animado del lobby y la vista de detalle. Se eliminan objetos y tweens al salir, con motor reutilizable y movimiento reducido.
- F–G. Modificados public/index.html, public/juego/app.mjs y net.mjs. Acceso a la arena desde diagnóstico, ayuda y entrada privada. Se reutilizaron catálogo, perfiles, favoritos, cartas, Enekoro, chips, validaciones, preparación, historial, reloj, reconexión, confirmaciones y revancha existentes. Sin historial permanente.
- H–K. Nuevos config/runtime.js, beta.env.example y scripts/beta.js. Modificados server.js, controllers/authController.js, middleware/limits.js y services/Live.js. Node en loopback con puerto configurable, un proxy de confianza, origen explícito, WSS, cookie segura y limitación por IP. Invitación compartida exigida en alta y login de beta, comparada en tiempo constante para igual longitud. El instalador exige destino nuevo, crea el esquema consolidado y delega catálogos en importadores versionados. No ejecutado sobre un destino persistente.
- L–N. Nuevo tests/Beta.test.js. Se ampliaron tests/integration/browser21.js y load22.js para observar objetos Phaser reales y sostener cinco combates simultáneos antes de resolverlos. Sin eliminación de pruebas ni relajación de expectativas.
- O–P. Actualizados README.md, docs/API.md, ARCHITECTURE.md, AUDITORIA_ETAPA_22.md, DATABASE.md, DECISIONS.md, PLAN_ETAPA_22.md, PROJECT_STATUS.md y docs/tasks/CURRENT_TASK.md y TASK_REPORT.md. Nuevos docs/PLAN_BETA.md, BETA_DEPLOYMENT.md, BETA_USER_GUIDE.md, BETA_TESTING.md e histórico docs/tasks/history/022_03.md. AGENTS.md queda intacto porque la autorización es específica.

## Verificación local

npm test 644/644 sin omisiones frente al mínimo de 636. SQLite temporal, dos ciclos de 520 expiraciones, purgas de 512 y 8, 122880 bytes en ambos ciclos, recuperación y separación correctas. Pruebas del proxy con servicio simulado, invitación, Secure, configuración, proyección y caché correctas. El instalador pasó comprobaciones de selección de sentencias. No se ensayó el DDL en beta. El primer test:20 pasó combate y seguridad pero falló al arrancar browser19. La nueva validación rechazaba el puerto efímero. Se autorizó PORT=0 explícito solo en local y se mantuvo rechazo beta. Pasaron después 42 específicas y una regresión de 641 unitarias excluyendo las tres de SQLite ya ejecutadas. No se suman como pruebas distintas. El perfil anterior usa puerto efímero directo, sin depender de la variable modificada.

## Operaciones MySQL y navegador

- QA autorizada y fixtures aislados. Pasaron registro, integralDados, autenticacion, bloqueoPerfiles, bloqueoPerfilesHTTP, inicializarDadosPerfiles, dadosHTTP y auditoriaDados de lectura. Regresiones test:21, test:22, test:19 y repetición completa de test:20 con salida cero. Chrome completó el recorrido con dos contextos y doce reaperturas. Los límites de 12 sockets y 128 transportes y la recuperación se verificaron. Se mantuvieron las cuentas sintéticas de QA según protocolo.
- Perfil prolongado de 453178 ms, 12 usuarios, cinco partidas simultáneas, 23217 peticiones medidas, 504 eventos, p95 máximo por ventana 170,46 ms y RSS máximo muestreado 198676 KiB. Live terminó con cuatro contadores a cero. Ver [campaña](../BETA_TESTING.md) para muestras, límites de interpretación, pruebas de errores, memoria y conexiones.
- Principal exclusivamente en lectura. check22 final y mediciones de contraste coinciden con la referencia de 022_01. 29 tablas, 322 filas, 29 PK, 23 UNIQUE, 24 CHECK y 54 FK. Huella agregada de estructura y filas 8b30598828eb7486c922a0fb4ef335800a83842730dc64f7615485b47160f8dd. Sin huérfanos, salas, reservas o partidas activas al terminar. Sin DML, DDL, migraciones, privilegios ni cambios de credenciales en la principal.

## Riesgos, entrega y continuidad

Sin bloqueantes ni incidencias altas abiertas en el código probado para uso local. Riesgo histórico alto separado de la candidata por exposición previa de respaldos SQL. No distribuir el historial. Pendiente evaluación del propietario antes de acceso externo. No se reprodujeron datos, secretos ni hashes de contraseñas. Riesgo medio por invitación transferible y confianza en el proxy local. Usar red restringida y secretos independientes. Limitación baja por arte provisional y escritorio prioritario. La carga no acredita sesiones de varias horas ni escalabilidad masiva.

Árbol local con cambios sin preparar, sin commit, push, etiqueta ni cambio de rama. No se habilitaron puertos públicos, servicios externos ni infraestructura persistente. Siguiente actividad prevista, revisión y publicación por el propietario y auditoría externa. El ensayo de instalación, HTTPS y WSS real requiere autorización. Sin inicio automático.

## GitHub Desktop

**Summary**

022_03 · Preparar candidata local de Plakoro Beta 0.1.0

**Description**

Integra la arena isométrica y los recursos locales en Phaser. Añade configuración de beta privada, invitación y preparación de esquema independiente. Amplía las verificaciones gráficas y de concurrencia, conserva el diagnóstico local y documenta resultados, operación y límites. Sin despliegue ni cambios en la principal.
