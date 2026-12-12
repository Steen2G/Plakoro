# PLAKORO — Tarea 18.7.10-A

## 1. Contexto

La subetapa 18.7.9 fue revisada, aprobada y cerrada técnicamente.

Resultados confirmados:

- 137 comprobaciones locales.
- 42 validaciones de solo lectura.
- 80 escenarios de integración.
- 7 escenarios de concurrencia.
- 6 escenarios de restablecimiento.
- 272 comprobaciones satisfactorias.
- 26 tablas MySQL.
- 305 registros.
- 3 usuarios.
- 9 perfiles.
- 108 asociaciones de Custom Chips equipados.
- 27 Enekoro completos.

El responsable del proyecto ha confirmado las siguientes decisiones:

1. Revalidar el estado del usuario en cada solicitud protegida.
2. Permitir restablecer los Enekoro mediante un endpoint.
3. Utilizar eliminación lógica mediante activo en los recursos correspondientes.
4. Unificar los criterios de bloqueo de ataques y Enekoro antes de implementar las nuevas rutas.

Esta tarea se limita a implementar la primera decisión y documentar las cuatro.

## 2. Objetivo

Fortalecer la autenticación del backend para impedir que usuarios suspendidos, inexistentes o con privilegios desactualizados accedan indebidamente a rutas protegidas mediante tokens JWT previamente emitidos.

Conservar la compatibilidad con las funcionalidades existentes.

## 3. Recuperación del contexto

Consulta AGENTS.md y los documentos relevantes de docs/.

Archiva el informe anterior en:

docs/tasks/history/018_7_9_I.md

Actualiza docs/tasks/CURRENT_TASK.md.

Registra el cierre aprobado de 18.7.9.

## 4. Archivos que debes inspeccionar

- server/middleware/authMiddleware.js
- server/services/AuthService.js
- server/controllers/authController.js
- server/routes/authRoutes.js
- server/routes/characterRoutes.js
- server/routes/attackRoutes.js
- server/controllers/characterController.js
- server/controllers/attackController.js
- server/database/connection.js
- server/config/database.js
- server/server.js
- server/tests/AuthService.test.js
- server/tests/integration/registro.mysql.js
- database/schema.sql
- server/package.json

Identifica:

- Forma actual de exportar verificarToken.
- Estructura del JWT.
- Campos utilizados en req.usuario.
- Consultas existentes de usuarios y roles.
- Contratos HTTP vigentes.
- Rutas que utilizan el middleware.
- Dependencias entre servicios.

No supongas nombres de columnas sin inspeccionar el esquema.

## 5. Archivos autorizados para modificación

Archivo principal:

server/middleware/authMiddleware.js

Puedes crear un módulo auxiliar de autenticación si resulta necesario para separar la consulta de identidad de la lógica HTTP.

No dupliques innecesariamente consultas existentes.

Si necesitas modificar AuthService.js, authController.js u otro archivo de producción para conservar la compatibilidad, documenta el motivo y solicita autorización antes de hacerlo.

## 6. Validación del token

Conserva el mecanismo Bearer Token existente.

Comprueba:

- Existencia del encabezado Authorization.
- Formato correcto.
- Existencia de un único token válido.
- Firma criptográfica.
- Algoritmo permitido según la configuración real.
- Expiración.
- Estructura esperada del contenido.
- Identificador de usuario válido.

No utilices jwt.decode como mecanismo de autenticación.

No consultes MySQL cuando el token sea inválido o haya expirado.

No aceptes identificadores booleanos, negativos, fraccionarios, arreglos, objetos ni valores fuera del rango permitido por el esquema.

No registres tokens completos.

## 7. Revalidación de identidad

Después de validar criptográficamente el JWT, consulta MySQL mediante una sentencia parametrizada.

Recupera exclusivamente los datos necesarios:

- Identificador del usuario.
- Nombre de usuario.
- Estado actual.
- Roles actuales.

No recuperes password_hash para esta operación.

Si el usuario no existe, devuelve HTTP 401.

Si el usuario está suspendido, devuelve HTTP 403.

Si existe cualquier estado no reconocido, deniega el acceso de forma segura.

Si el usuario está activo, continúa con la solicitud.

No confíes exclusivamente en los roles incluidos en el JWT.

Los roles efectivos deben corresponder a los registros actuales de usuario_rol y roles.

No asignes automáticamente un rol que no esté presente en MySQL.

## 8. Construcción de req.usuario

Conserva la estructura esperada por los controladores existentes.

Debe incluir como mínimo:

- id_usuario
- nombre_usuario
- roles

Utiliza los valores actuales recuperados de MySQL.

No permitas que el cuerpo de la solicitud, los parámetros de URL o los encabezados adicionales sustituyan la identidad autenticada.

No incorpores contraseñas, hashes ni datos personales innecesarios.

Invoca next() exactamente una vez cuando la autenticación sea satisfactoria.

## 9. Tratamiento de errores

Conserva la estructura general de respuestas existente.

Considera los siguientes códigos internos:

TOKEN_REQUERIDO — HTTP 401.

TOKEN_INVALIDO — HTTP 401.

TOKEN_EXPIRADO — HTTP 401.

USUARIO_NO_AUTENTICADO — HTTP 401.

USUARIO_SUSPENDIDO — HTTP 403.

AUTENTICACION_NO_DISPONIBLE — HTTP 503.

ERROR_INTERNO — HTTP 500.

Si ya existen códigos equivalentes, conserva los contratos compatibles y documenta las diferencias.

Distingue los errores de infraestructura de los errores de autenticación.

Si MySQL no está disponible, deniega el acceso.

No permitas continuar utilizando únicamente los datos del JWT como mecanismo alternativo.

No expongas:

- Consultas SQL.
- Credenciales.
- Tokens.
- Hashes.
- Trazas de ejecución.
- Mensajes internos de MySQL.

## 10. Vigencia de permisos

Implementa revalidación en cada solicitud protegida.

No implementes todavía:

- Caché de usuarios.
- Caché de roles.
- Redis.
- Refresh tokens.
- Listas de revocación.
- Nuevas tablas de sesiones.
- Cambios en la duración del JWT.

La suspensión debe impedir el acceso en las siguientes solicitudes protegidas, aunque el token no haya expirado.

La retirada de un rol debe reflejarse en la siguiente solicitud protegida.

La reactivación de una cuenta permitirá nuevamente utilizar un token que siga siendo criptográficamente válido y no haya expirado.

Documenta este comportamiento.

## 11. Compatibilidad

Verifica que el middleware actualizado sea compatible con:

- GET /api/auth/verify
- GET /api/auth/personajes
- Catálogo de personajes.
- Modificación de motes.
- Catálogo de ataques.
- Consulta de ataques equipados.
- Configuración de ataques.
- Consulta de favoritos.
- Adición y eliminación de favoritos.

Las rutas públicas de registro e inicio de sesión deben conservar su comportamiento.

No implementes todavía rutas de dados.

No modifiques los servicios de negocio para resolver problemas ajenos a esta tarea.

## 12. Pruebas automatizadas

Crea:

server/tests/authMiddleware.test.js

Utiliza node:test y las herramientas existentes.

Comprueba individualmente:

A01. Ausencia del encabezado Authorization.

A02. Encabezado vacío.

A03. Esquema de autenticación incorrecto.

A04. Bearer sin token.

A05. Token malformado.

A06. Firma inválida.

A07. Token expirado.

A08. Algoritmo no permitido.

A09. Identificador de usuario ausente.

A10. Identificador inválido.

A11. Usuario inexistente.

A12. Usuario suspendido.

A13. Usuario activo.

A14. Estado de usuario no reconocido.

A15. Recuperación del nombre de usuario actual.

A16. Recuperación de los roles actuales.

A17. Retirada de un rol después de emitir el JWT.

A18. Asignación de un rol después de emitir el JWT.

A19. Usuario sin roles asignados.

A20. Intento de sustituir la identidad mediante el cuerpo de la solicitud.

A21. Intento de sustituir la identidad mediante parámetros.

A22. Consultas SQL parametrizadas.

A23. Ausencia de consultas para tokens inválidos.

A24. Ausencia de consultas para tokens expirados.

A25. Error de conexión con MySQL.

A26. Error inesperado durante la consulta.

A27. Ausencia de exposición de datos sensibles.

A28. Invocación única de next().

A29. Ausencia de next() ante errores.

A30. Revalidación efectiva en solicitudes consecutivas.

Ejecuta las cuatro suites locales anteriores.

Conserva las pruebas reproducibles.

## 13. Protección de la base de desarrollo

Antes de las pruebas reales:

- Verifica DATABASE().
- Verifica la identidad de la instancia MySQL.
- Registra cantidades y huellas SHA-256 de las 26 tablas.
- Comprueba el estado esperado de 305 registros.
- Comprueba las 108 asociaciones equipadas.

No realices escrituras sobre plakoro.

No suspendas usuarios reales.

No modifiques roles reales.

No registres usuarios de prueba en la base de desarrollo.

Si existen diferencias externas, documenta el estado real sin intentar corregirlo.

## 14. Integración real con MySQL y Express

Crea:

server/tests/integration/autenticacion.mysql.js

Utiliza un esquema desechable con nombre aleatorio.

Emplea las definiciones reales de las tablas necesarias.

Conserva las claves foráneas.

Utiliza usuarios, contraseñas y secretos JWT sintéticos.

Verifica DATABASE() antes de cada escenario y al obtener conexiones.

Utiliza una instancia HTTP aislada con un puerto disponible.

No dirijas las pruebas al servidor de desarrollo.

Comprueba:

I01. Registro exitoso de un usuario sintético.

I02. Inicio de sesión exitoso.

I03. Acceso a una ruta protegida con JWT válido.

I04. Suspensión del usuario después de emitir el JWT.

I05. Rechazo del mismo JWT después de la suspensión.

I06. Rechazo de acceso a personajes durante la suspensión.

I07. Rechazo de modificación de mote durante la suspensión.

I08. Rechazo de acceso a ataques durante la suspensión.

I09. Rechazo de configuración de ataques durante la suspensión.

I10. Rechazo de operaciones de favoritos durante la suspensión.

I11. Reactivación del usuario.

I12. Acceso mediante el mismo JWT todavía vigente.

I13. Retirada del rol ADMIN después de emitir un JWT que lo contiene.

I14. Confirmación de que req.usuario.roles no conserva ADMIN.

I15. Asignación posterior de un rol y recuperación de los permisos actuales.

I16. Usuario sin roles asignados.

I17. Rechazo de JWT firmado para un usuario inexistente.

I18. Rechazo de JWT alterado.

I19. Rechazo de JWT expirado.

I20. Fallo controlado de acceso a MySQL.

I21. Confirmación de que el controlador no se ejecuta cuando falla la autenticación.

I22. Conservación de los contratos HTTP de registro e inicio de sesión.

I23. Conservación de los contratos HTTP de usuarios activos.

I24. Ausencia de escrituras durante la revalidación de identidad.

I25. Ausencia de información sensible en las respuestas de error.

Para las comprobaciones de roles puedes utilizar una ruta exclusiva del servidor de pruebas que devuelva la identidad autenticada.

No crees una ruta de diagnóstico equivalente en producción.

## 15. Pruebas de concurrencia

C01. Ejecutar múltiples solicitudes protegidas simultáneas de un usuario activo.

C02. Ejecutar solicitudes simultáneas de usuarios diferentes y comprobar que sus identidades no se mezclan.

C03. Suspender un usuario y ejecutar nuevas solicitudes después del COMMIT de la suspensión.

C04. Retirar un rol y ejecutar nuevas solicitudes después del COMMIT del cambio.

Registra tiempos, errores y resultados.

No declares que una suspensión cancela automáticamente solicitudes que ya superaron el middleware.

No declares que estas pruebas resuelven la autenticación de conexiones persistentes Socket.IO.

## 16. Rendimiento

Comprueba cuántas consultas adicionales requiere cada solicitud protegida.

Procura recuperar identidad y roles mediante una consulta parametrizada cuando sea compatible con el esquema y la arquitectura.

No introduzcas caché para reducir las consultas.

Registra tiempos orientativos de autenticación.

No realices pruebas de carga intensivas sobre plakoro.

## 17. Validación final

Comprueba que las 26 tablas de plakoro conservan:

- Cantidades iniciales.
- Huellas SHA-256 iniciales.
- Estados de usuarios.
- Roles.
- Perfiles.
- Ataques.
- Favoritos.
- Configuraciones de Enekoro.

Retira exclusivamente el esquema desechable creado para esta tarea, previa comprobación de su identidad.

Confirma su ausencia.

Cierra las instancias HTTP y conexiones utilizadas durante las pruebas.

## 18. Documentación de decisiones aprobadas

Actualiza:

- docs/GAME_RULES.md
- docs/ARCHITECTURE.md
- docs/DATABASE.md
- docs/API.md
- docs/PROJECT_STATUS.md
- docs/DECISIONS.md

Registra las cuatro decisiones confirmadas por el responsable del proyecto.

Documenta como aprobado, pero todavía pendiente de implementación:

POST /api/dados/perfil/:id_perfil/restablecer

Este endpoint utilizará restablecerDadosPerfil(idUsuario, idPerfil).

Registra la eliminación lógica como política oficial de V1.

Los usuarios utilizarán su estado de cuenta existente. Los recursos con atributo activo utilizarán dicho atributo.

No implementes operaciones administrativas de desactivación.

Documenta el criterio compartido aprobado para modificaciones de ataques y Enekoro:

- PREPARACION: bloquear.
- EN_CURSO: bloquear.
- EN_CURSO con desconexión: bloquear.
- FINALIZADA: permitir.
- CANCELADA: permitir.
- Sin partida activa: permitir.

Los favoritos podrán seguir modificándose durante partidas.

La implementación de estos bloqueos compartidos corresponde a 18.7.10-B.

## 19. Restricciones

- No modificar DiceService.js.
- No modificar AttackService.js.
- No modificar CharacterService.js.
- No modificar BattleService.js.
- No modificar RoomService.js.
- No modificar StatusService.js.
- No implementar diceController.js.
- No implementar diceRoutes.js.
- No modificar server.js.
- No modificar catálogos JSON.
- No modificar scripts de importación.
- No modificar schema.sql.
- No crear migraciones.
- No instalar dependencias.
- No modificar credenciales.
- No realizar escrituras en plakoro.
- No implementar administración de usuarios.
- No implementar Socket.IO.
- No implementar tiradas ni costes energéticos.
- No inicializar Git.

Documenta los defectos encontrados fuera del alcance autorizado sin corregirlos automáticamente.

## 20. Entregable

Genera docs/tasks/TASK_REPORT.md con:

1. Estado de ejecución.
2. Archivos inspeccionados.
3. Archivos creados y modificados.
4. Cambios realizados en authMiddleware.js.
5. Flujo definitivo de autenticación.
6. Estructura de req.usuario.
7. Consultas utilizadas.
8. Códigos HTTP y errores internos.
9. Resultados individuales de A01–A30.
10. Resultados de regresión.
11. Resultados individuales de I01–I25.
12. Resultados individuales de C01–C04.
13. Evidencias de suspensión y reactivación.
14. Evidencias de actualización de roles.
15. Compatibilidad con rutas existentes.
16. Mediciones orientativas de rendimiento.
17. Comparación de cantidades y huellas de plakoro.
18. Decisiones aprobadas documentadas.
19. Errores, hallazgos y limitaciones.
20. Tareas pendientes.

No declares aprobadas pruebas que no hayas ejecutado.

Finaliza la tarea y espera autorización antes de comenzar 18.7.10-B.