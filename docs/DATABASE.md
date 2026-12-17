# Base de datos

El esquema de MySQL usa la base `plakoro`, tablas InnoDB, juego de caracteres `utf8mb4` y colación `utf8mb4_unicode_ci`.

## Esquema e instalación

| Situación | Archivo | Alcance |
| --- | --- | --- |
| Instalación nueva | [schema.sql](../database/schema.sql) | Define las tablas e incluye la clave única y la plantilla de la migración 018. Ejecutar en un esquema vacío seleccionado. Incluye 19.12 sin ajustes globales de GTID ni cambios de sesión. |
| Datos iniciales | [seed.sql](../database/seed.sql) | Después del esquema, aporta roles, elementos, personajes y debilidades. Los importadores de Node.js gestionan ataques y dados por separado. |
| Instalación existente anterior a 018 | [018_configuracion_predeterminada_dados.sql](../database/migrations/018_configuracion_predeterminada_dados.sql) | Cambio estructural de una sola aplicación con la base de destino seleccionada. En la instancia de desarrollo ya se verificaron ambos objetos. |

El esquema actualizado ya contiene el resultado de 018. Aplicar además la migración en esa instalación produciría un error por clave duplicada. El archivo de migración solo contiene un `ALTER TABLE` y un `CREATE TABLE`.

## Verificación de la instancia de desarrollo

El 12 de diciembre de 2026, al iniciar [18.7.9-B](tasks/history/018_7_9_B.md), MySQL 26.7.0 ya mostraba la clave única `uq_personaje_chip` y la tabla `personaje_chip_predeterminado` con todas las restricciones de 018. No procede repetir la migración en esta instancia. Se comprobaron las definiciones, los índices y la aplicación efectiva del `CHECK`.

El respaldo local de `mysqldump` se creó antes de las pruebas y ya incluye la estructura 018. Las 26 tablas conservaron sus conteos y huellas de contenido durante las comprobaciones. El informe registra la ubicación del respaldo, su SHA-256 y los resultados de `SHOW CREATE TABLE` y `SHOW INDEX`.

## Relaciones principales

- `usuarios`, `roles` y `usuario_rol` identifican a los usuarios y sus roles.
- `personajes` y `personaje_debilidad` se relacionan con `elementos`. Cada desbloqueo en `usuario_personaje` se identifica por usuario y personaje. `perfil_personaje` referencia ese par y limita a un perfil por par.
- `personaje_ataque` relaciona personajes y ataques compatibles. `perfil_ataque` guarda posiciones de 1 a 4 sin repetir ataque en un perfil. `usuario_ataque_favorito` guarda favoritos por usuario.
- `salas`, `sala_participante`, `partidas` y las tablas `partida_*` contemplan participantes, turnos, ataques, tiradas, estados, efectos y eventos.

## Dados

| Tabla | Clave primaria | Contenido |
| --- | --- | --- |
| `personaje_dado_cara_fija` | `id_pj, numero_dado, numero_cara` | Elemento de cada cara fija, caras 1 y 2 de los dados 1 a 3. |
| `personaje_chip` | `id_chip` | Catálogo por personaje. Un circular tiene un elemento y un cuadrado tiene dos. Incluye el indicador `activo`. |
| `personaje_chip_predeterminado` | `id_pj, id_chip` | Selección administrativa y número de dado por personaje, incorporada en 018. |
| `perfil_chip` | `id_perfil, id_chip` | Selección y número de dado guardados por perfil. Referencia el perfil y el chip del catálogo. |
| `partida_tirada_dado` | `id_tirada` | Tipo de dado, número, resultado JSON y ataque de partida asociado. |

## Integridad de la plantilla

La clave `uq_personaje_chip (id_pj, id_chip)` permite que la clave foránea compuesta compruebe que cada chip pertenece al personaje de la plantilla. El identificador `id_chip` conserva su clave primaria autoincremental. Los campos de ambas referencias son `INT` con signo, como en las tablas de origen.

En el esquema histórico, el catálogo declara además un índice simple `fk_chip_personaje (id_pj)`. En la instancia verificada, `SHOW INDEX` muestra la clave compuesta que empieza por `id_pj` sin un índice simple adicional. `SHOW CREATE TABLE` confirma que se conserva la clave foránea `fk_chip_personaje`.

La plantilla y el catálogo referencian a `personajes` con `ON DELETE CASCADE`. A su vez, la plantilla referencia el par de `personaje_chip` con `ON DELETE RESTRICT` para proteger un chip en uso.

**Comportamiento de borrado observado en MySQL 26.7.0.** Con un personaje sintético y un chip incluido en su plantilla, MySQL rechazó tanto el borrado del chip como el del personaje. En ambos casos devolvió 1451 (`ER_ROW_IS_REFERENCED_2`) y señaló `fk_chip_predeterminado_chip`. La cascada del personaje no se completó. Las pruebas se realizaron en una base desechable, ya retirada. La política aprobada de V1 conserva estas restricciones y utiliza eliminación lógica.

La clave primaria impide asignar dos veces el mismo chip al mismo personaje. El campo obligatorio `numero_dado` admite valores del 1 al 3. La posición se deduce del tipo y de `id_chip` según las [reglas](GAME_RULES.md). Las pruebas P01–P08 confirmaron la aceptación de una asociación válida y el rechazo de un chip ajeno, un duplicado, valores de dado 0, 4 o nulo e identificadores inexistentes. Cada prueba terminó con `ROLLBACK` y cero filas en la plantilla.

El importador complementa las restricciones de la plantilla verificando la actividad de los chips, el total de 12 y los dos chips de cada tipo por dado. La copia al perfil está implementada en el servicio y se ejecuta al registrar desde G. Los desbloqueos posteriores siguen pendientes. No hay relación directa entre `perfil_chip` y la plantilla.

## Plantillas en los catálogos JSON

Desde 18.7.9-C, cada archivo de `database/dados/` contiene un arreglo raíz `configuracion_predeterminada` con tres objetos. Cada objeto incluye `numero_dado` (1, 2 o 3) y `chips` (dos circulares y dos cuadrados). Cada referencia tiene cuatro campos.

| Campo | Significado |
| --- | --- |
| `tipo_chip` | `CIRCULAR` o `CUADRADO`. |
| `elemento_1` | Código de la primera energía. |
| `elemento_2` | `null` en un circular y código de la segunda energía en un cuadrado. |
| `ejemplar` | Entero desde 1 hasta la cantidad disponible de esa composición para el personaje, contando todos sus dados. |

Por ejemplo, el segundo cuadrado PLANTA/PLANTA de Venusaur tiene `ejemplar = 2`. La numeración distingue copias de una composición y es independiente de la cara del dado. Las 36 referencias están definidas en JSON. En 18.7.9-B se verificaron cero filas en la plantilla de MySQL. En 18.7.9-C solo se validaron archivos locales.

## Resolución de ejemplares

Desde 18.7.9-D, `server/scripts/seedDados.js` exige la plantilla de cada personaje y aplica este procedimiento. En 18.7.9-E se comprobó su ejecución contra MySQL.

1. Identificar al personaje del catálogo.
2. Buscar sus chips por tipo y composición energética normalizada. En los cuadrados mixtos, A/B y B/A identifican la misma composición.
3. Ordenar todas las coincidencias por `id_chip` ascendente, **incluidos los chips inactivos**.
4. Seleccionar el registro del índice `ejemplar - 1`. Rechazar la referencia si no existe.
5. Verificar que el chip elegido y sus elementos estén activos. Si alguno está inactivo, rechazar la configuración sin sustituir el ejemplar ni desplazar la numeración.
6. Comprobar que ningún identificador seleccionado se repita entre los tres dados del personaje.
7. Registrar las asociaciones validadas en `personaje_chip_predeterminado` con `id_pj`, `id_chip` y `numero_dado`.

El catálogo completo sigue sujeto a la validación anterior de actividad. Incluso un chip inactivo fuera de la selección impide confirmar la importación. Esta comprobación se completa después de resolver las referencias para conservar la identidad de cada ejemplar.

## Plantillas existentes e idempotencia

El importador usa la misma conexión y transacción para todos los personajes, sus caras, chips y plantillas. Lee los elementos activos con `FOR SHARE` y bloquea las asociaciones del personaje con `SELECT ... FOR UPDATE`. Compara primero todas las filas con la selección esperada.

| Estado encontrado | Acción |
| --- | --- |
| Sin asociaciones | Insertar las 12. |
| Selección idéntica | Conservar las 12 sin escrituras. |
| Parcial compatible | Conservar las coincidencias e insertar solo las faltantes. |
| Chip adicional o dado diferente | Rechazar el catálogo y revertir la transacción completa. |

No se actualizan ni eliminan asociaciones. El proceso no accede a `perfil_chip`. Los mensajes de éxito se emiten después de confirmar la transacción.

## Verificación de la carga en 18.7.9-E

En `plakoro` se insertaron 36 asociaciones y la repetición conservó las 36. Se resolvieron por separado los ejemplares de los JSON y se cotejaron con las filas almacenadas. Solo cambió la plantilla administrativa. Los nueve perfiles seguían sin chips equipados. El [informe](tasks/history/018_7_9_E.md) incluye conteos, huellas y resultados de las dos ejecuciones.

En un esquema aislado con nueve tablas se comprobó que una plantilla parcial de 32 asociaciones totales se completó con cuatro inserciones. Un conflicto en el último personaje revirtió 12 caras, 36 chips y 24 asociaciones escritos en la misma transacción. La comparación de contenido excluye los contadores de autoincremento. También se verificó la conservación de 12 chips personalizados de un perfil sintético. Se retiró el esquema tras las pruebas.

## Transacciones de dados del perfil

El servicio valida la entrada antes de pedir conexión. Bloquea usuario, membresía y partidas activas antes del perfil y la selección. Comprueba desbloqueo y personaje con bloqueo compartido. Usa `FOR SHARE` para consultar el catálogo y, cuando corresponde, la plantilla. El cambio actualiza las asociaciones y la fecha del perfil y retira la preparación si corresponde. Una selección idéntica evita todas las escrituras aunque cambie el orden de entrada.

Si hay cambios, se releen y comparan las filas y se reconstruye la respuesta dentro de la transacción. En una transacción propia se espera a `COMMIT` antes de devolver el resultado. Un fallo solicita `ROLLBACK` y la conexión se libera al terminar. Si la inicialización recibe una conexión transaccional, el llamador conserva la responsabilidad de confirmar, revertir y liberar. El servicio no cierra el grupo.

Para todo el usuario se comprueba `partidas.estado` a través de `partida_jugador`. Bloquean `PREPARACION` y `EN_CURSO` incluso si el jugador se desconectó. Se permiten cambios en `FINALIZADA` y `CANCELADA`. La consulta no garantiza por sí sola exclusión frente al inicio simultáneo de una partida. BattleService y RoomService comparten los bloqueos de Coordinar.

En [18.7.9-F.1](tasks/history/018_7_9_F_1.md) se verificaron persistencia, reversión, visibilidad y concurrencia con MySQL 26.7.0 en un esquema aislado. La inicialización de un perfil con filas en `perfil_chip` valida esas filas sin leer `personaje_chip_predeterminado`. El caso vacío y el restablecimiento requieren la plantilla. En las pruebas externas con `REPEATABLE READ`, otra conexión solo vio las 12 asociaciones nuevas después de la confirmación del llamador. Los tres fallos inducidos restauraron el contenido de las 17 tablas sintéticas o de catálogo. La base de desarrollo mantuvo intactas sus 26 tablas.

## Registro desde 18.7.9-G

Cada alta confirmada suma 44 filas en una transacción de `AuthService`. Se inserta una en `usuarios`, una en `usuario_rol` para JUGADOR, tres en `usuario_personaje`, tres en `perfil_personaje` y 36 en `perfil_chip`. Venusaur, Charizard y Blastoise reciben 12 asociaciones cada uno, cuatro por Enekoro. Los identificadores provienen de esta instalación y de los resultados de inserción.

`DiceService` lee y valida la plantilla de cada perfil nuevo. Una plantilla ausente, parcial o inválida revierte toda el alta. Los contadores de autoincremento pueden avanzar aun tras una reversión. Las [pruebas aisladas](tasks/history/018_7_9_G.md) comprobaron el incremento, la visibilidad tras la confirmación y la conservación del contenido tras fallos en los tres perfiles.

## Inicialización administrativa de perfiles

Desde `server`, ejecutar `node scripts/inicializarDadosPerfiles.js --dry-run` para obtener el plan sin DML. El diagnóstico usa REPEATABLE READ y una instantánea consistente de solo lectura. Se comprueban tablas InnoDB, claves, restricciones, propiedad, desbloqueo, actividad, partidas y configuraciones. Los perfiles vacíos requieren una plantilla válida. Los completos conservan la selección incluso si falta la plantilla. Cualquier perfil bloqueado, parcial o inválido impide aplicar el lote.

La escritura con `--apply --database=<destino>` requiere coincidencia exacta con DATABASE(). El lote vuelve a validar, bloquea y procesa por id_perfil, con una sola conexión y sin reintentos. Solo se crean asociaciones en `perfil_chip` y se actualiza `perfil_personaje.fecha_actualizacion` de perfiles inicializados. Un fallo antes de confirmar revierte el lote. Repetir sobre perfiles completos no genera DML. En [18.7.9-H.1](tasks/history/018_7_9_H_1.md) se verificó el respaldo mediante restauración aislada y se aplicó el lote autorizado a los nueve perfiles de desarrollo. Se añadieron 108 asociaciones, 12 por perfil. Las nueve fechas de actualización cambiaron y las otras 24 tablas conservaron su contenido. Quedaron 305 filas, con 36 asociaciones de plantilla y 27 Enekoro completos. Una segunda aplicación conservó las huellas de las 26 tablas.

### Respaldo y comprobaciones

1. Tras obtener autorización, reservar una ventana sin registros, cambios de perfiles, partidas ni cambios de esquema. Confirmar la instancia y el destino `plakoro`. Repetir el diagnóstico y los conteos y huellas de contenido. Si hay diferencias, revisar el nuevo plan antes de continuar.
2. Crear un respaldo completo nuevo en una carpeta privada fuera del proyecto, con espacio suficiente y permisos restringidos. Usar el cliente de la misma instalación con el host, puerto y usuario verificados. En PowerShell, con `$servidor`, `$puerto`, `$usuario` y `$directorioPrivado` definidos, solicitar la contraseña de forma interactiva.

```powershell
$archivo = Join-Path $directorioPrivado ("plakoro_pre_dados_" + (Get-Date -Format yyyyMMdd_HHmmss) + ".sql")
if (Test-Path -LiteralPath $archivo) { throw 'El archivo ya existe' }
mysqldump --host=$servidor --port=$puerto --user=$usuario --password --single-transaction --quick --skip-lock-tables --no-tablespaces --routines --events --triggers --set-gtid-purged=OFF --result-file="$archivo" plakoro
if ($LASTEXITCODE -ne 0 -or (Get-Item -LiteralPath $archivo).Length -eq 0) { throw 'Respaldo fallido' }
Get-FileHash -LiteralPath $archivo -Algorithm SHA256
```

3. Registrar fecha, destino, tamaño y SHA-256 del respaldo sin publicar el archivo. Probar la restauración en una instancia aislada sin tareas programadas activas y cotejar estructura, conteos y huellas con la fuente. Detenerse si falla cualquier comprobación.
4. Después de la aplicación autorizada, verificar el COMMIT, repetir `--dry-run` y cotejar las parejas de dado y chip contra la proyección aprobada. Para la ejecución de H.1 se comprobaron nueve perfiles válidos, cero inicializaciones pendientes, 108 asociaciones, 27 Enekoro y 305 filas. Revisar que solo se agregaron asociaciones y cambiaron las fechas de los perfiles inicializados. Comprobar las otras 24 tablas por huella, incluidas las 36 asociaciones de plantilla. Ante un resultado incierto, mantener la ventana, comprobar el estado persistido y solicitar revisión antes de repetir o restaurar.

## Auditoría 18.7.9-I

El [informe](tasks/history/018_7_9_I.md) coteja las 26 tablas con H.1 y al terminar la validación. Permanecen las 305 filas y las 108 asociaciones. Los nueve perfiles coinciden con las plantillas y tienen 27 Enekoro completos. No se ejecutó la aplicación administrativa en desarrollo.

Al comparar SHOW CREATE TABLE con `schema.sql` sin considerar espacios ni contadores de autoincremento, se observaron dos diferencias de definición textual. En `personaje_chip`, además de la diferencia de índice simple ya indicada, los literales ASCII de tipo del CHECK aparecen con prefijo `_utf8mb4` en la instancia y `_cp850` en el archivo. En `personaje_chip_predeterminado` las dos claves foráneas se muestran en orden inverso. Se conservan sus columnas, destinos, acciones y el intervalo de 1 a 3. La estructura exigida por la migración 018 está presente. La propiedad del chip en `perfil_chip` depende también de la validación del servicio porque sus dos claves foráneas son independientes.

## Identidad y eliminación lógica en V1

Desde 18.7.10-A, cada solicitud protegida con JWT válido consulta `usuarios` por `id_usuario` y hace LEFT JOIN con `usuario_rol` y `roles`. El identificador es INT con signo y se admiten valores positivos hasta 2147483647. Solo se seleccionan identificador, nombre, estado y nombre de rol. Una cuenta activa sin asociaciones se representa con un arreglo de roles vacío.

La política oficial de eliminación lógica utiliza el estado existente ACTIVO o SUSPENDIDO de los usuarios y el atributo `activo` donde exista. Se preservan referencias e historial. No se introdujeron migraciones, sesiones persistidas ni operaciones administrativas.

El restablecimiento aprobado para HTTP utiliza el servicio existente y la plantilla vigente. El criterio compartido implementado en 18.7.10-B consulta `partida_jugador` y `partidas.estado` para el usuario completo. PREPARACION y EN_CURSO bloquean modificaciones de ataques y Enekoro aunque haya desconexión. FINALIZADA, CANCELADA o ausencia de partida activa permiten modificarlos. Los favoritos siguen disponibles. El [informe de A](tasks/history/018_7_10_A.md) comprueba la conservación de las 26 tablas.

## Consulta compartida de bloqueo

```sql
SELECT j.id_partida
FROM partida_jugador j
INNER JOIN partidas p ON p.id_partida = j.id_partida
WHERE j.id_usuario = ?
  AND p.estado IN ('PREPARACION', 'EN_CURSO')
LIMIT 1 FOR UPDATE;
```

La conexión pertenece al llamador. No se introdujeron migraciones ni índices. Las dos suites específicas compararon 26 tablas y 305 registros antes y después mediante SHA-256, sin diferencias observadas. El alcance es la igualdad de registros en las instantáneas, no una auditoría de todas las escrituras posibles ni de metadatos DDL. Los esquemas temporales se retiraron.

## Entorno temporal de Postman en 18.8

El preparador solo lee el origen en instantáneas consistentes. Genera un esquema y una cuenta localhost con sufijo aleatorio común. Aplica una única concesión de SELECT, INSERT, UPDATE y DELETE sobre ese esquema. Con partial_revokes desactivado escapa los guiones bajos del ámbito. Con la opción activada usa el nombre literal. Se mantienen intactas las variables globales.

El manifiesto se crea en exclusiva dentro de un directorio Windows con ACL protegida para el usuario ejecutor, SYSTEM y Administradores. El archivo hereda esas tres reglas. El entorno contiene cuatro usuarios sintéticos y doce perfiles. Dos usuarios tienen partidas de prueba. Antes de retirar el entorno debe detenerse su servidor y cerrarse cualquier sesión temporal. El diagnóstico del retirador no elimina recursos. La retirada efectiva requiere confirmar exactamente el esquema autorizado.

## Persistencia desde 19.12

La instalación limpia deja schema_migrations vacía. Para actualizar la línea base se usan [16 pasos](../database/migrations/019_12_salas.sql), [huellas](../database/migrations/019_12_checksums.json) y el [ejecutor](../server/scripts/migrar1912.js). No ejecutar el SQL de actualización manualmente ni repetirlo tras instalar schema.sql.

### Integridad y transacciones

- salas admite PRIVADA_1V1 en ESPERANDO, PREPARANDO o EN_PARTIDA. Host e invitación son inmutables. UNIQUE y validación del alfabeto de 32 símbolos protegen los 12 caracteres. La generación uniforme de 60 bits corresponde a RoomService.
- Una membresía por usuario y plazas únicas 1 y 2 por sala. El indicador de host debe concordar con la sala. El perfil seleccionado debe ser propio y PREPARADO requiere perfil. SQL no exige presencia del host, mínimo de jugadores ni todas las transiciones. El servicio deberá invalidar la preparación al cambiar la configuración estratégica en la misma transacción.
- Una columna virtual única impide dos partidas en PREPARACION o EN_CURSO en la misma sala. partida_jugador_activo reserva por usuario con referencias compuestas a partida, participante y membresía. La FK no obliga a crear reservas ni verifica por sí sola que la partida siga activa. Insertar ambas al iniciar y liberar al terminar dentro de la transacción correspondiente.
- Bloquear la sala mediante SELECT ... FOR UPDATE, incrementar ultimo_numero_partida y crear partida con número único por sala en la misma transacción. Un rollback conserva el número disponible. Cancelar después de confirmar no lo reutiliza.
- Borrar explícitamente reservas y eliminar la sala dentro de la transacción. fk_partida_sala y dependencias de jugadores, estados y efectos permiten la cascada completa con FK activas. ELIMINADA no conserva historial funcional. No implica borrar respaldos o binlogs.
- partida_jugador guarda JSON V1 inmutable y versión. SQL comprueba datos básicos de origen y cardinalidad. [SnapshotV1](../server/utils/SnapshotV1.js) valida identidad, mote, elemento, debilidad, captura UTC, PS base, cuatro ataques ordenados con costes, daño, condiciones y efectos, y tres Enekoro de seis caras con chips y posiciones. Revalidar el origen al capturar. Nunca reconstruir desde el perfil actual ni enviar la configuración rival. Solo se comparten los resultados de tiradas y la información pública aprobada.
- personajes.ps_maximos_base positivo por defecto 120, copia base congelada y ps_maximos efectivo separado. CHECK limita ps_actual al intervalo cerrado entre cero y el efectivo.
- Fechas de juego en UTC con DATETIME(6). Versiones invalidan temporizadores antiguos. Se persisten desconexión, plazos, presupuesto consumido, estado operativo, turno pausado y recuperación. servidor_estado registra ejecución, inicio, heartbeat y apagado controlado. Lobby 120000 ms, partida 60000 ms acumulados por usuario, recuperación especial 60000 ms sin renovación por reinicio. Considerar la última transición persistida y el heartbeat más reciente. Su cadencia de 10000 ms no acota la incertidumbre. Reconectar estrictamente antes del plazo. Si ambos siguen desconectados al primer vencimiento efectivo, cancelar sin ganador y borrar toda la sala.
- Cursores de historial por número (20, máximo 50) y eventos por fecha_evento e id_evento (100, máximo 200).

### Operación y recuperación

Desde server, scripts/migrar1912.js se invoca explícitamente con Node. La vía principal requiere --aplicar-plakoro-1912 y ruta absoluta del respaldo verificado de esta instancia. Ya se aplicó. --verificar-plakoro comprueba por lectura la línea base migrada y presupone que los datos siguen siendo los de este cierre. El ejecutor valida destino local, identidad, privilegios, actividad, checksum y estructura. Mantener ventana sin otros escritores. GET_LOCK coordina ejecutores cooperativos y no bloquea clientes arbitrarios.

MySQL confirma DDL implícitamente. Tras una interrupción conservar el respaldo, revisar diagnóstico y último paso, comprobar la huella antes y después del primer paso incompleto y usar --reanudar-plakoro-1912 con el mismo respaldo solo si concuerdan. No repetir DDL ya aplicado. Ante divergencia detener la actualización y restaurar el dump en otro esquema vacío aislado. Comparar estructura, datos y contadores antes de evaluar una sustitución con autorización independiente. [Evidencias](tasks/history/019_12.md).

## 19.23 · Identidades locales

La instancia conserva el esquema 19.12. El servicio y las pruebas usan cuentas localhost distintas con concesiones por tabla y columna definidas en server/scripts/entorno19.js. Cada cuenta solo tiene acceso a su esquema. El permiso de actualización de nombre permite el bloqueo exclusivo de la fila de usuario. La aplicación no ofrece cambio de nombre. Las capturas se insertan al inicio y quedan fuera de UPDATE. Los resultados terminales y la correspondencia completa de las reservas requieren las transacciones de BattleService.

El aprovisionamiento inicial usó un directorio privado con ACL del usuario en %LOCALAPPDATA%/Plakoro19, fuera del repositorio. Se conservan admin.env, app.env, qa.env y la clave pública del servidor. El backend carga únicamente server/.env ignorado por Git. No repetir el aprovisionamiento en la instancia preparada. Para la verificación administrativa de 19.12 configurar PLAKORO_MIGRATION_ENV y PLAKORO_RSA_FILE con las rutas absolutas de admin.env y server.pem en una consola separada. Ejecutar node scripts/migrar1912.js --verificar-plakoro desde server. La comprobación de línea base presupone que aún no se han modificado datos de juego legítimos. No ejecutar semillas con la identidad del backend.

### Eliminación con varias partidas

En MySQL 26.7.0, con las 54 FK activas, eliminar la sala directamente pudo dejar jugadores y descendientes sin padre. En QA con tres partidas y varios turnos, eliminar cada partida por separado protegió las participaciones pero quedaron ataques y tiradas. La auditoría reproduce la diferencia entre los tres métodos dentro de transacciones revertidas. No se atribuye una causa interna al motor.

BattleService.removeRoom bloquea las partidas, elimina primero cada ataque por clave, verifica sus tiradas, elimina cada partida y comprueba todas sus dependencias. Al final comprueba las membresías. Cualquier resto provoca rollback. El aprovisionamiento incorpora scripts/permisosCierre19.js. Las dos cuentas tienen SELECT solo de identificadores en turno, ataque, estado, efecto temporal y tirada, además de DELETE en partida_ataque. Sin DELETE directo en partida_jugador. La estructura, los triggers y las migraciones no cambiaron.

Mientras siga la misma interrupción, recuperacion_hasta conserva el límite original incluso después de su vencimiento. El estado operativo determina si la pausa especial sigue vigente. Se borra la marca al volver ambos a OPERATIVA o al terminar. La vista pública solo incluye un límite activo.

## 020_02 · Persistencia de combate y permisos

Sin DDL de aplicación. Las 29 tablas cubren el alcance. partida_turno es la referencia canónica por partida y número. Cada fila conserva actor, plazo, estado y motivo. partida_ataque registra la declaración y su resolución condicionada. Una declaración vencida conserva el hecho histórico de haber sido declarada y el turno OMITIDO impide ejecutarla. partida_tirada_dado conserva Enekoro, posición y moneda de confusión. Las monedas de cierre sin ataque se registran como eventos. partida_jugador.ps_actual es mutable. partida_estado contiene principales, confusión y los dos efectos nominales del catálogo con origen, turno y configuración de vencimiento o saldo. partida_efecto_temporal queda para otros modificadores. El log es evidencia, no árbitro de fase.

partidas.version_temporal invalida acciones y barridos obsoletos. turno_restante_ms conserva el saldo detenido. Sin reconstrucción de filas históricas. Una partida previa sin turno canónico mantiene lectura y cierre por sala, sin acciones nuevas. El procedimiento de permisos exige cero activas. No se modifica snapshot_json. La eliminación de sala recorre ataques y luego turnos por clave antes de cada partida y verifica dependencias. Nunca usar DELETE de sala como sustituto del servicio.

Desde server, scripts/permisos20.js acepta qa, prepare o apply. Requiere el entorno privado local de 19 y herramientas mysql y mysqldump. Verifica instancia, 54 FK y huellas. En principal adquiere la exclusión, respalda en el directorio privado Plakoro19 y restaura en esquema aleatorio antes de aplicar permisos. Guarda las concesiones anteriores fuera del repositorio. El servicio añade solo el saldo, PS, lectura y alta de turnos, ataques y estados, actualizaciones de columnas operativas, inserción de tiradas y eliminación de turnos para cierre. Sin permisos globales nuevos ni DDL. Verificar con scripts/verificar19.js.

Recuperación ante fallo de GRANT, detener el servicio, comparar SHOW GRANTS con el registro privado, revocar solo las diferencias de esta intervención y reponer las concesiones anteriores de columna. Revalidar identidad, huellas y FK antes de arrancar. Los permisos se confirman implícitamente. No restaurar datos sobre la principal por un fallo de permisos. Si hay divergencias de datos, restaurar el respaldo en otro esquema, contrastar las huellas y obtener autorización específica antes de reemplazar datos.

## 020_03 · Compatibilidad con D20-11

partida_estado conserva los siete códigos. principal_activo con uq_estado_principal_activo impide dos principales simultáneos y la unicidad por tipo activo impide duplicados. CONFUNDIDO, DRENADORAS y ACUAARO no ocupan el principal. La categoría se deriva al leer. Se conservan turno_aplicacion, id_usuario_aplicador y los campos expira y restantes de configuracion. Sin migración, ajustes de permisos ni escrituras en principal. Al ampliar el catálogo en otra intervención, contrastar el registro de dominio con el enum y las restricciones existentes.

## 022_01 · Estado local de sesión

No hay migración MySQL. El servidor crea fuera del árbol, en .plakoro dentro de LOCALAPPDATA o del directorio de usuario, un fichero SQLite sessions-v1 por huella del nombre de esquema. La tabla sessions guarda la huella SHA-256 del JWT como clave primaria, uid y caducidad en milisegundos, con índices de usuario y expiración. El fichero requiere acceso privado de lectura y escritura para la misma identidad del proceso en cada arranque. Se crea al primer uso mediante Sessions.js. El fallo del registro impide autenticar. Una base nueva vacía invalida todo. No restaurar una copia anterior, pues podría reactivar sesiones. Mantener separado cada entorno y no compartir el origen local con aplicaciones no confiables. La instalación futura requiere actualizar servidor y clientes juntos y volver a iniciar sesión. Ningún cambio de cuentas o privilegios.

## 022_03 · Beta 0.1.0

El [instalador](../server/scripts/beta.js) acepta exclusivamente un esquema nuevo plakoro_beta o un sufijo permitido. Comprueba la huella de las 29 tablas y dos triggers consolidados, importa roles, elementos, personajes y debilidades sin ejecutar USE de seed.sql, y delega ataques y dados en los importadores existentes. Conserva la resolución de chips por catálogo. Las cuentas y perfiles se crean mediante registro. Ningún dato de usuario se copia. El DDL no es atómico. Ver [operación](BETA_DEPLOYMENT.md).

La sesión SQLite se separa por ruta real del servicio, host, puerto y esquema. Sessions mantiene un barrido al arrancar y cada minuto con hasta 512 expiraciones por pasada mientras Live está activo. La validez se verifica en cada uso. En Windows se comprueban propietario, permisos y ausencia de redirección del directorio. En POSIX se exige acceso privado.

## 022_04 · 17 de diciembre de 2026

Se recuperó plakoro_beta existente en la instancia local compartida. La independencia es de esquema y cuenta. El lanzador comprueba DATABASE(), CURRENT_USER(), ausencia de rol, 17 ataques, huella de los 29 GRANT y denegación de lectura de plakoro.usuarios. Instalación y ejecución usan archivos privados distintos. No repetir DDL. El instalador admite delegar solo triggers a una conexión separada y limita el entorno de las semillas. La escucha general y la regla entrante de 3306 son previas y requieren revisión de red independiente.
