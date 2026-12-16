# Operación de la beta cerrada

## Preparación privada

Usar una sola instancia Node 24.20 con npm 11 y MySQL local compatible con el esquema consolidado. Ejecutar desde server en una copia limpia sin .env y sin variables heredadas de otra instalación. Instalar con npm ci. Guardar fuera del repositorio dos configuraciones privadas basadas en beta.env.example, con permisos exclusivos. Una es temporal de instalación, la otra es para el proceso de juego. No usar cuentas ni secretos de la principal. Si el servidor exige clave pública de MySQL, indicar PLAKORO_RSA_FILE con ruta local protegida.

El aprovisionamiento persistente, las altas de cuentas técnicas, los privilegios y la publicación exigen autorización separada. El instalador necesita permisos de creación de esquema, tablas, triggers y carga exclusivamente sobre el destino nuevo. Para juego provisionar por separado una cuenta local sin DDL ni administración, con permisos de aplicación equivalentes a los de QA restringidos al nuevo esquema. No ejecutar los scripts históricos de permisos sobre la principal.

Con autorización y variables DB_* de instalación usar `node --env-file=RUTA_PRIVADA scripts/beta.js --create plakoro_beta`. El nombre debe coincidir con DB_NAME. Se admite un sufijo alfanumérico en minúsculas tras otro guion bajo. Falla si ya existe. Compara la estructura consolidada con el último punto de 019_12, carga solo catálogos permitidos y ejecuta los dos importadores. No ejecutar seed.sql directamente porque contiene USE de la principal. No reaplicar migraciones heredadas. En caso de fallo, aislar el destino parcial y diagnosticar antes de usar otro nombre nuevo. No hay borrado automático.

## Acceso

En la configuración de juego fijar PLAKORO_MODE=beta y BETA_ORIGIN con el origen HTTPS canónico exacto sin barra final. Usar dos secretos aleatorios distintos de 32 bytes codificados en hexadecimal para JWT_SECRET y BETA_INVITE. Comunicar solo la invitación mediante canal privado. Es compartida y transferible. Cambiarla restringe futuros accesos, las sesiones existentes duran hasta expiración o revocación. Usar también restricción de red privada para los invitados. No registrar cuerpos, cookies ni encabezados de autenticación.

Node escucha únicamente en loopback. Usar un proxy en la misma máquina de confianza, un solo salto, sin CDN intermedia. Rechazar hosts desconocidos y conexiones sin TLS, preservar Origin, sobrescribir las cabeceras reenviadas y no almacenar respuestas en caché. Ejemplo parcial nginx para un servidor TLS ya autorizado con certificado válido y server_name igual al dominio de BETA_ORIGIN. Configurar el puerto de Node igual que en el archivo privado.

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 60s;
}
```

No exponer los puertos de Node o MySQL ni servir archivos SQLite. Proteger la cuenta del sistema y .plakoro-sessions. En red local de desarrollo omitir PLAKORO_MODE o usar local, con configuración independiente y esquema aislado. El arranque escribe presencia.

## Arranque y recuperación

En un proceso limpio de credenciales administrativas ejecutar `node --env-file=RUTA_JUEGO server.js`. Verificar GET /api/health a través del origen previsto, cookie Secure, rechazo de origen e invitación incorrectos y reconexión WSS de dos invitados en /juego/. El diagnóstico / permanece disponible. Usar /juego/ para las altas y el acceso privado. Anunciar mantenimiento, dejar acabar partidas, enviar SIGINT o SIGTERM y esperar salida antes de reiniciar. No solapar procesos.

Ante fallo retirar acceso en el proxy, detener la instancia y preservar evidencia saneada. Recuperar la versión compatible con el esquema y la configuración privada. No mezclar SQLite entre instalaciones ni restaurar sesiones revocadas. Si se pierde el registro de sesiones, volver a autenticar. Validar integridad y salud antes de reabrir. Restauraciones de datos, rotación de credenciales y modificaciones de privilegios requieren decisión del propietario.
