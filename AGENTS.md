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
