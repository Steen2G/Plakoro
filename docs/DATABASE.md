# Base de datos

El esquema de MySQL usa la base `plakoro`, tablas InnoDB, juego de caracteres `utf8mb4` y colación `utf8mb4_unicode_ci`.

## Esquema e instalación

| Situación | Archivo | Alcance |
| --- | --- | --- |
| Instalación nueva | [schema.sql](../database/schema.sql) | Define las tablas e incluye la clave única y la plantilla de la migración 018. El volcado contiene ajustes de sesión y una sentencia global de GTID. |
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

En `schema.sql`, el catálogo declara además un índice simple `fk_chip_personaje (id_pj)`. En la instancia verificada, `SHOW INDEX` muestra la clave compuesta que empieza por `id_pj` sin un índice simple adicional. `SHOW CREATE TABLE` confirma que se conserva la clave foránea `fk_chip_personaje`.

La plantilla y el catálogo referencian a `personajes` con `ON DELETE CASCADE`. A su vez, la plantilla referencia el par de `personaje_chip` con `ON DELETE RESTRICT` para proteger un chip en uso.

**Comportamiento de borrado observado en MySQL 26.7.0.** Con un personaje sintético y un chip incluido en su plantilla, MySQL rechazó tanto el borrado del chip como el del personaje. En ambos casos devolvió 1451 (`ER_ROW_IS_REFERENCED_2`) y señaló `fk_chip_predeterminado_chip`. La cascada del personaje no se completó. Las pruebas se realizaron en una base desechable, ya retirada. Cualquier cambio en este comportamiento queda pendiente de decisión de arquitectura.

La clave primaria impide asignar dos veces el mismo chip al mismo personaje. El campo obligatorio `numero_dado` admite valores del 1 al 3. La posición se deduce del tipo y de `id_chip` según las [reglas](GAME_RULES.md). Las pruebas P01–P08 confirmaron la aceptación de una asociación válida y el rechazo de un chip ajeno, un duplicado, valores de dado 0, 4 o nulo e identificadores inexistentes. Cada prueba terminó con `ROLLBACK` y cero filas en la plantilla.

El importador complementa las restricciones de la plantilla verificando la actividad de los chips, el total de 12 y los dos chips de cada tipo por dado. La copia al perfil sigue pendiente. No hay relación directa entre `perfil_chip` y la plantilla.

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

En `plakoro` se insertaron 36 asociaciones y la repetición conservó las 36. Se resolvieron por separado los ejemplares de los JSON y se cotejaron con las filas almacenadas. Solo cambió la plantilla administrativa. Los nueve perfiles siguen sin chips equipados. El [informe](tasks/TASK_REPORT.md) incluye conteos, huellas y resultados de las dos ejecuciones.

En un esquema aislado con nueve tablas se comprobó que una plantilla parcial de 32 asociaciones totales se completó con cuatro inserciones. Un conflicto en el último personaje revirtió 12 caras, 36 chips y 24 asociaciones escritos en la misma transacción. La comparación de contenido excluye los contadores de autoincremento. También se verificó la conservación de 12 chips personalizados de un perfil sintético. Se retiró el esquema tras las pruebas.
