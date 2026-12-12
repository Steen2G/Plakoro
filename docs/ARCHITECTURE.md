# Arquitectura de Plakoro

## Servidor

El backend usa Node.js y CommonJS. `server/server.js` carga la configuración con dotenv, configura CORS y JSON, monta cuatro grupos de [rutas HTTP](API.md) en Express y abre el puerto configurado, con 3000 como valor por defecto.

| Componente | Responsabilidad actual |
| --- | --- |
| `server/routes/` | Vincula rutas de salud, autenticación, personajes y ataques con sus controladores. |
| `server/middleware/authMiddleware.js` | Verifica el JWT de las rutas protegidas y asigna sus datos a `req.usuario`. |
| `server/controllers/` | Lee parámetros y cuerpos, llama a los servicios y construye las respuestas. El controlador de autenticación firma el JWT y el de salud consulta directamente MySQL. |
| `server/services/AuthService.js` | Registro, contraseñas con bcrypt, inicio de sesión y consulta de personajes desbloqueados. |
| `server/services/CharacterService.js` y `ModerationService.js` | Catálogo y motes. Para validar un mote, el servicio de moderación consulta una lista externa de palabras en español. |
| `server/services/AttackService.js` | Catálogo, compatibilidad, selección de ataques por perfil y favoritos por usuario. |
| `server/database/connection.js` | Exporta un grupo de conexiones `mysql2/promise` configurado por `server/config/database.js` mediante variables de entorno. |

## Registro y desbloqueo

`registrarUsuario` abre una transacción, busca el rol `JUGADOR`, calcula el hash de la contraseña, crea el usuario y asigna el rol. Comprueba que Venusaur, Charizard y Blastoise estén activos. Para cada uno crea el desbloqueo en `usuario_personaje` y el perfil en `perfil_personaje`. Confirma al terminar y revierte la transacción iniciada si ocurre un error.

La [copia de la plantilla de dados](DECISIONS.md) al desbloquear está aprobada y pendiente de implementación. El registro actual termina sin escribir en `perfil_chip`.

## Datos y comandos

`database/` contiene el [esquema, las migraciones y los catálogos](DATABASE.md). Los scripts definidos en `server/package.json` se invocan desde `server/`.

| Comando | Función |
| --- | --- |
| `npm start` | Inicia `server.js`. |
| `npm run dev` | Inicia el servidor con nodemon. |
| `npm run seed:ataques` | Importa ataques y asociaciones de personajes desde los JSON de `database/ataques/`. |
| `npm run seed:dados` | Importa caras fijas, chips y plantillas administrativas desde `database/dados/` en una única transacción. |

Los dos importadores escriben en MySQL. El de dados conserva las coincidencias, incorpora faltantes y revierte la transacción si detecta discrepancias como caras distintas o chips sobrantes.

## Componentes pendientes

Socket.IO figura como dependencia. El punto de entrada actual solo inicia Express y `server/sockets/` está vacío. Los archivos de los servicios de dados, salas, batallas, daño y estados están vacíos. El cliente previsto usa HTML, CSS, JavaScript y Phaser. Los archivos HTML, CSS y JavaScript de `client/` son todavía archivos vacíos.
