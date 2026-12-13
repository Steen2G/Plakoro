# 19.12 · Implementación y validación de MySQL

## Dictamen

Se completaron 19.12.1 a 19.12.6 en desarrollo. El propietario cerró 19.11 y autorizó tanto los PS oficiales como la migración de plakoro después de validar los entornos aislados y la restauración. Inicio limpio en main, HEAD y remoto 5d56f8dff07ff1e6549627b878121187fa327d72. Resultado local pendiente de revisión, publicación por el propietario, auditoría y cierre. 19.13 requiere autorización independiente.

## Cambios y criterios comprobados

1. database/schema.sql instala 29 tablas InnoDB y dos triggers sin GTID global. Se verificaron CHECK, UNIQUE, FK, límite de plazas, propiedad del perfil, preparación, invitación e inmutabilidad del host. La eliminación explícita de reservas seguida de cascadas elimina dependencias, incluidos estados y efectos con aplicador. Fallo inducido con restauración transaccional completa.
2. server/utils/SnapshotV1.js valida contrato, relaciones y cardinalidades. MySQL restringe versión, origen y forma básica y protege la captura contra cambios. Venusaur, Charizard y Blastoise quedaron en 120 por ADD COLUMN con DEFAULT 120. En aislamiento se admitieron base 160 y máximo efectivo 200. Los PS actuales se limitan al intervalo entre cero y el máximo efectivo. Catálogo, perfil y captura quedan independientes del estado mutable.
3. Membresía única, sala activa virtual única y reserva por usuario con FK compuestas. Se rechazaron duplicados y referencias cruzadas. Dos conexiones independientes comprobaron contención con error esperado 1205. Las simulaciones liberaron reservas. La coordinación futura debe exigir host presente, transiciones compatibles y reservas completas bloqueando usuarios en orden ascendente.
4. Numeración desde 1 por sala bajo bloqueo, rollback sin salto, cancelación confirmada y siguiente número 2 tras reconectar, cambio de invitado y secuencias independientes. server/utils/CursorPartida.js limita páginas y desempata eventos por ID. El llamador debe autorizar eventos.
5. database/migrations/019_12_salas.sql y 019_12_checksums.json con server/scripts/migrar1912.js controlan identidad, permisos, exclusión, puntos de control, estados UTC y diagnóstico. Instalación, actualización, recuperación y principal coinciden estructuralmente. server/utils/TiempoPartida.js simula reloj, vencimiento estricto, desconexión doble, pausas, versiones obsoletas y reinicios sin renovar recuperación. Persistencia real de tiempos y heartbeat. Sin integración de sockets ni reinicio real del servicio.
6. Pruebas de instalación, actualización, interrupción y carga en esquemas separados. Se mantuvieron los entornos anteriores. Los scripts manuales prepararEntornoPostman y retirarEntornoPostman admiten la huella nueva y el manifiesto histórico de 26 tablas. Diagnóstico de retirada en seco correcto. Sin retirar ese entorno.

AGENTS.md prioriza implementación y pruebas autónomas. Se actualizaron CURRENT_TASK, TASK_REPORT, PROJECT_STATUS, PLAN_ETAPA_19, DATABASE, ARCHITECTURE, GAME_RULES y DECISIONS. Sin archivos eliminados. Informe 019_11 idéntico al informe sustituido, SHA-256 3de35e723e79f6e1f1e5813043f15696aaa1f5386ce3c11225e6d8217011a026. Copia íntegra de este informe en 019_12.md.

## Evidencia de la instancia principal

MySQL 26.7.0. SHA-256 de identidad ca0396ffea7b0ae63ffc40fd2d650af8d37199ab511550708e3c4724198e69fb. Antes de migrar se comprobó ausencia de actividad incompatible y de eventos programados en la base. Se repitió el control de sesiones durante la ejecución. El bloqueo nombrado solo excluye ejecutores cooperativos.

Respaldo completo con mysqldump mediante SSL, transacción consistente, triggers, rutinas, eventos, hex-blob, sin GTID global ni tablespaces. Archivo privado bajo %LOCALAPPDATA%/Plakoro-1912-*/plakoro.sql, 49055 bytes, acceso limitado al propietario, SYSTEM y administradores. Se restauró antes de aplicar DDL en un esquema aislado vacío. Coincidieron las 26 tablas, datos y contadores AUTO_INCREMENT. Se retiró únicamente ese clon de recuperación.

| SHA-256 | Valor |
| --- | --- |
| Respaldo verificado | 4f3c099faf999224a6180d9135bb4e9f5c55ddc8d54a1a1c6af48374eb32c69c |
| SQL de migración LF | 80ff32e023ddba3225d209d84705518e7f693f7c0285483e1627bb636300bbc1 |
| Estructura previa | 3d2e8d267ab48a64362575001b346213f1447ef8fcdcb5296ac15df3d57c39df |
| Estructura final normalizada | b0f11d931ce39b9aa0c4c3983a1cda999ae39f2238c1b16dcbd736e20a04ca83 |
| Datos originales antes y después | df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd |
| perfil_chip | 1d6e287bf66c0e779966ff73e2074039df39e44e0f99c207af871b9dae172eb1 |
| Datos completos al cierre, incluidas fechas del registro | 6c68497e48df8be8a18a57578d105ae53aa67f302dfa945cfccdf9a177767dfe |

Lectura consistente con mysql2, filas serializadas en JSON y ordenadas, SHA-256 del arreglo por tabla y agregado del objeto de conteos y huellas por nombre ordenado. La proyección excluye solo las tres tablas nuevas y ps_maximos_base. Se conservaron las 305 filas de las 26 tablas y las 108 asociaciones perfil_chip. Final de 321 filas con 16 pasos APLICADA. Se verificaron 54 FK mediante antiuniones, cero huérfanos. Sin fixtures en principal.

### Incidencias resueltas

En aislamiento se sustituyó la columna generada almacenada incompatible con cascada por una virtual indexada. En principal el ejecutor se detuvo tras los pasos 4, 9 y 10 por diferencias entre índices FK implícitos y explícitos del esquema de ensayo. Se contrastó DDL y conservación de datos. Se normalizaron la redundancia de fk_participante_usuario cubierta por uq_miembro, nombres equivalentes de índices de origen de estados y efectos y orden de índices. Se reanudó desde puntos comprobados sin cambiar el SQL ni su checksum. Se sincronizó schema.sql y repitió la comparación. No se presupuso rollback de DDL.

## Reproducción y pruebas actuales

Desde server ejecutar node --test --test-reporter=spec tests/*.test.js. Para los cuatro destinos usar node tests/integration/preparar1912.js --mysql-aislado y las suites estructura1912.js y carga1912.js con el mismo indicador en ese directorio. base1912.sql reproduce la estructura previa vacía y snapshotSintetico.js aporta capturas de prueba. Persistencia1912.test.js cubre utilidades. Conservar destinos para inspección y usar sufijos libres en repeticiones.

- plakoro_test_1912_fresh y variante _a52b956f instalaron la estructura objetivo.
- plakoro_test_1912_upgrade conserva un ensayo inicial parcial sin datos personales. Las variantes _eaed74e9 y _4f6c4be8 completaron la actualización.
- plakoro_test_1912_failure y variante _be549a3b comprobaron interrupción tras seis pasos, reanudación y rechazo de checksum modificado y duplicación.
- plakoro_test_1912_load midió diez partidas terminadas por sala y un evento por partida. El host sintético repetido sirve para medir consultas, sin simular usuarios concurrentes reales.

Mediciones puntuales con EXPLAIN ANALYZE y performance_schema. Orden de consultas historial, eventos e invitación. Índices en bytes de salas, partidas y eventos respectivamente.

| Salas / partidas | ms | Filas examinadas | Esperas LOCK_TIME µs | Bytes de índices |
| --- | --- | --- | --- | --- |
| 10 / 100 | 1.27 / 0.79 / 1.42 | 10 / 1 / 1 | 2 / 3 / 2 | 49152 / 81920 / 49152 |
| 100 / 1000 | 0.49 / 0.64 / 0.64 | 10 / 1 / 1 | 1 / 2 / 3 | 49152 / 114688 / 98304 |
| 1000 / 10000 | 1.24 / 0.73 / 0.51 | 10 / 1 / 1 | 6 / 3 / 3 | 81920 / 770048 / 655360 |

Rango inverso cubierto por uq_partida_numero, consulta cubierta por idx_evento_partida_fecha y búsqueda constante por invitación. Sin extrapolar a carga HTTP.

### Regresión

- Locales aprobadas 548 (21 nuevas), seguridadPostman 46 y auditarPostman 14. Se corrigió un resultado indefinido en PE19 para devolver booleano.
- MySQL aislado con --mysql-aislado, todas aprobadas. integralDados 36, bloqueoPerfiles 30, bloqueoPerfilesHTTP 15, dadosHTTP 40, registro 29, inicializarDadosPerfiles 28 y autenticacion 29. Se adaptaron fixtures de dados y bloqueo a plazas y tiempos obligatorios tras fallos I04 y H04. HTTP local transitorio, puerto 3001 sin escucha al finalizar.
- Principal por lectura tras migrar. auditoriaDados.mysql.js --solo-lectura superó V01 a V42 con comparación DDL sin diferencias y cambio previsto del catálogo en H.1. inicializarDadosPerfiles --dry-run --database=plakoro terminó en LECTURA_FINALIZADA. migrar1912.js --verificar-plakoro confirmó integridad.

Se mantienen VS19, VE19, PE19, IN19, PI19, PM19 y VA19 como familias de validación. C19-01 a C19-36 siguen en el plan para integración. No se atribuye cobertura integral de esos escenarios ni se suman los 717 resultados históricos. Sin ejecución de la colección completa por CLI Postman. Las BD19-01 a BD19-105 están aprobadas sin texto individual disponible para asignar correspondencias. SEC-18.8-01 impide exposición pública. No se cambiaron privilegios, credenciales ni mecánicas. Sin pasivas, evolución, rutas nuevas, commit ni push.

## Propuesta para GitHub Desktop

**Summary**

19.12 · Migrar y validar la persistencia de salas y partidas 1v1

**Description**

Incorporar instalación y migración verificable de 29 tablas, reservas exclusivas, snapshots V1, PS base configurables y recuperación temporal. Validar restricciones, numeración, cascadas, interrupciones, carga y regresiones. Registrar la restauración previa y la conservación de datos en plakoro. Mantener la coordinación de 19.13 pendiente de autorización.
