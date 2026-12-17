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

Limitar las escrituras de prueba a esquemas temporales con credenciales sintéticas. No exponer el servidor aislado fuera de loopback. Rechazar contenido no JSON en las modificaciones de dados. El restablecimiento sin cuerpo sigue permitido. SEC-18.8-01 quedó pendiente hasta 19.23.

## Etapa 19 · Sistema de salas y partidas

Restricciones de planificación aprobadas para el [plan maestro](PLAN_ETAPA_19.md). La auditoría 19.10 no implementó estas decisiones. D19-07 quedó resuelta en 19.11.

| ID | Decisión |
|---|---|
| D19-01 | Una sola sala abierta por usuario. |
| D19-02 | La salida del host cierra la sala. |
| D19-03 | La salida del invitado conserva la sala y reinicia la preparación. |
| D19-04 | Los cambios efectivos de configuración invalidan automáticamente la preparación. |
| D19-05 | Sincronización transaccional mediante bloqueos comunes de filas de usuarios en MySQL. |
| D19-06 | Snapshots mediante JSON versionado en partida_jugador. |
| D19-07 | Resuelta, alternativa B. Configuración de Enekoro privada, resultados públicos para ambos participantes. |
| D19-08 | Conservar y pausar temporalmente la partida ante desconexión. Al agotar el presupuesto individual, pierde el jugador desconectado si el rival permanece conectado. Si ambos están desconectados al producirse el primer vencimiento efectivo, cancelar sin ganador y eliminar completamente la sala. |
| D19-09 | Exigir membresía vigente y participación en la partida. Salir revoca el acceso. Reingresar a la misma sala permite recuperar el historial propio. Eliminar todos los registros funcionales al eliminar la sala. Sin historial permanente. |
| D19-10 | Conservar los perfiles elegidos entre partidas y devolver los miembros restantes a NO_PREPARADO. |
| D19-11 | HTTP para escrituras y Socket.IO para eventos. |
| D19-12 | Crear la partida con configuración congelada y diferir el primer turno. |
| D19-13 | Resolver SEC-18.8-01 antes de exposición pública. Desarrollo aislado permitido. |

Diseño aprobado e integrado en la ejecución técnica de 19.13 a 19.24.

## Diseño funcional aprobado de 19.11

La [normativa de sala](GAME_RULES.md) desarrolla las decisiones. Las [máquinas e invariantes](ARCHITECTURE.md) precisan las transiciones. PEND-19.11-01 — RESUELTA Y APROBADA. Antes solo se había aprobado la cancelación simultánea. Si ambos están desconectados al primer vencimiento efectivo, cancelar sin ganador y eliminar atómicamente la sala con todos sus registros funcionales, sin esperar al segundo vencimiento.

### Trazabilidad

72 decisiones con correspondencia semántica individual verificada. Las formulaciones confirmadas de DF19-07 a DF19-18 y DF19-29 consolidan el significado aprobado. No se atribuye literalidad a las conversaciones originales.

| ID | Decisión aprobada |
|---|---|
| DF19-01 | Implementar exclusivamente PRIVADA_1V1 durante la etapa 19. |
| DF19-02 | Contemplar PUBLICA_1V1 y TORNEO_PRIVADO como modalidades futuras, sin implementarlas. |
| DF19-03 | La modalidad de una sala será inmutable después de su creación. |
| DF19-04 | Exigir autenticación y código de invitación para el ingreso correspondiente. |
| DF19-05 | Evaluar la clasificación persistente de modalidades durante 19.12. |
| DF19-06 | Las partidas privadas ordinarias no afectarán un futuro ranking competitivo. |
| DF19-07 | Membresía exclusiva y prohibición de ingresar a una sala incompatible con una partida activa. |
| DF19-08 | Capacidad fija de dos jugadores, exactamente un host y ausencia de espectadores. |
| DF19-09 | Código de invitación de doce caracteres, alfabeto de 32 símbolos, generación criptográficamente segura y unicidad. |
| DF19-10 | Código válido mientras exista la sala, sin regeneración manual ni registro histórico permanente de códigos eliminados. Unicidad entre salas existentes. |
| DF19-11 | Recuperación idempotente de una membresía existente. |
| DF19-12 | Creación e ingreso atómicos con revalidación transaccional. |
| DF19-13 | Independencia entre conexiones y membresías. |
| DF19-14 | Prohibición de expulsión unilateral del invitado. |
| DF19-15 | Toda nueva membresía comienza en NO_PREPARADO. |
| DF19-16 | Eliminación física de salas sin miembros. |
| DF19-17 | Eliminación completa de partidas, logs, historial y registros funcionales dependientes. |
| DF19-18 | La salida del host desde el lobby termina ambas membresías, elimina la sala y devuelve al invitado al menú principal. |
| DF19-19 | Permitir seleccionar únicamente perfiles propios correspondientes a personajes activos y desbloqueados. |
| DF19-20 | Las modificaciones autorizadas de configuración realizadas en el lobby se guardan en el perfil persistente del jugador. |
| DF19-21 | El servidor valida la configuración completa del perfil antes de autorizar el estado PREPARADO. |
| DF19-22 | Permitir que el host se prepare antes del ingreso del invitado. |
| DF19-23 | La preparación es individual y las solicitudes equivalentes son idempotentes. |
| DF19-24 | Únicamente los cambios estratégicos efectivos de la configuración seleccionada invalidan la preparación. Los cambios de mote, favoritos y perfiles no seleccionados no la invalidan. |
| DF19-25 | La modificación estratégica efectiva y la invalidación de preparación deben confirmarse dentro de la misma transacción. |
| DF19-26 | Mantener privados durante el lobby el personaje seleccionado, el identificador del perfil, el mote, los ataques y la configuración de Enekoro del rival. |
| DF19-27 | Revelar personaje, mote, estadísticas públicas y los cuatro ataques seleccionados después de confirmar la creación de la partida. |
| DF19-28 | Aplicar la privacidad desde el servidor mediante filtrado de respuestas HTTP, mensajes Socket.IO, eventos, errores y logs. |
| DF19-29 | Acceso al historial condicionado a membresía vigente y participación en la partida consultada. |
| DF19-30 | Mantener snapshots inmutables y ProfileGuard activo durante PREPARACION y EN_CURSO, conservando las operaciones autorizadas de mote, favoritos y consultas. |
| DF19-31 | Revalidar íntegramente las condiciones de inicio y las configuraciones seleccionadas dentro de la transacción de creación de partida. |
| DF19-32 | Diferenciar desconexión, rendición, abandono y cierre de sala. |
| DF19-33 | La salida del invitado conserva sala, código, historial y selección del host, reiniciando su preparación. |
| DF19-34 | La rendición finaliza la partida con derrota del solicitante y victoria del rival, conservando ambas membresías. |
| DF19-35 | Permitir rendición durante PREPARACION y EN_CURSO, independientemente del turno. |
| DF19-36 | El abandono del invitado asigna victoria al host, termina la membresía del invitado y conserva la sala. |
| DF19-37 | El abandono del host asigna victoria al invitado, termina ambas membresías y elimina completamente la sala. |
| DF19-38 | Notificar transitoriamente la victoria del invitado cuando la sala desaparezca, sin conservar historial persistente. |
| DF19-39 | Solicitar confirmación visual antes de rendiciones, abandonos y cierres voluntarios. |
| DF19-40 | Reservar CANCELADA para invalidaciones técnicas autorizadas y excepciones sin ganador expresamente aprobadas. |
| DF19-41 | Eliminar los datos dependientes dentro de una transacción, protegiendo perfiles personales. |
| DF19-42 | Notificar resultados y cierres después de confirmar las operaciones. |
| DF19-43 | Resolver operaciones simultáneas mediante coordinación transaccional e idempotencia. |
| DF19-44 | Separar conectividad, membresía, preparación y participación. |
| DF19-45 | Considerar desconectado al usuario cuando pierda su última conexión válida asociada a la sala. |
| DF19-46 | Exigir que ambos participantes estén conectados al autorizar el inicio. |
| DF19-47 | Pausar temporalmente el combate y su reloj durante desconexiones, conservando la partida activa. |
| DF19-48 | Establecer un periodo configurable de reconexión en lobby. |
| DF19-49 | Establecer un presupuesto acumulado individual de reconexión por partida. |
| DF19-50 | Aplicar las reglas de salida del host o invitado al expirar el plazo del lobby. |
| DF19-51 | El jugador que agote su presupuesto individual de reconexión pierde cuando el rival permanece conectado y esperando. El rival conectado obtiene la victoria. |
| DF19-52 | Si ambos jugadores están desconectados al producirse el vencimiento efectivo de cualquiera de sus presupuestos individuales, cancelar sin ganador y eliminar completamente la sala. Esta regla se aplica a vencimientos simultáneos y diferentes. |
| DF19-53 | Recuperar el estado confirmado desde MySQL mediante autenticación y autorización. |
| DF19-54 | Conservar salas y partidas tras reinicios, con un periodo especial de recuperación sin penalización individual. |
| DF19-55 | Permitir partidas consecutivas numeradas dentro de la misma sala. |
| DF19-56 | Generar nuevos snapshots, condiciones iniciales y selección aleatoria del jugador inicial. |
| DF19-57 | Exigir nueva preparación de ambos jugadores e inicio autorizado del host para una revancha. |
| DF19-58 | Permitir recuperar el historial propio al reingresar a la misma sala existente. |
| DF19-59 | Separar estados de sala, membresía, preparación, partida y conectividad. |
| DF19-60 | Utilizar ELIMINADA como estado conceptual terminal sin conservar salas cerradas. |
| DF19-61 | Aceptar únicamente transiciones expresamente autorizadas. |
| DF19-62 | Impedir reactivación y modificación de resultados terminales. |
| DF19-63 | Representar la pausa sin sustituir PREPARACION ni EN_CURSO. |
| DF19-64 | Aplicar los plazos aprobados de 120, 60 y 60 segundos con autoridad temporal del servidor. |
| DF19-65 | Resolver cronológicamente por el primer vencimiento efectivo y la conectividad en ese instante, independientemente del orden de callbacks. |
| DF19-66 | Aceptar reconexiones antes del vencimiento y rechazar las producidas en el vencimiento o después. |
| DF19-67 | Impedir que temporizadores obsoletos afecten nuevas partidas o salas eliminadas. |
| DF19-68 | Permitir recuperación anticipada cuando ambos jugadores estén conectados y sincronizados. |
| DF19-69 | Mantener el servidor como autoridad de estados y resultados. |
| DF19-70 | Adoptar los 20 invariantes globales. |
| DF19-71 | Incorporar C19-21 a C19-36 sin renumerar los escenarios anteriores. |
| DF19-72 | Ampliar el plan maestro sin modificar la numeración original. |

## Aplicación en 19.12

DF19-05 se concreta con PRIVADA_1V1 como única modalidad persistente. El propietario autorizó la migración principal después del ensayo aislado y la recuperación del respaldo, y fijó los [PS base](GAME_RULES.md) de los tres personajes en 120 configurables para nuevas altas. El máximo efectivo pertenece al jugador de partida. Se conserva la separación entre datos personales, captura y estado mutable. [Detalle técnico](DATABASE.md).

## Ejecución integral autorizada el 13 de diciembre de 2026

El propietario autorizó el desarrollo continuo hasta 19.24, la interfaz provisional y la separación de privilegios. D19-01 a D19-13 y DF19-01 a DF19-72 conservan su alcance. Se adoptaron como decisiones técnicas el número esperado para reintentar inicios, una sola autoridad de presencia por esquema y la sincronización por vistas autorizadas. SEC-18.8-01 quedó resuelto localmente. En 19 quedaron fuera el despliegue público y el combate. El propietario aprobó el cierre tras la auditoría de df43b03.

## 020_02 · Decisiones aprobadas el 14 de diciembre de 2026

El propietario aprobó la intervención parcial 020_01 en 8b96707 y autorizó completar el motor, incluido el ajuste mínimo de permisos tras restauración y QA. Las alternativas anteriores quedan resueltas por la consigna y las aclaraciones del propietario. Véanse [matriz de ataques](MATRIZ_ATAQUES_20.md) y [reglas](GAME_RULES.md).

| ID | Decisión |
|---|---|
| D20-01 | Enekoro 1 y 2 en turno global 1. Luego 1, 2 y 3. |
| D20-02 | Pokédado adicional en cada intento. |
| D20-02-A | Seis caras equiprobables del servidor. Orientaciones según catálogo. |
| D20-03 | Específicos antes de NORMAL. ELEMENTO_PROPIO usa la captura. Cada símbolo aporta una unidad sin reutilización. |
| D20-03-A | Descartar sobrantes. Hierba Lazo cuenta toda la energía PLANTA obtenida. |
| D20-04 | Comprobar restricciones conocidas antes de declarar y azar al resolver. Descanso consume su único uso solo al ejecutarse. |
| D20-05 | +20 al daño directo por coincidencia con debilidad, nunca a fuentes indirectas ni acciones sin daño. |
| D20-06 | Un principal entre parálisis, quemado, envenenado y dormido. Sin sustitución ni renovación salvo excepción explícita. Confusión separada según esquema, ratificada en D20-11 (AUD-20-01). |
| D20-06-A | Quemado 20 y veneno 10 al final del turno propio. Comprobar derrota antes de continuar. |
| D20-06-B | Parálisis y quemado afectan una vez y se eliminan al empezar el turno propio posterior al afectado. |
| D20-06-C | Sin energía no hay moneda de confusión. Con energía, cara cura y permite ejecutar, cruz cancela todo el ataque y causa 20 propios. |
| D20-07 | Reglas individuales. Giro Fuego aplica quemado. Envite Ígneo y Doble filo golpean al rival antes del retroceso. Descanso lanza su primera moneda al cierre del uso. Drenadoras dura tres cierres del afectado, quita 10 y cura 10 al origen sin renovar. Aqua Aro cura 20 por tres cierres propios desde el de uso y se reinicia al reaplicar. Primero estado principal, luego Drenadoras y después Aqua Aro. |
| D20-08 | Cierre y alternancia automáticos tras resolución, fallo, cancelación, impedimento o vencimiento. |
| D20-09 | 45 segundos por turno bajo autoridad del servidor. Pausas conservan saldo. |
| D20-09-A | Vencer omite el turno con sus efectos de cierre. No supone derrota ni ataque automático. |
| D20-10 | Resolver daños en orden. La primera llegada a cero decide el resultado. |
| D20-10-A | Cierre inmediato, sin acciones posteriores, liberación de reservas y notificación tras confirmar. |

## 020_03 · D20-11 y resolución de auditoría

El propietario aprobó la clasificación de los siete estados y ratificó las ventanas de D20-06-B. Se conservan D20-01 a D20-10 con sus apartados.

- **AUD-20-01 resuelto.** CONFUNDIDO es ESPECIAL. Puede acompañar a cualquier PRINCIPAL y a los dos APLICADO. Reaplicarlo no crea otra instancia. No se presume exclusividad entre futuros especiales.
- **AUD-20-02 resuelto.** PARALISIS impide declarar y tirar durante un turno propio. QUEMADO permite actuar y causa 20 al cierre propio. Ambos permanecen tras ese cierre y expiran al inicio del siguiente turno del afectado. Si el daño es letal, se detiene la partida antes de los demás efectos.
- **D20-11 aprobada.** Solo PRINCIPAL limita la categoría a un estado. La duración y renovación de APLICADO se deciden por efecto. Véanse la [matriz de coexistencia](GAME_RULES.md#d20-11--coexistencia-de-estados) y las [excepciones del catálogo](MATRIZ_ATAQUES_20.md).

## 020_04 · Cierre formal de la etapa 20

El 14 de diciembre de 2026 el propietario aprobó el cierre formal de la etapa 20 — Motor de combate. El dictamen de auditoría externa fue **FAVORABLE**. Commit técnico aprobado `6e930e3bf37e5105233fe6d857637cc21f6b951e`.

La aprobación consolida D20-01 a D20-11 y sus apartados, incluida la resolución de AUD-20-01 y AUD-20-02. Abarca las intervenciones 020_01, 020_02 y 020_03 y las 24 subetapas del [plan](PLAN_ETAPA_20.md). El registro no cambia las reglas del juego. La etapa 21 no se ha iniciado y queda pendiente de autorización expresa del propietario.

## 021_01 · Autorizaciones del propietario para etapa 21

- D21-01. Ejecución continua 21.1 a 21.30, salvo publicación, auditoría externa y aprobación formal reservadas.
- D21-02. Gráficos provisionales funcionales, sustituibles y con licencia compatible. Se elige geometría propia.
- D21-03. Principal exclusivamente de lectura. Sin cambios de datos, esquema, restricciones, cuentas, permisos ni credenciales. Escrituras de prueba solo aisladas.
- D21-04. Conservar diagnóstico en / y servir el cliente independiente en /juego/.

## 021_03 · Aprobación definitiva de la etapa 21

El 14 de diciembre de 2026 el propietario aprobó formalmente el cierre de la etapa 21 — Cliente gráfico e interfaz de juego, el dictamen AUD_21_FINAL y las limitaciones documentadas. Versión técnica aprobada `adff2ff58507582f7ec31b9518ce97c8f6e7fdc2`.

Se ratifican D21-01 a D21-04. Se conservan D20-01 a D20-11 y las resoluciones AUD-20-01 y AUD-20-02. El propietario acepta el riesgo residual AUD-21-04 y las [limitaciones DT21-01 a DT21-08](PLAN_ETAPA_21.md#deuda-técnica-aceptada). El JWT sigue accesible a scripts del mismo origen y el cierre local no revoca copias externas. La aprobación no modifica reglas ni autoriza nuevas implementaciones. Queda prohibido iniciar la etapa 22 sin autorización expresa del propietario.

## 022_01 · 14 de diciembre de 2026

**D22-01 — Objetivo funcional**

Ejecutar la etapa 22 de consolidación técnica, seguridad y rendimiento.

**D22-02 — Ejecución autónoma integral**

Se autoriza la ejecución continua de todas las subetapas comprendidas entre 22.1 y 22.32, excepto las actividades reservadas al propietario y a ChatGPT: publicación, auditoría externa y aprobación formal definitiva.

No solicitar confirmaciones intermedias para operaciones ordinarias comprendidas en el alcance.

**D22-03 — Protección de MySQL principal**

La base de datos principal `plakoro` permanece protegida.

Se permiten exclusivamente consultas de lectura necesarias para comprobar su integridad y conservación.

Quedan prohibidos sobre la principal:

- INSERT, UPDATE, DELETE, REPLACE y TRUNCATE.
- CREATE, ALTER y DROP.
- Migraciones de esquema.
- Modificaciones de índices, restricciones, triggers y procedimientos.
- Cambios de usuarios, privilegios y credenciales.
- Importaciones, restauraciones y reinicializaciones.
- Pruebas funcionales que produzcan escrituras directas o indirectas.
- Pruebas de carga o estrés.

Las operaciones mutables se ejecutarán exclusivamente en esquemas de pruebas aislados y debidamente verificados.

Se permite preparar migraciones y probarlas en entornos aislados, pero no aplicarlas a MySQL principal.

**D22-04 — Arquitectura compatible**

Se autorizan las modificaciones, refactorizaciones, reorganizaciones, optimizaciones, dependencias y correcciones necesarias para completar la etapa, siempre que sean compatibles con las reglas y decisiones arquitectónicas aprobadas.

Se permite mejorar la implementación de autenticación y sesiones dentro de la arquitectura existente, incluyendo mecanismos de protección, expiración y revocación de credenciales de sesión.

No se autorizan cambios incompatibles de arquitectura, nuevas reglas del juego, servicios externos obligatorios, cambios de privilegios ni exposición pública de servicios.

**D22-05 — Pruebas de carga aisladas**

Se autorizan pruebas locales de carga, estrés, concurrencia, estabilidad prolongada y perfilado de memoria, exclusivamente en entornos aislados.

No dirigir tráfico de prueba hacia servicios públicos ni hacia la base principal.

Establecer límites de recursos, duración, concurrencia y criterios de interrupción seguros.

## 022_03 · Beta 0.1.0

La consigna integral del propietario habilita la ejecución operativa 22.33.1–8 y 23–27 hasta preparar la candidata. Sustituye el límite operativo anterior para esta intervención. Se mantienen D22-03, las reglas y la reserva de 22.32. Sin cierres nuevos.

Como decisiones técnicas de implementación se usan matrices locales provisionales, proyección solo visual, un proxy local, esquema separado e invitación compartida en registro e inicio. La invitación es transferible y complementa la autenticación individual. Pendientes la habilitación efectiva de infraestructura, revisión y aprobación.

## 022_04 · 17 de diciembre de 2026

El propietario sustituye Tailscale Serve por Cloudflare Quick Tunnel temporal. Autoriza el acceso público al HTTP de juego protegido por invitación y sesiones individuales. Se conserva la invitación compartida de 022_03. Sin dominio, túnel permanente, cambios de red entrantes, reglas nuevas ni cierre de etapa.
