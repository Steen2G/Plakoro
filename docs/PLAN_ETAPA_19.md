# Plan maestro de la etapa 19 · Sistema de salas y partidas

La planificación está aprobada. Este registro recoge el alcance conocido al 12 de diciembre de 2026 y remite a las [decisiones D19-01 a D19-13](DECISIONS.md). La planificación y la autorización de ejecución se gestionan por separado.

| Área | Decisiones | Estado tras la migración 19.12 |
| --- | --- | --- |
| Salas, salida y preparación | D19-01 a 04, D19-10 | Dos plazas y membresía única protegidas. Faltan coordinación y transiciones. |
| Concurrencia | D19-05 | ProfileGuard existente. Bloqueo común aprobado, pendiente de implementación. |
| Creación e historial | D19-06, 08, 09 y 12 | Snapshot V1 disponible. Pendientes integración, primer turno diferido, reconexión y control de acceso al historial. |
| Información del rival | D19-07 | Configuración privada y resultados compartidos. |
| Transporte | D19-11 | HTTP existente para otros recursos. Socket.IO instalado, sin eventos de salas. |
| Seguridad | D19-13 | Desarrollo aislado permitido. SEC-18.8-01 bloquea la exposición pública. |

## Seguimiento

- 18.8 aprobada y cerrada. [Informe conservado](tasks/history/018_8.md).
- 19.10 cerrada por el propietario el 12 de diciembre de 2026. [Informe](tasks/history/019_10.md).
- 19.11 cerrada por el propietario el 12 de diciembre de 2026. PEND-19.11-01 resuelta y aprobada. 19.12 implementada y migrada, pendiente de auditoría y cierre. 19.13 sin iniciar. Véanse [reglas](GAME_RULES.md), [decisiones](DECISIONS.md) y [máquinas de estados](ARCHITECTURE.md).

## A. Objetivo general

Desarrollar el sistema de salas privadas 1 contra 1 y la infraestructura de creación, persistencia, coordinación y ciclo de vida de partidas.

Mantener al servidor como autoridad de las reglas del videojuego.

Preparar la infraestructura para el motor de combate posterior sin implementar todavía sus mecánicas.

## B. Reglas funcionales aprobadas

- Las salas privadas ordinarias son exclusivamente 1 contra 1.
- No se permiten espectadores en estas salas.
- Los espectadores pertenecen al alcance futuro de torneos privados.
- Cada usuario puede pertenecer a una sola sala abierta.
- Cada jugador puede seleccionar un personaje y configurar su perfil durante el lobby.
- La elección del personaje y su configuración son privadas antes de iniciar la partida.
- El rival no puede consultar el personaje seleccionado ni los ataques equipados durante la preparación.
- Ambos jugadores deben estar PREPARADO.
- Únicamente el host puede iniciar la partida.
- El jugador inicial se determina aleatoriamente por el servidor.
- La animación de lanzamiento de moneda se implementará posteriormente.
- Al crear la partida se congelan los cuatro ataques equipados y los tres Enekoro.
- Los cuatro ataques del rival son visibles durante la partida.
- El rival ve los resultados de las tiradas, nunca la configuración interna de Enekoro.
- Los cambios temporales de combate no modifican la configuración persistente del perfil.
- El registro de eventos permanece disponible durante la partida.
- Los participantes pueden consultar el historial de partidas mientras permanezcan autorizados en el lobby.
- Al abandonar el lobby se revoca el acceso al historial.
- El reingreso restituye acceso únicamente a partidas propias con membresía vigente. Eliminar la sala elimina su historial y dependencias.
- El historial permanente del jugador queda fuera del alcance actual.
- La desconexión no elimina automáticamente la partida.
- La reconexión recupera la partida existente.
- Se permiten partidas sucesivas dentro de una misma sala.
- Después de finalizar una partida, ambos jugadores vuelven a NO_PREPARADO y conservan sus perfiles.
- La salida del host cierra y elimina la sala con sus dependencias.
- La salida del invitado conserva la sala y reinicia la preparación.
- Solo los cambios estratégicos efectivos de la configuración seleccionada invalidan la preparación en la misma transacción.
- Se conserva el comportamiento previamente aprobado de motes y favoritos.

No introducir nuevas reglas funcionales.

## C. Arquitectura preliminar

Componentes previstos:

- RoomService.
- BattleService.
- RoomController.
- RoomRoutes.
- BattleController.
- BattleRoutes.
- Coordinador transaccional.
- ProfileGuard.
- Componente de construcción y validación de snapshots.
- Serializadores públicos y privados.
- Integración Socket.IO.
- Autenticación y autorización de suscripciones.

Los nombres definitivos y la distribución de archivos se concretarán durante las subetapas autorizadas.

Principios:

- MySQL como fuente de verdad persistente.
- HTTP como canal de operaciones de escritura.
- Socket.IO como canal de notificaciones.
- Emisión de eventos únicamente después de COMMIT.
- Recuperación de estado desde MySQL.
- Autenticación y autorización en el servidor.
- Separación de información pública y privada.
- Consultas SQL parametrizadas.
- Transacciones para operaciones críticas.
- Bloqueos comunes mediante filas de usuarios.
- Adquisición determinista de usuarios por ID ascendente.
- Revalidación después de adquirir bloqueos.
- Snapshots versionados e independientes.
- Conservación de los contratos HTTP existentes.
- Pruebas mutables exclusivamente en entornos aislados.

Orden preliminar de coordinación:

Usuarios → salas → partidas y participaciones → perfiles → catálogos y configuraciones → escrituras → COMMIT.

Este orden deberá concretarse en 19.13, considerando bloqueos implícitos de claves foráneas, planes de ejecución, operaciones administrativas y posibles interbloqueos.

No presentarlo como implementación existente ni garantía demostrada.

## D. Coordinación de ProfileGuard

La consulta actual con FOR UPDATE no garantiza por sí sola la exclusión entre el inicio de una partida y una modificación concurrente de perfil.

Los servicios actuales adquieren primero bloqueos sobre perfiles.

La etapa 19 deberá establecer un recurso común por usuario, conforme a D19-05.

Todas las operaciones relevantes deberán coordinarse mediante el protocolo común.

Incluir en el análisis:

- AttackService.
- DiceService.
- AuthService.
- Inicialización administrativa.
- Importadores de catálogos.
- Creación de salas.
- Inicio y finalización de partidas.
- Modificación de perfiles seleccionados.
- Preparación y retirada de preparación.

Los favoritos y motes conservarán el comportamiento aprobado.

La construcción del snapshot deberá garantizar consistencia aunque existan operaciones permitidas sobre esos atributos.

Si una modificación de configuración gana la coordinación:

- Se completa la modificación autorizada.
- Se invalida la preparación cuando exista un cambio efectivo en la configuración seleccionada.
- El inicio posterior revalida todas las condiciones.

Si el inicio de partida gana la coordinación:

- La configuración queda congelada.
- La modificación incompatible posterior debe rechazarse conforme al contrato de ProfileGuard.

La estrategia de reintentos ante interbloqueos deberá diseñarse y probarse posteriormente.

## E. Estados existentes y significado preliminar

Estados de sala:

- ESPERANDO.
- PREPARANDO.
- EN_PARTIDA.
- ELIMINADA (conceptual).

Interpretación preliminar:

- ESPERANDO: sala abierta con un participante.
- PREPARANDO: sala con dos participantes y preparación pendiente o completa.
- EN_PARTIDA: sala vinculada a una partida activa.
- 19.12 retiró CERRADA de SQL. El diseño usa ELIMINADA como terminal conceptual sin registro persistente.

Estados de preparación:

- NO_PREPARADO.
- PREPARADO.

Estados de partida:

- PREPARACION.
- EN_CURSO.
- FINALIZADA.
- CANCELADA.

PREPARACION corresponde a una partida ya creada con configuración congelada, no a una fase de edición del lobby.

PREPARACION y EN_CURSO mantienen el bloqueo de configuraciones incompatibles.

FINALIZADA y CANCELADA permiten liberar el bloqueo conforme al protocolo transaccional.

La desconexión no debe liberar por sí sola el bloqueo.

Las transiciones definitivas y excepciones se formalizaron en 19.11.

## F. Snapshot preliminar

La decisión aprobada es almacenar JSON versionado en partida_jugador.

El diseño deberá contemplar:

- Versión del formato.
- Identificadores de origen.
- Usuario y personaje.
- Mote capturado.
- Elemento.
- Debilidad.
- Puntos de salud iniciales y máximos.
- Cuatro ataques equipados en orden.
- Costes, daño y datos de efectos necesarios.
- Tres Enekoro completos.
- Seis caras por Enekoro.
- Identificación de las caras fijas y configurables.
- Fecha de captura.

El snapshot deberá ser independiente de cambios posteriores de perfiles y catálogos.

No implementar todavía la ejecución de efectos.

La estructura exacta, validación y estrategia de persistencia se definirán en las subetapas correspondientes.

## G. Inicio preliminar de partida

La operación de inicio deberá contemplar:

1. Autenticar al solicitante.
2. Verificar su autorización como host.
3. Identificar los participantes.
4. Adquirir los bloqueos comunes en orden determinista.
5. Revalidar membresía y estado de sala.
6. Verificar preparación de ambos jugadores.
7. Verificar ausencia de partidas activas incompatibles.
8. Validar perfiles, desbloqueos, ataques y Enekoro.
9. Construir snapshots.
10. Crear la partida y sus participantes.
11. Seleccionar aleatoriamente al jugador inicial mediante el servidor.
12. Registrar el evento de inicio.
13. Actualizar el estado de sala.
14. Confirmar la transacción.
15. Emitir las notificaciones correspondientes.

La selección aleatoria deberá utilizar un mecanismo adecuado del servidor, como crypto.randomInt, sujeto al diseño posterior.

El cliente no podrá determinar el jugador inicial, puntos de salud ni configuración efectiva de partida.

No crear todavía el primer turno.

---

## 19.10 — Auditoría de línea base

### Subpasos

- 19.10.1 Identificación del commit exacto.
- 19.10.2 Inventario de archivos, dependencias y pruebas.
- 19.10.3 Auditoría de tablas, índices y restricciones.
- 19.10.4 Revisión de ProfileGuard y antecedentes.
- 19.10.5 Verificación del entorno aislado.
- 19.10.6 Formalización documental.

### Criterios de aceptación

- Línea base identificada y reproducible.
- Inventario técnico documentado.
- Esquema efectivo contrastado.
- Riesgos de concurrencia identificados.
- Entorno aislado verificado.
- Integridad de plakoro conservada.
- Informes históricos preservados.
- Planificación completa versionada.
- Ausencia de modificaciones funcionales no autorizadas.

Estado: 19.10 cerrada formalmente.

## 19.11 — Diseño funcional

72 decisiones con correspondencia semántica individual verificada. Véase el [registro funcional](DECISIONS.md).

### Subpasos

- 19.11.1 Modalidades de sala.
- 19.11.2 Membresía y capacidad.
- 19.11.3 Preparación y privacidad.
- 19.11.4 Salida, cierre y comportamiento del host.
- 19.11.5 Reconexión y partidas sucesivas.
- 19.11.6 Máquinas de estados.

### Criterios de aceptación

- Reglas funcionales aprobadas.
- Capacidad y membresía definidas.
- Autorización del host definida.
- Privacidad de lobby especificada.
- Transiciones válidas y excepciones documentadas.
- Reconexión y partidas sucesivas definidas.
- Decisiones pendientes identificadas.

19.11 cerrada por el propietario el 12 de diciembre de 2026. PEND-19.11-01 resuelta y aprobada. 19.12 implementada y migrada, pendiente de auditoría y cierre. 19.13 sin iniciar.

## 19.12 — Diseño y adecuación MySQL

19.12.1 a 19.12.6 ejecutadas. [Evidencias](tasks/history/019_12.md). PS base 120 configurables, con máximo efectivo independiente.

Alcance adicional aprobado para diseño futuro. Restricciones, clasificación, eliminación dependiente y temporizadores persistentes.

### Subpasos

- 19.12.1 Restricciones estructurales.
- 19.12.2 Snapshots versionados.
- 19.12.3 Exclusividad de salas y partidas activas.
- 19.12.4 Índices y numeración.
- 19.12.5 Migración y recuperación.
- 19.12.6 Validación aislada.

### Criterios de aceptación

- Restricciones estructurales diseñadas y verificadas.
- Exclusividad de membresía y partidas activas.
- Capacidad máxima protegida.
- Snapshots persistibles.
- Índices adecuados.
- Estrategia de migración y recuperación documentada.
- Pruebas realizadas en entorno autorizado.
- Ausencia de modificaciones no autorizadas sobre plakoro.

Estado: pendiente.

## 19.13 — Coordinación transaccional

Alcance adicional aprobado para diseño futuro. Coordinación de inicio, cierre, salida, expiración y perfiles.

### Subpasos

- 19.13.1 Bloqueo común de usuarios.
- 19.13.2 Orden de adquisición.
- 19.13.3 Coordinación de AttackService.
- 19.13.4 Coordinación de DiceService y transacciones externas.
- 19.13.5 Coordinación de AuthService y herramientas administrativas.
- 19.13.6 Concurrencia y regresión.

### Criterios de aceptación

- Recurso común por usuario.
- Orden determinista documentado.
- Operaciones relevantes coordinadas.
- Contratos HTTP existentes conservados.
- Reversiones y liberación de conexiones verificadas.
- Interbloqueos gestionados de manera controlada.
- Pruebas concurrentes y de regresión satisfactorias.

Estado: pendiente.

## 19.14 — RoomService

Alcance adicional aprobado para diseño futuro. Membresías, capacidad y eliminación.

### Subpasos

- 19.14.1 Creación de salas.
- 19.14.2 Códigos de invitación.
- 19.14.3 Ingreso y consulta.
- 19.14.4 Capacidad y membresía.
- 19.14.5 Salida y cierre.
- 19.14.6 Concurrencia.

### Criterios de aceptación

- Creación de salas autorizada.
- Códigos de invitación seguros y únicos entre salas existentes. Doce caracteres uniformes del [alfabeto aprobado](GAME_RULES.md), 60 bits criptográficos, sin regeneración manual ni histórico permanente.
- Creación e ingreso atómicos, recuperación idempotente de membresía y eliminación física de salas vacías. Sin expulsión unilateral. La salida del host del lobby devuelve al invitado al menú.
- Capacidad máxima de dos participantes.
- Una sola sala abierta por usuario.
- Host coherente.
- Salida y cierre consistentes.
- Operaciones concurrentes sin violación de invariantes.

Estado: pendiente.

## 19.15 — Selección y preparación

Alcance adicional aprobado para diseño futuro. Preparación, invalidación y privacidad.

### Subpasos

- 19.15.1 Selección de perfiles propios.
- 19.15.2 Validación de desbloqueos.
- 19.15.3 Validación de ataques y Enekoro completos.
- 19.15.4 Estado de preparación.
- 19.15.5 Invalidación ante cambios efectivos.
- 19.15.6 Serialización privada.

### Criterios de aceptación

- Selección limitada a perfiles propios y disponibles.
- Desbloqueos válidos.
- Cuatro ataques equipados válidos.
- Tres Enekoro completos y válidos.
- Preparación coherente.
- Cambios efectivos invalidan preparación.
- Solicitudes equivalentes no provocan invalidaciones innecesarias.
- Información privada no expuesta al rival.

Estado: pendiente.

## 19.16 — Snapshots

Alcance adicional aprobado para diseño futuro. Snapshots y serialización diferenciada.

### Subpasos

- 19.16.1 Formato versionado.
- 19.16.2 Datos del personaje.
- 19.16.3 Cuatro ataques equipados.
- 19.16.4 Tres Enekoro completos.
- 19.16.5 Consistencia e inmutabilidad.
- 19.16.6 Independencia de configuraciones persistentes.

### Criterios de aceptación

- Formato versionado y validable.
- Datos completos del personaje.
- Cuatro ataques correctamente capturados.
- Tres Enekoro con seis caras cada uno.
- Consistencia transaccional.
- Independencia de modificaciones posteriores.
- Inmutabilidad de la configuración congelada.

Estado: pendiente.

## 19.17 — BattleService: inicio

Alcance adicional aprobado para diseño futuro. Revalidación de conectividad.

### Subpasos

- 19.17.1 Autorización del host.
- 19.17.2 Bloqueo de ambos usuarios.
- 19.17.3 Revalidación de condiciones.
- 19.17.4 Creación de partida.
- 19.17.5 Selección aleatoria del jugador inicial.
- 19.17.6 Registro de evento y actualización de sala.
- 19.17.7 Reversión e idempotencia.

### Criterios de aceptación

- Solo el host autorizado puede iniciar.
- Ambos jugadores preparados.
- Bloqueos adquiridos correctamente.
- Configuraciones revalidadas.
- Partida y participantes creados atómicamente.
- Jugador inicial determinado por el servidor.
- Eventos persistidos correctamente.
- Ausencia de partidas duplicadas.
- Reversión completa ante fallos.

Estado: pendiente.

## 19.18 — Ciclo de vida

Alcance adicional aprobado para diseño futuro. Rendición, abandono, cancelación y partidas sucesivas.

### Subpasos

- 19.18.1 Activación.
- 19.18.2 Estado inicial.
- 19.18.3 Finalización y cancelación internas.
- 19.18.4 Liberación del bloqueo de perfiles.
- 19.18.5 Retorno al lobby.
- 19.18.6 Partidas sucesivas.

### Criterios de aceptación

- Transiciones de partida válidas.
- Estado inicial consistente.
- Finalización y cancelación internas seguras.
- Liberación correcta de bloqueos.
- Retorno al lobby.
- Ambos jugadores vuelven a NO_PREPARADO.
- Perfiles conservados.
- Partidas sucesivas sin inconsistencias.
- Primer turno todavía diferido.

Estado: pendiente.

## 19.19 — API REST

Alcance adicional aprobado para diseño futuro. Contratos HTTP correspondientes.

### Subpasos

- 19.19.1 RoomController.
- 19.19.2 RoomRoutes.
- 19.19.3 BattleController.
- 19.19.4 BattleRoutes.
- 19.19.5 Contratos de errores HTTP.
- 19.19.6 Integración con Express.

### Criterios de aceptación

- Contratos HTTP documentados.
- Autenticación y autorización verificadas.
- Validación de entradas.
- Errores de dominio correctamente representados.
- Respuestas sin información privada indebida.
- Integración con Express.
- Compatibilidad con rutas existentes.

Estado: pendiente.

## 19.20 — Socket.IO

Alcance adicional aprobado para diseño futuro. Notificaciones, conectividad y revocación de suscripciones.

### Subpasos

- 19.20.1 Servidor HTTP compartido.
- 19.20.2 Autenticación.
- 19.20.3 Suscripciones autorizadas.
- 19.20.4 Eventos públicos y privados.
- 19.20.5 Emisión posterior a COMMIT.
- 19.20.6 Expiración y revocación.

### Criterios de aceptación

- Integración con servidor HTTP.
- Conexiones autenticadas.
- Suscripciones autorizadas.
- Separación de eventos públicos y privados.
- Ausencia de filtraciones.
- Emisión posterior a COMMIT.
- Gestión de expiración y revocación.
- Ausencia de notificaciones de operaciones revertidas.

Estado: pendiente.

## 19.21 — Reconexión e historial

Alcance adicional aprobado para diseño futuro. Reconexión, presupuestos, expiración y recuperación.

### Subpasos

- 19.21.1 Conexiones múltiples.
- 19.21.2 Desconexión efectiva.
- 19.21.3 Recuperación de estado.
- 19.21.4 Historial del lobby.
- 19.21.5 Revocación de acceso al salir.
- 19.21.6 Recuperación después de reinicio.

### Criterios de aceptación

- Gestión coherente de múltiples conexiones.
- Desconexión efectiva identificada.
- Partida conservada durante desconexiones.
- Recuperación desde MySQL.
- Historial disponible únicamente para participantes autorizados.
- Revocación de acceso al abandonar el lobby.
- Recuperación después de reiniciar el servidor.
- Ausencia de duplicación de partidas.

Estado: pendiente.

## 19.22 — Pruebas integrales

Alcance adicional aprobado para diseño futuro. Pruebas funcionales y de concurrencia.

### Subpasos

- 19.22.1 Pruebas unitarias.
- 19.22.2 Integración MySQL.
- 19.22.3 Integración HTTP.
- 19.22.4 Integración Socket.IO.
- 19.22.5 Inyección de fallos.
- 19.22.6 Concurrencia y carga.
- 19.22.7 Regresión.

### Criterios de aceptación

- Matriz de pruebas definida.
- Casos positivos y negativos cubiertos.
- Pruebas unitarias satisfactorias.
- Integración MySQL, HTTP y Socket.IO verificada.
- Fallos inducidos y reversiones comprobados.
- Escenarios concurrentes reproducibles.
- Regresión de funcionalidades existentes.
- Evidencias obtenidas exclusivamente en entornos autorizados.

Estado: pendiente.

## 19.23 — Auditoría de seguridad

Alcance adicional aprobado para diseño futuro. Seguridad de invitaciones, privacidad, eliminación y recuperación.

### Subpasos

- 19.23.1 Riesgos SEC-19-01 a SEC-19-13.
- 19.23.2 Autorización y privacidad.
- 19.23.3 Bloqueos y concurrencia.
- 19.23.4 Privilegios y aislamiento.
- 19.23.5 Integridad de plakoro.
- 19.23.6 Deuda técnica residual.

### Criterios de aceptación

- Riesgos de seguridad evaluados.
- Hallazgos clasificados por evidencia e impacto.
- Autorización y privacidad verificadas.
- Concurrencia y atomicidad comprobadas.
- Privilegios e aislamiento revisados.
- Integridad de plakoro verificada.
- Deuda técnica residual documentada.
- Bloqueos de exposición pública identificados.

Estado: pendiente.

## 19.24 — Documentación y cierre

Alcance adicional aprobado para diseño futuro. Documentación y auditoría final.

### Subpasos

- 19.24.1 Reglas del videojuego.
- 19.24.2 Arquitectura y base de datos.
- 19.24.3 API y decisiones.
- 19.24.4 Estado del proyecto.
- 19.24.5 Conservación histórica.
- 19.24.6 Informe final.
- 19.24.7 Revisión de ChatGPT y aprobación del usuario.

### Criterios de aceptación

- Documentación coherente con implementación efectiva.
- Reglas aprobadas conservadas.
- Arquitectura y base de datos documentadas.
- Contratos HTTP y Socket.IO documentados.
- Decisiones y deuda técnica actualizadas.
- Informes históricos preservados.
- Resultados verificables.
- Auditoría final de ChatGPT.
- Aprobación expresa del propietario.

Estado: pendiente.

## 19.25 — Matriz preliminar de concurrencia

| ID | Escenario |
|---|---|
| C19-01 | Dos invitados compiten por el último puesto de una sala. |
| C19-02 | Solicitudes simultáneas de inicio de partida. |
| C19-03 | Inicio frente a modificación de ataques. |
| C19-04 | Inicio frente a modificación de Enekoro. |
| C19-05 | Inicio frente a restablecimiento de Enekoro. |
| C19-06 | Inicio frente a cambio de perfil seleccionado. |
| C19-07 | Inicio frente a retirada de preparación. |
| C19-08 | Inicio frente a salida de participante. |
| C19-09 | Operaciones simultáneas en dos salas con un usuario común. |
| C19-10 | Inicio frente a cierre de sala. |
| C19-11 | Finalización frente a modificación de perfil. |
| C19-12 | Desconexión frente a modificación de perfil. |
| C19-13 | Inicialización administrativa frente a inicio. |
| C19-14 | Partidas independientes ejecutadas concurrentemente. |
| C19-15 | Fallo después de insertar una participación. |
| C19-16 | Fallo durante la persistencia de snapshots. |
| C19-17 | Interbloqueo y recuperación controlada. |
| C19-18 | Reintento después de pérdida de respuesta HTTP. |
| C19-19 | Reconexiones concurrentes. |
| C19-20 | Fallo de notificación Socket.IO después de COMMIT. |
| C19-21 | Rendiciones simultáneas. |
| C19-22 | Rendición frente a abandono. |
| C19-23 | Salida simultánea de ambos miembros. |
| C19-24 | Ingreso frente a eliminación. |
| C19-25 | Reconexión frente a expiración. |
| C19-26 | Reconexión frente a eliminación. |
| C19-27 | Eliminación frente a modificación de perfil. |
| C19-28 | Fallo durante eliminación de datos dependientes. |
| C19-29 | Solicitudes duplicadas de cierre. |
| C19-30 | Ambos desconectados con vencimientos simultáneos o diferentes. Cancelar sin ganador al primero, eliminar atómicamente y verificar ausencia de huérfanos. |
| C19-31 | Callbacks fuera de orden. Contrastar reconexión válida del rival antes del primer vencimiento con reconexión en ese instante. La primera permite victoria del conectado. La segunda, si ambos seguían desconectados, exige cancelación sin ganador y eliminación atómica sin huérfanos. |
| C19-32 | Pérdida de última conexión frente a inicio. |
| C19-33 | Reconexiones múltiples del mismo usuario. |
| C19-34 | Temporizador obsoleto frente a nueva partida. |
| C19-35 | Recuperación del servidor frente a expiración. |
| C19-36 | Consulta de historial frente a eliminación. |

### Metodología de pruebas

36 escenarios planificados, sin ejecutar en 19.11. Revalidar transaccionalmente y comprobar resultados y efectos persistidos.

- Utilizar conexiones MySQL independientes.
- Emplear barreras deterministas de sincronización.
- No considerar Promise.all por sí solo una demostración suficiente de concurrencia.
- Verificar estados persistentes finales.
- Comprobar atomicidad.
- Comprobar reversiones.
- Verificar ausencia de duplicados.
- Verificar conservación de configuraciones válidas.
- Diferenciar hipótesis estáticas de fallos reproducidos.
- Documentar intercalaciones observadas.
- Ejecutar escrituras únicamente en esquemas aislados autorizados.

Esta matriz es preliminar y deberá concretarse durante las subetapas correspondientes.

No ejecutar estas pruebas en el cierre documental de 19.10.

## 19.26 — Alcance excluido

No pertenecen a la etapa 19:

- Motor completo de combate.
- Cálculo de energía.
- Lanzamiento de dados.
- Resolución de ataques.
- Cálculo de daño.
- Estados alterados.
- Efectos del dado de posición.
- Pasivas.
- Torneos.
- Espectadores.
- Matchmaking.
- Rankings.
- Historial permanente del jugador.
- Interfaz gráfica.
- Animaciones.

La infraestructura podrá quedar preparada para estos componentes, pero no deberán implementarse sin autorización de las etapas correspondientes.

## 19.27 — Responsabilidades

### Propietario

- Aprobar decisiones.
- Autorizar etapas y subetapas.
- Autorizar operaciones sensibles.
- Registrar cambios mediante GitHub Desktop.
- Confirmar cierres.

### ChatGPT

- Diseñar la arquitectura.
- Definir consignas.
- Establecer criterios de aceptación.
- Supervisar resultados.
- Auditar evidencias.
- Proponer correcciones.
- Preparar notas definitivas para GitHub Desktop.
- Revisar directamente el repositorio publicado.

### Codex

- Inspeccionar el repositorio local.
- Ejecutar tareas autorizadas.
- Crear y modificar todos los archivos necesarios.
- Implementar funcionalidades autorizadas.
- Ejecutar pruebas permitidas.
- Mantener la documentación actualizada.
- Conservar informes históricos.
- Documentar decisiones técnicas, evidencias y limitaciones.
- Registrar Summary y Description en TASK_REPORT.md.
- Detenerse antes de iniciar una subetapa no autorizada.

## 19.28 — Decisiones arquitectónicas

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

Diseño aprobado, pendiente de implementación.

D19-07 resuelta en 19.11.

Las decisiones aprobadas deben distinguirse de su implementación efectiva.

## 19.29 — Criterios generales de cierre

1. Membresía exclusiva por usuario.
2. Capacidad máxima de dos participantes.
3. Host y autorización coherentes.
4. Preparación válida y privacidad.
5. Coordinación transaccional común.
6. Exclusividad de partidas activas.
7. Snapshots completos e independientes.
8. Inicio atómico y jugador inicial seleccionado por el servidor.
9. Ciclo de vida consistente.
10. Contratos HTTP verificados.
11. Eventos Socket.IO autorizados y posteriores a COMMIT.
12. Reconexión e historial coherentes.
13. Pruebas de concurrencia y regresión satisfactorias.
14. Auditoría de seguridad e integridad completada.
15. Documentación actualizada y aprobación expresa del propietario.

Los criterios deberán concretarse y verificarse en las subetapas correspondientes.

## 19.30 — Dictamen y control de avance

La etapa 19 es técnicamente viable conforme a la planificación aprobada.

19.10 cerrada. 19.11 cerrada por el propietario el 12 de diciembre de 2026. PEND-19.11-01 resuelta y aprobada. 19.12 implementada y migrada, pendiente de auditoría y cierre. 19.13 sin iniciar.

La aprobación de la planificación no implica autorización anticipada de implementación.

---

## Registros complementarios del plan maestro

## H. Riesgos arquitectónicos

| ID | Riesgo |
|---|---|
| ARQ-19-01 | Capacidad máxima de salas. |
| ARQ-19-02 | Exclusividad de partidas activas por usuario. |
| ARQ-19-03 | Persistencia independiente de snapshots. |
| ARQ-19-04 | Exclusividad de partidas activas por sala. |
| ARQ-19-05 | Redundancia y coherencia de identificación del host. |
| ARQ-19-06 | Identificación de cambios efectivos de preparación. |
| ARQ-19-07 | Modalidades y clasificación de salas. |
| ARQ-19-08 | Creación diferida del primer turno y su fecha límite. |

Registrar los riesgos como asuntos pendientes de diseño, implementación y validación.

## I. Riesgos de seguridad

| ID | Riesgo |
|---|---|
| SEC-19-01 | Acceso no autorizado a salas. |
| SEC-19-02 | Suplantación de autorización del host. |
| SEC-19-03 | Filtración de configuraciones privadas. |
| SEC-19-04 | Inicio duplicado de partidas. |
| SEC-19-05 | Modificación concurrente de configuraciones. |
| SEC-19-06 | Ingreso concurrente y exceso de capacidad. |
| SEC-19-07 | Fuerza bruta sobre códigos de invitación. |
| SEC-19-08 | Suscripciones Socket.IO no autorizadas. |
| SEC-19-09 | JWT expirado o revocado. |
| SEC-19-10 | Eventos emitidos antes de COMMIT. |
| SEC-19-11 | Alteración o exposición indebida del historial. |
| SEC-19-12 | Recuperación inconsistente después de reinicio. |
| SEC-19-13 | Entradas HTTP malformadas. |

Estos identificadores representan riesgos preliminares que deberán evaluarse.

No clasificarlos automáticamente como vulnerabilidades confirmadas.

## J. Deuda técnica

| ID | Deuda |
|---|---|
| DT-19-01 | Contención sobre personajes compartidos. |
| DT-19-02 | Coordinación entre registro y catálogos. |
| DT-19-03 | Desbloqueos futuros fuera del alcance actual. |
| DT-19-04 | Pruebas de carga pendientes. |
| DT-19-05 | Autenticación persistente de conexiones. |

Conservar SEC-18.8-01 como deuda pendiente y bloqueo previo a exposición pública.

SEC-18.8-02 a SEC-18.8-05 permanecen resueltos dentro del alcance histórico probado.

## K. Garantías estructurales pendientes en la línea base

La auditoría de línea base identificó:

- Propiedad de perfiles seleccionados protegida mediante claves foráneas compuestas.
- Coherencia del host parcialmente protegida.
- Capacidad máxima de sala no garantizada estructuralmente.
- Membresía exclusiva en salas abiertas no garantizada.
- Exclusividad de partidas activas por usuario no garantizada.
- Exclusividad de partidas activas por sala no garantizada.
- Snapshots independientes inexistentes.
- Orden de jugadores de partida limitado estructuralmente a dos posiciones.

19.12 protege capacidad, membresías, identidad del host, partida activa por sala, reservas únicas y snapshots. El servicio deberá garantizar presencia del host y reservar a ambos participantes en la misma transacción.

No modificar el esquema durante el cierre documental.
