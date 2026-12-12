# API HTTP

Inventario de las rutas montadas por `server/server.js` y definidas en `server/routes/`. Los cuerpos de solicitud usan JSON. Las rutas protegidas esperan el encabezado `Authorization: Bearer <token>`. El middleware devuelve 401 si falta el token, es inválido o ha caducado.

## Acceso público

| Método | Ruta | Solicitud y resultado correcto |
| --- | --- | --- |
| GET | `/api/health` | 200 con el estado del servidor y de la conexión a MySQL. |
| POST | `/api/auth/register` | Recibe `nombre_usuario`, `correo` y `password`. Devuelve 201 con `usuario`. |
| POST | `/api/auth/login` | Recibe `identificador` (usuario o correo) y `password`. Devuelve 200 con `token` y `usuario`. |

El registro valida un nombre de 3 a 30 caracteres, un correo con formato válido de hasta 120 caracteres y una contraseña de al menos 8 caracteres. Los duplicados de usuario o correo producen un 409. El inicio de sesión devuelve 401 ante credenciales inválidas y 403 ante una cuenta suspendida con credenciales correctas.

## Usuario y personajes con JWT

| Método | Ruta | Solicitud y resultado correcto |
| --- | --- | --- |
| GET | `/api/auth/verify` | 200 con identificador, nombre y roles del token. |
| GET | `/api/auth/personajes` | 200 con el total y los personajes activos desbloqueados del usuario, incluidos perfil y mote. |
| GET | `/api/personajes` | 200 con el catálogo activo y los conteos de personajes bloqueados y desbloqueados. |
| PUT | `/api/personajes/:id_pj/mote` | Recibe `mote` como texto de 1 a 60 caracteres tras quitar espacios exteriores, o `null` para retirarlo. Devuelve 200 con `perfil`. |

## Ataques con JWT

| Método | Ruta | Solicitud y resultado correcto |
| --- | --- | --- |
| GET | `/api/ataques` | 200 con el catálogo activo y los personajes compatibles. |
| GET | `/api/ataques/personaje/:id_pj` | 200 con el personaje y sus ataques disponibles. |
| GET | `/api/ataques/perfil/:id_perfil` | 200 con el perfil propio, cuatro posiciones, totales y `configuracion_completa`. |
| PUT | `/api/ataques/perfil/:id_perfil` | Recibe `ataques`, un arreglo de cuatro identificadores numéricos distintos en orden de posición. Devuelve 200 con la configuración. |
| GET | `/api/ataques/favoritos` | 200 con los ataques favoritos activos del usuario cuyo elemento está activo. |
| POST | `/api/ataques/favoritos/:id_ataque` | 201 con el ataque agregado a favoritos. |
| DELETE | `/api/ataques/favoritos/:id_ataque` | 200 con el identificador del ataque y `favorito` en falso. |

Al configurar ataques, el controlador responde con 400 por datos inválidos, 404 por perfil no disponible, 409 por participación activa en partida y 422 por ataques incompatibles o no disponibles.

## Dados

La aplicación todavía no expone rutas de dados ni de plantillas administrativas. La tarea 18.7.9-A conserva la API actual.
