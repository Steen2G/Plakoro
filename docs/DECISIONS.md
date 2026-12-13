# Decisiones de diseño

## 18.7.9-A · Configuración predeterminada por personaje

**Aprobada en la consigna de la tarea.** Cada personaje tendrá una plantilla administrativa de chips. Al desbloquearlo, el sistema copiará la selección y los números de dado al perfil del jugador. Modificar posteriormente la plantilla debe conservar tanto las copias iniciales como las configuraciones personalizadas existentes.

La plantilla se guarda en `personaje_chip_predeterminado`. Los perfiles guardan su selección en `perfil_chip`. Ambas tablas identifican chips del catálogo `personaje_chip`. La copia está disponible en el servicio desde 18.7.9-F.

## 18.7.9-C · Identidad de los chips en las plantillas

Los tres archivos de `database/dados/` definen las selecciones aprobadas en `configuracion_predeterminada`. Dentro de cada personaje, el tipo, la composición y el número de `ejemplar` identifican cada chip. Para los cuadrados mixtos se consideran equivalentes ambos órdenes de los elementos.

La [resolución de ejemplares](DATABASE.md#resolución-de-ejemplares) cuenta también los chips inactivos al ordenar las coincidencias. Si el ejemplar seleccionado o alguno de sus elementos está inactivo, se rechaza la configuración. Así se evita que otro chip ocupe su lugar.

## 18.7.9-D · Importación de plantillas

La plantilla es obligatoria. El importador conserva asociaciones correctas y solo agrega las faltantes. Una asociación adicional o asignada a otro dado cancela la transacción de todos los personajes. Esta política protege las configuraciones existentes frente a sobrescrituras automáticas.

## 18.7.9-E · Verificación de la separación entre plantilla y perfil

La importación en MySQL confirmó las 36 asociaciones de la instancia de referencia. La repetición preservó el contenido de las 26 tablas. En un esquema aislado, el importador también conservó una selección personalizada distinta de la plantilla. En esa etapa los nueve perfiles de desarrollo todavía estaban vacíos. Se inicializaron en H.1.

## 18.7.9-C · Eliminación lógica de V1 ratificada en 18.7.10-A

**Política oficial de V1.** Se utiliza el campo `activo` de `personajes` y `personaje_chip` para retirar personajes y chips sin eliminarlos físicamente. La decisión responde al error 1451 observado en las [pruebas de borrado](tasks/history/018_7_9_B.md). Se conservan las claves foráneas y restricciones actuales. Todavía no hay operaciones administrativas de desactivación implementadas.

## Selecciones aprobadas para la instancia actual

Cada celda recoge cuatro valores de `id_chip` del entorno MySQL indicado en la tarea. Se conservan como referencia documental para esa instancia. Al preparar una carga para otra instalación se deberá identificar allí cada chip correspondiente, sin asumir que los valores autoincrementales coincidan.

| Personaje | Dado 1 | Dado 2 | Dado 3 |
| --- | --- | --- | --- |
| Venusaur | 37, 40, 46, 47 | 38, 42, 48, 49 | 39, 44, 50, 51 |
| Charizard | 19, 27, 28, 29 | 20, 26, 30, 31 | 21, 23, 32, 33 |
| Blastoise | 1, 9, 10, 11 | 2, 6, 12, 13 | 3, 7, 14, 17 |

Las [reglas de los Enekoro](GAME_RULES.md) determinan las caras a partir del tipo y el orden de los chips.

## Pendiente

Los desbloqueos posteriores al registro siguen pendientes.

## 18.7.9-F.1 · Inicialización independiente de la plantilla

Consultar un perfil vacío o parcial no cambia sus filas. Al inicializar, el servicio comprueba la selección existente antes de consultar la plantilla. Si hay chips, conserva una selección válida o rechaza una parcial o inválida, incluso si falta la plantilla. Solo consulta la plantilla al inicializar un perfil vacío o al restablecerlo explícitamente. En esos dos casos exige una plantilla válida y copia sus 12 asociaciones. El reparto de 17 unidades principales y 7 complementarias corresponde a las plantillas aprobadas. Las selecciones personalizadas se validan sin imponer ese reparto.

## 18.7.9-G · Registro atómico

`AuthService` dirige la transacción y delega la copia y validación de los tres conjuntos en `DiceService`. La respuesta de éxito requiere la confirmación de las 44 filas. El error interno `INICIALIZACION_DADOS_FALLIDA` conserva la causa y se traduce al error genérico del registro.

Se piden bloqueos exclusivos de los personajes iniciales antes de adquirir las referencias por clave foránea. Esto evita una conversión simultánea de bloqueos compartidos al inicializar y puede serializar altas. Queda como deuda técnica evaluar también la serialización de operaciones sobre perfiles distintos de un mismo personaje observada en F.1. Se mantienen los bloqueos internos de `DiceService`. La política de eliminación lógica se ratificó en 18.7.10-A.

## 18.7.9-H · Inicialización administrativa

Separar el diagnóstico de la escritura. La ejecución real requirió autorización independiente en H.1. El diagnóstico predeterminado no modifica datos y su proyección corresponde a la instantánea consultada. Aplicar requiere nombrar la base y repetir todas las validaciones. Conservar cualquier configuración válida y su fecha, incluso si ya no existe una plantilla para el personaje. Rechazar todo el lote ante un perfil inválido o bloqueado. No reparar ni restablecer configuraciones automáticamente. Se mantiene pendiente la coordinación con el futuro inicio de partidas.

## 18.7.9-H.1 · Aplicación autorizada en desarrollo

Se autorizó el lote sobre los nueve perfiles vacíos de `plakoro` tras verificar el estado aprobado y restaurar el respaldo en una instancia aislada. La primera ejecución confirmó 108 asociaciones y la segunda conservó los nueve perfiles completos con sus fechas. Los identificadores del [informe](tasks/history/018_7_9_H_1.md) pertenecen a esta instancia. La autorización se limita a estas operaciones y no incluye la tarea 18.7.9-I.

## 18.7.9-I · Cierre técnico aprobado

Se aprobó el cierre técnico de 18.7.9 tras las 272 comprobaciones del [informe de I](tasks/history/018_7_9_I.md). Quedan pendientes las pruebas de carga, la evaluación de bloqueos entre perfiles del mismo personaje y la coordinación de salas y partidas.

## 18.7.10-A · Decisiones confirmadas

1. **Implementada.** Revalidar estado, nombre y roles en MySQL en cada solicitud protegida tras verificar el JWT. Un cambio confirmado afecta a las siguientes solicitudes. La reactivación admite un JWT todavía válido.
2. **Implementada en 18.8.** Exponer `POST /api/dados/perfil/:id_perfil/restablecer` mediante `restablecerDadosPerfil(idUsuario, idPerfil)`.
3. **Política oficial de V1.** Aplicar eliminación lógica mediante el estado de cuenta existente para usuarios y mediante `activo` para los recursos que lo poseen. No se implementaron operaciones administrativas.
4. **Implementada en 18.7.10-B.** Unificar los bloqueos de ataques y Enekoro antes de implementar nuevas rutas. Bloquear PREPARACION y EN_CURSO, incluida la desconexión. Permitir FINALIZADA, CANCELADA y ausencia de partida activa. Los favoritos pueden modificarse durante partidas.

## 18.7.10-B · Implementación y deuda técnica

Se centralizó la regla en ProfileGuard y se conservó FOR UPDATE. No se modificó la consulta de la herramienta masiva, ni se añadieron rutas o cambios de esquema. En 18.7.10-B se propuso un bloqueo común por usuario con orden determinista para ambos jugadores. D19-05 aprobó después el bloqueo común. Siguen pendientes el orden concreto, la implementación, la homologación de identificadores, las pruebas de carga y los fallos físicos de conexión.

## 18.8 · Aislamiento y transporte HTTP

Limitar las escrituras de prueba a esquemas temporales con credenciales sintéticas. No exponer el servidor aislado fuera de loopback. Rechazar contenido no JSON en las modificaciones de dados. El restablecimiento sin cuerpo sigue permitido. SEC-18.8-01 queda pendiente de una decisión de privilegios mínimos para la conexión principal.

## Etapa 19 · Sistema de salas y partidas

Restricciones de planificación aprobadas para el [plan maestro](PLAN_ETAPA_19.md). La auditoría 19.10 no implementó estas decisiones. D19-07 conserva expresamente una cuestión abierta.

| ID | Decisión |
|---|---|
| D19-01 | Una sola sala abierta por usuario. |
| D19-02 | La salida del host cierra la sala. |
| D19-03 | La salida del invitado conserva la sala y reinicia la preparación. |
| D19-04 | Los cambios efectivos de configuración invalidan automáticamente la preparación. |
| D19-05 | Sincronización transaccional mediante bloqueos comunes de filas de usuarios en MySQL. |
| D19-06 | Snapshots mediante JSON versionado en partida_jugador. |
| D19-07 | Visibilidad de Enekoro del rival pendiente de definición. |
| D19-08 | Conservar la partida ante desconexiones y permitir reconexión. |
| D19-09 | Revocar acceso al historial al abandonar el lobby, conservando registros internos. |
| D19-10 | Ambos jugadores vuelven a NO_PREPARADO después de finalizar una partida, conservando perfiles. |
| D19-11 | HTTP para escrituras y Socket.IO para eventos. |
| D19-12 | Crear la partida con configuración congelada y diferir el primer turno. |
| D19-13 | Resolver SEC-18.8-01 antes de exposición pública. Desarrollo aislado permitido. |

D19-07 es una decisión funcional diferida.

Como medida conservadora provisional, no exponer la configuración de Enekoro del rival hasta que exista una definición aprobada.

No presentar esta medida provisional como regla definitiva del videojuego.

La aprobación de las decisiones no implica que estén implementadas.
