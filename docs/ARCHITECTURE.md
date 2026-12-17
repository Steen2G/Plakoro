# Arquitectura de Plakoro

## Servidor

El backend usa Node.js y CommonJS. `server/server.js` carga la configuración con dotenv, configura CORS y JSON, monta seis grupos de [rutas HTTP](API.md) en Express y abre el puerto configurado, con 3000 como valor por defecto.

| Componente | Responsabilidad actual |
| --- | --- |
| `server/routes/` | Vincula rutas de salud, autenticación, personajes, ataques, dados y salas con sus controladores. |
| `server/middleware/authMiddleware.js` | Verifica el JWT y consulta el estado, nombre y roles actuales en MySQL antes de construir `req.usuario`. |
| `server/controllers/` | Lee parámetros y cuerpos, llama a los servicios y construye las respuestas. El controlador de autenticación firma el JWT y el de salud consulta directamente MySQL. |
| `server/services/AuthService.js` | Registro, contraseñas con bcrypt, inicio de sesión y consulta de personajes desbloqueados. |
| `server/services/CharacterService.js` y `ModerationService.js` | Catálogo y motes. Para validar un mote, el servicio de moderación consulta una lista externa de palabras en español. |
| `server/services/AttackService.js` | Catálogo, compatibilidad, selección de ataques por perfil y favoritos por usuario. |
| `server/database/connection.js` | Exporta un grupo de conexiones `mysql2/promise` configurado por `server/config/database.js` mediante variables de entorno. |

## Registro y desbloqueo

`registrarUsuario` abre una transacción, busca el rol `JUGADOR`, calcula el hash de la contraseña, crea el usuario y asigna el rol. Comprueba que Venusaur, Charizard y Blastoise estén activos. Para cada uno crea el desbloqueo en `usuario_personaje` y el perfil en `perfil_personaje`. Confirma al terminar y revierte la transacción iniciada si ocurre un error.

Desde 18.7.9-G, `AuthService` conserva cada `insertId` de perfil. Solicita los personajes activos con `ORDER BY id_pj FOR SHARE` antes de insertar las relaciones que los referencian. Con los tres perfiles creados, llama secuencialmente a `DiceService.inicializarDadosPerfil(idUsuario, idPerfil, conexion)` usando su propia conexión. Exige tres resultados con `configuracion_completa === true`. Solo `AuthService` confirma, revierte y libera. Un fallo conserva la causa técnica y cancela el alta completa. El login y las consultas mantienen intactos los perfiles.

## Servicio de dados

`server/services/DiceService.js` ofrece [las funciones de dados](API.md#dados) y congelar para el snapshot. Las consultas del personaje no requieren desbloqueo y omiten los perfiles. Las del perfil exigen propietario, desbloqueo y personaje activo. El servicio reconstruye las caras por tipo e identificador ascendente, sin depender del orden del cuerpo JSON. Las lecturas no inicializan perfiles.

Las tres operaciones de modificación comparten controles y persistencia. La inicialización puede participar en una transacción externa, de modo que el registro incluye el perfil y sus chips en una sola confirmación. Se documentan los [bloqueos y sus límites](DATABASE.md#transacciones-de-dados-del-perfil). El servicio no genera tiradas ni valida costes de combate.

Desde 18.7.9-F.1, tras comprobar el perfil y la partida, la inicialización valida los chips existentes con el catálogo vigente sin consultar la plantilla. La necesita si el perfil está vacío. El restablecimiento siempre la requiere. El llamador conserva el control de las transacciones externas incluso cuando falla la validación. Las pruebas de integración y concurrencia usaron conexiones independientes en un esquema temporal de MySQL.

## Datos y comandos

`database/` contiene el [esquema, las migraciones y los catálogos](DATABASE.md). Los scripts definidos en `server/package.json` se invocan desde `server/`.

| Comando | Función |
| --- | --- |
| `npm start` | Inicia `server.js`. |
| `npm run dev` | Inicia el servidor con node --watch. |
| `npm run seed:ataques` | Importa ataques y asociaciones de personajes desde los JSON de `database/ataques/`. |
| `npm run seed:dados` | Importa caras fijas, chips y plantillas administrativas desde `database/dados/` en una única transacción. |

Los dos importadores requieren una conexión administrativa separada y escriben en MySQL. El de dados conserva las coincidencias, incorpora faltantes y revierte la transacción si detecta discrepancias como caras distintas o chips sobrantes.

## Componentes pendientes

Express y Socket.IO comparten HTTP en loopback. La web provisional reside en server/public. El combate se integra en la interfaz provisional. El cliente gráfico V1 coexiste en /juego/.

## Herramienta administrativa de perfiles existentes

[Inicializar dados de perfiles](../server/scripts/inicializarDadosPerfiles.js) es una utilidad independiente del servidor y del login. Recibe una conexión del pool, consulta perfiles y asociaciones en orden de identificador y transforma las filas en la entrada de `DiceService.validarConfiguracionDados`. Esta función pública admite una conexión externa, por lo que las lecturas del diagnóstico comparten la misma instantánea.

El modo predeterminado `--dry-run` usa una transacción de solo lectura. El modo `--apply --database=<destino>` comprueba la identidad de la base, vuelve a leer con bloqueos y valida el conjunto antes de modificarlo. Solo invoca `inicializarDadosPerfil` para perfiles vacíos. Verifica las asociaciones y la conservación de perfiles completos antes del único COMMIT. Véase el [procedimiento administrativo](DATABASE.md#inicialización-administrativa-de-perfiles).

En [18.7.9-H.1](tasks/history/018_7_9_H_1.md) se utilizó la herramienta existente para equipar por única vez los nueve perfiles anteriores a la integración del registro. Se comprobaron 108 asociaciones con las plantillas y se reconstruyeron los 27 Enekoro con `DiceService.obtenerDadosPerfil`. La segunda aplicación conservó las asociaciones y fechas. El flujo de registro sigue a cargo de AuthService.

## Validación de 18.7.9-I

El [flujo integral](../server/tests/integration/integralDados.mysql.js) ejercita el importador, el registro, la autenticación, la personalización, la herramienta administrativa y el restablecimiento en un esquema desechable. La [auditoría de lectura](../server/tests/integration/auditoriaDados.mysql.js) compara la instalación de referencia con H.1 y vincula las consultas del servicio a una única conexión de solo lectura durante la prueba.

Las [cinco rutas de dados](API.md#rutas-de-dados) separan el control HTTP del servicio. La coordinación común se incorporó en 19.13.

## Revalidación HTTP desde 18.7.10-A

`verificarToken` sigue siendo una exportación CommonJS. Valida cookie o Bearer registrado, firma HS256, expiración y formato de los datos antes de usar el pool. Recupera identidad y roles con una sentencia parametrizada por solicitud. La consulta del login obtiene también datos para verificar la contraseña y no se reutiliza en esta ruta. El middleware solo pasa al controlador `id_usuario`, `nombre_usuario` y `roles` actuales. No hay caché ni acceso alternativo basado exclusivamente en datos firmados.

La siguiente solicitud protegida observa la suspensión o el cambio de roles ya confirmado. Una cuenta reactivada puede reutilizar el JWT mientras conserve su validez. Este mecanismo no cancela solicitudes que ya superaron el middleware ni gestiona conexiones persistentes.

La política de V1 usa `usuarios.estado` y el atributo `activo` de los recursos correspondientes. Se aprobó `POST /api/dados/perfil/:id_perfil/restablecer` mediante `restablecerDadosPerfil(idUsuario, idPerfil)`. 18.7.10-B unificó los [bloqueos de modificaciones](GAME_RULES.md#cambios-de-configuración-durante-partidas). Los favoritos conservan su independencia de la partida.

## Bloqueo compartido de perfiles (18.7.10-B)

`server/utils/ProfileGuard.js` exporta `ErrorProfileGuard`, `usuarioEnPartidaActiva(idUsuario, conexion)` y `verificarUsuarioSinPartidaActiva(idUsuario, conexion)`. El primero de los métodos devuelve un booleano; el segundo lanza `USUARIO_EN_PARTIDA` si corresponde. AttackService usa el segundo; DiceService usa el booleano y conserva su error de dominio. El módulo utiliza la conexión recibida y no administra transacciones ni escribe datos. Los servicios mantienen sus propias transacciones. La herramienta masiva conserva su consulta independiente.

La consulta con FOR UPDATE conserva el criterio de DiceService y sustituye la lectura anterior de AttackService. Por sí sola no garantiza exclusión frente al inicio concurrente de partidas. [D19-05](DECISIONS.md) aprueba coordinar los servicios mediante bloqueos transaccionales comunes sobre filas de usuarios en MySQL. Coordinar adquiere los bloqueos antes de los perfiles.

## Servidor Postman aislado

Cuando se ejecuta directamente, server.js conserva el arranque del servidor de desarrollo. Al importarlo exporta la app sin abrir puertos. El [lanzador local](../server/tests/manual/servidorPostman.js) valida la ruta privada, las ACL, el manifiesto, la identidad MySQL y las dos entradas exactas de SHOW GRANTS. Antes de cargar la aplicación sustituye el módulo de conexión en su proceso por el pool restringido, fija el secreto efímero y escucha solo en `127.0.0.1:3001`. Una instancia adicional debe fallar si el puerto está ocupado.

Desde `server`, ejecutar `node tests/manual/auditarPostman.js` con el entorno preparado y las plantillas iniciales. Para una sesión interactiva usar `node tests/manual/servidorPostman.js` y detener con Ctrl+C. Para ejecutar la colección local o la suite automatizada, detener primero ese servidor. Cada programa inicia y cierra su propia instancia. La colección usa un entorno local de corta duración en el directorio privado. No importar el manifiesto en Postman ni subirlo al repositorio.

## 19.11.6 · Arquitectura aprobada

El servidor autoriza cada transición y aplica los [plazos y resultados](GAME_RULES.md). Revalidar membresía, conectividad, configuración y vencimientos bajo la coordinación común de D19-05. Resolver carreras con operaciones idempotentes. Al iniciar, congelar en cada snapshot JSON versionado los cuatro ataques y tres Enekoro válidos. Diferir el primer turno. Serializar por destinatario. Publicar solo después de COMMIT. Tras reinicio reconstruir desde MySQL sin reutilizar conexiones y sin consumir presupuesto personal durante la recuperación especial. Estas obligaciones amplían el ProfileGuard existente.

### ME-01 — Sala

Estados:

- ESPERANDO: un miembro, sin partida activa.
- PREPARANDO: dos miembros, sin partida activa.
- EN_PARTIDA: dos miembros, una partida activa.
- ELIMINADA: inexistencia de registros funcionales de sala.

Transiciones:

| ID | Origen | Evento | Destino |
|---|---|---|---|
| TS-01 | Inexistente | Creación | ESPERANDO |
| TS-02 | ESPERANDO | Ingreso del invitado | PREPARANDO |
| TS-03 | PREPARANDO | Salida o expiración del invitado | ESPERANDO |
| TS-04 | PREPARANDO | Inicio autorizado | EN_PARTIDA |
| TS-05 | EN_PARTIDA | Finalización conservando ambos miembros | PREPARANDO |
| TS-06 | EN_PARTIDA | Abandono o expiración individual del invitado | ESPERANDO |
| TS-07 | ESPERANDO | Salida o expiración del host | ELIMINADA |
| TS-08 | PREPARANDO | Salida o expiración del host | ELIMINADA |
| TS-09 | EN_PARTIDA | Abandono o expiración individual del host | ELIMINADA |
| TS-10 | EN_PARTIDA | Ambos desconectados al primer vencimiento efectivo de cualquier presupuesto | ELIMINADA |

En partida, TS-06 y TS-09 por expiración requieren rival conectado. Si ambos están desconectados rigen TS-10 y TM-11.

ELIMINADA es terminal.

19.12 eliminó CERRADA. ELIMINADA representa la ausencia de la sala y sus dependencias. Véanse las [garantías de persistencia](DATABASE.md).

### ME-02 — Membresía

Estados conceptuales:

- SIN_MEMBRESIA.
- HOST.
- INVITADO.

Transiciones:

- SIN_MEMBRESIA a HOST mediante creación autorizada.
- SIN_MEMBRESIA a INVITADO mediante ingreso autorizado.
- HOST a SIN_MEMBRESIA mediante salida, expiración o eliminación.
- INVITADO a SIN_MEMBRESIA mediante salida, expiración o eliminación.

No permitir transferencia de INVITADO a HOST dentro de una misma sala.

Desconexiones temporales, reconexiones, rendiciones y finalizaciones normales conservan la membresía.

### ME-03 — Preparación

Estados:

- NO_PREPARADO.
- PREPARADO.

Transiciones y condiciones:

- TP-01: nueva membresía, NO_PREPARADO.
- TP-02: validación satisfactoria, PREPARADO.
- TP-03: validación inválida, NO_PREPARADO.
- TP-04: retirada voluntaria, NO_PREPARADO.
- TP-05: cambio estratégico efectivo del perfil seleccionado e invalidación en una transacción, NO_PREPARADO.
- TP-06: configuración equivalente, sin cambio.
- TP-07: mote o favoritos, sin cambio.
- TP-08: desconexión temporal, sin cambio.
- TP-09: salida del invitado, host NO_PREPARADO.
- TP-10: finalización de partida, miembros restantes NO_PREPARADO.
- TP-11: inicio de partida, preparación congelada.
- TP-12: eliminación de sala, registro eliminado.

No aceptar cambios de preparación durante partidas activas.

### ME-04 — Partida

Estados:

- PREPARACION.
- EN_CURSO.
- FINALIZADA.
- CANCELADA.

Transiciones:

- TM-01: creación confirmada a PREPARACION.
- TM-02: PREPARACION a EN_CURSO.
- TM-03: PREPARACION a FINALIZADA por rendición.
- TM-04: PREPARACION a FINALIZADA por abandono o expiración individual autorizada.
- TM-05: PREPARACION a CANCELADA por cancelación técnica.
- TM-06: EN_CURSO a FINALIZADA por resolución normal.
- TM-07: EN_CURSO a FINALIZADA por rendición.
- TM-08: EN_CURSO a FINALIZADA por abandono.
- TM-09: EN_CURSO a FINALIZADA por agotamiento individual autorizado.
- TM-10: EN_CURSO a CANCELADA por cancelación técnica.
- TM-11: PREPARACION o EN_CURSO a CANCELADA conceptual sin ganador si ambos están desconectados al primer vencimiento efectivo de cualquiera de los presupuestos. Eliminar la sala y dependencias en la misma operación atómica sin exigir registro intermedio.
- TM-12: cualquier estado a eliminación del registro por eliminación de sala.

PREPARACION y EN_CURSO mantienen ProfileGuard activo.

FINALIZADA y CANCELADA liberan ProfileGuard conforme al protocolo transaccional.

No permitir reactivación de partidas terminales.

La pausa no constituye un nuevo estado principal de partida.

### ME-05 — Conectividad

Estados conceptuales individuales:

- CONECTADO.
- DESCONECTADO.
- EXPIRADO.

Condiciones operativas:

- OPERATIVA.
- PAUSADA_DESCONEXION.
- RECUPERACION_SERVIDOR.
- TERMINADA.

EXPIRADO representa una condición terminal del periodo de recuperación, no necesariamente una enumeración persistente.

### Coordinación temporal

- TEMP-01: autoridad temporal del servidor.
- TEMP-02: clientes sin capacidad de modificar plazos.
- TEMP-03: presupuesto acumulado no restaurado por reconexión.
- TEMP-04: recuperación del servidor sin consumo individual.
- TEMP-05: reloj de turno pausado durante pausa autorizada.
- TEMP-06: reconexión aceptada antes del vencimiento invalida esa expiración.
- TEMP-07: reconexión en el vencimiento o posterior no anula la expiración.
- TEMP-08: temporizadores obsoletos sin efectos sobre partidas posteriores.
- TEMP-09: eliminación de sala invalida sus temporizadores.
- TEMP-10: expiraciones revalidadas transaccionalmente.

Comparar vencimientos efectivos mediante una referencia temporal común.

No utilizar el orden de ejecución de callbacks como criterio de victoria.

PEND-19.11-01 — RESUELTA Y APROBADA. Si ambos están desconectados al primer vencimiento efectivo, cancelar sin ganador y eliminar atómicamente la sala con todos sus registros funcionales, sin esperar al segundo vencimiento. Evaluar las conexiones válidas en ese instante. Una reconexión estrictamente anterior cuenta, una coincidente no. Eliminar ambas membresías y registros de preparación e invalidar conexiones asociadas y temporizadores.

### Invariantes globales

- INV-19-01: toda sala existente tiene un host válido.
- INV-19-02: toda sala ordinaria tiene uno o dos miembros.
- INV-19-03: máximo una membresía abierta por usuario.
- INV-19-04: máximo una partida activa por usuario.
- INV-19-05: máximo una partida activa por sala.
- INV-19-06: toda partida activa pertenece a una sala EN_PARTIDA.
- INV-19-07: toda sala EN_PARTIDA contiene exactamente una partida activa.
- INV-19-08: toda partida activa tiene dos participantes válidos.
- INV-19-09: cada participante utiliza un snapshot propio e inmutable.
- INV-19-10: cada snapshot contiene cuatro ataques y tres Enekoro válidos.
- INV-19-11: la preparación corresponde a una configuración validada.
- INV-19-12: el inicio requiere autorización del host, preparación y conectividad de ambos.
- INV-19-13: ProfileGuard permanece activo durante desconexiones de partida.
- INV-19-14: las partidas terminales no pueden reactivarse.
- INV-19-15: los resultados confirmados no pueden sobrescribirse.
- INV-19-16: privacidad aplicada desde el servidor.
- INV-19-17: notificaciones posteriores al COMMIT.
- INV-19-18: salas eliminadas sin registros funcionales dependientes.
- INV-19-19: eliminación de salas sin modificar perfiles personales.
- INV-19-20: independencia entre partidas sucesivas.

Estos invariantes son requisitos de diseño, no garantías estructurales ya implementadas.

### Alta y recuperación de membresía

Bajo D19-05, crear e ingresar requieren revalidar exclusividad, capacidad y compatibilidad con partidas activas en la misma transacción. Recuperar una membresía existente es idempotente y no reinicia su preparación. Solo una nueva empieza en NO_PREPARADO. Las conexiones no multiplican membresías. El servidor genera la invitación criptográficamente con 60 bits uniformes según [DF19-09 y DF19-10](GAME_RULES.md), sin regeneración manual ni historial permanente de códigos eliminados.

## Componentes internos de 19.12

SnapshotV1 valida la captura antes de persistirla. CursorPartida limita y ordena las lecturas de historial y eventos con comprobación de pertenencia y participación en historial. El llamador debe autorizar el acceso a eventos. TiempoPartida resuelve plazos usando instantes efectivos y versiones. RoomService y BattleService las integran con los contratos de sala.

## 19.13–21 · Ejecución local

Coordinar descubre miembros, bloquea sus filas de usuarios por ID ascendente y vuelve a leer sala, miembros, partida y jugadores. Repite la transacción si cambiaron los usuarios necesarios. Utiliza READ COMMITTED y hasta tres reintentos tras rollback por interbloqueo, espera agotada o redescubrimiento. Desde el envío del COMMIT no reintenta. La clave lógica del inicio es sala y número esperado. La consulta posterior permite resolver una respuesta perdida.

Las escrituras estratégicas toman el bloqueo del usuario, su membresía y ProfileGuard antes del perfil. El lote administrativo ordena usuarios antes de miembros y jugadores. El alta ya posee el usuario insertado. Los bloqueos compartidos de catálogos y las FK pueden introducir esperas. Los cambios efectivos en perfiles seleccionados retiran la preparación en la misma transacción.

RoomService gestiona el lobby y las lecturas autorizadas. BattleService construye las capturas, activa EN_CURSO y termina dentro de la transacción de sala. Los cierres y cancelaciones con eliminación pasan por [removeRoom](DATABASE.md#eliminación-con-varias-partidas). La función interna finish admite victoria o cancelación técnica bajo bloqueo. El combate futuro podrá llamarla sin exponer resultados elegibles por HTTP. El primer turno queda diferido.

Live mantiene conexiones en memoria y usa Presence para cambios y conciliación cada 750 ms. Un bloqueo MySQL por esquema excluye otro coordinador. Las emisiones consultan el estado confirmado por destinatario. Se pueden agrupar cambios rápidos. Al reiniciar, la ejecución anterior acredita tiempo hasta el máximo entre transición y último heartbeat o apagado, acotado por el instante actual. El heartbeat de 10 s no garantiza una cota de pérdida. La recuperación especial conserva un límite previo y termina antes si vuelven ambos. Cada barrido vuelve a validar identidad y versión bajo bloqueo. Al primer vencimiento decide la conectividad efectiva antes de aceptar una reconexión coincidente. Los relojes se almacenan en UTC con cálculo en milisegundos.

### Auditoría de presencia de 19.24.7

Coordinar.timeline permite solicitudes de sala simultáneas entre barreras locales. Cada transición de socket o barrido conserva el instante observado, espera al lote anterior y termina sus emisiones antes del lote siguiente. El barrido congela los usuarios en línea antes de esperar MySQL y contrasta las versiones de ambos miembros, la identidad del invitado y la versión de partida al bloquear. Una vista atrasada de HTTP se descarta si ya comenzó otra consulta. La web usa el aviso de estado para releer la vista autorizada. La barrera abarca el proceso local y puede añadir espera entre salas.

En lobby se procesan los plazos vencidos por hora ascendente. El cierre del host absorbe cualquier salida simultánea. Si solo vence el invitado se concilia al host en esa misma transacción. El reinicio respeta los plazos de lobby existentes y acredita los intervalos de partida por heartbeat y transición. Reiniciar durante la misma interrupción no renueva la recuperación especial. Véase [persistencia](DATABASE.md#eliminación-con-varias-partidas).

## Motor 20 · Resolución transaccional

Coordinar.room bloquea en el orden de 19. BattleService abre partida y turno en una transacción. Combat valida identidad, turno vigente, ambas conexiones, versión temporal y plazo antes de aceptar declarar o tirar. Turn.canonical deriva fase de turno y ataque. No hay una fase intermedia de resolución recuperable porque se confirma todo junto. La repetición encuentra versión o turno obsoleto. El bloqueo de partida serializa comandos, vencimiento y cierre. El árbitro local de Presence conserva el bloqueo exclusivo por esquema.

Energy usa crypto.randomInt. La numeración equiprobable del Pokédado sigue el orden de ORIENTACIONES_VALIDAS en seedAtaques. AttackRules valida los datos funcionales de V1 contra los JSON versionados y procesa únicamente efectos conocidos. StatusService y DamageService resuelven monedas y límites. Se trabaja con proyecciones separadas de la captura. CombatStore escribe acciones, tiradas, cambios de PS, estados y eventos. El motor invoca BattleService.finish al primer cero y publica el resultado después de confirmar. Los auxiliares anteriores de Resolution y de eventos de Turn quedan para pruebas de compatibilidad, sin comando público independiente.

El plazo es absoluto mientras corre. El barrido de Presence observa vencimientos y conserva el tiempo restante al pausar. Tras caída se acredita hasta el último heartbeat o transición persistida, lo que sea más reciente, limitado por el instante de recuperación y el inicio del turno. Existe incertidumbre entre esa marca y una caída abrupta. La reconexión recompone el vencimiento a partir del saldo. La interfaz estima la cuenta atrás, el servidor decide. Live envía vistas filtradas tras confirmar y el cliente recupera la última vista por HTTP.

## 020_03 · Clasificación del dominio

StatusService.category valida el código exacto contra un registro inmutable. isPrincipal y conflict centralizan la exclusividad. AttackRules aplica las excepciones dentro de los manejadores validados, veta la tirada antes del azar y conserva la prioridad del cierre. CombatStore deriva categoria al leer sin aceptar categorías del cliente. La vista provisional distingue las etiquetas mediante texto y color.

La expiración de parálisis y quemado se registra al cerrar el turno afectado. En la alternancia estricta 1 contra 1 el siguiente turno propio tiene número global dos unidades mayor. Combat llama a enter para el titular entrante, incluso antes de resolver omisiones. La transición del rival conserva los estados ajenos.

## Cliente gráfico V1 · 021_01 y 021_02

Express sirve server/public/juego en /juego/ y mantiene el diagnóstico en /. El directorio raíz client contiene archivos vacíos heredados. La integración usa el árbol estático real del servidor. Solo se expone el archivo de distribución de Phaser en /juego/phaser.js. El cliente Socket.IO procede del servidor local.

Desde server ejecutar npm ci y npm start con la configuración privada de servicio correspondiente. No se requiere compilación. Abrir http://127.0.0.1:3000/juego/ con el puerto configurado. El arranque normal registra presencia y las partidas escriben en MySQL. Para desarrollo y pruebas usar exclusivamente el entorno aislado, sin otra autoridad de presencia sobre el mismo esquema. En Windows con Chrome y la configuración privada de QA ya provisionada en LocalAppData/Plakoro19, ejecutar npm test y después, en secuencia, npm run test:19, npm run test:20 y npm run test:21. Solo la última usa el sustituto de caras de browser21.js. La variable CAPTURE21 habilita capturas de fixtures.

- index.html y arena.css definen estructura, adaptación a escritorio y reducción de movimiento. app.mjs dirige sesión, menú, lobby, historial y cambio de partida. ui.mjs produce DOM con textContent, botones y controles nativos. profiles.mjs consulta personajes, ataques, favoritos y dados por perfil y obtiene cada id_chip del catálogo.
- net.mjs encapsula fetch y un socket por arranque. sessionStorage solo indica la identidad esperada. Sessions comprueba la sesión y permite revocación individual o global. La verificación HTTP y la revalidación del socket siguen en servidor. La política CSP conserva scripts locales y permite imágenes data solo en /juego/ para las texturas internas de Phaser.
- model.mjs proyecta valores, limita concurrencia y descarta respuestas desplazadas. Los avisos estado y resultado y la reconexión disparan GET salas/actual. Relectura de respaldo a cinco segundos. Una respuesta perdida nunca provoca reenvío automático de comandos. El reloj alinea performance.now con X-Plakoro-Time en el punto medio del viaje HTTP y reserva Date para servidores anteriores. Solo la lectura vigente ajusta la referencia. El saldo pausado prevalece. El indicador se actualiza cada 250 ms. El servidor conserva la versión, el plazo y las acciones permitidas.
- battle.mjs mantiene controles, reloj, categorías recibidas y registro incremental mediante events.mjs. Cada vista tiene un cursor de fecha UTC e ID decimal, una sola lectura de páginas en curso y cancelación al destruirse. arena.mjs dibuja con Phaser Canvas. Una instancia por documento. Al salir se cancelan los tweens, se destruyen los objetos de la escena, se separa el canvas y se suspende el bucle. El siguiente montaje reutiliza el motor sin conservar datos del combate. Las cartas elegidas no se declaran hasta recibir la nueva vista. La moneda inicial muestra al titular confirmado, sin inventar una cara. El resultado de los dados pertenece a la última tirada indicada.
- Recursos originales de geometría y texto en arena.mjs y CSS. Sustitución por código elemental, posición y nombre de catálogo, con color neutro e iniciales de respaldo. Sin sprites externos. Phaser 3.90.0 y eventemitter3 5.0.4 bajo MIT, distribuciones npm fijadas en package-lock.json. No se necesita CDN.

La desconexión invalida la lectura pendiente y programa una nueva aunque solo esté disponible HTTP. Los botones de partida siguen inactivos sin presencia. pagehide destruye vista y suscripciones, y pageshow restaura desde el servidor si se usó la caché de navegación. El apagado espera el cierre de Socket.IO, drena las operaciones y confirma RELEASE_LOCK en la sesión propietaria de MySQL. No cambian reglas, esquema ni política de escucha. Ver [API](API.md), [auditoría](AUDITORIA_ETAPA_21.md) y [plan](PLAN_ETAPA_21.md).

## Etapa 22

La única autoridad local usa Node 24 con node:sqlite para una lista positiva de sesiones. El login firma un JWT con identificador aleatorio y reemplaza la sesión presentada en una transacción local. El middleware y Live comprueban la misma huella antes y después de recuperar identidad y roles de MySQL. El cierre elimina registros antes de desconectar. La autorización de sala se comprueba otra vez al despachar desde la cola. Una operación ya iniciada puede finalizar. La caducidad se valida incluso sin barrido. El siguiente login purga entradas caducadas. Live guarda un SHA-256 de la vista individual para detectar cambios. Ver [persistencia](DATABASE.md) y [contratos](API.md).

En el tablero se conservan hasta 200 eventos recientes y una página consultable de 100. El diagnóstico muestra páginas de 100. Se pide una fila adicional para detectar continuidad. La partida sigue siendo la fuente del registro. El reloj usa performance.now y la hora del servidor con compensación de medio viaje. En el tablero se elige el menor viaje de las últimas cinco muestras y se reinicia al volver a la pestaña o reconectar. La asimetría y las pausas del navegador afectan la presentación. Los plazos continúan en servidor.

## 022_03 · Beta 0.1.0

Una instancia en loopback sirve aplicación, API y Socket.IO. El modo beta requiere un único proxy HTTPS local y configuración separada. Ver [contrato](API.md) y [operación](BETA_DEPLOYMENT.md). Live reserva plazas antes de completar la conexión y mantiene el barrido periódico de Sessions.

El tablero Phaser 3.90 usa 1280 × 720, cámara fija, proyección 2:1 de 8 × 8 baldosas visuales de 64 × 32, profundidad por suma de índices y escala CSS adaptable. isometric.mjs sitúa plataformas y sombras. sprites.mjs registra texturas por clave y permite sustituir el recurso. arena.mjs interpreta las matrices de origen con rostro hacia la izquierda. animations.mjs consume transiciones del modelo, sin fijar resultados. El mismo motor duerme entre partidas sin conservar objetos de la vista. Se mantienen registro paginado y reloj DOM. La pospartida aparece en el lobby con acceso al detalle mientras se conserva la sala.

## 022_04 · 17 de diciembre de 2026

PowerShell inicia un proceso Node con entorno reducido. Tras comprobar aislamiento, salud y acceso, Node supervisa un único cloudflared hijo hacia HTTP de loopback. La autoridad HTTPS se obtiene de su salida y dura solo durante la ejecución. El navegador mantiene rutas relativas, polling y WebSocket del mismo origen. Sin SSE ni cambio del motor autoritativo. Ver [operación](BETA_DEPLOYMENT.md).
