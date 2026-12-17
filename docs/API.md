# API HTTP

Inventario de las rutas montadas por `server/server.js` y definidas en `server/routes/`. Los cuerpos de solicitud usan JSON. Las rutas protegidas aceptan la cookie HttpOnly de sesión o un único Bearer vigente registrado, nunca ambos. El middleware devuelve 401 si falta el token, es inválido o ha caducado.

## Autenticación de rutas protegidas

Desde 022_01 el navegador envía automáticamente la cookie de host plakoro_session, Path=/, SameSite=Strict, HttpOnly y Secure si se usa TLS directo. Usar el mismo origen. En clientes de API conservar el almacén de cookies y quitar Authorization al usarlo. Se mantiene el transporte Bearer para clientes que gestionen la misma sesión registrada. Las credenciales anteriores a 022_01 requieren un nuevo login. El servidor rechaza orígenes ajenos y solicitudes de navegador entre sitios o puertos. El identificador opcional X-Plakoro-User evita aplicar operaciones desde una pestaña cuya cuenta haya cambiado. No concede acceso.

POST /api/auth/logout cierra la sesión presentada y POST /api/auth/logout-all revoca las de la cuenta verificada. Devuelven 200 con estado OK y borran la cookie. Al iniciar sesión se reemplaza la anterior del navegador, compartida por sus pestañas. Usar contextos independientes para dos jugadores. Un fallo de transporte requiere comprobar el resultado antes de asumir que el cierre se confirmó.

Se verifica HS256, la expiración obligatoria, el formato del nombre y los roles del emisor y un identificador numérico entero positivo dentro del rango INT con signo. Un token inválido o vencido se rechaza antes de consultar MySQL. No se modificó la duración configurada por el login.

Tras la verificación, una consulta obtiene el nombre, el estado y los roles actuales. Una cuenta activa puede tener cero roles. Los roles del JWT reflejan su emisión y pueden diferir de los devueltos por `/api/auth/verify`. Los cambios confirmados se observan en la siguiente solicitud. Una suspensión impide el acceso y una reactivación permite reutilizar el mismo JWT vigente. No se interrumpen las peticiones que ya pasaron el control.

Los códigos son internos. El cuerpo de error conserva únicamente `estado` igual a `ERROR` y `mensaje` público.

| HTTP | Código interno | Motivo |
| --- | --- | --- |
| 401 | TOKEN_REQUERIDO | Credencial ausente o vacía |
| 401 | TOKEN_INVALIDO | Formato, firma, algoritmo o contenido incorrecto |
| 401 | TOKEN_EXPIRADO | Expiración alcanzada |
| 401 | USUARIO_NO_AUTENTICADO | Usuario ausente, mismo mensaje público que para token inválido |
| 403 | USUARIO_SUSPENDIDO | Cuenta suspendida |
| 403 | ESTADO_NO_PERMITIDO | Estado desconocido |
| 503 | AUTENTICACION_NO_DISPONIBLE | Fallo de conexión o indisponibilidad reconocida de MySQL |
| 500 | ERROR_INTERNO | Configuración ausente o fallo inesperado |

## Acceso público

| Método | Ruta | Solicitud y resultado correcto |
| --- | --- | --- |
| GET | `/api/health` | 200 con el estado del servidor y de la conexión a MySQL. |
| POST | `/api/auth/register` | Recibe `nombre_usuario`, `correo` y `password`. Devuelve 201 con `usuario`. |
| POST | `/api/auth/login` | Recibe `identificador` (usuario o correo) y `password`. Devuelve 200 con `usuario` y Set-Cookie. El JWT queda fuera del JSON. |

El registro valida un nombre de 3 a 30 caracteres, un correo con formato válido de hasta 120 caracteres y una contraseña de al menos 8 caracteres y hasta 72 bytes UTF-8. Los duplicados de usuario o correo producen un 409. El inicio de sesión devuelve 401 ante credenciales inválidas y 403 ante una cuenta suspendida con credenciales correctas.

Desde 18.7.9-G, `POST /api/auth/register` devuelve 201 tras confirmar el rol JUGADOR, los tres desbloqueos y perfiles y las 36 asociaciones de dados. Devuelve `estado` igual a `OK`, `mensaje` igual a «Usuario registrado correctamente.» y `usuario` con solo `id_usuario`, `nombre_usuario` y `correo`. Los nueve Enekoro quedan guardados y se omiten del cuerpo.

Si falla la inicialización, incluida una plantilla inválida, se revierte el registro. El controlador devuelve 500 con `estado` igual a `ERROR` y el mensaje «Ocurrió un error interno al registrar el usuario.». El login y la consulta de personajes no inicializan dados.

## Usuario y personajes con JWT

| Método | Ruta | Solicitud y resultado correcto |
| --- | --- | --- |
| GET | `/api/auth/verify` | 200 con identificador, nombre y roles actuales de MySQL. |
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

Express monta cinco rutas de dados con JWT revalidado. El catálogo activo puede consultarse sin desbloqueo. Estas son las funciones internas de `server/services/DiceService.js`.

| Función asíncrona | Retorno |
| --- | --- |
| `obtenerCarasFijas(idPj)` | Arreglo de seis caras fijas ordenadas con `numero_dado`. |
| `obtenerCatalogoChips(idPj)` | Arreglo de chips disponibles, ordenados por identificador. |
| `obtenerDadosPersonaje(idPj)` | `personaje`, `caras_fijas`, `chips`, `configuracion_predeterminada` y totales `total_caras_fijas`, `total_chips`, `total_circulares`, `total_cuadrados`. |
| `obtenerDadosPredeterminados(idPj)` | Personaje y selección reconstruida de la plantilla vigente. |
| `obtenerDadosPerfil(idUsuario, idPerfil)` | Perfil autorizado y selección reconstruida, incluso vacía o parcial. |
| `validarConfiguracionDados(idPj, dados, conexion?)` | Selección validada sin escrituras. Usa la conexión recibida o el grupo del proyecto. |
| `configurarDadosPerfil(idUsuario, idPerfil, dados)` | Perfil y selección guardada. |
| `inicializarDadosPerfil(idUsuario, idPerfil, conexion?)` | Copia la plantilla si el perfil está vacío. Si ya tiene chips, valida esa selección sin leer la plantilla. Conserva la selección válida y rechaza la parcial o inválida. Con conexión externa devuelve el resultado provisional dentro de la transacción del llamador. |
| `restablecerDadosPerfil(idUsuario, idPerfil)` | Perfil con la selección de la plantilla vigente. |

### Entrada y salida

Los identificadores de usuario, personaje y perfil aceptan enteros positivos seguros o cadenas de dígitos decimales que representen esos enteros. El controlador pasa `body.dados` al servicio. Tanto los números de dado como los identificadores de chips deben ser números enteros positivos en JSON. Ejemplo para una instancia concreta.

```json
{"dados":[
  {"numero_dado":1,"chips":[37,40,46,47]},
  {"numero_dado":2,"chips":[38,42,48,49]},
  {"numero_dado":3,"chips":[39,44,50,51]}
]}
```

- `personaje` contiene `id_pj`, `nombre`, `id_elemento` y `elemento_principal`. El perfil autorizado incluye `id_perfil`, `id_usuario`, `id_pj`, `nombre` y `mote`.
- Cada chip disponible incluye `id_chip`, `tipo_chip`, `energias`, `cantidad_energia` y `disponible`.
- La selección incluye `dados`, `configuracion_completa`, `total_equipados` (filas registradas), `total_disponibles` (catálogo utilizable), `chips_sin_equipar` y `chips_no_disponibles` (pares de dado y chip registrados que no pueden usarse).
- Cada dado tiene `numero_dado`, `completo` y seis objetos en `caras`. Un perfil vacío conserva sus dos caras fijas por dado. Las posiciones vacantes y las referencias inutilizables quedan vacías. Los duplicados de energía de un cuadrado se conservan.

Ejemplos de cara fija, cuadrado de energía doble y posición vacía en perfiles distintos.

```json
[
  {"numero_cara":1,"tipo":"FIJA","id_chip":null,"energias":["AGUA"]},
  {"numero_cara":5,"tipo":"CUADRADO","id_chip":10,"energias":["AGUA","AGUA"]},
  {"numero_cara":6,"tipo":null,"id_chip":null,"energias":null}
]
```

### Errores del servicio y del controlador

| Error en `error.message` | HTTP | Condición |
| --- | ---: | --- |
| `ID_USUARIO_INVALIDO` | 400 | Identificador de usuario inválido. |
| `ID_PERSONAJE_INVALIDO` | 400 | Identificador de personaje inválido. |
| `ID_PERFIL_INVALIDO` | 400 | Identificador de perfil inválido. |
| `PERSONAJE_NO_DISPONIBLE` | 404 | Personaje ausente, inactivo o con elemento principal inactivo. |
| `PERFIL_NO_DISPONIBLE` | 404 | Perfil ausente, ajeno, sin desbloqueo o con personaje inactivo. |
| `CONFIGURACION_DADOS_INVALIDA` | 400 | Entrada sin arreglo, número de dado inválido o identificador de chip de formato inválido. |
| `CANTIDAD_DADOS_INVALIDA` | 400 | El arreglo debe contener tres dados. |
| `DADOS_DUPLICADOS` | 400 | Número de dado repetido. |
| `CANTIDAD_CHIPS_INVALIDA` | 400 | Falta el arreglo de cuatro chips por dado o su longitud es incorrecta. |
| `DISTRIBUCION_CHIPS_INVALIDA` | 422 | Falta la distribución de dos circulares y dos cuadrados. |
| `CHIPS_DUPLICADOS` | 400 | Chip repetido dentro del perfil. |
| `CHIPS_NO_DISPONIBLES` | 422 | Chip inexistente, ajeno, inactivo o con energía inválida o inactiva. |
| `CARAS_FIJAS_INVALIDAS` | 500 | Caras ausentes, inactivas o incompatibles con el catálogo. |
| `PLANTILLA_PREDETERMINADA_INVALIDA` | 500 | Plantilla ausente, parcial o inválida al consultarla, inicializar un perfil vacío o restablecerlo. |
| `PERFIL_DADOS_INCOMPLETO` | 409 | Inicialización sobre selección parcial o inválida, o discrepancia al releer lo guardado. |
| `USUARIO_EN_PARTIDA` | 409 | Participación en preparación o en curso. |
| `ERROR_INTERNO` | 500 | Fallo inesperado. El controlador deberá emitir un mensaje genérico. |

Solo se traducen los códigos conocidos. Nunca devolver al cliente el objeto de error, su causa, la traza ni los detalles del controlador de MySQL.

## Rutas de dados

Las cinco rutas usan `verificarToken`. La identidad se obtiene de `req.usuario.id_usuario`. Los identificadores de la URL son cadenas de dígitos cuyo valor debe estar entre 1 y 2147483647. Los GET no requieren cuerpo. Se responde 200 con `estado` igual a OK y `datos` con el resultado del servicio. Los errores del controlador devuelven `estado`, `codigo` y `mensaje`. Los fallos 500 se reducen a ERROR_INTERNO. Los errores del middleware de autenticación conservan su propio contrato.

En PUT y POST con contenido bajo `/api/dados` se requiere `application/json`. Tipo ausente o incompatible con contenido produce 415, incluido el transporte por bloques. JSON mal formado produce 400, exceso de tamaño 413 y codificación o charset no admitidos 415. El manejador del parser actúa antes de la autenticación. El control de tipo del router actúa después de ella.

### GET /api/dados/personaje/:id_pj

- Invocar `obtenerDadosPersonaje(req.params.id_pj)` para un personaje activo. No requiere perfil ni desbloqueo.
- La respuesta incluye `personaje` con id_pj, nombre, id_elemento y elemento_principal, `caras_fijas`, `chips`, `configuracion_predeterminada` y los cuatro totales descritos en la tabla del servicio. Los chips incluyen id_chip, tipo_chip, energias, cantidad_energia y disponible.
- 400 por `ID_PERSONAJE_INVALIDO`, 404 por `PERSONAJE_NO_DISPONIBLE`, 500 por `CARAS_FIJAS_INVALIDAS`, `PLANTILLA_PREDETERMINADA_INVALIDA` o `ERROR_INTERNO`.
- Probar personaje sin desbloquear, catálogo activo y filtrado, seis caras fijas, totales, plantilla incluida, parámetro mal formado, baja del personaje o elemento e incoherencia del catálogo.

### GET /api/dados/personaje/:id_pj/predeterminados

- Invocar `obtenerDadosPredeterminados(req.params.id_pj)` con los mismos requisitos de autenticación y actividad del catálogo. No necesita desbloqueo.
- La respuesta contiene `personaje` y los campos de selección al mismo nivel, sin el inventario completo. La selección contiene `dados`, `configuracion_completa`, `total_equipados`, `total_disponibles`, `chips_sin_equipar` y `chips_no_disponibles`.
- 400 por `ID_PERSONAJE_INVALIDO`, 404 por `PERSONAJE_NO_DISPONIBLE`, 500 por `CARAS_FIJAS_INVALIDAS`, `PLANTILLA_PREDETERMINADA_INVALIDA` o `ERROR_INTERNO`.
- Probar distribución aprobada, orden estable, doce chips y seis de reserva, independencia de una personalización, plantilla ausente o parcial, chips inactivos, personaje inexistente y ausencia de escrituras.

### GET /api/dados/perfil/:id_perfil

- Invocar `obtenerDadosPerfil(req.usuario.id_usuario, req.params.id_perfil)`. El servicio comprueba propiedad y desbloqueo. Las consultas pueden realizarse durante una partida.
- La respuesta incluye `perfil` con id_perfil, id_usuario, id_pj, mote y nombre, más los campos de selección. Devuelve 200 también para una selección vacía o parcial con el indicador de completitud correspondiente. No inicializa ni repara.
- 400 por `ID_PERFIL_INVALIDO` o `ID_USUARIO_INVALIDO`, 404 por `PERFIL_NO_DISPONIBLE` o `PERSONAJE_NO_DISPONIBLE`, 500 por `CARAS_FIJAS_INVALIDAS` o `ERROR_INTERNO`. Usar el mismo mensaje para perfil ajeno e inexistente.
- Probar propietario y tercero, pérdida de desbloqueo, personaje inactivo, perfil inexistente, selección válida, incompleta o con chip desactivado, lectura en partida y conservación de la fecha.

### PUT /api/dados/perfil/:id_perfil

- Invocar `configurarDadosPerfil(req.usuario.id_usuario, req.params.id_perfil, req.body.dados)`. Mismas comprobaciones de perfil que GET. Sustitución completa mediante el objeto JSON de [entrada y salida](#entrada-y-salida). Tres dados numerados 1 a 3, cuatro identificadores numéricos por dado, doce distintos en total, dos circulares y dos cuadrados por dado, todos disponibles para el personaje.
- Responder tras COMMIT con `perfil` y la selección reconstruida al mismo nivel. Una selección idéntica conserva la fecha. La distribución de 17 y 7 energías es propia de las plantillas y no se impone a la personalización.
- 400 por `ID_PERFIL_INVALIDO`, `ID_USUARIO_INVALIDO`, `CONFIGURACION_DADOS_INVALIDA`, `CANTIDAD_DADOS_INVALIDA`, `DADOS_DUPLICADOS`, `CANTIDAD_CHIPS_INVALIDA` o `CHIPS_DUPLICADOS`. 404 por `PERFIL_NO_DISPONIBLE` o `PERSONAJE_NO_DISPONIBLE`. 409 por `USUARIO_EN_PARTIDA` o `PERFIL_DADOS_INCOMPLETO`. 422 por `CHIPS_NO_DISPONIBLES` o `DISTRIBUCION_CHIPS_INVALIDA`. 500 por `CARAS_FIJAS_INVALIDAS` o `ERROR_INTERNO`.
- Probar persistencia y relectura, repetición en otro orden, cuerpo ausente o incompleto, propiedad, duplicados, tipos y cantidades, chips ajenos o inactivos, perfil sin desbloqueo, PREPARACION y EN_CURSO incluso con otro perfil, FINALIZADA y CANCELADA, reversión tras fallo y dos solicitudes concurrentes.

### POST /api/dados/perfil/:id_perfil/restablecer

Invoca `restablecerDadosPerfil(req.usuario.id_usuario, req.params.id_perfil)` y devuelve el perfil y la selección vigente. Acepta solicitud sin cuerpo o un objeto JSON vacío. Rechaza campos adicionales con 400, perfil ajeno con 404, partida activa con 409 y fallos internos con 500.

18.7.10-B implementó el [criterio de bloqueo](GAME_RULES.md#cambios-de-configuración-durante-partidas) de ataques y Enekoro. Los favoritos se podrán modificar durante partidas. La política de eliminación lógica de V1 no añade rutas de administración.

## Validación HTTP de 18.7.10-B

`PUT /api/ataques/perfil/:id_perfil` devuelve 409 con `codigo: USUARIO_EN_PARTIDA` para PREPARACION y EN_CURSO, incluso con desconexión. Se comprobaron 200 sin partida activa y tras finalizar, 404 para perfil ajeno, 401 sin JWT y 403 para cuenta suspendida. GET del perfil devuelve 200 durante partida y POST de favorito devuelve 201.

## Política de salas aprobada en 19.11

- Crear e ingresar en sala privada con identidad activa. El ingreso exige código y autenticación. Comprobar capacidad, membresía exclusiva y rol en el servidor.
- Permitir selección propia y preparación. Solo el host podrá iniciar tras revalidar ambos perfiles, preparación y conexiones. En lobby compartir el estado de preparación sin revelar personaje, ID de perfil, mote, ataques ni Enekoro. Filtrar en servidor respuestas HTTP, mensajes Socket.IO, eventos, errores y logs. Solo tras confirmar la creación revelar personaje, mote congelado, estadísticas públicas y cuatro ataques. Compartir resultados de tiradas sin exponer la configuración interna de Enekoro.
- Diferenciar salida, rendición, abandono y cierre. Revalidar permisos, hacer idempotentes las escrituras HTTP y notificar por Socket.IO después del COMMIT. Revocar suscripciones al perder autorización.
- Autenticar reconexiones y restaurar solo el estado autorizado. Consultar historial exige membresía actual y participación en cada partida. Reingresar permite recuperar el propio mientras exista la sala. Tras eliminarla no queda historial. Aplicar las [reglas de expiración](GAME_RULES.md) según DF19-51 y DF19-52. Si ambos están desconectados al primer vencimiento efectivo, cancelar sin ganador y eliminar atómicamente la sala con todos sus registros funcionales, sin esperar al segundo vencimiento.

El código de doce caracteres sigue el [alfabeto aprobado](GAME_RULES.md) y permanece válido mientras exista la sala. No ofrecer regeneración manual ni expulsión unilateral del invitado. Crear e ingresar requieren revalidación transaccional. Recuperar la membresía existente de forma idempotente. Si el host sale del lobby, terminar ambas membresías, eliminar la sala y devolver al invitado al menú principal.

## Salas 19 · Contrato local

Prefijo `/api/salas/` con JWT. POST recibe un objeto JSON y GET utiliza parámetros de consulta. Respuesta correcta HTTP 200 con estado OK y datos. La ruta actual devuelve datos null sin membresía. Los errores de sala utilizan estado ERROR y codigo. Se rechazan campos adicionales, identificadores no positivos y tipos incorrectos. Las operaciones de salida y cierre aceptan número cero si no hubo partidas.

| Método | Ruta | Campos |
|---|---|---|
| POST | crear | Objeto vacío. Recupera la sala vigente si existe |
| POST | ingresar | codigo de 12 símbolos. Se recortan extremos y se normaliza a mayúsculas |
| GET | actual | Sin parámetros. Sala, miembros, selección propia y partida activa autorizada |
| POST | perfil | sala, perfil propio o null |
| POST | preparar | sala, listo booleano |
| POST | iniciar | sala, numero consecutivo esperado. Repetir el mismo número recupera el ID |
| POST | rendirse, abandonar | sala, partida activa exacta |
| POST | salir, cerrar | sala, numero de la última partida observada. Invitado y host respectivamente |
| GET | historial | sala. Opcionales antes y limite. Número descendente exclusivo, 20 por defecto y máximo 50 |
| GET | partida | sala, partida. Requiere participación y membresía actual |
| GET | eventos | sala, partida. Opcionales limite y cursor conjunto fecha y evento. Orden ascendente, 100 por defecto y máximo 200 |

El cursor de eventos utiliza fecha UTC con seis decimales de segundo e ID decimal de la última fila. El cliente obtiene ambos como fecha e id. Los errores incluyen 400 por formato, 401 por JWT, 403 por rol o suspensión, 404 por falta de acceso, 409 por estado incompatible, 413 por tamaño, 429 por frecuencia y 500 por fallo interno. Las escrituras comparten una ventana por IP de 60 s con 30 intentos para ingreso, registro y login en conjunto y 300 para el resto. Cuerpo JSON limitado a 32 KiB.

Socket.IO usa la cookie y admite auth.token solo como transporte exclusivo de una sesión registrada. auth.user, cuando se incluye, debe coincidir con el ID en texto. Se asocia automáticamente a la identidad. No acepta órdenes del cliente. El evento sala comunica la vista común autorizada y estado la vista individual equivalente a actual. Un valor null revoca la vista. resultado informa al ganador tras confirmar el desenlace, incluso si el host eliminó la sala. Al reconectar, volver a consultar actual e historial. Las vistas pueden agrupar transiciones. El servidor limita a doce las conexiones locales por cuenta. El navegador solo conserva el identificador de usuario en sessionStorage.

Colección en server/tests/manual/Salas19.postman_collection.json. Usar una sesión local vigente sin duplicar la cookie y usar los identificadores devueltos por la instancia. Para iniciar se necesitan dos conexiones Socket.IO activas. El código de invitación no sustituye el JWT.

## Combate 020_02

Todas las rutas bajo /api/salas requieren JWT válido y cuenta activa. El cuerpo JSON es estricto. El usuario procede de la sesión. La versión inicial puede ser cero.

| Operación | Entrada y resultado |
|---|---|
| GET actual | Sala propia y partida activa. Tomar id_sala, partida.id_partida y partida.turno. |
| POST declarar | sala, partida, turno, version y posicion enteros. Devuelve id_partida, turno, posicion y nueva version. No renueva el plazo. |
| POST tirar | sala, partida, turno y version actualizados. Devuelve id_partida, turno siguiente, version y ultima, o resultado de victoria e id_ganador. La resolución completa es atómica. |
| GET partida | sala y partida. Detalle actual o final, incluidos jugadores, estados, PS y última tirada. |
| GET eventos | sala y partida. Cursor fecha y evento, límite opcional. Cada evento incluye tipo_evento y detalle público cuando procede. |

Turno contiene numero, activo (usuario), dados (cantidad), version, fase (DECLARACION, DECLARADO o FINALIZADO), posicion, limite UTC, saldo pausado en ms, permitidas y puede_tirar. Los jugadores ven los cuatro ataques de ambos y solo su propia configuración. Ultima expone Enekoro con número y símbolos, Pokédado con cara y orientación, moneda si procede, energía, estado, base, debilidad, total y efecto. Las monedas de cierre quedan en el registro. Un intento puede terminar FALLIDO_ENERGIA, CANCELADO_CONFUSION o EJECUTADO.

Errores 400 para entradas no admitidas, 401 sin autenticación, 403 por actuar fuera de turno, 404 por falta de acceso y 409 por conflicto, pausa, plazo o versión anterior. Releer actual y eventos ante respuesta perdida. La repetición no vuelve a tirar. Socket.IO mantiene sala, estado privado y resultado. Las acciones se envían por HTTP. El cliente no puede enviar resultados ni suscribirse a partidas ajenas.

## 020_03 · Categoría de cada estado

En actual, partida y la vista estado de Socket.IO, cada entrada de jugadores[].estados añade categoria con valor PRINCIPAL, ESPECIAL o APLICADO. Se conservan tipo, turno, origen y, cuando proceden, restantes o expira. El cliente presenta todas las entradas del jugador. No se admite ningún campo nuevo en los comandos ni se transmite la configuración de los dados rivales.

## Referencia temporal de sala · 021_02

GET /api/salas/actual añade en respuestas correctas la cabecera X-Plakoro-Time con la hora del servidor en milisegundos Unix justo antes de enviar el JSON. No se agrega al cuerpo, a las vistas Socket.IO ni a comandos. El cliente gráfico usa el punto medio del intervalo monotónico entre la petición y la recepción de cabeceras. Date sigue disponible a resolución de segundos. El valor solo orienta la presentación. Los plazos y la aceptación de acciones siguen en el servidor.

GET /api/salas/eventos conserva la paginación ascendente. El cliente reutiliza la fecha textual completa y el ID decimal de la última fila publicada, sin conversión a Date ni Number. Reinicia el cursor al crear otra vista de partida.

## 022_03 · Beta 0.1.0

En modo beta, POST /api/auth/register y POST /api/auth/login exigen X-Plakoro-Invite además del cuerpo habitual. Una invitación ausente o incorrecta devuelve 403. No se envía a otros endpoints. Se mantienen las cookies HttpOnly SameSite Strict, con Secure por HTTPS, la verificación de usuario por pestaña y la revocación individual o global. GET /api/health comprueba la conexión con SELECT 1.

El proxy local único debe sustituir X-Forwarded-For con una IP única y X-Forwarded-Proto con https. Se valida Host contra la autoridad configurada y Origin contra BETA_ORIGIN en HTTP y Engine.IO. Solo GET y HEAD admiten Origin ausente en beta. Se rechaza navegación marcada como ajena. La política local anterior se conserva. Límites móviles por IP cada 60 s de 30 solicitudes sensibles, 300 escrituras restantes, 6000 lecturas y 180 aperturas de transporte. Socket.IO admite hasta 128 transportes incluyendo reservas y 12 sockets por identidad.

## 022_04 · 17 de diciembre de 2026

En Quick Tunnel sustituye al contrato anterior el origen exacto generado por el hijo cloudflared. El proceso escucha en 127.0.0.1:3001. Para tráfico externo exige HTTPS reenviado e IP válida en CF-Connecting-IP, ignora X-Forwarded-For para límites y comprueba Host y Origin también en Engine.IO. El acceso HTTP directo queda restringido al host y puerto locales sin esas cabeceras de proxy. La raíz redirige a /juego/. El diagnóstico antiguo se conserva en desarrollo.
