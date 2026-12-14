# 020_02 · Motor de combate · 14 de diciembre de 2026

## Dictamen y alcance

Preparada técnicamente para revisión externa. No se declara cerrada la etapa 20. El propietario auditó 020_01 dentro de su alcance parcial. Se verificaron rama main, HEAD 8b96707bc2fda681d77fd36741a4b69b7d8cb68c y árbol limpio antes de intervenir. Se autorizó completar el combate, comprobarlo en aislamiento y aplicar los cambios mínimos necesarios en principal tras respaldo restaurable. Sin inicio de 21, publicación, cambio de rama ni modificación de reglas ajenas.

[Estado de las 24 subetapas](../PLAN_ETAPA_20.md) · [Decisiones D20](../DECISIONS.md) · [Matriz por ataque](../MATRIZ_ATAQUES_20.md) · [Contratos](../API.md) · [Persistencia y recuperación](../DATABASE.md).

## Implementación y auditoría de 020_01

El turno inicial anterior solo registraba eventos. Los plazos, tiradas y efectos estaban desconectados de la API. Se usa ahora partida_turno como referencia canónica, sin reconstruir datos de partidas antiguas. Cada partida abre el primer turno con el inicial del servidor. Se consultan actor, versión, fase, membresía, estado, conexiones, posición y plazo bajo la coordinación de sala. Declarar no reinicia el reloj. Tirar confirma resultados, PS, estados, cierre y turno siguiente o victoria en una sola transacción. Las repeticiones no producen efectos y la recepción de un conflicto requiere releer la vista. No se ofrece un comando de daño independiente.

La captura V1 contiene los datos del ataque y Enekoro. El motor valida la configuración funcional contra los JSON versionados y deniega acciones no reconocidas. El contraste directo dio 17 de 17 ataques activos compatibles tanto en QA como en principal. Los números de la matriz son de QA. No se usan identificadores concretos de chips. La numeración técnica equiprobable del Pokédado sigue el orden del conjunto de orientaciones de seedAtaques. No hay tiradas extra ni modificadores de dados definidos en este catálogo. El único control del azar es la sustitución local de crypto.randomInt en pruebas.

Se incorporaron D20-01 a 10 con sus apartados y las aclaraciones del propietario. La energía específica precede a NORMAL. El sobrante se descarta y Hierba Lazo consulta el total obtenido. La confusión solo se evalúa con energía suficiente. Se añade debilidad una vez al daño directo. Giro Fuego aplica quemado. Se resuelve el golpe al rival antes del retroceso. La primera reducción a cero detiene todo. Descanso consume un uso al ejecutarse y lanza moneda al cierre del uso. Parálisis y quemado afectan una vez y expiran al inicio propio posterior. El cierre procesa estado principal, Drenadoras y Aqua Aro en ese orden. Drenadoras quita 10 y cura 10 al origen durante tres cierres del afectado sin renovar. Aqua Aro cura 20 durante tres cierres propios desde el uso y reinicia la duración al reaplicar.

El servidor mantiene un límite UTC de 45 s. Cada vencimiento omite el turno y ejecuta su cierre sin derrota automática. Presence coordina el saldo de pausa, recuperación y barridos con version_temporal. Una caída abrupta conserva la incertidumbre entre el último instante acreditado y la caída. No se concede un turno completo nuevo. La última tirada se proyecta desde el evento confirmado. Las filas de tirada conservan los símbolos públicos sin chip ni cara privada. El cliente muestra barras, jugadores, costes, restricciones, botones permitidos, plazo, saldo, tirada, monedas, efectos, registro, resultado y revancha. El reloj visual usa la hora local solo para presentar el límite.

## Inventario de cambios

- Nuevos en server, services/AttackRules.js para el catálogo y orden de efectos, services/CombatStore.js para persistencia, scripts/permisos20.js para validación, restauración y concesiones, tests/Rules20.test.js para cobertura nominal y reglas.
- Modificados en server/services, BattleService, RoomService, Combat, Energy, Turn, StatusService, Live y Presence. Se reutilizan SnapshotV1, Coordinar, ProfileGuard (ubicado en utils), DamageService y contratos de perfiles. Resolution conserva las pruebas internas de la intervención anterior. El camino jugable utiliza AttackRules y CombatStore.
- Transporte y cliente en server/routes/salas.js, utils/CursorPartida.js y public/app.js. Aprovisionamiento y lectura en scripts/entorno19.js y verificar19.js.
- Pruebas en tests/Combat20.test.js e integration/browser19.js, cascadas19.js, combat20.js, integralDados.mysql.js, registro.mysql.js y security19.js. Las suites compartidas mantienen su nombre. No se eliminaron casos para obtener resultados favorables.
- Documentación en AGENTS.md, docs/GAME_RULES.md, ARCHITECTURE.md, DATABASE.md, API.md, PROJECT_STATUS.md, DECISIONS.md, PLAN_ETAPA_20.md, tasks/CURRENT_TASK.md y este informe. Nuevos docs/MATRIZ_ATAQUES_20.md y tasks/history/020_02.md. Sin eliminar archivos ni cambiar dependencias.

## MySQL y seguridad operativa

MySQL 26.7.0, modo estricto, FK y autocommit habilitados. Las 29 tablas y 54 relaciones existentes permiten el alcance. Sin migración DDL de aplicación, sin DML ni pruebas mutables en plakoro. Se verificó que no había partidas activas. Se ensayaron los permisos en QA. El proceso de principal obtuvo la exclusión del servidor y reconstruyó la copia en un esquema temporal independiente. Cada restauración se comparó con la fuente y se retiró únicamente el esquema temporal generado. En la carpeta privada local Plakoro19 se conservan los respaldos y las concesiones previas fuera del repositorio.

| Comprobación | SHA-256 |
|---|---|
| pre20_1797270687629.sql, ensayo restaurado | 692bcd308e5432b5d9dbf7b90f555ece317ca0985f8106d7191829baeaadcb4a |
| pre20_1797271587442.sql, restaurado antes de aplicar | 7e6933550c81f3e6505f32ba157bffb27e2f8690c1fa687ec2fd842c163fdf91 |
| Datos, 322 filas antes, restauración y después | 494d8ac671ca2bf8abc794c098ee188ccd1c2ba2c31e04512093857d4ca718e4 |
| Estructura normalizada, incluida restauración | b0f11d931ce39b9aa0c4c3983a1cda999ae39f2238c1b16dcbd736e20a04ca83 |

Desde server se ejecutó node scripts/permisos20.js con prepare, qa y finalmente apply después de las pruebas. El único cambio persistente de principal fue GRANT en las tablas del motor. Se añadieron UPDATE del saldo y PS, lectura, inserción y actualización limitada de turnos, ataques y estados, INSERT de tiradas y DELETE de turnos para el cierre seguro. Sin UPDATE de capturas ni privilegios globales nuevos. node scripts/verificar19.js confirmó instancia, servicio local, roles inactivos, 29 entradas de permisos y 108 asociaciones perfil_chip. La recuperación de permisos se basa en el registro privado anterior, sin confiar en rollback de GRANT. Véase DATABASE.md. No repetir apply para jugar.

## Pruebas actuales y reproducción

Desde server con Node 24, dependencias del bloqueo, MySQL local y entorno privado de QA de 19. Ejecutar las suites que usan la misma QA de manera secuencial. Chrome local requerido para browser19. El soporte administrativo solo interviene en verificaciones aisladas y aprovisionamiento. No registrar variables privadas en consola.

| Ejecución | Resultado final |
|---|---|
| npm test | 588 aprobadas, 0 fallidas, 0 omitidas. Incluye 22 de Rules20, con los 17 ataques por nombre |
| npm run test:19 | Código 0. qa19, matrix19, cascadas19, presencia19, security19, browser19 e integridad19. C19-01 a 36 y regresiones AUD-19 |
| npm run test:20 | Código 0. combat20, security19, browser19 e integridad19. Repetida con carreras y fallo adicional |
| Registro de 18 en MySQL aislado | 29 casos, código 0 |
| Dados integrales de 18 en MySQL aislado | 36 casos, código 0 |
| Auditoría de dados de 18 en solo lectura | 42 casos, código 0 |
| npm audit --audit-level=high | 0 vulnerabilidades informadas |
| Comprobaciones locales | node --check de JS cambiado y nuevo, Prettier de módulos y pruebas principales, git diff --check sin errores |

Para las suites de 18 configurar DOTENV_CONFIG_PATH al archivo administrativo privado de Plakoro19 solo en el proceso de pruebas. Usar node -r dotenv/config tests/integration/registro.mysql.js --mysql-aislado y el mismo comando para integralDados.mysql.js. Para auditoriaDados.mysql.js usar --solo-lectura. Los dos primeros crean y retiran esquemas propios. No se suman scripts compartidos como casos únicos. No se ejecutaron todas las colecciones manuales Postman ni pruebas de carga histórica.

- El inicio fallido y la interrupción después de insertar una declaración o resolver una tirada revierten cambios. Ocho declaraciones y seis tiradas concurrentes confirmaron una de cada clase. Se perdió conectividad después de escribir dados y antes del commit sin resultado parcial. Se contrastaron capturas antes y después. La carrera al límite rechazó el comando y avanzó una vez. La carrera de tirada y rendición dejó un solo evento de cierre. Se verificó el saldo de 31000 ms al pausar y un desplazamiento de 2100 ms al reanudar. El turno vencido y la desconexión coincidente no consumieron tiempo del siguiente.
- JWT ausente, inválido o expirado, suspensión, tercero, perfil ajeno, posición inexistente, inyección, versión, fase, turno, campos extra, manipulación de resultados y suscripción Socket.IO no autorizada fueron rechazados. El usuario de QA no pudo escribir snapshots ni leer usuarios de la principal. SALAS INTERNO y EMISION_FALLIDA son fallos inducidos. Ambos clientes recuperaron la misma tirada sin configuración rival.
- Chrome con dos sesiones independientes verificó registro, acceso, selección, preparación, inicio, declaración, desconexión, vuelta, reinicio con declaración, tirada y segundo reinicio con resultado idéntico. Se comprobó rendición, historial, alternancia con Giro Fuego, quemado visible, PS cero, victoria, revancha y cierre. El motor de estados sin ataque emisor actual se probó en dominio, no mediante controles ficticios. No se afirma que los 17 ataques se jugaran en navegador.
- En QA se verificaron 54 FK sin huérfanos y cero filas en salas, sala_participante, partidas, partida_jugador, partida_jugador_activo, partida_turno, partida_ataque, partida_estado, partida_evento, partida_tirada_dado y partida_efecto_temporal. El entorno reutilizable de 19 conserva sus cuentas y perfiles de prueba. No se purgaron datos compartidos.

## Hallazgos y correcciones

- Alto, corregido. Con varias transiciones MySQL dejó dos turnos al eliminar una partida. La verificación del servicio abortó y revirtió. Se reprodujo en QA. Ahora se retiran ataques y después turnos por clave antes del padre. Se ajustó el permiso mínimo y el ensayo de cascadas para añadir turnos tras el inicial real. Las comparaciones directas antiguas permanecen solo en pruebas reversibles. El servicio dejó cero dependencias y la inyección de fallo restauró el conjunto.
- Medio, corregido. Chrome intentó tirar con una vista de antes del reinicio y recibió 409. La prueba espera la nueva versión operativa en ambos clientes. El control del servidor se mantuvo. Se cerraron los escenarios de prueba interrumpidos mediante el servicio.
- Medio, corregido. Las pruebas históricas no delegaban query para el aislamiento READ COMMITTED y omitían las tablas de membresía y reserva. Se actualizaron los instrumentos y esquemas de ensayo sin relajar las comprobaciones. Los tres scripts terminaron correctamente.
- Bajo, corregido. Una comprobación temporal comparaba con un límite anterior a otra pausa. Se contrastó el valor justo antes de declarar y se mantuvo la prueba independiente de saldo.
- Límites operativos. Una autoridad local por esquema, reloj visual dependiente de la hora del equipo, recuperación limitada por el último instante persistido y consultas de historial crecientes con la partida. Sin evaluación de rendimiento a escala. No se identificaron vulnerabilidades críticas o altas abiertas en el alcance revisado.

## Prueba manual

1. Desde server iniciar npm start con la cuenta de aplicación. Abrir http://127.0.0.1:3000 en dos sesiones independientes, registrar o autenticar dos usuarios en el entorno de prueba y crear una sala privada. Ingresar desde la otra sesión con el código.
2. Elegir personaje en ambas sesiones, guardar cuatro ataques compatibles y tres Enekoro, preparar e iniciar como host. Para observar quemado utilizar Charizard con Giro Fuego.
3. Comprobar jugador inicial, dos Enekoro, Pokédado y reloj. Declarar en el cliente activo y pulsar Lanzar dados. Verificar el mismo resultado en ambos, el turno siguiente con tres Enekoro y la privacidad del rival.
4. Dejar vencer un turno y comprobar alternancia. Desconectar un cliente y volver dentro de su presupuesto. Revisar saldo, PS y registro. Continuar hasta cero PS. Consultar Historial, preparar de nuevo e iniciar otra partida. Salir y cerrar mediante los controles de sala.

## Trazabilidad

Antes de sustituir el informe anterior se verificó igualdad SHA-256 con history/020_01.md, 53D60E59A14149A0C81998260FFF975B8E5CC486CBD5092151AA14CCA3C6A5F1. Se conserva esta entrega íntegra en history/020_02.md con comprobación SHA-256. Históricos anteriores sin cambios. Revisión del diff respecto a 8b96707 y de los archivos nuevos. Árbol local en main con la intervención sin registrar. El propietario realiza commit y publicación mediante GitHub Desktop. Próxima actividad, auditoría externa y decisión de cierre.

**Summary**

Completar el motor de combate por turnos y verificar partidas hasta la victoria

**Description**

Integrar los 17 ataques, dados y energía del servidor, reloj pausado, estados, efectos y cierre transaccional. Persistir turnos y sincronizar la interfaz privada. Corregir la eliminación de dependencias, comprobar respaldos y aplicar permisos mínimos sin migración de datos. Ampliar regresiones MySQL, HTTP, Socket.IO y Chrome y actualizar el seguimiento de etapa 20.
