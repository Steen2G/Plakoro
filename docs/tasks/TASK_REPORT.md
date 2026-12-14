# 020_01 · Motor de combate · 14 de diciembre de 2026

## Dictamen

Intervención ejecutada hasta el límite de las reglas definidas. La etapa 20 permanece abierta. El propietario confirmó la auditoría y el cierre de 19. Se verificaron HEAD df43b03ec73ed101825520f25036b8d8ebc83a6d y árbol limpio en main antes de editar. No se repitieron migraciones ni la auditoría de cierre. Se ejecutó la regresión solicitada.

El alcance jugable llega a declarar una posición equipada sin restricciones, observarla en ambas sesiones y recuperarla después de una pausa o reinicio. No hay tiradas jugables, cambio al segundo turno ni daño público. Siguen disponibles rendición, abandono, expiración de reconexión y revancha conforme a 19. El bloqueo de resolución no impide entregar esta intervención. [Estado completo](../PLAN_ETAPA_20.md).

## Contraste y decisiones

- La autorización nueva sustituye el aplazamiento de D19-12. No se encontró contradicción entre las reglas recuperadas y las vigentes. Los 120 PS son base de catálogo. Se conserva el valor de captura, sin fijarlo en el motor.
- El esquema exige fecha_limite y el servicio carece de escritura completa en las tablas de combate. La apertura se representa con eventos de partida sin fecha inventada, sin migrar ni reconstruir partidas antiguas. Los eventos de turno se leen en orden de id bajo la coordinación existente. El cierre identifica las aperturas del motor 1. La versión temporal aumenta con la declaración y las transiciones de presencia. Un reintento obsoleto devuelve conflicto sin nueva escritura.
- Los 17 ataques de los cuatro catálogos contienen configuración de efecto. Los que carecen de restricciones se pueden declarar sin ejecutar. Ignorar sus efectos, asignar dos dados por orden o activar un reloj con el plazo de reconexión introduciría reglas. El nuevo cliente advierte de la detención antes de la tirada. No muestra resultados ni estados ficticios.
- El cálculo aislado comprueba cobertura reservando primero símbolos concretos, interpreta ELEMENTO_PROPIO como el elemento de la captura y cuenta unidades restantes para NORMAL. No consume recursos persistentes. Los efectos de sobrantes y las prioridades requieren confirmación. No se presupone una orientación equiprobable del Pokédado.
- [D20-01 a D20-10](../DECISIONS.md) agrupan alternativas, recomendaciones e impactos. Prioridad para selección inicial, Pokédado, interacción energía y efectos, y reloj. No se activa la escritura de PS con la cuenta de servicio. Cualquier ampliación de permisos requiere autorización específica.

## Cambios

En server se crearon services/Combat.js, Turn.js, Energy.js y Resolution.js. Se implementaron los archivos existentes services/DamageService.js y StatusService.js para PS, derrota única, bloqueo y ventanas individuales de estados. La aleatoriedad usa crypto.randomInt. Solo node:test sustituye el generador. La proyección inicial parte sin estados ni temporales porque ninguna acción habilitada los produce. Turn rechaza opciones con modificadores activos hasta definir sus reglas.

Se integraron services/BattleService.js y RoomService.js, routes/salas.js y public/app.js. Se conservan Coordinar, ProfileGuard, DiceService, AttackService, Presence y Live, con la misma barrera de presencia y vistas privadas. La API acepta únicamente intención, partida, sala, turno y versión. Las consultas recuperan el estado confirmado. La eliminación funcional sigue pasando por BattleService.removeRoom.

Nuevos tests/Combat20.test.js y tests/integration/combat20.js. Se ampliaron tests/integration/security19.js y browser19.js y se registró test:20 en package.json. Sin dependencias nuevas, eliminaciones, DDL, privilegios ni cambios de credenciales.

## Evidencia actual

### Local

Desde server, npm test terminó con 566 aprobadas, cero fallos y cero omitidas. Las cinco nuevas cubren dos y tres dados con selección explícita y sin revelar chips, independencia de la captura, energía insuficiente y flexible, límites del cálculo simple, PS, resultado simultáneo rechazado, monedas, bloqueo de estados, rechazo de efectos, transiciones ilegales y aritmética de pausa. Sin inyección de resultados en HTTP. Revisión de cambios y git diff --check sin errores. Se corrigió la codificación de tildes en la edición documental antes de archivar.

### MySQL, HTTP, Socket.IO y Chrome en QA aislada

- npm run test:20 terminó con código 0. El usuario restringido veía 28 tablas en information_schema. La conexión administrativa verificada en QA inspeccionó SHOW CREATE TABLE de las 29 y comprobó sus claves primarias. La primera consulta exploratoria usaba TABLE_SCHEMA en REFERENTIAL_CONSTRAINTS. Se verificaron las relaciones por CONSTRAINT_SCHEMA y key_column_usage en las pruebas de integración.
- Se esperaba una sola declaración. Ocho solicitudes concurrentes confirmaron una y persistieron un solo evento. La excepción inducida después de insertar y actualizar versión revirtió ambas operaciones. Se rechazaron acciones durante pausa y con versión anterior a la reconexión. Se conservaron posición y PS, y la partida siguiente comenzó sin declaración heredada.
- Ensayo interno aislado con conexión administrativa de QA y rollback obligatorio. De 120 a 0 PS, ganador rival, reservas liberadas y segundo intento rechazado. Tras revertir volvieron ambos a 120. No se otorgaron privilegios a la aplicación ni se expuso el adaptador.
- Transporte real con JWT y Socket.IO. Se comprobaron campos de resultados rechazados, identidad ajena, tercero, posición, turno y versión, ocultación de Enekoro y sincronización. Dos sesiones Chrome verificaron el botón exclusivo del activo y la declaración tras desconectar, reconectar y reiniciar el servidor.
- npm run test:19 terminó con código 0, incluidos qa19, matrix19, cascadas19, presencia19, security19, browser19 e integridad19. C19-01 a 36, reversión y fallos inducidos SALAS INTERNO y EMISION_FALLIDA. Las comparaciones históricas de cascada directa solo se ejercitaron dentro del ensayo reversible de regresión en QA. El servicio eliminó las salas. Las 54 FK quedaron sin huérfanos, con cero salas, reservas y partidas activas. Las suites compartidas no se suman como casos únicos.
- Sin operaciones en MySQL principal. Sin pruebas de combate extremo a extremo más allá de declaración, ni ejecución de funciones futuras por HTTP. No se ejecutaron las colecciones manuales ni las integraciones históricas independientes de 18.

## Seguimiento y entrega

Actualizados AGENTS.md, docs/PLAN_ETAPA_19.md, GAME_RULES.md, ARCHITECTURE.md, DATABASE.md, API.md, PROJECT_STATUS.md, DECISIONS.md y tasks/CURRENT_TASK.md. Nuevo PLAN_ETAPA_20.md. El informe anterior coincidió antes de sustituirlo con history/019_AUD_FINAL.md por SHA-256 63214285E535B8581F1CF1F689070574D697A662DA2146DD4441609F2E0B81A5. Copia íntegra de este informe en history/020_01.md con verificación SHA-256. Históricos cerrados intactos.

Árbol local con los cambios de esta intervención en main. Sin commit, push ni cambio de rama. Próxima actividad tras resolver D20, completar la primera tirada y su resolución sin alterar capturas. Sin cierre formal de 20 ni inicio de 21.

**Summary** — Abrir el primer turno y validar declaraciones de combate en el servidor

**Description** — Registrar el cierre de 19 y el plan 20. Persistir fases y declaraciones con validación de versión, recuperar vistas privadas en tiempo real y probar el dominio de energía, estados y daño en aislamiento. Documentar límites y decisiones D20.
