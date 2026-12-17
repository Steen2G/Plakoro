# Estado del proyecto

## Etapa 18.7 · Sistema de dados

La subetapa 18.7.9 quedó aprobada y cerrada tras [272 comprobaciones](tasks/history/018_7_9_I.md). En [18.7.10-A](tasks/history/018_7_10_A.md) se implementó la revalidación del usuario en cada solicitud protegida. Pasaron 167 casos locales, 25 de integración y cuatro de concurrencia. El [informe de A](tasks/history/018_7_10_A.md) incluye las mediciones y la verificación de las 26 tablas de desarrollo.

En [18.7.9-E](tasks/history/018_7_9_E.md) se importaron las 36 asociaciones y se verificó el importador en MySQL. En [18.7.9-F](tasks/history/018_7_9_F.md) se implementó y probó localmente el servicio.

## Implementación comprobada en los archivos

- El servidor expone autenticación, personajes, perfiles y motes, catálogo de ataques, ataques equipados y favoritos. Las rutas se detallan en [API.md](API.md).
- Los importadores de ataques y dados están en `server/scripts/`. El de dados gestiona el catálogo, las caras fijas y las [plantillas administrativas](DATABASE.md#resolución-de-ejemplares). Los perfiles permanecen independientes.
- `AuthService.js` crea los tres desbloqueos y perfiles e inicializa sus nueve Enekoro mediante `DiceService` dentro de una sola transacción de 44 filas.
- Disponibles los servicios de partidas y el cliente provisional. La [arquitectura](ARCHITECTURE.md) describe los componentes existentes.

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

Quedan pendientes la copia al desbloquear después del alta y la evaluación de contención a escala.

## Resultados de 18.7.10-B

318 comprobaciones reportadas como aprobadas: 187 locales, 86 de regresión MySQL (incluidas 11 de concurrencia), 30 de integración específica, 10 HTTP y 5 de concurrencia específica. Véase el [informe B](tasks/history/018_7_10_B.md). El responsable confirmó la finalización de B.

## Etapa 18.8 · Aprobada y cerrada

Se retiró el entorno anterior y se creó y auditó su reemplazo. El servidor aislado está detenido. El esquema y la cuenta restringida permanecen disponibles con manifiesto privado excluido de Git.

El [informe histórico de 18.8](tasks/history/018_8.md) registra 717 resultados satisfactorios, incluidas las regresiones de integración y bloqueo de perfiles.

SEC-18.8-02 a 05 resueltos en el alcance probado. SEC-18.8-01 permaneció abierto hasta la sustitución de la conexión administrativa en 19.23.

## Etapa 19 · Sistema de salas y partidas

El propietario cerró 19.10 el 12 de diciembre de 2026 tras la auditoría técnica y documental de ChatGPT en 58de0e23fc4e6fe32c531142cd2a333db2f996a9. [Informe preservado](tasks/history/019_10.md). 15/15 criterios, 8/8 observaciones, nueve hallazgos y trece decisiones. Avance tras 19.10 de 1/15.

19.11 cerrada por el propietario el 12 de diciembre de 2026. PEND-19.11-01 resuelta y aprobada. 19.12 implementada, migrada y aprobada. La intervención integral posterior cubre 19.13 a 19.24. D19-07 y CD19.11-04 resueltos. [Cierre documental anterior](tasks/history/019_11.md) publicado en 5d56f8dff07ff1e6549627b878121187fa327d72 tras verificar las 72 decisiones. La evidencia de 19.10 no se contabiliza de nuevo.

## 19.12 · Persistencia

MySQL conserva las 305 filas originales y las 108 asociaciones perfil_chip. Hay 29 tablas, 16 pasos registrados y dos triggers. Las [pruebas y limitaciones](tasks/history/019_12.md) distinguen la persistencia validada de la coordinación futura. Sigue vigente la [autonomía permanente](../AGENTS.md). SEC-18.8-01 se resolvió en 19.23.

## 19.13–24 · Integración local

Implementados lobby privado, preparación, inicio, snapshots, reconexión, expiración, historial y revanchas. La interfaz provisional se abre en http://127.0.0.1:3000 tras ejecutar npm start desde server con el puerto predeterminado. [Entrega integral](tasks/history/019_24.md) publicada en 3954511. [Auditoría final](tasks/history/019_AUD_FINAL.md) con correcciones de integridad y presencia. Ajustes publicados, auditados y aprobados. Etapa 19 cerrada en df43b03.

## Etapa 20 · Motor de combate · Cerrada y aprobada

El 14 de diciembre de 2026 el propietario aprobó el cierre formal de la etapa 20 — Motor de combate. El dictamen de auditoría externa fue **FAVORABLE**. Commit técnico aprobado `6e930e3bf37e5105233fe6d857637cc21f6b951e`.

Se finalizaron las 24 subetapas, incluida 20.24. Quedaron aprobadas [020_01](tasks/history/020_01.md), [020_02](tasks/history/020_02.md) y [020_03](tasks/history/020_03.md). Se resolvieron AUD-20-01 y AUD-20-02 y se consolidaron las [decisiones D20-01 a D20-11](DECISIONS.md). No se identificaron bloqueos esenciales en el alcance auditado.

### Línea base histórica de 020_03

En 020_03 se aprobaron 599 pruebas unitarias, con 0 fallidas y 0 omitidas. Las suites de integración y regresión finalizaron satisfactoriamente. El motor incluía 17 ataques implementados y siete estados en tres categorías. Se registraron 29 tablas MySQL, 54 claves foráneas y 0 registros huérfanos. npm audit informó 0 vulnerabilidades.

[Registro documental 020_04](tasks/history/020_04.md) y [deuda técnica del plan](PLAN_ETAPA_20.md#deuda-técnica). Las siete limitaciones no impiden el cierre aprobado. La etapa 21 no se ha iniciado y queda pendiente de autorización expresa del propietario.

## Etapa 21 · Intervención 021_01 · 14 de diciembre de 2026

Al concluir 021_01 quedaban pendientes la publicación, la auditoría externa y la aprobación formal.

En 021_01 se registraron las subetapas 21.1 a 21.29 y quedó abierta 21.30. Cliente V1 en /juego/ y diagnóstico en /. Se verificaron 617 pruebas unitarias, las regresiones y un combate de siete turnos seguido de revancha en dos contextos de Chrome sobre QA. Principal verificada en solo lectura. [Informe y límites](tasks/history/021_01.md). La presentación sigue siendo provisional y se conserva la deuda del motor. Sin avance a etapa 22.

## Etapa 21 · Intervención 021_02 · 14 de diciembre de 2026

Al concluir 021_02 se habían atendido los hallazgos técnicos y quedaban pendientes la publicación, la auditoría externa definitiva y la aprobación formal.

La [auditoría interna](AUDITORIA_ETAPA_21.md) documenta AUD-21-01 a 08, los 27 criterios y los límites de la V1. Pasaron 630 unitarias y las integraciones de registro, dados, salas, combate y ambos clientes. La huella de principal se mantuvo. QA quedó sin salas ni reservas activas. [Informe 021_02](tasks/history/021_02.md). Sin inicio de etapa 22.

## Estado vigente · 021_03 · Cierre formal de la etapa 21

El 14 de diciembre de 2026 el propietario aprobó formalmente el cierre de la etapa 21 — Cliente gráfico e interfaz de juego, el dictamen AUD_21_FINAL y las limitaciones documentadas. Versión técnica aprobada `adff2ff58507582f7ec31b9518ce97c8f6e7fdc2`.

Las etapas 1 a 21 están completadas y cerradas. El cliente gráfico V1 está implementado en /juego/ y se conserva la interfaz provisional en /. Se mantiene el motor de combate aprobado sin cambios de reglas. Línea base histórica de 021_02 de 630 pruebas unitarias aprobadas. El [plan](PLAN_ETAPA_21.md) registra 30 de 30 subetapas completadas. Ver [auditoría](AUDITORIA_ETAPA_21.md) e [informe de cierre](tasks/history/021_03.md).

Cierre publicado en 0d3689f.

## 022_01 · Etapa 22

Autorizada según D22-01 a 05. [Plan](PLAN_ETAPA_22.md), [auditoría interna](AUDITORIA_ETAPA_22.md) e [informe](tasks/TASK_REPORT.md). 22.1–31 completadas técnicamente en el árbol y QA, con 636 pruebas unitarias aprobadas. Sin despliegue ni cambios en principal. 22.32 pendiente. Faltan publicación, auditoría externa y aprobación del propietario. Etapa 23 sin iniciar.

## 022_03 · Candidata local Beta 0.1.0

Implementación preparada en el árbol de trabajo bajo la autorización acelerada 22.33 y 23–27. [Pruebas](BETA_TESTING.md) locales y QA favorables, 644 unitarias, regresiones 19–22 y perfil prolongado de 453178 ms. [Informe](tasks/TASK_REPORT.md). Sin cambios de reglas ni escrituras en la principal. La candidata aún no está validada en infraestructura remota, publicada ni aprobada. Quedan 22.32, revisión externa y autorizaciones para [instalación y acceso](BETA_DEPLOYMENT.md).

## 022_04 · 17 de diciembre de 2026

Beta local preparada con MySQL independiente y cloudflared verificado. Tres nombres temporales sin resolución DNS. Sin enlace disponible. Pendientes prueba pública, red independiente y aprobación. [Informe](tasks/TASK_REPORT.md) y [operación](BETA_DEPLOYMENT.md).
