# Auditoría técnica interna · 022_01 · 14 de diciembre de 2026

Alcance local de D22-01 a D22-05. No equivale a auditoría externa, aprobación ni despliegue. Ver [informe](tasks/TASK_REPORT.md), [plan](PLAN_ETAPA_22.md) y [contratos](API.md).

## 22.1–9 · Base, arquitectura y dependencias

main, HEAD, origin/main y git ls-remote origin refs/heads/main en 0d3689fb2396c9fe8801c1decf58dda28f78ff22. Padre adff2ff58507582f7ec31b9518ce97c8f6e7fdc2. Se procesaron los documentos de reglas, arquitectura, API, persistencia, seguimiento, decisiones, planes 19–21, matriz de ataques, auditoría 21 y 26 informes anteriores. El código servido está en server/public y no en client. Express delega en rutas, controladores y servicios. Live y salas usan la misma autorización. Coordinar conserva la barrera de presencia y las transacciones del motor. Las dos interfaces comparten origen y servidor. Se mantienen 17 ataques, las categorías de StatusService, las duraciones y las limitaciones DT20-02, 04, 05 y 06. Los scripts de instalación, permisos y semillas quedan fuera del arranque y de la carga.

Windows 11, 12 procesadores lógicos y 16.505.966.592 bytes físicos. Node 24.20.0, npm 11.19.0, MySQL 26.7.0, Chrome 158.0.8127.109. npm ls --depth=0 válido con Express 5.3.0, mysql2 3.26.6, bcrypt 6.0.0, jsonwebtoken 9.0.3, dotenv 18.0.10, Socket.IO y cliente 4.8.4, Phaser 3.90.0, playwright-core 1.66.0 y Prettier 3.10.3. npm outdated señaló el parche de Prettier aplicado desde 3.10.2 y Phaser 4.3.0, cambio mayor sin justificación para sustituir el motor gráfico aprobado. Se retiró cors 2.8.6 como dependencia directa. Sigue transitiva. npm audit inicial sin avisos.

## Hallazgos de 22.10–24 y 22.29–30

| ID y gravedad | Componente, evidencia y causa | Impacto y corrección | Verificación, estado y residual |
|---|---|---|---|
| AUD-22-01 alta | Login devolvía JWT en JSON. app.js y net.mjs lo retenían | Copia por scripts del origen. Cookie de host HttpOnly, SameSite Strict y Secure bajo TLS. Se borra la clave antigua | session22 y browser21. Corregido en QA. Un script comprometido todavía podría actuar desde la sesión |
| AUD-22-02 alta | JWT firmado reutilizable tras salida. HTTP y Live dependían solo de firma, plazo y cuenta | Se introdujo Sessions, lista positiva persistente. JWT aleatorio por inicio, sustitución y revocación. El estado y roles siguen en MySQL | security22 y Seguridad22. Se rechazan JWT revocados por ambos transportes y después de reiniciar. Corregido. Proteger el directorio local |
| AUD-22-03 media | CORS configurable, lecturas sin cuota, mapa sin cota y riesgo de CSRF al introducir cookie | Validación de Host, Origin y Fetch Metadata. Cabeceras, cuotas y estructura acotada. Límite bcrypt para evitar truncamiento | Seguridad22, security19 y security22. Mitigado. Las IP compartidas comparten cuota. Las contraseñas anteriores de más de 72 bytes requerirían resolución del propietario |
| AUD-22-04 media | Live repetía lectura por socket y retenía vistas completas | Más memoria y espera en el barrido. Huella de vista y una lectura por grupo contiguo de la misma identidad dentro de cada barrido exclusivo. Cada socket revalida su sesión | security19, browser21 y load22. Mitigado. El coste aumenta con identidades diferentes |
| AUD-22-05 media | El registro añadía nodos por evento y el diagnóstico descargaba recursivamente | Ventana en vivo y consulta paginada. La autorización de eventos pide solo id_partida | browser21 coteja cada ID contra MySQL con 305 filas OTRO adicionales y siete tiradas. Corregido en QA. La reconstrucción inicial del tablero aún recorre las páginas |
| AUD-22-06 media | Phaser se construía por vista. El contador creció aun tras retirar canvas y forzar GC | Reutilizar motor y soporte DOM, destruir objetos, cancelar tweens, soltar callbacks y dormir el bucle | PROFILE22. El motor en reposo sigue ocupando memoria. Ver mediciones |
| AUD-22-07 baja | Muestra temporal única y reloj civil en diagnóstico | Desfase aparente. Tiempo monótono, selección por RTT en tablero, resincronización por visibilidad y conexión | Cliente21, Auditoria21, Seguridad22 y navegador. Mitigado. Sin garantía de simetría de red |
| AUD-22-08 media | Fixtures antiguos sin tablas de reserva o sin query y barrera de lectura obsoleta | Errores al ejecutar el bloqueo real. Se actualizó el aislamiento, se espera el primer bloqueo del usuario y se preservó la inyección tras insertar | Autenticación, inicializador y dados HTTP pasan. Corregido. El entorno Postman es independiente |
| AUD-22-09 media | Dos volcados anteriores versionados con correos y hashes bcrypt. .env vacío bajo seguimiento | Se retiraron del árbol tras resguardo privado y se añadieron exclusiones en raíz | Ver SHA-256 en informe. Mitigado en árbol. El historial anterior sigue conteniendo los volcados. Evaluar por separado alcance de acceso y posible rotación sin republicar datos |

### Controles y límites

El [inventario HTTP](API.md) detalla salud, registro y acceso públicos, identidad, personajes, motes, favoritos, ataques, dados y salas. Los parámetros de propiedad proceden del usuario revalidado. ProfileGuard bloquea la edición durante PREPARACION y EN_CURSO. Salas valida campos por acción, pertenencia y participación en partida incluso para leer eventos. El socket no acepta órdenes ni suscripciones arbitrarias. La vista compartida excluye perfiles privados. En la concesión y entrega se comprueba vigencia. La revalidación periódica es de 750 ms con exclusión de barridos solapados. Un cliente expulsado debe volver a iniciar sesión si ya no tiene acceso.

Las constantes están en server.js, middleware/limits.js y Live.js. Ventana de 60 s por IP real, 30 ingresos a sala, registros y logins combinados, 300 escrituras restantes y 6.000 lecturas para admitir sincronización y pruebas concurrentes. Hasta 1.024 claves por cuota con retirada de inactivas al alcanzar capacidad. Socket.IO admite 180 aperturas/min por IP, 128 transportes globales al admitir, 12 conexiones por usuario, 8 KiB por paquete y 5 s para conectar, ping y espera de respuesta. JSON sin compresión de hasta 32 KiB, profundidad 10, 128 entradas por contenedor, claves de 128 y cadenas de 4.096 unidades. Son topes de protección, no garantías de capacidad. Sin confianza en proxies. Cookies compartidas por host entre puertos, por lo que se necesita un host local confiable.

La persistencia de sesiones aprovecha SQLite integrado, sin introducir un servicio o privilegios MySQL. Una lista de exclusión volátil habría permitido reutilizar tokens al reiniciar. El fichero independiente falla cerrado si se pierde. Al desplegar seguir [DATABASE](DATABASE.md). No hay restauración de respaldos ni migración MySQL. El pool conserva 10 conexiones y cola 100. Coordinar ordena usuarios, bloquea sala, miembros y partida, revierte y libera. Máximo tres reintentos de interbloqueo, espera o cambio antes de intentar commit. No se repite una confirmación incierta. El historial usa cursor UTC con microsegundos e ID. EXPLAIN FORMAT=TRADITIONAL del recorrido de IDs en QA usó idx_evento_partida_fecha, ref y Using index. La muestra de autorización pasó de 16 columnas y 380 bytes JSON a una y 18 bytes. Es una comparación de proyección, no de tráfico de red. No se justificó DDL.

## Reproducción en server

1. Con dependencias del lock, Chrome, clave pública y configuraciones privadas existentes en LOCALAPPDATA/Plakoro19, ejecutar node tests/integration/check22.js. Comprobar instancia, QA libre y ausencia de otro proceso de presencia. qa19 ejecuta el control previo --qa, compara configuración, identidad efectiva, rol y permisos. Las conexiones auxiliares usan el esquema QA explícito. El lector principal abre snapshot READ ONLY. No ejecutar npm start para probar.
2. Ejecutar npm test, npm ls --depth=0, npm audit y npm outdated. Para los fixtures de esquema efímero, usar una consola separada sin variables DB heredadas con DOTENV_CONFIG_PATH apuntando al archivo privado admin.env verificado y DOTENV_CONFIG_OVERRIDE=true. Ejecutar node -r dotenv/config tests/integration/NOMBRE.mysql.js --mysql-aislado para registro, integralDados, autenticacion, bloqueoPerfiles, bloqueoPerfilesHTTP e inicializarDadosPerfiles. Verifican origen de lectura y esquema temporal antes de trabajar. Para auditoriaDados usar --solo-lectura. Para dadosHTTP usar node tests/integration/dadosHTTP.mysql.js --mysql-aislado con el Postman local preexistente y verificado, puerto 3001 libre. No aprovisionar cuentas.
3. Sin variables administrativas en el proceso del juego, ejecutar en secuencia npm run test:19, test:20, test:21 y test:22 con npm run para cada una. PROFILE22=1 activa doce reaperturas en test:21. Playwright usa dos contextos. Se fijan caras exclusivamente en el proceso de navegador QA de etapa 21. Los errores controlados de inyección y el 409 de edición durante combate son resultados esperados.
4. Ejecutar npm run load:22, npm run load:22 -- --stress o npm run load:22 -- --soak por separado. Puerto aleatorio en 127.0.0.1, credenciales sintéticas, 2/6/12 clientes y hasta 48 conexiones con cuatro por identidad en estrés. Muestreo tras GC, pausa de 125 ms o 20 ms en ráfaga. Plazo de admisión de trabajo 90 o 390 s, 8 s por HTTP y 6 s para socket, corte al superar 512 MiB RSS o quedar menos de 512 MiB libres, o ante error. La finalización drena operaciones y cierra servidor y pool. Conservar las cuentas sintéticas bajo la política de QA. Verificar node tests/integration/integridad19.js y repetir check22.js.

## Mediciones · 22.25–27

Proceso único con servidor y generador de tráfico, por lo que CPU y memoria incluyen el cliente sintético. La latencia cubre fetch y lectura JSON. El tiempo de autenticación inicial para doce fue 994 ms en la base y 1.160 ms en la última ráfaga. Cada fila de esta última ejecución incluye clientes simultáneos, lecturas, solicitudes y eventos por segundo, percentiles de latencia, CPU acumulada y p99 del bucle en ms. RSS, heap usado/total y memoria externa se expresan en KiB. El muestreo fuerza GC al terminar cada fase.

| Fase | Clientes | Lecturas | req/s | ev/s | p50 / p95 / p99 | CPU | Bucle | RSS | Heap | Externa |
|---|---:|---:|---:|---:|---|---:|---:|---:|---|---:|
| Normal | 2 | 42 | 13 | 1,27 | 14,97 / 28,65 / 34,59 | 282 | 22 | 90768 | 20960 / 55292 | 4563 |
| Elevada | 6 | 114 | 38 | 2,65 | 25,56 / 45,56 / 67,04 | 641 | 25 | 101572 | 21821 / 56572 | 4782 |
| Simultánea | 12 | 216 | 71 | 3,93 | 33,85 / 60,47 / 95,37 | 1016 | 23 | 108524 | 22875 / 59900 | 4610 |
| Reconexión | 12 | 210 | 66 | 7,56 | 45,08 / 66,43 / 155,45 | 1141 | 25 | 110648 | 23352 / 60156 | 4615 |
| Estrés | 48 | 542 | 176 | 22,78 | 157,40 / 597,87 / 807,81 | 2892 | 29 | 142784 | 25721 / 97532 | 5208 |

En 23.254 ms se observaron 120 eventos, cero errores o timeouts de las solicitudes medidas. Con 48 sockets hubo 98 temporizadores y un listener HTTP. Tras 5 s de recuperación quedaron 0 sockets, 2 temporizadores, un listener y 10 conexiones de pool sin cola antes de cerrar. RSS 143052, heap 23059 / 29692 y externa 4610. Los contadores globales de esperas InnoDB subieron 58 y 272 ms. La instancia no devolvió Innodb_deadlocks en SHOW GLOBAL STATUS. No se observó interbloqueo sin resolver. No puede deducirse que no se produjera ningún reintento. Las esperas no son exclusivas del esquema. El aumento de latencia aconseja no seguir escalando. No se midió el punto de saturación ni se garantiza capacidad en producción.

Antes de la intervención, mismo generador con Bearer y auth.token en vez de cookie, duración 20.805 ms sin la fase de 48. El primer intento con el transporte inadecuado fue rechazado y se corrigió antes de medir. Para 2, 6, 12 y reconexión se observaron 13/40/74/76 req/s y p95 de 25,35/36,16/56,87/43,23 ms. En reconexión RSS 107948 y heap usado 23205. El coste de la revalidación, las esperas y la variabilidad local impiden afirmar una mejora general. En estrés, antes de compartir lecturas por identidad se observaron 80 req/s y p95 1806,64 ms frente a 176 y 597,87 después. Son dos muestras, no una estimación estadística.

Prueba prolongada de servidor en la implementación con cookies, antes del ajuste para varias conexiones por identidad. 348.376 ms efectivos, calentamiento de tres escalones, diez ventanas de 30 s con 12 cuentas y reconexión por lote, preparación, inicio, rendición, revancha y cierre mediante servicios entre ventanas y 5 s de recuperación. 20.394 lecturas HTTP en las diez ventanas, 352 eventos en el ensayo, 65–69 req/s, p95 67,83–102,50 ms, p99 98–142,90 ms y bucle p99 23–25 ms. Sin fallo de solicitud. Los contadores globales incluyen otras pruebas efímeras concurrentes y no se atribuyen a esta carga.

| Ventana | RSS KiB | Heap usado KiB | Externa KiB |
|---|---:|---:|---:|
| 1 | 172824 | 24917 | 5199 |
| 2 | 201192 | 22771 | 5025 |
| 3 | 200624 | 22863 | 5761 |
| 4 | 201812 | 23245 | 6064 |
| 5 | 202504 | 23585 | 4768 |
| 6 | 203508 | 24169 | 5166 |
| 7 | 211228 | 24375 | 5182 |
| 8 | 212032 | 24225 | 5506 |
| 9 | 212100 | 24389 | 5389 |
| 10 | 212764 | 24417 | 6214 |
| Recuperación | 213176 | 22825 | 5062 |

Las ventanas mantuvieron 12 sockets, 26 temporizadores, un listener HTTP y 10 conexiones sin cola al muestrear. En recuperación quedaron cero sockets, dos temporizadores y un listener. La reserva del heap siguió alta (161860 KiB) aunque el uso volvió cerca de la segunda muestra. RSS no retornó al inicio. No se observó una retención equivalente de objetos vivos. No se extrapola a horas o días.

### Perfil de navegador

CDP con GC entre grupos de tres aperturas del historial en una partida finalizada. Las doce repeticiones iniciales en 52.468 ms pasaron de 2.283 nodos y 84 listeners a 9.408 y 168. Al reutilizar el motor se estabilizaron los listeners en 82, pero los nodos aún subieron de 2.500 a 3.144. El segundo ensayo terminó con un 404 por lectura de historial durante la salida. Se cancelan las consultas desplazadas o al salir. En Phaser 3.90 List.removeAll(true) omite callbacks. Destruir cada objeto explícitamente libera las texturas. Se repitió el ciclo completo, con un canvas montado y ninguno al volver al lobby. El intervalo medido fue 52.085 ms, sin contar el resto del flujo E2E.

| Reaperturas | JS usado en bytes | Nodos | Listeners |
|---|---:|---:|---:|
| 0 | 7344608 | 721 | 78 |
| 3 | 7472196 | 717 | 78 |
| 6 | 7532860 | 717 | 78 |
| 9 | 7550460 | 717 | 78 |
| 12 | 7609496 | 717 | 78 |

Se eliminó la acumulación observada de nodos y listeners. Queda una variación de 264.888 bytes de heap JS. Es una muestra acotada, sin medición de VRAM ni prueba de estabilidad indefinida.

## Matriz de deuda · 22.31

| ID y origen | Limitación | Archivos y solución | Evidencia y resultado | Estado | Riesgo y despliegue |
|---|---|---|---|---|---|
| DT21-01 / DT20-01 | Gráficos provisionales | arena.mjs conserva los recursos | browser21 funcional | Fuera del alcance | Arte definitivo posterior |
| DT21-02 / AUD-21-04 | JWT en JavaScript | authController, net.mjs y app.js usan HttpOnly | Login sin token JSON y cookie invisible en Chrome | Implementada y verificada en QA, pendiente de despliegue | Actualizar ambos clientes y servidor. XSS aún puede ejecutar acciones |
| DT21-03 / AUD-21-04 | Sin revocación | Sessions, authMiddleware, authRoutes y Live | security22 y reinicio, rechazo por ambos canales | Implementada y verificada en QA, pendiente de despliegue | Requiere almacenamiento local privado persistente y renovar sesiones anteriores |
| DT21-04 / AUD-21-01 | Reloj estimado | net.mjs, app.js, muestreo monótono | Seguridad22, Auditoria21 y Chrome, último RTT 40,4 ms | Mitigada | Latencia asimétrica. Actualizar clientes |
| DT21-05 / AUD-21-03 | Registro crece en memoria | battle.mjs, app.js, RoomService y arena.mjs | 200 recientes y páginas de 100, cotejo completo SQL | Implementada y verificada en QA, pendiente de despliegue | Coste de relectura y retención de datos del lobby según reglas. Actualizar servidor y web |
| DT21-06 | Adaptación móvil | Sin rediseño | Pruebas de escritorio | Fuera del alcance | Falta adaptación definitiva |
| DT21-07 / DT20-03 | Carga masiva | load22 y paquete npm | 12 identidades, ráfaga de 48 conexiones | Mitigada | Capacidad superior desconocida. Solo QA |
| DT21-08 | Perfilado prolongado | load22 y browser21 | 348.376 ms servidor y 52.085 ms de reaperturas finales | Mitigada | No cubre sesiones de varias horas. Sin dependencia externa de producción |

El estado de implementación describe el árbol local. No se ejecutó publicación, despliegue, auditoría externa ni aprobación formal.

## 022_03 · Beta 0.1.0

La auditoría previa corresponde a 022_01. En 895543d ya están las reservas de transporte y usuario y la purga periódica. El plazo de admisión del perfil largo es ahora 500 s. La [campaña](BETA_TESTING.md) distingue evidencia local, QA y aspectos sin verificar en remoto.

Riesgo alto histórico. Retirar respaldos SQL del árbol no elimina copias en revisiones anteriores ni en clones. El estado de una publicación remota puede diferir del árbol local. No redistribuir el historial como paquete de beta. Quedan pendientes la evaluación del alcance externo y la decisión del propietario sobre saneamiento y rotación. No se reprodujeron datos ni se modificaron credenciales o historial.
