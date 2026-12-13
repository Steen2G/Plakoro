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

## Etapa 19 · Sistema de salas y partidas

El propietario cerró 19.10 el 12 de diciembre de 2026 tras la auditoría técnica y documental de ChatGPT en 58de0e23fc4e6fe32c531142cd2a333db2f996a9. [Informe preservado](tasks/history/019_10.md). 15/15 criterios, 8/8 observaciones, nueve hallazgos y trece decisiones. Avance formal de 1/15.

Diseño de 19.11.1 a 19.11.6 aprobado. Documentación pendiente de auditoría final de ChatGPT y cierre formal del propietario. PEND-19.11-01 — RESUELTA Y APROBADA. 19.12 e implementación sin iniciar. Se actualizaron el [plan](PLAN_ETAPA_19.md) y las [decisiones](DECISIONS.md). D19-07 resuelta con configuración privada y resultados compartidos. Si ambos están desconectados al primer vencimiento efectivo, cancelar sin ganador y eliminar atómicamente la sala con todos sus registros funcionales, sin esperar al segundo vencimiento. La aprobación definitiva de 19.11 sigue pendiente. SEC-18.8-01 bloquea la exposición pública.

Las dos ejecuciones anteriores de 14/14 controles y la integridad de las 26 tablas con 305 filas y 108 asociaciones son evidencia de 19.10. No se consultó MySQL en el cierre documental de 19.11.

La [autonomía permanente](../AGENTS.md) se aplica dentro del alcance aprobado. La corrección de 19.11 precisa invitaciones, membresías y eliminación. 72 decisiones con correspondencia semántica individual verificada. CD19.11-04 satisfecho. ChatGPT verificó directamente en GitHub la publicación de 05f8b006813bcbdcfc50cd29a1cb8a04ea70ca04. La corrección definitiva sigue pendiente de auditoría.
