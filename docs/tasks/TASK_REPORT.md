# PLAKORO — 19.10 · Informe consolidado de auditoría y cierre documental

12 de diciembre de 2026. Auditoría técnica aprobada. La documentación está preparada para revisión final. Los apartados 1 a 5 describen evidencias anteriores. La intervención actual se limita al apartado 6.

## 1. Auditoría de línea base

### Objetivo, alcance y resultado

Verificar la línea base de 18.8 antes de implementar salas y partidas. La auditoría inicial fue de solo lectura. El propietario amplió después el alcance para formalizar el resultado y actualizar la metodología. La primera formalización reutilizó las evidencias de la auditoría de esta tarea. No se repitieron consultas MySQL durante la edición.

Se esperaba coincidencia del repositorio, del contenido de desarrollo y de las condiciones de aislamiento. Se cumplieron esos criterios. Hay dos diferencias menores de DDL y trabajo de coordinación pendiente. No se reprodujeron fallos de concurrencia.

### Repositorio y comprobaciones locales

En D:/Games/Proyects/Plakoro, rama main de Steen2G/Plakoro, el árbol inicial estaba limpio. HEAD, origin/main y la consulta directa de main mediante git ls-remote coincidieron con 09f4228f0d5f6431d459a49a2a51ba28c0322232. Git ignora server/.env, node_modules del servidor y el directorio privado de Postman. El archivo .env de la raíz está versionado y vacío (0 bytes). Mantenerlo libre de secretos.

Node.js v24.20.0, npm 11.19.0, CommonJS, package-lock versión 3. Las declaraciones raíz de package.json y del lockfile coincidieron. npm ls --depth=0 mostró las ocho dependencias directas declaradas con rango ^ y versiones instaladas bcrypt 6.0.0, cors 2.8.6, dotenv 18.0.10, express 5.3.0, jsonwebtoken 9.0.3, mysql2 3.26.6, socket.io 4.8.4 y nodemon 3.1.14 (desarrollo).

La [API](https://github.com/Steen2G/Plakoro/blob/a0679ddb38b516f1d15cb05711b04ece2281c282/docs/API.md) monta controladores y rutas de salud, autenticación, personajes, ataques y dados. authMiddleware revalida JWT HS256, usuario y roles. El pool de mysql2 admite diez conexiones. AuthService, CharacterService, ModerationService, AttackService, DiceService y ProfileGuard están implementados. RoomService, BattleService, DamageService y StatusService están vacíos. Socket.IO está instalado y sin integrar. server/sockets/ está vacío. Hay persistencia parcial para salas y partidas, sin rutas activas. Véase la [arquitectura](https://github.com/Steen2G/Plakoro/blob/a0679ddb38b516f1d15cb05711b04ece2281c282/docs/ARCHITECTURE.md).

### Evidencia histórica y controles de la auditoría inicial

Se revisaron los 13 informes previos de 18.7. Los de 18.7.9-A a E cubren diseño e importación, F y F.1 DiceService, G registro, H y H.1 inicialización, I integración aislada, 18.7.10-A autenticación y B coordinación de ataques y dados con ProfileGuard.

El [cierre de 18.8](https://github.com/Steen2G/Plakoro/blob/a0679ddb38b516f1d15cb05711b04ece2281c282/docs/tasks/history/018_8.md) registra 527 unitarias, 60 de seguridad y aislamiento, 40 HTTP de dados, 36 integrales, 30 de bloqueo MySQL, 15 de bloqueo HTTP y 9 solicitudes Postman CLI. Total histórico de 717. SEC-18.8-02 a 05 resueltos dentro de ese alcance.

En 19.10 se inspeccionó y ejecutó desde server únicamente el programa de auditoría de lectura `node tests/manual/auditarPostman.js`. Se esperaban 14 éxitos y se obtuvieron 14 (B09, B10 y G01–G12). No sumar al histórico. Las comprobaciones locales y consultas auxiliares se describen por separado.

Inventario de comandos no ejecutados en esta tarea, desde server, sin script npm test.

- `node --test --test-reporter=spec tests/*.test.js` cubre AuthService, DiceController, DiceService, ProfileGuard, authMiddleware, inicialización y seedDados. Seguridad adicional mediante `node --test tests/manual/seguridadPostman.js`.
- `node tests/integration/auditoriaDados.mysql.js --solo-lectura` requiere la instancia de desarrollo y sus antecedentes.
- `node tests/integration/<nombre>.mysql.js --mysql-aislado` para autenticacion, registro, inicializarDadosPerfiles, integralDados, dadosHTTP, bloqueoPerfiles y bloqueoPerfilesHTTP. Requieren recursos temporales autorizados. Integral y bloqueo HTTP incluyen concurrencia.
- La colección tests/manual/coleccionPostman.js requiere entorno y servidor aislados. Preparación, retirada, arranque, colección y pruebas mutables quedaron fuera del alcance.

### MySQL efectivo e integridad

DATABASE() devolvió plakoro, MySQL 26.7.0, REPEATABLE-READ. SHA-256 del UUID de instancia ca0396ffea7b0ae63ffc40fd2d650af8d37199ab511550708e3c4724198e69fb, coincidente con 18.7.9-I. Dos instantáneas WITH CONSISTENT SNAPSHOT, READ ONLY, cerradas mediante ROLLBACK, dieron 26 tablas InnoDB con PK y 305 filas.

Se reprodujo huellaEnTransaccion de prepararEntornoPostman.mysql.js con mysql2. Para cada tabla en orden alfabético, SELECT * y JSON.stringify de cada objeto fila, ordenación de cadenas, JSON.stringify del arreglo y SHA-256 hexadecimal. Se serializó con JSON.stringify el objeto por tabla con campos filas y sha256 en ese orden y se calculó SHA-256. Ambas lecturas coincidieron con 18.8.

- Agregada histórica y actual en las dos lecturas — `df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd`.
- perfil_chip, 108 filas — `1d6e287bf66c0e779966ff73e2074039df39e44e0f99c207af871b9dae172eb1`.

La huella excluye DDL, privilegios y contadores AUTO_INCREMENT. Los id_chip pertenecen a la instancia.

#### Inventario de SHOW CREATE TABLE

FK indica claves foráneas, UQ índices únicos adicionales, IDX secundarios no únicos, CHK restricciones CHECK, GEN columnas generadas y ENUM columnas enumeradas.

| Tabla | Filas | FK | UQ | IDX | CHK | GEN | ENUM |
|---|---:|---:|---:|---:|---:|---:|---:|
| ataques | 17 | 1 | 1 | 1 | 2 | 0 | 1 |
| elementos | 11 | 0 | 2 | 0 | 0 | 0 | 0 |
| partida_ataque | 0 | 3 | 0 | 3 | 1 | 0 | 1 |
| partida_efecto_temporal | 0 | 4 | 0 | 3 | 1 | 0 | 1 |
| partida_estado | 0 | 3 | 2 | 1 | 1 | 2 | 1 |
| partida_evento | 0 | 3 | 0 | 3 | 0 | 0 | 1 |
| partida_jugador | 0 | 3 | 1 | 2 | 2 | 0 | 1 |
| partida_tirada_dado | 0 | 1 | 0 | 1 | 1 | 0 | 1 |
| partida_turno | 0 | 2 | 1 | 1 | 1 | 0 | 2 |
| partidas | 0 | 3 | 1 | 2 | 0 | 0 | 2 |
| perfil_ataque | 4 | 2 | 1 | 1 | 1 | 0 | 0 |
| perfil_chip | 108 | 2 | 0 | 1 | 1 | 0 | 0 |
| perfil_personaje | 9 | 1 | 2 | 0 | 0 | 0 | 0 |
| personaje_ataque | 21 | 2 | 0 | 1 | 0 | 0 | 0 |
| personaje_chip | 54 | 3 | 1 | 2 | 1 | 0 | 1 |
| personaje_chip_predeterminado | 36 | 2 | 0 | 0 | 1 | 0 | 0 |
| personaje_dado_cara_fija | 18 | 2 | 0 | 1 | 2 | 0 | 0 |
| personaje_debilidad | 3 | 2 | 1 | 1 | 0 | 0 | 0 |
| personajes | 3 | 1 | 1 | 1 | 0 | 0 | 0 |
| roles | 2 | 0 | 1 | 0 | 0 | 0 | 0 |
| sala_participante | 0 | 3 | 0 | 2 | 0 | 0 | 1 |
| salas | 0 | 1 | 1 | 1 | 0 | 0 | 1 |
| usuario_ataque_favorito | 4 | 2 | 0 | 1 | 0 | 0 | 0 |
| usuario_personaje | 9 | 2 | 0 | 1 | 0 | 0 | 0 |
| usuario_rol | 3 | 2 | 0 | 1 | 0 | 0 | 0 |
| usuarios | 3 | 0 | 2 | 0 | 0 | 0 | 1 |

Se contrastó [schema.sql](https://github.com/Steen2G/Plakoro/blob/a0679ddb38b516f1d15cb05711b04ece2281c282/database/schema.sql) con la única [migración 018](https://github.com/Steen2G/Plakoro/blob/a0679ddb38b516f1d15cb05711b04ece2281c282/database/migrations/018_configuracion_predeterminada_dados.sql) y MySQL. Tras normalizar espacios y AUTO_INCREMENT coincidieron 24 definiciones. En personaje_chip falta el índice simple redundante fk_chip_personaje, pero la FK sigue presente y uq_personaje_chip empieza por id_pj. Los literales ASCII del CHECK usan _utf8mb4 en lugar de _cp850. En personaje_chip_predeterminado cambia el orden textual de las FK. Sin pérdida de integridad identificada.

#### Garantías y estados

Salas admite ESPERANDO, PREPARANDO, EN_PARTIDA y CERRADA. Participantes admite NO_PREPARADO y PREPARADO. Partidas admite PREPARACION, EN_CURSO, FINALIZADA y CANCELADA. La desconexión del jugador no elimina el bloqueo. partida_estado usa estado_activo_unico y principal_activo generadas para limitar estados simultáneos.

La PK sala/usuario permite pertenecer a varias salas y no limita cada sala a dos participantes. id_host referencia un usuario sin exigir coherencia con es_host. El orden único 1–2 limita jugadores de la partida. El número único por sala no impide partidas activas simultáneas y la PK partida/usuario tampoco las impide por usuario. Las FK compuestas sí aseguran propiedad del perfil elegido en sala y partida. Falta el JSON versionado independiente de los perfiles editables.

### Transacciones y bloqueos observados en el código

X indica FOR UPDATE, S FOR SHARE, L lectura ordinaria y G la consulta de ProfileGuard sobre partida_jugador y partidas con LIMIT 1 y FOR UPDATE para PREPARACION o EN_CURSO. El orden de sentencias no determina el orden físico dentro de cada JOIN.

| Archivo y operación | Propietario y secuencia | Escrituras y referencias FK previsibles |
|---|---|---|
| AuthService.js · registrarUsuario | Transacción propia, L rol, alta y rol, X personajes por ID, desbloqueos, perfiles y dados con conexión compartida y G | usuarios, usuario_rol, usuario_personaje, perfil_personaje y perfil_chip. Referencias a rol, usuario, personaje, desbloqueo, perfil y chip |
| AttackService.js · configurarAtaquesPerfil | Propia, X perfil/personaje/desbloqueo, G, L elegibilidad | Sustituye perfil_ataque y actualiza fecha. Referencias a perfil y ataque |
| AttackService.js · agregarAtaqueFavorito y eliminarAtaqueFavorito | Autocommit, L ataque al agregar, sin G | INSERT o DELETE en usuario_ataque_favorito. El alta referencia usuario y ataque |
| CharacterService.js · actualizarMote | Autocommit, L disponibilidad, moderación y UPDATE con JOIN, sin G | Mote en perfil_personaje, sin cambio de FK |
| DiceService.js · configurarDadosPerfil, restablecerDadosPerfil e inicializarDadosPerfil | cambiarPerfil propia o delegada. X perfil y relaciones, G, S catálogo, X equipo, S plantilla si procede | Conserva equipo válido al inicializar. Si cambia, sustituye perfil_chip, actualiza perfil y relee con X. Referencias a perfil y chip |
| inicializarDadosPerfiles.js · ejecutar/aplicar | Propia, X perfiles y relaciones, comprobación propia de partidas, X equipos y plantillas necesarias, DiceService delegado con G, verificación final | Inicializa vacíos. Mismas FK de dados. Diagnóstico con instantánea de lectura y rollback |
| seedAtaques.js · importarAtaques | Propia, L elementos/personajes, X ataque por nombre, L asociaciones, sin G | Inserta o actualiza ataques e inserta asociaciones. Referencias a elemento, personaje y ataque |
| seedDados.js · importarDados | Propia, S elementos, X personaje, caras, chips, resolución y plantilla, sin G | Inserta caras, chips y plantillas. Referencias a personaje, elementos y par personaje/chip |

Las transacciones propias de escritura confirman en éxito, revierten ante error y liberan la conexión. Con conexión recibida decide el llamador. ProfileGuard no abre ni cierra transacciones. El pool gestiona autocommit. La revalidación del middleware no mantiene la fila del usuario bloqueada. Las FK pueden introducir esperas sobre filas padre. No se instrumentaron bloqueos físicos.

### Entorno aislado y seguridad

El manifiesto privado existe y Git lo excluye mediante la regla del directorio local. Propietario local y tres entradas de control total para usuario actual, SYSTEM y Administradores. Directorio protegido contra herencia y archivo con las tres entradas heredadas. No se detectó proceso servidorPostman ni escucha TCP local o externa en 3001. No se probó reservar el puerto.

Se confirmó la identidad del esquema y de la cuenta local restringida con sufijo coincidente, comprobaciones FK activas, partial_revokes desactivado, USAGE global y solo SELECT, INSERT, UPDATE y DELETE en el esquema temporal. Se denegaron lecturas de plakoro.usuarios y mysql.user. Esas dos denegaciones tienen alcance concreto.

26 tablas, cuatro usuarios activos con tres desbloqueos y tres perfiles cada uno, 144 asociaciones coincidentes con 36 de plantilla, 36 Enekoro completos. Dos libres, uno en PREPARACION y otro EN_CURSO. Dos salas sin participantes y dos partidas con un jugador cada una. Sirve para los controles verificados. La prueba integral de dos jugadores requerirá datos aislados autorizados.

### Hallazgos, deuda y limitaciones

- Alta antes de exposición pública — SEC-18.8-01 confirmada por la identidad administrativa de la conexión principal. D19-13 permite desarrollo aislado.
- Alta para la integración futura — AUD-19.10-01 a 03. Faltan bloqueo común por usuario, garantías de sala y partida activa y snapshots. Los servicios actuales bloquean primero el perfil. La ausencia de una participación no aporta una fila común explícita.
- Media — AUD-19.10-04 a 07. Posible inversión del orden con servicios futuros, invalidación innecesaria si se considera cambio toda sustitución de ataques, contención por registro o inicialización masiva y datos sintéticos insuficientes para dos jugadores. Lecturas previas de catálogo, favoritos y motes podrían quedar obsoletas. Son hipótesis de concurrencia sin reproducción. Motes y favoritos conservan su tratamiento aprobado.
- Baja — AUD-19.10-08 y 09. Diferencias menores de DDL documentadas y seguimiento desactualizado, tratado en las formalizaciones posteriores. El orden determinista continúa como propuesta. D19-07 sigue abierta.

No se cambió código, esquema, datos, reglas, permisos ni credenciales. No se instalaron paquetes, ejecutaron migraciones, iniciaron servidores ni prepararon o retiraron entornos. Cualquier validación mutable posterior requiere autorización y aislamiento.

## 2. Primera formalización documental

- AGENTS.md incorpora la autonomía por tarea, límites, seguimiento, conservación, informe y control de versiones del propietario.
- docs/tasks/CURRENT_TASK.md y este TASK_REPORT.md sustituyen el seguimiento de 18.8. Antes de reemplazar el informe se copió íntegro a docs/tasks/history/018_8.md. SHA-256 de origen y copia — `B36DCBEFDC1C1A5C918E4CCC2D10C9F4E15A712B964C166AFD5E7111902552F7`.
- docs/PROJECT_STATUS.md registra el cierre de 18.8 y resultados de 19.10. docs/DECISIONS.md recoge D19-01 a 13. docs/ARCHITECTURE.md corrige la referencia desactualizada a D19-05. Se creó docs/PLAN_ETAPA_19.md al no existir un plan versionado, limitado a las decisiones conocidas.
- Se revisaron reglas, API y documentación de la base. Sus contratos y mecánicas permanecen vigentes. Se revisaron estado, diff, archivos nuevos, enlaces y huellas. Seis archivos modificados y dos nuevos, todos documentales. Ninguno eliminado ni preparado para commit. Sin commit, push ni cambio de rama.

El propietario publicó esta formalización en 4467480f83a7bbe4a69596b975fe8cbd1e4a2c86. No se repitieron las consultas de integridad al documentarla.

## 3. Primera revisión de ChatGPT en GitHub

ChatGPT verificó directamente en GitHub los siguientes hechos.

- El padre directo es la línea base 09f4228f0d5f6431d459a49a2a51ba28c0322232.
- main continúa sin protección.
- El commit publicado carece de firma verificada.
- Los ocho archivos afectados son exclusivamente documentales.
- El histórico recuperado de 18.8 coincide exactamente con el informe anterior.

En la corrección siguiente Git local confirmó el padre, los ocho archivos y la igualdad de los objetos de 18.8 (d4bd99a223ab8f6a330a7d53cc9c007f59fceb59). La protección y la firma se registran según la revisión de ChatGPT. No se cambió ninguna configuración de GitHub.

La auditoría técnica quedó aprobada. Faltaban el plan completo, la consolidación de observaciones, el archivo definitivo y la verificación adicional de integridad.

## 4. Segunda formalización y comprobaciones adicionales

La corrección comenzó en main limpia en 4467480. Se actualizó el flujo de publicación en AGENTS.md y se registraron las limitaciones de la fuente disponible en el plan, estado, tarea e informe. Los 14 históricos permanecieron intactos. Se volvió a ejecutar la auditoría de lectura por separado de la primera ejecución.

En plakoro, `SELECT VERSION()` devolvió literalmente `26.7.0`. Se repitió el procedimiento de huella de 18.8 descrito en el apartado 1 en una nueva instantánea consistente READ ONLY, con ROLLBACK final. Coincidieron los cuatro valores esperados.

- 26 tablas, 305 filas, 108 asociaciones en perfil_chip.
- SHA-256 agregado `df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd`.
- SHA-256 de perfil_chip `1d6e287bf66c0e779966ff73e2074039df39e44e0f99c207af871b9dae172eb1`.

Desde server, `node tests/manual/auditarPostman.js` terminó con código 0, B09, B10 y G01–G12 satisfactorias (14/14). Se verificaron exclusión Git, ACL, identidad y privilegios restringidos, cuatro usuarios activos, doce desbloqueos, doce perfiles, 144 asociaciones, 36 Enekoro completos, dos salas sin participantes y dos jugadores en dos partidas (PREPARACION y EN_CURSO). Windows registró cero escuchas TCP en 3001 y cero procesos Node de servidorPostman. No se arrancó ningún servidor. Los 717 resultados de 18.8 son históricos.

## 5. Segunda revisión de ChatGPT en GitHub

ChatGPT confirmó la publicación de a0679ddb38b516f1d15cb05711b04ece2281c282 y la sucesión directa de los tres commits. Los dos cambios publicados fueron exclusivamente documentales. La rama main seguía sin protección y los commits auditados carecían de firma verificada. Estas observaciones no bloquean el desarrollo aislado. Se aceptaron las evidencias de integridad. Se proporcionó la planificación completa y el detalle de supervisión para finalizar la documentación.

## 6. Cierre documental definitivo

El propietario autorizó exclusivamente la formalización. Inicio en main limpia, HEAD y origin/main en a0679ddb38b516f1d15cb05711b04ece2281c282. Ningún cambio ajeno. Sin nuevas consultas MySQL, controles de Postman ni pruebas de aplicación.

### Hallazgos técnicos oficiales de Codex

| ID | Hallazgo técnico |
|---|---|
| AUD-19.10-01 | Ausencia de coordinación común mediante filas de usuarios. |
| AUD-19.10-02 | Garantías incompletas de unicidad de salas y partidas activas. |
| AUD-19.10-03 | Ausencia de snapshots independientes. |
| AUD-19.10-04 | Posible inversión del orden de bloqueos. |
| AUD-19.10-05 | Riesgo de invalidación innecesaria ante configuraciones equivalentes de ataques. |
| AUD-19.10-06 | Bloqueos administrativos amplios y serialización potencial. |
| AUD-19.10-07 | Datos sintéticos insuficientes para pruebas multijugador integrales. |
| AUD-19.10-08 | Diferencias menores entre esquema versionado y efectivo. |
| AUD-19.10-09 | Documentación pendiente de formalización de etapa 19. |

Los riesgos de concurrencia son hipótesis estáticas. La formalización atiende AUD-19.10-09. Los demás conservan el alcance técnico descrito en la auditoría.

### Observaciones de ChatGPT

| ID | Observación | Evidencia y resolución documental | Estado |
|---|---|---|---|
| REV-19.10-01 | Consolidación de identificadores | Se resolvió la coincidencia parcial de códigos. La tabla AUD conserva los nueve identificadores de Codex. REV se reserva para ChatGPT. | Satisfecha |
| REV-19.10-02 | Versión efectiva de MySQL | SELECT VERSION() devolvió literalmente 26.7.0 en la segunda formalización. Se conservó el resultado sin repetir la consulta. | Satisfecha |
| REV-19.10-03 | Control de versiones | Se registraron la continuidad, la falta de protección y las firmas sin verificar como observaciones de GitHub independientes de los hallazgos funcionales. | Satisfecha |
| REV-19.10-04 | Persistencia del plan | Se mantuvo docs/PLAN_ETAPA_19.md como único plan en seguimiento Git. No se creó una ruta alternativa. | Satisfecha |
| REV-19.10-05 | Plan incompleto | La fuente autocontenida permitió sustituir el resumen parcial por los apartados A–K y 19.10–19.30 con numeración, decisiones y criterios completos. | Satisfecha |
| REV-19.10-06 | Informe histórico | Copia exclusiva en docs/tasks/history/019_10.md, comparada byte por byte y mediante SHA-256. Las dos huellas se entregan fuera del informe para conservar la igualdad. | Satisfecha |
| REV-19.10-07 | Supervisión incompleta | Se incorporaron los enunciados 01–04 antes ausentes y se cotejaron los ocho registros de esta tabla. | Satisfecha |
| REV-19.10-08 | Integridad final | La segunda formalización reprodujo las huellas y los controles de aislamiento. ChatGPT aceptó esas evidencias. Se distinguieron de las verificaciones documentales actuales. | Satisfecha |

### Documentos, alcance y controles locales

- docs/PLAN_ETAPA_19.md conserva el diagnóstico anterior y añade la planificación suministrada. Incluye reglas, arquitectura, estados, snapshots, las 15 subetapas con aceptación, escenarios, exclusiones, responsabilidades, decisiones, 15 criterios generales y control de avance. Registra 8 riesgos ARQ, 13 SEC, 5 deudas DT y garantías pendientes. Los criterios generales de etapa son futuros.
- docs/DECISIONS.md refleja el mismo texto aprobado, incluida la cautela provisional de D19-07. AGENTS.md ya contiene el flujo aprobado y se conservó sin cambios.
- docs/PROJECT_STATUS.md y docs/tasks/CURRENT_TASK.md reflejan la revisión pendiente y los criterios vigentes. docs/tasks/TASK_REPORT.md consolida las seis fases. docs/tasks/history/019_10.md conserva una copia idéntica.
- Se cotejaron numeración, contenido, enlaces, alcance del diff y ausencia de credenciales en los cambios. Los 14 históricos anteriores coinciden con HEAD. SHA-256 de 018_8.md B36DCBEFDC1C1A5C918E4CCC2D10C9F4E15A712B964C166AFD5E7111902552F7.
- Estado final local en main, mismo HEAD, cinco documentos modificados y uno nuevo, sin eliminaciones ni preparación para commit. Sin cambios de código, reglas, decisiones, SQL, datos, dependencias, permisos, configuración o servicios. Sin commit ni push.

### Aceptación documental

| ID | Criterio | Resultado | Evidencia |
|---|---|---|---|
| CD19-01 | Identificadores AUD y REV consolidados. | Satisfecho | 9 AUD y 8 REV diferenciados |
| CD19-02 | Versión efectiva de MySQL documentada. | Satisfecho | 26.7.0 confirmado en la corrección anterior |
| CD19-03 | Observaciones de control de versiones documentadas. | Satisfecho | Dos revisiones de GitHub registradas |
| CD19-04 | Plan maestro completo y versionado. | Satisfecho | Plan único en la ruta ya versionada, actualización local pendiente de publicación |
| CD19-05 | Trece decisiones formalizadas. | Satisfecho | 13 textos cotejados en ambos documentos |
| CD19-06 | Quince subetapas de ejecución con sus subpasos. | Satisfecho | 15 subetapas y 93 subpasos cotejados |
| CD19-07 | Veinte escenarios de concurrencia documentados. | Satisfecho | 20 escenarios numerados, sin ejecutarlos |
| CD19-08 | Informe histórico de 18.8 intacto. | Satisfecho | SHA-256 de 18.8 idéntico al esperado |
| CD19-09 | Informe histórico de 19.10 creado y verificado. | Satisfecho | Copia binaria y SHA-256 coincidentes |
| CD19-10 | PROJECT_STATUS.md actualizado. | Satisfecho | Estado de aprobación y revisión actualizado |
| CD19-11 | CURRENT_TASK.md actualizado. | Satisfecho | Tarea definitiva y restricciones vigentes |
| CD19-12 | Evidencias de integridad de plakoro conservadas. | Satisfecho | Huellas y límites del cálculo preservados |
| CD19-13 | Evidencias del entorno aislado conservadas. | Satisfecho | Dos ejecuciones de lectura diferenciadas |
| CD19-14 | Ausencia de modificaciones fuera del alcance autorizado. | Satisfecho | Diff limitado a documentación |
| CD19-15 | 19.11 permanece sin iniciar. | Satisfecho | Sin ejecución ni autorización de 19.11 |

El propietario conserva el control de publicación. La revisión final y la aprobación formal siguen pendientes. No iniciar 19.11 sin autorización independiente.

**19.10 — Cierre documental completado, pendiente de auditoría final de ChatGPT y aprobación del propietario.**
