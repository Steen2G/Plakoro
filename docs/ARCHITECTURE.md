# Arquitectura de Plakoro

## Servidor

El backend usa Node.js y CommonJS. `server/server.js` carga la configuración con dotenv, configura CORS y JSON, monta cinco grupos de [rutas HTTP](API.md) en Express y abre el puerto configurado, con 3000 como valor por defecto.

| Componente | Responsabilidad actual |
| --- | --- |
| `server/routes/` | Vincula rutas de salud, autenticación, personajes, ataques y dados con sus controladores. |
| `server/middleware/authMiddleware.js` | Verifica el JWT y consulta el estado, nombre y roles actuales en MySQL antes de construir `req.usuario`. |
| `server/controllers/` | Lee parámetros y cuerpos, llama a los servicios y construye las respuestas. El controlador de autenticación firma el JWT y el de salud consulta directamente MySQL. |
| `server/services/AuthService.js` | Registro, contraseñas con bcrypt, inicio de sesión y consulta de personajes desbloqueados. |
| `server/services/CharacterService.js` y `ModerationService.js` | Catálogo y motes. Para validar un mote, el servicio de moderación consulta una lista externa de palabras en español. |
| `server/services/AttackService.js` | Catálogo, compatibilidad, selección de ataques por perfil y favoritos por usuario. |
| `server/database/connection.js` | Exporta un grupo de conexiones `mysql2/promise` configurado por `server/config/database.js` mediante variables de entorno. |

## Registro y desbloqueo

`registrarUsuario` abre una transacción, busca el rol `JUGADOR`, calcula el hash de la contraseña, crea el usuario y asigna el rol. Comprueba que Venusaur, Charizard y Blastoise estén activos. Para cada uno crea el desbloqueo en `usuario_personaje` y el perfil en `perfil_personaje`. Confirma al terminar y revierte la transacción iniciada si ocurre un error.

Desde 18.7.9-G, `AuthService` conserva cada `insertId` de perfil. Solicita los personajes activos con `ORDER BY id_pj FOR UPDATE` antes de insertar las relaciones que los referencian. Con los tres perfiles creados, llama secuencialmente a `DiceService.inicializarDadosPerfil(idUsuario, idPerfil, conexion)` usando su propia conexión. Exige tres resultados con `configuracion_completa === true`. Solo `AuthService` confirma, revierte y libera. Un fallo conserva la causa técnica y cancela el alta completa. El login y las consultas mantienen intactos los perfiles.

## Servicio de dados

`server/services/DiceService.js` ofrece [nueve funciones internas](API.md#dados). Las consultas del personaje no requieren desbloqueo y omiten los perfiles. Las del perfil exigen propietario, desbloqueo y personaje activo. El servicio reconstruye las caras por tipo e identificador ascendente, sin depender del orden del cuerpo JSON. Las lecturas no inicializan perfiles.

Las tres operaciones de modificación comparten controles y persistencia. La inicialización puede participar en una transacción externa, de modo que el registro incluye el perfil y sus chips en una sola confirmación. Se documentan los [bloqueos y sus límites](DATABASE.md#transacciones-de-dados-del-perfil). El servicio no genera tiradas ni valida costes de combate.

Desde 18.7.9-F.1, tras comprobar el perfil y la partida, la inicialización valida los chips existentes con el catálogo vigente sin consultar la plantilla. La necesita si el perfil está vacío. El restablecimiento siempre la requiere. El llamador conserva el control de las transacciones externas incluso cuando falla la validación. Las pruebas de integración y concurrencia usaron conexiones independientes en un esquema temporal de MySQL.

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

Socket.IO figura como dependencia. El punto de entrada actual solo inicia Express y `server/sockets/` está vacío. Siguen pendientes los servicios de salas, batallas, daño y estados. El cliente previsto usa HTML, CSS, JavaScript y Phaser. Los archivos HTML, CSS y JavaScript de `client/` son todavía archivos vacíos.

## Herramienta administrativa de perfiles existentes

[Inicializar dados de perfiles](../server/scripts/inicializarDadosPerfiles.js) es una utilidad independiente del servidor y del login. Recibe una conexión del pool, consulta perfiles y asociaciones en orden de identificador y transforma las filas en la entrada de `DiceService.validarConfiguracionDados`. Esta función pública admite una conexión externa, por lo que las lecturas del diagnóstico comparten la misma instantánea.

El modo predeterminado `--dry-run` usa una transacción de solo lectura. El modo `--apply --database=<destino>` comprueba la identidad de la base, vuelve a leer con bloqueos y valida el conjunto antes de modificarlo. Solo invoca `inicializarDadosPerfil` para perfiles vacíos. Verifica las asociaciones y la conservación de perfiles completos antes del único COMMIT. Véase el [procedimiento administrativo](DATABASE.md#inicialización-administrativa-de-perfiles).

En [18.7.9-H.1](tasks/history/018_7_9_H_1.md) se utilizó la herramienta existente para equipar por única vez los nueve perfiles anteriores a la integración del registro. Se comprobaron 108 asociaciones con las plantillas y se reconstruyeron los 27 Enekoro con `DiceService.obtenerDadosPerfil`. La segunda aplicación conservó las asociaciones y fechas. El flujo de registro sigue a cargo de AuthService.

## Validación de 18.7.9-I

El [flujo integral](../server/tests/integration/integralDados.mysql.js) ejercita el importador, el registro, la autenticación, la personalización, la herramienta administrativa y el restablecimiento en un esquema desechable. La [auditoría de lectura](../server/tests/integration/auditoriaDados.mysql.js) compara la instalación de referencia con H.1 y vincula las consultas del servicio a una única conexión de solo lectura durante la prueba.

Las [cinco rutas de dados](API.md#rutas-de-dados) separan el control HTTP del servicio. Quedan pendientes las pruebas de carga y la coordinación transaccional con el futuro inicio de partidas.

## Revalidación HTTP desde 18.7.10-A

`verificarToken` sigue siendo una exportación CommonJS. Valida Bearer, firma HS256, expiración y formato de los datos antes de usar el pool. Recupera identidad y roles con una sentencia parametrizada por solicitud. La consulta del login obtiene también datos para verificar la contraseña y no se reutiliza en esta ruta. El middleware solo pasa al controlador `id_usuario`, `nombre_usuario` y `roles` actuales. No hay caché ni acceso alternativo basado exclusivamente en datos firmados.

La siguiente solicitud protegida observa la suspensión o el cambio de roles ya confirmado. Una cuenta reactivada puede reutilizar el JWT mientras conserve su validez. Este mecanismo no cancela solicitudes que ya superaron el middleware ni gestiona conexiones persistentes.

La política de V1 usa `usuarios.estado` y el atributo `activo` de los recursos correspondientes. Se aprobó `POST /api/dados/perfil/:id_perfil/restablecer` mediante `restablecerDadosPerfil(idUsuario, idPerfil)`. 18.7.10-B unificó los [bloqueos de modificaciones](GAME_RULES.md#cambios-de-configuración-durante-partidas). Los favoritos conservan su independencia de la partida.

## Bloqueo compartido de perfiles (18.7.10-B)

`server/utils/ProfileGuard.js` exporta `ErrorProfileGuard`, `usuarioEnPartidaActiva(idUsuario, conexion)` y `verificarUsuarioSinPartidaActiva(idUsuario, conexion)`. El primero de los métodos devuelve un booleano; el segundo lanza `USUARIO_EN_PARTIDA` si corresponde. AttackService usa el segundo; DiceService usa el booleano y conserva su error de dominio. El módulo utiliza la conexión recibida y no administra transacciones ni escribe datos. Los servicios mantienen sus propias transacciones. La herramienta masiva conserva su consulta independiente.

La consulta con FOR UPDATE conserva el criterio de DiceService y sustituye la lectura anterior de AttackService. Por sí sola no garantiza exclusión frente al inicio concurrente de partidas. [D19-05](DECISIONS.md) aprueba coordinar los servicios mediante bloqueos transaccionales comunes sobre filas de usuarios en MySQL. Adquirirlas en orden determinista antes de los perfiles sigue siendo una propuesta. El protocolo concreto y su implementación quedan pendientes.

## Servidor Postman aislado

Cuando se ejecuta directamente, server.js conserva el arranque del servidor de desarrollo. Al importarlo exporta la app sin abrir puertos. El [lanzador local](../server/tests/manual/servidorPostman.js) valida la ruta privada, las ACL, el manifiesto, la identidad MySQL y las dos entradas exactas de SHOW GRANTS. Antes de cargar la aplicación sustituye el módulo de conexión en su proceso por el pool restringido, fija el secreto efímero y escucha solo en `127.0.0.1:3001`. Una instancia adicional debe fallar si el puerto está ocupado.

Desde `server`, ejecutar `node tests/manual/auditarPostman.js` con el entorno preparado y las plantillas iniciales. Para una sesión interactiva usar `node tests/manual/servidorPostman.js` y detener con Ctrl+C. Para ejecutar la colección local o la suite automatizada, detener primero ese servidor. Cada programa inicia y cierra su propia instancia. La colección usa un entorno local de corta duración en el directorio privado. No importar el manifiesto en Postman ni subirlo al repositorio.
