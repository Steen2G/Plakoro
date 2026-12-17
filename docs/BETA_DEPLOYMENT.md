# Operación de Plakoro · 022_04

El anfitrión usa Windows 11 x64, PowerShell, Node 24.20, npm, MySQL local y conexión saliente. Mantener el equipo encendido. Desde server instalar con **npm ci** en una instalación nueva. Para operar esta instancia usar PowerShell desde la raíz del repositorio.

## Preparación

La base local plakoro_beta ya está preparada. Nunca reinstalar sobre ella. En %LOCALAPPDATA%\Plakoro\beta mantener runtime.env con ACL privada basado en server/beta.env.example. Usar secretos aleatorios independientes de 32 bytes codificados en hexadecimal para JWT_SECRET e invitación, contraseña exclusiva y PLAKORO_RSA_FILE si procede. No cargar server/.env. El origen se determina en memoria. Guardar installer.env aparte del entorno del servicio.

En una instalación nueva, el administrador prepara una identidad local de instalación restringida al esquema nuevo y otra de juego. En una copia sin .env y sin variables heredadas, desde server, con la configuración de instalación ya disponible, ejecutar **node --env-file="$env:LOCALAPPDATA\Plakoro\beta\installer.env" scripts/beta.js --create plakoro_beta**. Si el binlog restringe triggers, detenerse antes del DDL y preparar la conexión administrativa separada con install(createTrigger) del instalador. No elevar la cuenta de juego. DDL no atómico. Bloquear al instalador al terminar. Revisar SHOW GRANTS de la identidad local de juego contra los permisos por tabla y columna de esta instancia. La huella exacta de host.js impide arrancar con privilegios diferentes. No modificar la huella sin auditar diferencias.

    .\server\scripts\ops\Setup-Beta.ps1

Setup valida la instalación existente sin recrearla. Si falta cloudflared, descarga la [versión oficial de Windows](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.1) al directorio privado y valida SHA-256 antes de ejecutarla. No necesita servicio, cuenta, dominio ni reglas entrantes. No abrir 3001, 3306 ni otros puertos. Revisar por separado la regla preexistente de MySQL con el administrador de red.

## Inicio y supervisión

    .\server\scripts\ops\Start-Beta.ps1
    .\server\scripts\ops\Status-Beta.ps1

Para uso solo en el anfitrión sustituir el inicio por **.\server\scripts\ops\Start-Beta.ps1 -LocalOnly** y abrir http://127.0.0.1:3001/juego/. Evitar solapar procesos. El inicio normal prueba salud, rutas privadas y autenticación antes de invocar el [túnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/). Compartir únicamente la URL de /juego/ devuelta tras validar HTTPS. Status indica PID de Node y del conector, puerto, comprobación MySQL, partidas activas y salud local y remota. Si SaludHTTPS es falsa, la URL detectada no acredita acceso.

## Testers

Entregar por canal privado la invitación del archivo de ejecución solo a los testers autorizados. Cada uno abre la URL en su navegador, rellena la invitación de beta, usuario, correo y contraseña propia, pulsa Registrar y luego Entrar. Seguir la [guía](BETA_USER_GUIDE.md). La invitación es transferible. El código de sala no autoriza el alta. Cerrar sesión revoca esa sesión. Para retirar acceso al grupo detener el servicio y sustituir tanto BETA_INVITE como JWT_SECRET por dos secretos nuevos e independientes antes de reiniciar. Distribuir la nueva invitación solo a quienes continúan. No hay bloqueo individual por invitación compartida.

## Cierre, recuperación y errores

    .\server\scripts\ops\Stop-Beta.ps1
    .\server\scripts\ops\Status-Beta.ps1

Avisar y dejar terminar partidas. El proceso comprueba su señal privada, detiene su hijo y cierra Live y MySQL. Reiniciar con Start y renovar el enlace. Conservar MySQL y el registro SQLite privado. No mover sesiones entre instalaciones. Ante un registro obsoleto contrastar running.json con PID, ruta y línea de comandos, confirmar ausencia de procesos asociados y de escucha en 3001 antes de apartar el registro. Nunca finalizar Node o MySQL en bloque.

Consultar los errores de PowerShell y los eventos de %LOCALAPPDATA%\Plakoro\beta\operations.log. Si falla Setup revisar dependencias, ACL, hash, credenciales y permisos. Ante fallo HTTPS verificar DNS del nombre generado, salida 443 y 7844, ausencia de configuración de túnel incompatible y disponibilidad del proveedor. El inicio intenta cerrar si no obtiene salud en unos 100 segundos. Confirmar con Status y reintentar cuando DNS funcione. No deshabilitar TLS ni el cortafuegos. Ante 403 comprobar origen e invitación, ante 429 esperar. No compartir cookies, cabeceras ni trazas de autenticación.

[Quick Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) ofrece un nombre temporal público sin garantía de disponibilidad, hasta 200 solicitudes en curso, 429 por exceso y sin SSE. La aplicación usa Socket.IO. La identidad de testers se controla en Plakoro. Quedan diferidos el túnel permanente y la migración cloud.
