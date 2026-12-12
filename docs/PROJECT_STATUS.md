# Estado del proyecto

## Etapa 18.7 · Sistema de dados

La [tarea 18.7.9-E](tasks/CURRENT_TASK.md) importó en MySQL las 36 asociaciones de Venusaur, Charizard y Blastoise. Cada plantilla usa 12 chips distintos. Los tres dados de cada personaje suman 17 unidades de energía principal y 7 complementarias.

El [informe vigente](tasks/TASK_REPORT.md) recoge las dos ejecuciones, la verificación independiente contra los JSON, las pruebas locales y las diez pruebas de integración en un esquema desechable. El [informe anterior](tasks/history/018_7_9_D.md) describe la implementación del importador.

## Implementación comprobada en los archivos

- El servidor expone autenticación, personajes, perfiles y motes, catálogo de ataques, ataques equipados y favoritos. Las rutas se detallan en [API.md](API.md).
- Los importadores de ataques y dados están en `server/scripts/`. El de dados gestiona el catálogo, las caras fijas y las [plantillas administrativas](DATABASE.md#resolución-de-ejemplares). Los perfiles permanecen independientes.
- `AuthService.js` crea los desbloqueos y perfiles iniciales. La copia de chips al perfil sigue pendiente. `DiceService.js` está vacío.
- El cliente y los servicios de partidas están pendientes de implementación. La [arquitectura](ARCHITECTURE.md) describe los componentes existentes.

## Última verificación de MySQL

El 12 de diciembre de 2026, en `plakoro` sobre MySQL 26.7.0, el total pasó de 161 a 197 filas. Solo cambió `personaje_chip_predeterminado`. La segunda ejecución conservó los conteos y las huellas SHA-256 de las 26 tablas. Existe un respaldo local anterior a la importación.

| Concepto | Cantidad |
| --- | ---: |
| Personajes (Venusaur, Charizard y Blastoise) | 3 |
| Usuarios | 3 |
| Perfiles de personaje | 9 |
| Ataques | 17 |
| Caras fijas | 18 |
| Custom Chips totales | 54 |
| Custom Chips activos | 54 |
| Custom Chips equipados | 0 |
| Custom Chips predeterminados | 36 |
| Tiradas registradas | 0 |

## Pruebas de la plantilla

En 18.7.9-E se comprobó la reversión completa de escrituras previas ante un conflicto en el último personaje y la conservación de una configuración personalizada sintética. Se retiró el esquema de prueba. El bloqueo de borrados observado en [18.7.9-B](tasks/history/018_7_9_B.md) sigue documentado en [DATABASE.md](DATABASE.md).

## Pendiente de autorización

La [propuesta de eliminación lógica para V1](DECISIONS.md) está pendiente de ratificación definitiva por el usuario. Quedan pendientes la autorización para implementar `DiceService.js`, la copia al desbloquear y la decisión sobre los nueve perfiles existentes.
