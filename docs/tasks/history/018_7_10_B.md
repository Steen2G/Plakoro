# Informe de la tarea 18.7.10-B

## 1. Estado y alcance

Implementación manual y pruebas ejecutadas por el usuario. Resultados revisados a partir de las salidas compartidas; cierre documental pendiente de aprobación. No se realizó una ejecución independiente en el entorno del usuario durante este cierre.

## 2. Archivos de código

- Nuevo `server/utils/ProfileGuard.js` y `server/tests/ProfileGuard.test.js`.
- Modificados `server/services/AttackService.js`, `server/services/DiceService.js` y `server/tests/DiceService.test.js`.
- Nuevos `server/tests/integration/bloqueoPerfiles.mysql.js` y `server/tests/integration/bloqueoPerfilesHTTP.mysql.js`.

No se autorizaron cambios en rutas, controladores, esquema, dependencias ni motor de partidas. La suite HTTP monta las rutas reales de ataques en Express aislado; no existen aún rutas de dados.

## 3. Implementación

ProfileGuard consulta partida_jugador unido a partidas, por id_usuario parametrizado, estados PREPARACION y EN_CURSO, LIMIT 1 FOR UPDATE. No filtra conectado ni estado_participacion. No administra la conexión ni la transacción. AttackService invoca verificarUsuarioSinPartidaActiva; DiceService invoca usuarioEnPartidaActiva y conserva ErrorDados. Consultas, favoritos y motes permanecen disponibles. El script masivo conserva su consulta independiente.

## 4. Resultados acumulados

| Suite | Aprobadas |
| --- | ---: |
| Locales (incluye 20 del guard) | 187 |
| Registro MySQL | 29 |
| Inicialización MySQL | 28 |
| Autenticación MySQL | 29 |
| Bloqueo específico | 30 |
| HTTP específico | 10 |
| Concurrencia específica | 5 |
| Total | 318 |

Se contabilizan casos de las suites ejecutadas, incluidos casos de regresión y envoltorios existentes, no 318 comportamientos independientes. El ajuste de la expresión regular de DiceService permitió aceptar espacios y saltos de línea del SQL sin retirar la comprobación de estados. El rechazo INICIALIZACION_DADOS_FALLIDA de registro corresponde a escenarios negativos controlados.

## 5. Integración específica

I01–I12: ausencia de partida, preparación, curso, desconexión, participación DESCONEXION y ABANDONO, finalización, cancelación, otro usuario, otro perfil propio, múltiples partidas y lobby. I13–I17: consultas, alta/baja de favorito y mote. I18–I22: reset bloqueado/permitido, inicialización vacía bloqueada/permitida y conservación de perfil completo. I23–I24: perfil ajeno y fallo inducido de infraestructura. I25–I27: conservación de ataques, chips y fechas. I28–I30: registro, rechazo masivo e integridad principal. Todos reportados aprobados. 56 consultas del guard. Moderación simulada; fallo ECONNRESET inducido, no caída física.

## 6. HTTP y concurrencia

| Caso | Resultado | ms |
| --- | --- | ---: |
| H01 | 200 sin partida | 121.08 |
| H02 | 409 preparación | 125.27 |
| H03 | 409 en curso | 75.03 |
| H04 | 409 desconexión | 95.71 |
| H05 | 200 finalizada | 91.89 |
| H06 | 200 lectura | 73.87 |
| H07 | 201 favorito | 57.89 |
| H08 | 401 sin JWT | 15.54 |
| H09 | 403 suspendido | 175.67 |
| H10 | 404 perfil ajeno | 28.31 |
| C01 | Ataques y dados mismo perfil permitidos | 260.96 |
| C02 | Usuarios diferentes permitidos | 317.87 |
| C03 | Ambos bloqueados tras preparación confirmada | 48.68 |
| C04 | Ambos permitidos tras finalización confirmada | 162.54 |
| C05 | Favorito permitido y configuraciones bloqueadas | 189.74 |

23 consultas del guard en esta suite. Duraciones de escenarios completos, no latencia aislada de SQL. No se reportaron deadlocks ni errores inesperados. Promise.allSettled espera todas las operaciones; no prueba solapamiento efectivo de bloqueos ni mide esperas SQL individuales. El servidor HTTP se cerró.

## 7. Integridad y limpieza

MySQL 26.7.0. Las dos suites específicas reportaron igualdad de huellas SHA-256 de las 26 tablas y 305 registros antes y después. Se conservaron 3 usuarios, 9 perfiles, 108 chips equipados, 36 asociaciones predeterminadas, 18 caras fijas, 17 ataques, 4 ataques equipados y 4 favoritos. Salas y partidas: cero. Se reportó retirado=true para los esquemas de registro, inicialización, autenticación, bloqueo y HTTP. Los dos últimos fueron test_bloqueo_df54a0249595e587f6f44fb4 y test_bloqueo_http_38e84322a749492bf47d0da9.

El diagnóstico previo B.6.1 reportó 9 perfiles completos válidos, 27 Enekoro completos y cero pendientes o asociaciones proyectadas. No se ha aportado una nueva ejecución del diagnóstico posterior a B.7.

## 8. Limitaciones y pendientes

La consulta de existencia no garantiza exclusión frente a creación simultánea de partidas. Propuesta pendiente de aprobación: recurso común por usuario y orden determinista de adquisición antes de perfiles en etapa 19. No se realizaron pruebas de carga, caída física de MySQL ni pérdida de confirmación de COMMIT. No se aportó una suite unitaria independiente de AttackService con los 30 escenarios S originalmente previstos; la cobertura funcional se realizó mediante integración específica y HTTP. No se debe presentar esa suite como ejecutada. Las auditorías anteriores integralDados y auditoriaDados no se reportaron reejecutadas en B. La igualdad de huellas acredita igualdad de registros observados, no ausencia absoluta de escrituras intermedias.

## 9. Cierre

Se archivó el informe A sin alterar su contenido y se actualizaron los seis documentos técnicos y CURRENT_TASK. Pendiente confirmación del usuario y diagnóstico final de solo lectura. No iniciar 18.8 hasta aprobación. Después: DiceController, DiceRoutes, montaje, pruebas API y cierre de Enekoro.
