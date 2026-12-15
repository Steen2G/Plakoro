# Plakoro

## Antes de implementar cada tarea

1. Lee [la tarea vigente](docs/tasks/CURRENT_TASK.md) y consulta la documentación de `docs/` antes de cambiar archivos.
2. Revisa las [reglas](docs/GAME_RULES.md), las [decisiones aprobadas](docs/DECISIONS.md) y el [estado del proyecto](docs/PROJECT_STATUS.md). Contrasta el alcance con la [arquitectura](docs/ARCHITECTURE.md), la [base de datos](docs/DATABASE.md), la [API](docs/API.md) y el [último informe](docs/tasks/TASK_REPORT.md).
3. Inspecciona los archivos que vayas a modificar. Si la documentación difiere del código, señala la diferencia y distingue el comportamiento actual del previsto.

## Alcance y seguridad

- La arquitectura, la planificación y las reglas se definen en la conversación externa del proyecto. Respeta las decisiones aprobadas y deja como pendientes las mecánicas sin definir. Cualquier cambio de mecánica requiere autorización.
- Sigue las restricciones de la tarea vigente. Protege las credenciales y evita exponer el contenido de `.env`.
- Distingue los datos de una instancia de los identificadores reutilizables. Los valores de `id_chip` de la instancia de prueba pueden variar en otra instalación.
- Al informar resultados, separa las comprobaciones locales de las operaciones que realmente se ejecutaron en MySQL.

## Continuidad

El repositorio es la referencia permanente. Al abrir una conversación, recupera el contexto desde el seguimiento versionado. En cada tarea revisa este archivo, todos los documentos enlazados arriba, el [historial](docs/tasks/history/) y el plan maestro vigente ([etapa 22](docs/PLAN_ETAPA_22.md), [21](docs/PLAN_ETAPA_21.md) y [20](docs/PLAN_ETAPA_20.md)). Distingue lo implementado, lo aprobado, lo propuesto y lo pendiente. Una consigna histórica no renueva autorizaciones.

## Autonomía de ejecución de Codex

El propietario autoriza permanentemente a Codex en todas las sesiones y subetapas a crear, modificar, reorganizar, refactorizar, reemplazar y eliminar cualquier archivo necesario para completar una tarea autorizada. Identifica por iniciativa propia los componentes afectados, incluso fuera de la lista de la consigna. Incluye código fuente, documentación, configuraciones, scripts, pruebas, dependencias, esquemas SQL, migraciones y demás componentes. Procede sin pedir permisos por archivo ni detenerte por operaciones ordinarias dentro del alcance. Respeta las restricciones específicas de cada tarea.

Resuelve los errores, inconsistencias, regresiones, vulnerabilidades y problemas de integración relacionados que puedas corregir de forma segura dentro del alcance. Ejecuta las verificaciones y pruebas necesarias y permitidas. Ante un fallo, investiga la causa, corrígela y repite las comprobaciones. Justifica los cambios y las decisiones técnicas menores que adoptes conforme a la arquitectura. Mantén su trazabilidad.

Actualiza automáticamente la documentación afectada y mantén vigentes CURRENT_TASK.md, TASK_REPORT.md, PROJECT_STATUS.md, DECISIONS.md y el plan maestro. Aplica el protocolo de informes y control de versiones al finalizar cada intervención.

No sobrescribas cambios ajenos sin comprobar su procedencia. No expongas credenciales, contraseñas, tokens ni secretos. No añadas funcionalidades ajenas. Documenta las decisiones funcionales sin aprobar y solicita su resolución al propietario sin inventar reglas. Las operaciones destructivas sobre la base principal requieren autorización específica.

Solicita autorización adicional antes de avanzar a etapas o subetapas sin aprobar, ampliar funcionalidad, cambiar reglas o decisiones arquitectónicas aprobadas, introducir arquitectura incompatible, modificar datos o estructuras de la base principal, realizar acciones destructivas no previstas, cambiar credenciales o privilegios, exponer servicios públicamente. Ejecuta pruebas mutables exclusivamente en entornos aislados autorizados.

## Protocolo de ejecución

1. Antes de comenzar, revisa el estado de Git, identifica componentes, dependencias e impactos y actualiza CURRENT_TASK.md con identificador, objetivo, alcance, restricciones, decisiones, criterios de aceptación y estado inicial.
2. Durante la ejecución, mantén la coherencia entre componentes, corrige los errores derivados del trabajo autorizado y ejecuta las pruebas pertinentes permitidas. Registra hallazgos, decisiones, cambios, pruebas y resultados.
3. Antes de sustituir un informe que corresponda archivar, consérvalo íntegro en docs/tasks/history/. Verifica mediante SHA-256 el origen y destino de cada copia o archivado. Conserva intactos los históricos de tareas cerradas y nunca los elimines. Solo puedes corregir y regenerar el informe de una tarea aún abierta si documentas la corrección y conservas la evidencia necesaria.
4. Al finalizar, actualiza TASK_REPORT.md, PROJECT_STATUS.md y CURRENT_TASK.md, el plan maestro cuando corresponda y toda documentación afectada. Refleja el estado efectivo del código, las pruebas y la base. Evita cambios documentales innecesarios. Una tarea con inconsistencias entre implementación y documentación sigue pendiente.
5. Revisa el estado final, el diff completo y los archivos nuevos. Aplica la política de comunicación y entrega de resultados.

## Contenido del informe

Incluye, según corresponda, los siguientes datos.

- Identificador, objetivo, alcance autorizado y estado inicial del repositorio.
- Archivos creados, modificados y eliminados, justificación, implementación, cambios estructurales de base de datos y decisiones técnicas.
- Pruebas ejecutadas, resultados esperados y obtenidos, errores detectados y corregidos, seguridad e integridad de datos. No inventes evidencias ni contabilices pruebas omitidas o históricas como actuales.
- Documentación actualizada, informes preservados, deuda técnica, limitaciones y actividades no ejecutadas.
- Criterios satisfechos y pendientes, estado final del repositorio, dictamen y próxima actividad prevista sin iniciarla automáticamente.

## Comunicación y entrega de resultados

Codex ejecuta las tareas autorizadas, modifica archivos, corrige errores, verifica, prueba y actualiza la documentación. ChatGPT diseña, supervisa, analiza y audita directamente en GitHub los resultados publicados. Registra todos los detalles técnicos en los archivos de seguimiento y conserva el informe completo en TASK_REPORT.md y el histórico correspondiente. La brevedad de la conversación no reduce la calidad, extensión, precisión ni trazabilidad de esos informes.

Cuando hayas terminado las modificaciones, correcciones, verificaciones y actualizaciones documentales, responde exclusivamente «Tarea completada.». En la respuesta final ordinaria omite resúmenes, análisis, tablas, explicaciones de implementación, listas de archivos y notas de control de versiones. No pidas al propietario que copie el informe a ChatGPT.

Si hay un bloqueo real, comunícalo brevemente y registra los detalles en el informe. No declares la tarea completada si hay errores impeditivos, verificaciones obligatorias pendientes o decisiones que requieran autorización para terminarla.

## Control de versiones

1. Al finalizar cada intervención, Codex registra internamente en TASK_REPORT.md el Summary y la Description propuestos para GitHub Desktop.
2. ChatGPT revisa el resultado y proporciona al propietario las notas definitivas.
3. El propietario realiza el commit y el push mediante GitHub Desktop. Codex no ejecuta automáticamente commits, push ni cambios de rama.
4. ChatGPT audita directamente el repositorio publicado en GitHub.
5. Fuera de los bloques autorizados para ejecución continua, la siguiente subetapa requiere aprobación independiente. La publicación y la auditoría no autorizan su inicio.

## Prioridad de ejecución

Prioriza implementación funcional, correcciones y pruebas sobre documentación extensa. Avanza al máximo en el alcance autorizado y resuelve autónomamente las decisiones técnicas ordinarias compatibles. Si un componente queda bloqueado, continúa los independientes. No interrumpas por detalles documentales menores. Solicita intervención solo por decisiones funcionales sin definir, incompatibilidades arquitectónicas, operaciones sensibles sin autorización o impedimentos reales. Al terminar actualiza la documentación afectada sin duplicaciones y conserva la trazabilidad indispensable.

## Ejecución continua
Inspeccionar, implementar, probar, corregir, verificar y continuar. Avanzar entre subetapas autorizadas sin pausas ni permisos por archivo. Etapa 19 cerrada y aprobada en df43b03. La intervención 020_03 formaliza D20-11 y resuelve AUD-20-01 y AUD-20-02. Consultar docs/DECISIONS.md y mantener StatusService como fuente de categorías. Consultar docs/MATRIZ_ATAQUES_20.md y el informe vigente. La autorización de permisos mínimos de 020_02 no se extiende a cambios posteriores de la principal. Mantener pruebas mutables aisladas. El 14 de diciembre de 2026 el propietario aprobó el cierre formal de la etapa 20 — Motor de combate. El dictamen de auditoría externa fue **FAVORABLE**. Commit técnico aprobado `6e930e3bf37e5105233fe6d857637cc21f6b951e`. El propietario autorizó 021_01 según D21-01 a D21-04. Consultar el plan 21 y el informe vigente. El 14 de diciembre de 2026 el propietario aprobó el cierre formal de la etapa 21 y sus limitaciones tras el dictamen favorable AUD_21_FINAL. Versión técnica aprobada `adff2ff58507582f7ec31b9518ce97c8f6e7fdc2`. Consultar docs/tasks/history/021_03.md. No iniciar la etapa 22 sin autorización expresa del propietario.

Autorizada 022_01 según docs/PLAN_ETAPA_22.md. Consultar D22-01 a 05. 22.32 reservada. No iniciar etapa 23.
