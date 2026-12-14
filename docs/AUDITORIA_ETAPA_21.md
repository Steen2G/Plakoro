# Auditoría técnica interna de etapa 21 · 021_02

14 de diciembre de 2026. Implementación b02fe03434b9242b8214af7f3c189c6b34e0fae6. Recuperación ba4bffcfba108f7feec0e0de4bb67f6d3bbe99d5. Alcance conforme a D21-01 a 04 y D20-01 a 11. Se conserva el diagnóstico, la representación provisional y el servidor autoritativo. Principal solo de lectura. La publicación, auditoría externa y aprobación del propietario siguen pendientes.

## Método y evidencia

Se comparó el diff de la etapa desde 9a1401f, incluidos cliente, rutas, servidor, paquetes, lockfile y pruebas. Se contrastaron las reglas y la matriz de ataques con Energy, AttackRules, StatusService, Combat, BattleService, Live, Presence, las vistas de sala y los cursores. Se combinaron reproducciones aisladas, pruebas deterministas, recorridos Playwright en dos contextos y revisión visual. En este documento los nombres de pruebas corresponden a server/tests y server/tests/integration. Ver [plan](PLAN_ETAPA_21.md), [arquitectura](ARCHITECTURE.md) e [informe de ejecución](tasks/history/021_02.md).

## Hallazgos

### AUD-21-01 · Reloj visual · Corregido y verificado

Date pierde la fracción de segundo. El cálculo al recibir la respuesta omitía el trayecto de vuelta y una respuesta descartada aún podía cambiar la referencia. GET salas/actual entrega X-Plakoro-Time justo antes del JSON. En net.mjs se descuenta el punto medio entre envío y recepción de cabeceras según performance.now. Solo se publica la muestra vigente y válida. Con Date de respaldo se conserva el error de cuantización inferior a un segundo. El reloj civil del navegador no interviene.

En una lectura de Chrome la diferencia entre cabeceras fue 908 ms y la ida y vuelta duró 18,2 ms. En la repetición final se midieron 666 ms entre cabeceras y 48,4 ms de ida y vuelta. Son muestras locales. El error de la estimación por simetría puede alcanzar medio RTT según asimetría y procesamiento previo al envío. Se añade la cadencia visual de 250 ms y redondeo al segundo superior. No se asume sincronía perfecta en suspensión. Se vuelve a muestrear con cada vista. Saldo pausado prioritario, negativos a cero y ausencia de muestra o plazo como espera. Ningún temporizador ordena la expiración. Auditoria21 comprueba 80 ms simulados, sesgo del reloj civil, respuestas desplazadas, pausa, reanudación y valores inválidos. combat20 verifica vencimientos reales del dominio.

### AUD-21-02 · Transporte · Corregido y verificado

Reproducción previa con fetch pendiente y desconexión antes de la respuesta. Al invalidar la generación, finally dejaba cero temporizadores. Ahora watch cancela la petición desplazada, invalida la generación y programa un único reintento a cinco segundos incluso sin socket. Una lectura exitosa mantiene la interfaz de juego inactiva si falta presencia. El socket sigue siendo el único vínculo de presencia. No se reenvían acciones. La salida o destrucción cancela y separa listeners. Una sesión rechazada termina el ciclo.

Auditoria21 simula desconexiones con y sin lectura pendiente, fallo simultáneo, HTTP caído con socket disponible, recuperación repetida y sesión expirada. browser21 desconecta el socket dentro de la lectura periódica, observa por HTTP la pausa, comprueba main.inert y la posición de lectura, reconecta y reinicia el servicio. El turno declarado se conserva.

### AUD-21-03 · Registro · Corregido y verificado

Cada cambio reconstruía el DOM y consultaba todas las páginas. events.mjs serializa la descarga por vista, combina avisos solapados y confirma el cursor solo tras publicar. Mantiene fecha textual de seis decimales y compara ID como BigInt en empates. Descarta repeticiones. Al fallar retoma la última página confirmada. Una vista nueva reconstruye desde cero. El cierre aborta la lectura previa. El registro sigue el final solo si ya se estaba leyendo allí. La reconstrucción inicial completa no anima monedas antiguas.

Con 204 eventos hacen falta tres GET de cien filas. Para añadir el evento 205 se hizo un GET incremental, frente a tres lecturas completas anteriores. El ensayo incluye un duplicado y fechas idénticas con IDs superiores a 2^53. Se conserva la página de comprobación cuando un lote llena exactamente el límite. En MySQL de QA se añadieron 105 eventos OTRO a la partida de la prueba. Chrome confirmó desplazamiento, paginación, siete tiradas únicas e historial terminal. No se persiste historial en cliente. El DOM crece con los eventos de la partida en pantalla.

### AUD-21-04 · Sesión · Limitación aceptable dentro del alcance aprobado

No se demostró ejecución de contenido inyectado ni exposición de JWT. Se conserva sessionStorage por pestaña, que permite recuperar la sesión al recargar. Un script malicioso del mismo origen podría leer el JWT. Cerrar sesión elimina la copia local y desconecta el socket. No existe invalidación global de copias válidas. Es una limitación arquitectónica. Una eventual migración a cookies HttpOnly o revocación central requiere diseño y autorización propios.

Se revisaron CSP, archivos estáticos, autenticación HTTP y de socket, URLs, errores y salidas dinámicas. Se mantienen el bundle local y la restricción de scripts al mismo origen. El token se envía en Authorization o auth de Socket.IO. La vista usa textContent, Option y texto de Phaser. Una respuesta interceptada solo en Chrome añadió una ficha bloqueada con marcado de imagen. Se mostró literalmente, sin imagen ni botón. Se verificó la limpieza por 401, 403 de sesión, cierre explícito y navegación. Un 409 real de ProfileGuard no cierra sesión. Sin secretos en capturas. npm audit sin avisos. Este resultado no excluye vulnerabilidades futuras.

### AUD-21-05 · Animaciones · Corregido y verificado

La ficha se movía ante cualquier tirada, incluso sin ejecución. Se exige EJECUTADO con identidad, partida y turno anteriores coincidentes. Se suprimen efectos repetidos, se cancelan tweens al repintar y se respeta movimiento reducido. Los objetos temporales se retiran al completarse o al destruir la vista.

| Representación | Fuente y comportamiento | Verificación |
|---|---|---|
| Moneda inicial | Jugador inicial confirmado. Caída y giro sin asignar cara | Escena simulada y Chrome |
| Declaración | Posición confirmada del actor, pulso de carta y zona central | Auditoria21 y Chrome |
| Enekoro y Pokédado | Inclinación de dados y apertura del Pokédado con turno de origen | Auditoria21 y ambas perspectivas |
| Monedas de estados | Moneda comunicada en tirada o evento nuevo, giro en registro | Fixture de escena y prueba de páginas iniciales frente a incrementales |
| Ataque | Avance del actor únicamente con ejecución verificada | Casos de ejecución, confusión, fallo de energía y repetición |
| Daño y curación | Variación de la barra y pulso de ficha según PS autorizados | Fixture 50 a 40 y 50 a 70. Daño en Chrome |
| Aplicación y retirada | Aparición y desvanecimiento por diferencias de estados | Fixture y quemado en Chrome |
| Turno | Transición del indicador según número | Cliente21 y browser21 |
| Victoria y derrota | Entrada diferenciada por ganador confirmado en lobby | Resultado en dos contextos y revisión CSS |

### AUD-21-06 · Estado visual · Corregido y verificado

El tablero asumía turno y actor presentes y el repintado descartaba la selección y las cartas expandidas. Las referencias opcionales tienen salida de espera. El turno, su titular, el estado operativo y las posiciones autorizadas condicionan la selección. Se preserva mientras conserva validez. Todas las caras lanzadas indican turno de origen. La partida terminal sin turno ni inicial se probó con escena simulada. Las capturas muestran el turno 3 y la tirada 2.

### AUD-21-07 · Navegación y limpieza · Corregido y verificado

Una consulta automática del historial y otra manual podían sustituirse fuera de orden. Se añadió una generación por página además de la de la sala. La salida de la página destruye el tablero y el transporte. La restauración desde caché recarga la sesión. El registro es enfocable con teclado, con nombre accesible y foco visible. Ver latest en Cliente21, cierre durante lectura en Auditoria21 y recorrido de historial, recarga, cambio de escena y revancha en browser21.

### AUD-21-08 · Reinicio inmediato · Corregido y verificado

El primer ensayo ampliado falló con SERVIDOR_ACTIVO y un segundo cierre de la conexión ya destruida. destroy no confirma cuándo MySQL libera el bloqueo de sesión. Live espera el cierre de Socket.IO y el drenaje de operaciones. Presence registra apagado y espera RELEASE_LOCK sobre su propia conexión antes de destruirla. Se conserva GET_LOCK exclusivo. El navegador comprueba IS_FREE_LOCK antes del reinicio y evita cerrar dos veces la instancia anterior. Pruebas de presencia, seguridad y recuperación sin otorgar privilegios ni cambiar los plazos.

## Reglas, inspección visual y estabilidad

El dominio conserva los 17 ataques, debilidad, energía, seis orientaciones del Pokédado mediante randomInt(6), dos dados iniciales y tres ordinarios. No se estimaron frecuencias aleatorias mediante la prueba determinista. Rules20 y combat20 cubren exclusividad, Confundido tras dados, Drenadoras y Aqua Aro independientes, Descanso, expiración de parálisis y quemado, omisiones y corte letal. Cliente21 prueba los siete códigos con categoría de StatusService. El recorrido gráfico origina quemado, sin añadir emisores al catálogo. La protección de perfiles y la privacidad se contrastan con matrix19, security19 y browser21.

Revisión en Chrome local a 1440 × 900 y 1080 × 900, con prueba adicional a 1280 × 720 y movimiento reducido. Se inspeccionaron acceso, menú, ficha bloqueada, mote, error al guardar posiciones vacías, cartas, dados, participantes, tablero, registro, estados, resultado e historial. El foco inicial por Tab llegó al identificador. No se detectaron solapamientos impeditivos. En altura reducida los detalles inferiores requieren desplazamiento. Evidencias de [perfil](perfil21.png), [arena](arena21.png) y [perspectiva compacta](compacta21.png).

Se verificaron dos partidas sucesivas, una consulta histórica, un registro multipágina, un solo canvas activo y su retirada al volver al lobby. Se controlaron temporizadores y listeners con dobles de prueba. No se observó acumulación en este recorrido. No se hizo perfilado de memoria de larga duración, carga masiva, validación móvil definitiva ni auditoría externa.

## Matriz de los 27 criterios de 021_01

| ID | Criterio | Evidencia y resultado | Archivo o prueba | Límite | Estado |
|---|---|---|---|---|---|
| 1 | Arranque documentado | Chrome abre /juego/ por HTTP local | ARCHITECTURE.md y browser21 | Requiere servicio configurado | Cumple |
| 2 | Phaser integrado | Un canvas por combate y cero tras salir | arena.mjs y browser21 | Geometría provisional | Cumple |
| 3 | Autenticación | Registro de dos cuentas, acceso, recarga y cierre | browser21 y Auditoria21 | JWT por pestaña | Cumple |
| 4 | Perfiles | Mote guardado, ficha bloqueada sin controles | profiles.mjs y browser21 | Bloqueo simulado en respuesta | Cumple |
| 5 | Ataques | Cuatro posiciones válidas, favoritos en combate | browser21 | Catálogo existente | Cumple |
| 6 | Enekoro | Tres dados, restauración, guardado y 409 en partida | browser21 e integralDados | Chips por instancia | Cumple |
| 7 | Salas y lobby | Ingreso privado y preparación de ambos antes de iniciar | matrix19 y browser21 | Solo 1 contra 1 | Cumple |
| 8 | Privacidad | Mote ausente en lobby, solo un juego de caras visible | security19 y browser21 | Vista por participante | Cumple |
| 9 | Escenario | Tablero, controles y registro simultáneos | arena21.png | Escritorio | Cumple |
| 10 | Partida completa | Siete turnos y derrota a cero PS | browser21 | Caras deterministas de QA | Cumple |
| 11 | Cartas y dados | Ocho cartas, dos y tres Enekoro, orientación confirmada | compacta21.png y browser21 | Última tirada publicada | Cumple |
| 12 | Animaciones | Sin ejecución visual ante fallo de energía o confusión | Auditoria21 y arena.mjs | Interrumpibles | Cumple |
| 13 | Siete estados | Siete insignias contrastadas con StatusService | Cliente21 y Rules20 | Tres sin ataques emisores | Cumple |
| 14 | Reloj | Referencia de milisegundos, pausa y vencimiento | Auditoria21 y combat20 | Estimación por RTT | Cumple |
| 15 | Registro | Más de cien eventos, cursor sin duplicados y desplazamiento conservado | events.mjs y browser21 | Temporal por sala | Cumple |
| 16 | Reconexión | Recarga, socket cortado, reinicio y respuesta perdida | browser21 y presencia19 | Una autoridad por esquema | Cumple |
| 17 | Finalización y revancha | Victoria, historial, nueva partida sin estados, rendición y salida | browser21 | Sin historial permanente | Cumple |
| 18 | Diagnóstico | Ciclo en / sin sustituir archivos | browser19 | Interfaz anterior | Cumple |
| 19 | Regresiones | Línea base conservada, suites 18 a 20 aprobadas | TASK_REPORT.md | Sin sumar cobertura repetida | Cumple |
| 20 | Casos nuevos | 13 unitarias nuevas y recorrido ampliado aprobados | Auditoria21 y browser21 | Chrome local | Cumple |
| 21 | Errores impeditivos | Sin fallos pendientes en comprobaciones obligatorias | Informe 021_02 | Alcance V1 | Cumple |
| 22 | Seguridad | Cero avisos npm, CSP, contenido dinámico literal y sesiones aisladas | security19 y browser21 | Riesgo de XSS residual | Cumple |
| 23 | Principal | Huella y conteos conservados | Verificación de lectura 021_02 | Sin DDL ni DML | Cumple |
| 24 | Reglas | Motor, catálogos y reglas intactos | Diff y Rules20 | D20 vigente | Cumple |
| 25 | Coherencia documental | Referencia temporal, arranque y pruebas documentados | API.md y ARCHITECTURE.md | Sin cierre formal | Cumple |
| 26 | Históricos | Informes anteriores intactos y copias verificadas | SHA-256 y Git | Solo se añade 021_02 | Cumple |
| 27 | Preparación | Diff y archivos nuevos revisados | Git y plan 21 | Publicación reservada | Cumple |

## Dictamen interno

Se revisaron 21.1 a 21.29 contra el [plan vigente](PLAN_ETAPA_21.md). Se mantienen completadas. La revisión no altera ninguna decisión funcional. 21.30 queda abierta para las actividades externas.

Etapa 21 técnicamente completada. Hallazgos de auditoría atendidos. Pendiente de publicación de 021_02, auditoría externa definitiva y aprobación formal del propietario.


---

## AUD_21_FINAL · Auditoría externa y cierre definitivo · 021_03

El 14 de diciembre de 2026 el propietario aprobó formalmente el cierre de la etapa 21 — Cliente gráfico e interfaz de juego, el dictamen AUD_21_FINAL y las limitaciones documentadas. Versión técnica aprobada `adff2ff58507582f7ec31b9518ce97c8f6e7fdc2`.

**FAVORABLE — Recomendación de aceptación técnica de la etapa 21.**

### Método y límites del dictamen externo

ChatGPT verificó directamente en GitHub la publicación técnica, los informes, la matriz de aceptación y componentes relevantes del código. La revisión documental y estática incluyó server/public/juego/net.mjs, server/public/juego/events.mjs, server/services/Live.js, server/services/Presence.js y server/tests/Auditoria21.test.js. Se contrastaron sincronización temporal, recuperación HTTP independiente, lectura incremental del registro, cancelación de solicitudes, liberación de recursos y coordinación del bloqueo MySQL.

ChatGPT no inspeccionó exhaustivamente todos los archivos, no ejecutó las suites de forma independiente ni reprodujo las partidas en Chrome. Los resultados de ejecución proceden de las evidencias publicadas por Codex en 021_02. El dictamen no constituye una certificación independiente de ejecución. La sección interna precedente se conserva íntegra y refleja el estado anterior a esta aprobación.

### Resolución definitiva

| Hallazgo | Descripción | Estado definitivo |
|---|---|---|
| AUD-21-01 | Precisión del reloj visual | Corregido y verificado según evidencia |
| AUD-21-02 | Recuperación HTTP independiente de Socket.IO | Corregido y verificado según evidencia |
| AUD-21-03 | Recuperación incremental del registro | Corregido y verificado según evidencia |
| AUD-21-04 | Riesgo residual de sesión JWT | Aceptado por el propietario |
| AUD-21-05 | Animaciones funcionales | Corregido y verificado según evidencia |
| AUD-21-06 | Estado visual y selección de ataques | Corregido y verificado según evidencia |
| AUD-21-07 | Navegación y liberación de recursos | Corregido y verificado según evidencia |
| AUD-21-08 | Liberación del bloqueo MySQL durante reinicio | Corregido y verificado según evidencia |

Ocho hallazgos atendidos, siete corregidos, un riesgo residual aceptado y cero bloqueos técnicos conocidos. El JWT continúa accesible a JavaScript del mismo origen y carece de revocación global. El propietario aceptó expresamente el riesgo y las [ocho limitaciones](PLAN_ETAPA_21.md#deuda-técnica-aceptada).

Con 27 de 27 criterios conformes según la matriz publicada y 30 de 30 subetapas completadas, la etapa 21 queda cerrada formalmente. La publicación posterior del [cierre documental](tasks/history/021_03.md) corresponde al propietario.
