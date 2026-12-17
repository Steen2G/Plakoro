# 022_04 · Beta local y Cloudflare Quick Tunnel

17 de diciembre de 2026 · **BETA PENDIENTE DE VALIDACIÓN EXTERNA**

La aplicación y la cuenta técnica funcionan en el anfitrión. Los tres túneles obtuvieron nombre temporal pero el DNS público respondió NXDOMAIN. No hay enlace utilizable. El backend y el conector quedaron detenidos. La etapa 22 sigue abierta. No enviar invitaciones hasta validar el acceso.

## Punto de partida y alcance

Rama main, 685942d. Había cambios en CURRENT_TASK, scripts/beta.js y server.js, además de scripts/ops sin seguimiento. Se conservaron el instalador con delegación de triggers y entorno reducido para semillas, la protección de arranque directo y el mecanismo de cierre por señal privada. La recuperación de 022_02 está documentada en 022_03. No existe informe separado 022_02 en history. El informe 022_03 y su histórico ya coincidían antes de reemplazar TASK_REPORT, SHA-256 689CDD54E6EB80AD47909E15C550CBDA45DA93C9EF4159A05FA11F08E55E9933.

Se autorizó usar Quick Tunnel en vez de Tailscale, completar el despliegue beta y probar en aislamiento. Sin nuevas mecánicas, cambios en principal, apertura de puertos, pagos, dominio, publicación Git ni cierre de etapa.

## Implementación e inventario respecto a HEAD

- Nuevos en server/scripts/ops, Common.ps1, Setup-Beta.ps1, Start-Beta.ps1, Status-Beta.ps1, Stop-Beta.ps1 y host.js. Se adaptaron los borradores locales de Serve. Node recibe entorno mínimo, valida la identidad, privilegios y catálogos, comprueba salud y denegaciones antes del túnel y supervisa al hijo. Estado, PID, URL y eventos operativos permanecen fuera del repositorio. La parada verifica ruta y proceso, usa nonce y termina el hijo propio. Un registro obsoleto bloquea el arranque.
- Cambios en .gitignore, server/beta.env.example, server/scripts/beta.js, server/config/runtime.js, server/middleware/limits.js y server/server.js. Escucha exclusiva 127.0.0.1:3001, validación de autoridad dinámica y origen, IP de Cloudflare para límites y CSP según transporte. Límite HTTP de 160 conexiones, 128 transportes, 12 sockets por identidad. Se reutilizan JWT, cookie de host, protección de pestañas e invitación compartida.
- server/tests/Beta.test.js y server/tests/integration/browser21.js amplían pruebas de origen y TLS. Sin dependencias npm nuevas ni archivos eliminados. El motor, catálogos de juego y recursos genéricos Phaser existentes ya cubrían el recorrido local. Las caras deterministas solo pertenecen al proceso QA.
- En docs se actualizan API, ARCHITECTURE, DATABASE, DECISIONS, PLAN_BETA, PLAN_ETAPA_22, PROJECT_STATUS, BETA_DEPLOYMENT, BETA_TESTING y tasks/{CURRENT_TASK,TASK_REPORT,history/022_04}. Sin cambios de AGENTS ni históricos cerrados.

## MySQL y seguridad

El informe previo describía una instalación aún pendiente. Al recuperar el trabajo de 022_04 ya existía plakoro_beta. Se mantuvo la instancia MySQL compartida con esquemas y cuentas separados. No se repitió la instalación, no hubo DDL, cambios de privilegios ni copia de usuarios. El bloqueo del instalador y del definidor consta en el seguimiento recuperado, sin nueva auditoría administrativa. Recuento real de beta tras arranques, cuatro altas del 16 de diciembre anteriores a esta reanudación, tres personajes, once elementos, 17 ataques, 54 asociaciones de chip, 36 predeterminadas, 18 caras fijas, cero salas y partidas. Las escrituras operativas de presencia corresponden al ciclo normal del servicio. No se crearon testers en la beta persistente.

plakoro_beta_app@localhost, sin rol activo, USAGE global y permisos por tabla y columna de la beta. Lectura de catálogos, inserción de eventos y tiradas, escrituras restringidas en usuarios, perfiles, salas, presencia y combate. Sin administración, DDL ni delegación. SHA-256 de los 29 GRANT ordenados 388a62903721f6c9f95faa8d1dc7089a70022c594df7193044aeaca124c3b910. Un SELECT sin filas sobre plakoro.usuarios fue denegado. Dos ciclos locales adicionales conservaron la misma secuencia de identificadores y fechas de alta.

Principal en snapshot de solo lectura con check22. Huella de estructura y datos 8b30598828eb7486c922a0fb4ef335800a83842730dc64f7615485b47160f8dd igual a 022_03, 29 tablas, 322 filas, 29 PK, 23 UNIQUE, 24 CHECK y 54 FK. Sin huérfanos ni reservas o partidas activas. El anfitrión ya escuchaba en todas las interfaces en 3306 y tenía una regla entrante Allow para cualquier perfil. No se cambió el cortafuegos ni el router. No se verificó alcance desde Internet del puerto. Solicitar revisión al administrador antes de uso externo. El único destino de cloudflared fue HTTP de loopback.

AUD-BETA-01. La publicación web se limita a /juego/, Phaser, Socket.IO y rutas API. La raíz redirige. Se verificaron 404 para .env, .git/config, un histórico, server.js, app.js de diagnóstico, instalador y esquema. Las tres capturas de docs y los informes siguen en Git. Bloquearlos en Express no cambia su disponibilidad en un repositorio público. El .env histórico de ecaf4c0 tenía cero bytes y fue retirado en ae1f5c7. Sin archivos sensibles identificados en el índice ni coincidencias reales en el barrido dirigido de patrones. Este control no certifica cada objeto Git ni sustituye la revisión externa del histórico.

## Pruebas y operación

Node 24.20.0, npm audit sin vulnerabilidades notificadas. npm test 644/644 sin omisiones al inicio de la campaña. Después se ejecutó Beta.test.js con 6/6, incluida la prueba nueva del conector. No sumar los casos repetidos. Chrome local cargó Phaser, CSS, Socket.IO y el formulario. Los controles previos comprobaron salud con MySQL, origen ajeno 403, registro y login sin invitación 403 y JWT inválido 401. En el esquema QA aislado se usaron los scripts con guardas qa19 y check22. Los datos sintéticos se conservan allí según la práctica del proyecto.

Cloudflared Windows amd64 2026.12.1 instalado solo en el anfitrión desde el [release oficial](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.1). SHA-256 a2d069c637a199e208a83fc38247ae7cccd128d90d2335ed74f31224cb83db3b contrastado antes de ejecutar. Dos intentos con HTTP/2 y uno con protocolo automático. En los dos primeros /ready informó una conexión, pero la consulta DNS devolvió código 3 en Google y Cloudflare. En el tercero tampoco hubo resolución local ni en Google. En el primero, forzar resolución solo para diagnóstico con TLS conservado devolvió Origin DNS error. No se cambió DNS del sistema. Los tres intentos agotaron la espera de salud y cerraron automáticamente. No se atribuye una causa raíz sin confirmación del proveedor.

Desde la raíz usar PowerShell y ejecutar en orden según la [guía de operación](../BETA_DEPLOYMENT.md).

    .\server\scripts\ops\Setup-Beta.ps1
    .\server\scripts\ops\Start-Beta.ps1
    .\server\scripts\ops\Status-Beta.ps1
    .\server\scripts\ops\Stop-Beta.ps1

Para operación solo local añadir -LocalOnly al inicio. Compartir privadamente la invitación solo con testers aprobados tras verificar HTTPS. En /juego/ introducirla al registrar y al entrar. Es transferible. Para retirar acceso inmediato detener y renovar invitación y clave JWT con autorización del titular. No hay revocación selectiva de la invitación común. Mantener el enlace fuera de Git.

## Resultados consolidados

- npm run test:22, test:21, test:20 y test:19 salieron con código 0. Cupo 128 de 140, cancelación y reapertura, rechazo HTTP y Socket.IO, rotación de sesión, baja local y global, privacidad, perfiles, dados, matriz concurrente, tiempos, estados D20-11, combate completo y revancha. SALAS INTERNO y EMISION_FALLIDA corresponden a la inyección controlada de C19-20. El 409 de restablecimiento durante partida es esperado.
- npm run load:22 corto, 2, 6, 12 y 12 clientes, 616 peticiones en cuatro ventanas. Al liberar, pendientes, transportes, plazas y activos llegaron a cero. No se repitió el perfil prolongado ni las campañas manuales Postman. Adicionalmente con qa19 se iniciaron dos partidas simultáneas de cuatro usuarios, cada usuario vio la partida correspondiente, se rechazó rendirse en la sala ajena y terminar una no terminó la otra.
- browser21.js --quick-local. El primer ensayo confirmó WSS y cookie en ambos contextos pero quedaron dos conexiones TCP durante el reinicio con rechazos 403. Se detuvo exclusivamente el Chrome hijo de Playwright de esa prueba. Se corrigió el arnés TLS para destruir las conexiones pendientes como hace el anfitrión. Repetición exitosa con dos sesiones, registro e invitación, cookies HttpOnly Secure SameSite Strict, promoción a WebSocket, perfiles, tablero, recuperación, final, revancha y salida. La sala del intento interrumpido se identificó por perfil sintético y se cerró mediante rendición y cierre de RoomService. integridad19 y check22 finales confirman cero salas, reservas y partidas activas, 54 FK correctas. No se ensayó un navegador público ni una red externa independiente.
- Setup, inicio local, estado, cierre y persistencia correctos. Se comprobó la parada por falta de salud HTTPS. Se añadió bitácora operativa privada y se repitió el ciclo local. No se verificó el recorrido de éxito del inicio público. Las modificaciones quedan en el árbol de trabajo de main, sin commit, push ni cambio de rama.

## Criterios de aceptación

| CA | Dictamen | Evidencia |
|---|---|---|
| 01 | APROBADO | Arranques y salud local |
| 02 | APROBADO | Esquema, cuenta y configuración independientes |
| 03 | APROBADO | Permisos restringidos y huella de GRANT |
| 04 | APROBADO | Lectura de principal rechazada |
| 05 | APROBADO | Chrome local, JS, CSS y Phaser |
| 06 | FALLIDO | Tres nombres sin resolución DNS |
| 07 | PENDIENTE | Solo navegador local probado |
| 08 | APROBADO | JWT y sesiones en HTTP y Socket.IO |
| 09 | APROBADO | Invitación y controles de pertenencia y anfitrión |
| 10 | APROBADO | Superficie web local y 404. Git público fuera del túnel |
| 11 | PENDIENTE | WSS local correcto, falta proxy real |
| 12 | APROBADO | Dos jugadores en QA |
| 13 | APROBADO | Regresión de motor y estados |
| 14 | APROBADO | Sincronización, reanudación y salas aisladas en QA |
| 15 | APROBADO | Final y revancha en QA |
| 16 | PENDIENTE | Scripts y cierre seguro probados, falta inicio HTTPS exitoso |
| 17 | APROBADO | Dos ciclos con datos persistentes conservados |
| 18 | APROBADO | Escritura de pruebas en QA aislado y SQLite temporal |
| 19 | APROBADO | Guías, contrato y seguimiento actualizados |
| 20 | APROBADO | Sin secretos reales detectados en el árbol versionado |
| 21 | PENDIENTE | Sin críticos conocidos en dependencias. Falta verificar perímetro de red y exposición externa |
| 22 | APROBADO | Huella principal idéntica |
| 23 | APROBADO | Límites registrados |
| 24 | PENDIENTE | Sin prueba desde otra red |

## Próxima actividad y control de versiones

Reintentar cuando los nombres públicos resuelvan, verificar perímetro MySQL, salud HTTPS, contenido mixto, autenticación, recursos, WSS y partida desde otra red. Solicitar revisión del propietario después. Sin autorización implícita de cierre, migración cloud ni túnel permanente.

**Summary** · 022_04 · Preparar la beta local con Quick Tunnel y comprobar aislamiento y WSS

**Description** · Integra el lanzador Windows, controles de permisos y origen, supervisión y cierre. Restringe los recursos de la beta y amplía las pruebas de Chrome con TLS local. Documenta la operación y el bloqueo DNS de los tres intentos públicos.
