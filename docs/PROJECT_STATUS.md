# Estado del proyecto

## Etapa 18.7 · Sistema de dados

La subetapa 18.7.9 quedó aprobada y cerrada tras [272 comprobaciones](tasks/history/018_7_9_I.md). En [18.7.10-A](tasks/history/018_7_10_A.md) se implementó la revalidación del usuario en cada solicitud protegida. Pasaron 167 casos locales, 25 de integración y cuatro de concurrencia. El [informe de A](tasks/history/018_7_10_A.md) incluye las mediciones y la verificación de las 26 tablas de desarrollo.

En [18.7.9-E](tasks/history/018_7_9_E.md) se importaron las 36 asociaciones y se verificó el importador en MySQL. En [18.7.9-F](tasks/history/018_7_9_F.md) se implementó y probó localmente el servicio.

## Implementación comprobada en los archivos

- El servidor expone autenticación, personajes, perfiles y motes, catálogo de ataques, ataques equipados y favoritos. Las rutas se detallan en [API.md](API.md).
- Los importadores de ataques y dados están en `server/scripts/`. El de dados gestiona el catálogo, las caras fijas y las [plantillas administrativas](DATABASE.md#resolución-de-ejemplares). Los perfiles permanecen independientes.
- `AuthService.js` crea los tres desbloqueos y perfiles e inicializa sus nueve Enekoro mediante `DiceService` dentro de una sola transacción de 44 filas.
- El cliente y los servicios de partidas están pendientes de implementación. La [arquitectura](ARCHITECTURE.md) describe los componentes existentes.

## Inicialización de perfiles en 18.7.9

El 12 de diciembre de 2026, `plakoro` pasó de 197 a 305 filas. Se agregaron 108 asociaciones y se actualizaron las fechas de los nueve perfiles. Las otras 24 tablas conservaron sus huellas. DiceService reconstruyó los 27 Enekoro. La segunda ejecución conservó el contenido de las 26 tablas.

| Concepto | Cantidad |
| --- | ---: |
| Personajes (Venusaur, Charizard y Blastoise) | 3 |
| Usuarios | 3 |
| Perfiles de personaje completos | 9 |
| Enekoro completos | 27 |
| Ataques | 17 |
| Caras fijas | 18 |
| Custom Chips totales | 54 |
| Custom Chips activos | 54 |
| Asociaciones en `perfil_chip` | 108 |
| Custom Chips predeterminados | 36 |
| Tiradas registradas | 0 |

El diagnóstico de I detectó nueve perfiles válidos, cero pendientes y cero nuevas asociaciones proyectadas. Se conservaron los conteos y huellas de las 26 tablas.

## Pruebas de la plantilla

En 18.7.9-E se comprobó la reversión completa de escrituras previas ante un conflicto en el último personaje y la conservación de una configuración personalizada sintética. Se retiró el esquema de prueba. El bloqueo de borrados observado en [18.7.9-B](tasks/history/018_7_9_B.md) sigue documentado en [DATABASE.md](DATABASE.md).

## Decisiones y trabajo pendiente

La eliminación lógica es la política oficial de V1 mediante el estado de los usuarios y el atributo `activo` de los recursos correspondientes. El endpoint de restablecimiento está montado en Express. La unificación de bloqueos de ataques y Enekoro se implementó en 18.7.10-B antes de crear las rutas. Los favoritos seguirán disponibles durante partidas. Véanse las [cuatro decisiones](DECISIONS.md#18710-a--decisiones-confirmadas).

Quedan pendientes la copia al desbloquear después del alta, la coordinación con salas y batallas, las pruebas de carga y la evaluación de la contención.

## Resultados de 18.7.10-B

318 comprobaciones reportadas como aprobadas: 187 locales, 86 de regresión MySQL (incluidas 11 de concurrencia), 30 de integración específica, 10 HTTP y 5 de concurrencia específica. Véase el [informe B](tasks/history/018_7_10_B.md). El responsable confirmó la finalización de B.

## Etapa 18.8 · Aprobada y cerrada

Se retiró el entorno anterior y se creó y auditó su reemplazo. El servidor aislado está detenido. El esquema y la cuenta restringida permanecen disponibles con manifiesto privado excluido de Git.

El [informe histórico de 18.8](tasks/history/018_8.md) registra 717 resultados satisfactorios, incluidas las regresiones de integración y bloqueo de perfiles.

SEC-18.8-02 a 05 resueltos en el alcance probado. SEC-18.8-01 sigue pendiente por el uso administrativo de la conexión principal.

## Etapa 19 · Planificación aprobada

ChatGPT aprobó la [auditoría técnica 19.10](tasks/TASK_REPORT.md) y detectó omisiones documentales al revisar el commit 4467480f83a7bbe4a69596b975fe8cbd1e4a2c86. Las dos lecturas originales y una nueva lectura durante la corrección del 12 de diciembre de 2026 reprodujeron la huella de 18.8 con 26 tablas, 305 filas y 108 asociaciones en perfil_chip. En la corrección, SELECT VERSION() devolvió `26.7.0`. Se repitieron satisfactoriamente los 14 controles de lectura del entorno aislado. El servidor seguía detenido.

La [metodología permanente](../AGENTS.md) está aprobada. El [plan maestro completo](PLAN_ETAPA_19.md) y [las trece decisiones](DECISIONS.md) distinguen planificación e implementación. El [informe consolidado de 19.10](tasks/history/019_10.md) registra nueve hallazgos técnicos y ocho observaciones de supervisión resueltas documentalmente. El cierre definitivo reutilizó los controles de la corrección anterior sin repetir consultas ni pruebas.

Cierre documental completado, pendiente de auditoría final de ChatGPT y aprobación del propietario. Véase la [tarea vigente](tasks/CURRENT_TASK.md). 19.11 sigue sin iniciar y requiere autorización independiente. Continúan pendientes la coordinación de ProfileGuard, las garantías de salas y partidas y los snapshots. D19-07 sigue diferida.
