# Informe de la tarea 18.7.10-A

## 1. Estado de ejecución

Completada el 12 de diciembre de 2026. Se registró el cierre aprobado de 18.7.9. Se implementó la revalidación HTTP y se documentaron las cuatro decisiones. Se aprobaron 167 casos locales, 25 de integración y cuatro de concurrencia. Solo se realizaron lecturas en `plakoro`. La tarea B no se inició.

## 2. Archivos inspeccionados

- AGENTS.md, la tarea e informe de I y los seis documentos de reglas, arquitectura, base de datos, API, estado y decisiones.
- `server/middleware/authMiddleware.js`, `server/services/AuthService.js`, `server/controllers/authController.js`, `server/routes/authRoutes.js`, `server/routes/characterRoutes.js`, `server/routes/attackRoutes.js`, `server/controllers/characterController.js` y `server/controllers/attackController.js`.
- `server/database/connection.js`, `server/config/database.js`, `server/server.js`, `server/package.json`, la selección del algoritmo predeterminado de jsonwebtoken en sign.js y `database/schema.sql`.
- `server/tests/AuthService.test.js`, `server/tests/integration/registro.mysql.js` y las operaciones de AttackService, CharacterService y ModerationService utilizadas en las pruebas.

## 3. Archivos creados y modificados

Se creó [la suite local](../../server/tests/authMiddleware.test.js), [la integración reproducible](../../server/tests/integration/autenticacion.mysql.js) y el [archivo del informe de I](history/018_7_9_I.md), cuya huella coincide con el original.

Se modificó únicamente [authMiddleware.js](../../server/middleware/authMiddleware.js) en producción. Se actualizaron [CURRENT_TASK.md](CURRENT_TASK.md), este informe y GAME_RULES.md, ARCHITECTURE.md, DATABASE.md, API.md, PROJECT_STATUS.md y DECISIONS.md. Se conservaron los servicios, controladores, rutas, servidor, dependencias y esquema.

## 4. Cambios realizados en authMiddleware.js

Antes se copiaba el contenido verificado del JWT a la solicitud, por lo que una suspensión o retirada de rol podía quedar sin reflejarse hasta la expiración. Ahora la exportación CommonJS `{ verificarToken }` conserva los tres argumentos y es asíncrona. Usa el pool existente y una consulta específica que evita recuperar los datos de contraseña que necesita el login. No requiere un servicio auxiliar ni crea dependencias entre servicios.

## 5. Flujo definitivo de autenticación

1. Exigir una única cabecera Authorization y un único valor Bearer. Comprobar también headersDistinct para detectar cabeceras repetidas en Node.
2. Verificar con jwt.verify la firma y vigencia usando exclusivamente HS256. El emisor existente utiliza el algoritmo predeterminado HS256 de la dependencia instalada. No se modificó JWT_EXPIRES_IN ni su valor predeterminado de ocho horas.
3. Exigir contenido de objeto, expiración entera, nombre no vacío, arreglo de roles de texto y un identificador numérico entero entre 1 y 2147483647. Rechazar tokens inválidos antes del acceso a MySQL.
4. Consultar por el identificador firmado. Denegar cuentas ausentes, suspendidas o de estado desconocido y cualquier fallo de consulta. No hay sustitución por los roles del JWT.
5. Solo para una cuenta ACTIVO, construir la identidad de la solicitud y llamar a next una vez fuera del manejo de errores de autenticación.

## 6. Estructura de req.usuario

| Campo | Origen |
| --- | --- |
| id_usuario | Identificador de usuarios |
| nombre_usuario | Nombre actual en usuarios |
| roles | Nombres de roles actuales, en orden de id_rol. Arreglo vacío sin asignaciones |

Se excluyen correo, contraseña, hash, fechas y metadatos JWT. No se mezcla la identidad con cuerpo, parámetros, query ni encabezados auxiliares.

## 7. Consultas utilizadas

Una sentencia adicional por solicitud protegida con token válido y cero para un token inválido o expirado. La única vinculación es `[datos.id_usuario]`. El pool gestiona la conexión de cada execute y no se mantienen transacciones de autenticación abiertas.

```sql
SELECT u.id_usuario, u.nombre_usuario, u.estado, r.nombre_rol
FROM usuarios u
LEFT JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
LEFT JOIN roles r ON r.id_rol = ur.id_rol
WHERE u.id_usuario = ?
ORDER BY r.id_rol
```

La unión externa distingue una cuenta sin roles de una cuenta inexistente. No hay caché de identidad o roles.

## 8. Códigos HTTP y errores internos

| Código interno | HTTP | Tratamiento |
| --- | ---: | --- |
| TOKEN_REQUERIDO | 401 | Cabecera ausente o vacía |
| TOKEN_INVALIDO | 401 | Formato, firma, algoritmo o estructura inválidos |
| TOKEN_EXPIRADO | 401 | Mantiene el mensaje de expiración |
| USUARIO_NO_AUTENTICADO | 401 | Cuenta ausente, mismo mensaje que TOKEN_INVALIDO |
| USUARIO_SUSPENDIDO | 403 | Mensaje de suspensión compatible con login |
| ESTADO_NO_PERMITIDO | 403 | Denegación ante un estado desconocido |
| AUTENTICACION_NO_DISPONIBLE | 503 | Error de conexión reconocido o fallo fatal del controlador MySQL |
| ERROR_INTERNO | 500 | Configuración ausente o fallo inesperado |

El cuerpo mantiene los campos estado y mensaje. Los códigos quedan dentro del middleware. Un esquema incorrecto ahora recibe el mensaje de token inválido con el mismo 401. Se añadió una denegación genérica para estados desconocidos. No se registran ni devuelven tokens ni causas técnicas en errores.

## 9. Resultados individuales de A01–A30

node:test con JWT firmados mediante jsonwebtoken y una conexión simulada. Se comprobó además la multiplicidad de cabeceras, el límite superior de INT, la ausencia de expiración y los tipos de los campos.

| Caso | Comprobación | Resultado |
| --- | --- | --- |
| A01 | Ausencia del encabezado Authorization. | Correcto |
| A02 | Encabezado vacío. | Correcto |
| A03 | Esquema de autenticación incorrecto. | Correcto |
| A04 | Bearer sin token. | Correcto |
| A05 | Token malformado. | Correcto |
| A06 | Firma inválida. | Correcto |
| A07 | Token expirado. | Correcto |
| A08 | Algoritmo no permitido. | Correcto |
| A09 | Identificador de usuario ausente. | Correcto |
| A10 | Identificador inválido. | Correcto |
| A11 | Usuario inexistente. | Correcto |
| A12 | Usuario suspendido. | Correcto |
| A13 | Usuario activo. | Correcto |
| A14 | Estado de usuario no reconocido. | Correcto |
| A15 | Recuperación del nombre de usuario actual. | Correcto |
| A16 | Recuperación de los roles actuales. | Correcto |
| A17 | Retirada de un rol después de emitir el JWT. | Correcto |
| A18 | Asignación de un rol después de emitir el JWT. | Correcto |
| A19 | Usuario sin roles asignados. | Correcto |
| A20 | Intento de sustituir la identidad mediante el cuerpo de la solicitud. | Correcto |
| A21 | Intento de sustituir la identidad mediante parámetros. | Correcto |
| A22 | Consultas SQL parametrizadas. | Correcto |
| A23 | Ausencia de consultas para tokens inválidos. | Correcto |
| A24 | Ausencia de consultas para tokens expirados. | Correcto |
| A25 | Error de conexión con MySQL. | Correcto |
| A26 | Error inesperado durante la consulta. | Correcto |
| A27 | Ausencia de exposición de datos sensibles. | Correcto |
| A28 | Invocación única de next(). | Correcto |
| A29 | Ausencia de next() ante errores. | Correcto |
| A30 | Revalidación efectiva en solicitudes consecutivas. | Correcto |

## 10. Resultados de regresión

| Suite | Aprobados |
| --- | ---: |
| AuthService.test.js | 25/25 |
| DiceService.test.js | 56/56 |
| seedDados.test.js | 26/26 |
| inicializarDadosPerfiles.test.js | 30/30 |
| authMiddleware.test.js | 30/30 |

Se ejecutaron por separado y juntas. La ejecución conjunta informó 167 casos, cero fallos, cancelaciones y omisiones. A30 de inicializarDadosPerfiles vuelve a ejecutar 107 casos ya incluidos. No se agregan otra vez.

Comandos de reproducción desde la raíz

```powershell
node --test --test-reporter=spec server/tests/*.test.js
Set-Location server
node tests/integration/autenticacion.mysql.js --mysql-aislado
```

## 11. Resultados individuales de I01–I25

MySQL 26.7.0, 19 tablas creadas con SHOW CREATE TABLE y claves foráneas habilitadas, sin referencias a otro esquema. Se copiaron catálogos y el rol JUGADOR. Se generaron los usuarios, las contraseñas, el secreto JWT, ADMIN y cuatro ataques de prueba. Se verificó DATABASE() antes de cada escenario y al obtener cada conexión de aplicación. Express escuchó en 127.0.0.1 con puerto efímero. La ruta de observación solo existió en la instancia de prueba. Tiempos de la ejecución completa satisfactoria, incluida la preparación propia de cada caso.

| Caso | Comprobación | Resultado | ms |
| --- | --- | --- | ---: |
| I01 | Registro exitoso de un usuario sintético. | Correcto | 1082.88 |
| I02 | Inicio de sesión exitoso. | Correcto | 260.58 |
| I03 | Acceso a una ruta protegida con JWT válido. | Correcto | 18.6 |
| I04 | Suspensión del usuario después de emitir el JWT. | Correcto | 81.27 |
| I05 | Rechazo del mismo JWT después de la suspensión. | Correcto | 20.33 |
| I06 | Rechazo de acceso a personajes durante la suspensión. | Correcto | 18.89 |
| I07 | Rechazo de modificación de mote durante la suspensión. | Correcto | 10.99 |
| I08 | Rechazo de acceso a ataques durante la suspensión. | Correcto | 46.42 |
| I09 | Rechazo de configuración de ataques durante la suspensión. | Correcto | 14.59 |
| I10 | Rechazo de operaciones de favoritos durante la suspensión. | Correcto | 31.21 |
| I11 | Reactivación del usuario. | Correcto | 63.71 |
| I12 | Acceso mediante el mismo JWT todavía vigente. | Correcto | 11.59 |
| I13 | Retirada del rol ADMIN después de emitir un JWT que lo contiene. | Correcto | 682.53 |
| I14 | Confirmación de que req.usuario.roles no conserva ADMIN. | Correcto | 8.44 |
| I15 | Asignación posterior de un rol y recuperación de los permisos actuales. | Correcto | 93.46 |
| I16 | Usuario sin roles asignados. | Correcto | 194.99 |
| I17 | Rechazo de JWT firmado para un usuario inexistente. | Correcto | 13.11 |
| I18 | Rechazo de JWT alterado. | Correcto | 3.37 |
| I19 | Rechazo de JWT expirado. | Correcto | 5.7 |
| I20 | Fallo controlado de acceso a MySQL. | Correcto | 15.27 |
| I21 | Confirmación de que el controlador no se ejecuta cuando falla la autenticación. | Correcto | 14.05 |
| I22 | Conservación de los contratos HTTP de registro e inicio de sesión. | Correcto | 594.89 |
| I23 | Conservación de los contratos HTTP de usuarios activos. | Correcto | 420.08 |
| I24 | Ausencia de escrituras durante la revalidación de identidad. | Correcto | 132.29 |
| I25 | Ausencia de información sensible en las respuestas de error. | Correcto | 0.56 |

I20 inyectó ECONNRESET en el adaptador antes de ejecutar el SELECT de identidad. Se obtuvo 503. I21 confirmó que el controlador de prueba no recibió esa solicitud ni una con JWT vencido. I24 comparó las huellas completas de las 19 tablas antes y después de diez accesos. I25 revisó las respuestas de error acumuladas.

## 12. Resultados individuales de C01–C04

| Caso | Escenario y resultado | Consultas de identidad | ms |
| --- | --- | ---: | ---: |
| C01 | Ocho peticiones del mismo usuario activo, ocho identidades correctas | 8 | 50.39 |
| C02 | Ocho solicitudes alternadas de dos usuarios, sin mezcla de identidades | 8 | 19.64 |
| C03 | Ocho solicitudes iniciadas después del COMMIT de suspensión, ocho respuestas 403 | 8 | 196.84 |
| C04 | Una lectura previa con ADMIN y ocho posteriores al COMMIT de su retirada, todas sin ADMIN después del cambio | 9 | 170.74 |

No hubo errores inesperados. El tiempo de cada escenario incluye sus controles y, en C03 y C04, las modificaciones sintéticas. Las solicitudes se iniciaron después de los COMMIT indicados.

## 13. Evidencias de suspensión y reactivación

I03 aceptó el JWT emitido en I02. Tras la suspensión, I05–I10 devolvieron 403 en las once operaciones protegidas y se conservaron las huellas de las tablas. I11 reactivó la cuenta e I12 obtuvo HTTP 200 con el mismo JWT todavía vigente. No se renovó el token.

## 14. Evidencias de actualización de roles

I13 confirmó que el JWT de prueba incluía ADMIN antes de retirarlo. I14 recuperó únicamente JUGADOR. I15 utilizó el token inicial que no contenía ADMIN y recuperó ambos roles tras la asignación. I16 devolvió un arreglo vacío con un JWT previamente administrativo. La identidad refleja las asignaciones persistidas. No se introdujeron reglas adicionales de autorización por rol.

## 15. Compatibilidad con rutas existentes

| Rutas | Comprobación con cuenta activa |
| --- | --- |
| POST /api/auth/register y POST /api/auth/login | Contratos públicos 201 y 200, duplicado 409 y credenciales incorrectas 401. Sin SELECT adicional del middleware. |
| GET /api/auth/verify y GET /api/auth/personajes | Identidad actual y tres personajes desbloqueados |
| GET /api/personajes y PUT /api/personajes/:id_pj/mote | Catálogo y cambio efectivo de mote |
| GET /api/ataques y GET /api/ataques/personaje/:id_pj | Catálogo de cuatro ataques y consulta por personaje |
| PUT y GET /api/ataques/perfil/:id_perfil | Configuración completa y cuatro ataques persistidos |
| POST y DELETE /api/ataques/favoritos/:id_ataque y GET /api/ataques/favoritos | Alta 201, consulta 200 y eliminación 200 |

Se utilizaron los routers, controladores y servicios reales. Se simuló únicamente la respuesta del proveedor externo de moderación durante el cambio de mote, además del fallo de infraestructura indicado en I20.

## 16. Mediciones orientativas de rendimiento

Diez solicitudes secuenciales de I24 generaron diez consultas de identidad. I23 registró once para once operaciones protegidas. I18 e I19 registraron cero consultas de aplicación. La comprobación DATABASE() de aislamiento pertenece al adaptador de prueba y no se incluye en el conteo de producción.

| Medición en milisegundos | Mínimo | Media | Máximo |
| --- | ---: | ---: | ---: |
| Ejecución del SELECT de identidad | 0.522 | 0.762 | 1.035 |
| Petición HTTP local completa a la ruta de prueba | 2.577 | 9.933 | 17.133 |

La medición SQL excluye la obtención de la conexión. La medición HTTP incluye transporte local, Express, JWT, espera del pool, control de aislamiento y respuesta. Son muestras orientativas sin prueba de carga en desarrollo.

## 17. Comparación de cantidades y huellas de plakoro

Se verificó DATABASE() igual a plakoro y la identidad local mediante la huella del UUID de servidor `ca0396ffea7b0ae63ffc40fd2d650af8d37199ab511550708e3c4724198e69fb`, coincidente con I. Las instantáneas de solo lectura se tomaron el 2026-12-12 10:29:52 y 2026-12-12 10:34:07, hora de Ciudad de México. Se calculó SHA-256 por fila como arreglo JSON en orden de columnas y SHA-256 sobre las huellas ordenadas y concatenadas por tabla. Los 26 pares coincidieron. Se muestra el valor común.

| Tabla | Antes | Después | SHA-256 inicial y final |
| --- | ---: | ---: | --- |
| ataques | 17 | 17 | `349351534B93E3AB19F260AB8B42A527B3A3390D86D677C49A50CC9834118802` |
| elementos | 11 | 11 | `A4968483FCFE882ADB0CBE1FAD65886BFAD3823D64AE27D118C456CD3AB2A1FA` |
| partida_ataque | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partida_efecto_temporal | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partida_estado | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partida_evento | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partida_jugador | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partida_tirada_dado | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partida_turno | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| partidas | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| perfil_ataque | 4 | 4 | `690A0A7CE1D17DA2807F750E97F13E1BE1BF31DC85822198F5C0E44DAB091D38` |
| perfil_chip | 108 | 108 | `09D1D1AA1F5E46F9A8BC1D901DFBFECFEF19516FEF0A8975A9FBF08886E5760D` |
| perfil_personaje | 9 | 9 | `CF85B64706D0D305E6B751202FBE6763BF101D28CD57880441E1FF1CA6125D5F` |
| personaje_ataque | 21 | 21 | `8B3B4FC38F9E388EE876BF78AC81F94EC18EAD01CB87C159BE98720E3D2D1055` |
| personaje_chip | 54 | 54 | `9D1C87B877F433A35A4AD916BB31316B6F11A82627DA6C6845099F37BB3A82FF` |
| personaje_chip_predeterminado | 36 | 36 | `5D070ADA0F98942E693A3E5999CE43B67197FEFCA33C830ACC463734B0C760CB` |
| personaje_dado_cara_fija | 18 | 18 | `FEDBEAC7EC07376C931BEFD40434FD5A2BB34AA3D5023CF77EC6970FF6A1052B` |
| personaje_debilidad | 3 | 3 | `1F4A86E6D83B2CEC3006FF800E064C1B5C8F36435B1D588E21733FEACB55B8C5` |
| personajes | 3 | 3 | `8944BBEA8682A4EE084C3AB2F63B565539E9BA9CD4BB006B589A2A1FBE7E87B7` |
| roles | 2 | 2 | `DFEB41085B97731755768CC391A260C4DF3BA6DAA625815D8BA7D0C2771C5FF6` |
| sala_participante | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| salas | 0 | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| usuario_ataque_favorito | 4 | 4 | `67560A304E680A8BE2A469C506E7AB053B60D14B7F17FF9C8C696D4327DFB7C6` |
| usuario_personaje | 9 | 9 | `7F82F3759FD192342DD595DEA65262D7DA62305F2D37DB1D11EF4A35A09F5EBD` |
| usuario_rol | 3 | 3 | `41F9277253FA3BD77F3F54F3E1008AB7DC22F6535566DEEC69D27551EE1DDD9A` |
| usuarios | 3 | 3 | `6AAACFCADADCD83EFBDC2CFFA58FC907EDC7242A2416EAD98B105333BFBEEAB2` |
| **Total** | **305** | **305** | |

Las huellas incluyen los estados de los tres usuarios, roles y vínculos, nueve perfiles, motes, ataques, favoritos y las 108 asociaciones equipadas. No se hicieron altas, suspensiones ni cambios de permisos en desarrollo.

## 18. Decisiones aprobadas documentadas

1. Revalidación en cada solicitud protegida, implementada en A.
2. Aprobado y pendiente `POST /api/dados/perfil/:id_perfil/restablecer` mediante `restablecerDadosPerfil(idUsuario, idPerfil)`.
3. Eliminación lógica oficial de V1 por estado de cuenta en usuarios y atributo activo en los recursos que lo tengan. Sin operaciones administrativas nuevas.
4. Unificación de bloqueos antes de las rutas de dados, reservada para B. PREPARACION y EN_CURSO bloquean aunque haya desconexión. FINALIZADA, CANCELADA y ausencia de partida activa permiten cambios. Los favoritos siguen disponibles.

## 19. Errores, hallazgos y limitaciones

El primer intento de integración alcanzó I23 y falló porque el adaptador de pruebas no exponía pool.query, utilizado por el catálogo de ataques. Se añadió el método al adaptador aislado y se repitió la suite completa. Solo se cuentan los resultados de la ejecución final. Se cerraron las instancias HTTP y las conexiones, se verificó la identidad de los esquemas propios antes de retirarlos y se confirmó su ausencia en information_schema.SCHEMATA.

- Primer intento retirado, `test_autenticacion_c990272f2a8c19751a4b1479`.
- Ejecución completa retirada, `test_autenticacion_6d41a97ffc952e962882033c`.

El error de conexión se simuló sin detener MySQL. El control se aplica al pasar por el middleware. No revoca tokens de forma permanente, no interrumpe solicitudes que ya superaron la validación ni resuelve autenticación de Socket.IO. No se modificó la diferencia de criterios entre AttackService y DiceService ni el registro de mensajes técnicos de otros componentes señalado en I.

## 20. Tareas pendientes

Esperar autorización para 18.7.10-B. Después de unificar los bloqueos quedará pendiente implementar el controlador y las rutas de dados, incluido el restablecimiento aprobado. No se iniciaron estas tareas.
