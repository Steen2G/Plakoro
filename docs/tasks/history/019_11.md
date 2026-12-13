# Plakoro · 19.11 — Cierre documental del diseño funcional

12 de diciembre de 2026. Diseño de 19.11.1 a 19.11.6 aprobado. Documentación pendiente de auditoría final de ChatGPT y cierre formal del propietario. PEND-19.11-01 requiere ratificación. 19.12 e implementación sin iniciar.

## Alcance y situación inicial

El propietario autorizó exclusivamente documentar el diseño aprobado. En Steen2G/Plakoro, main limpia, HEAD, origin/main y main consultada directamente en GitHub coincidieron en 58de0e23fc4e6fe32c531142cd2a333db2f996a9. Sin diferencias ni cambios ajenos.

ChatGPT auditó ese commit y el propietario confirmó el cierre de 19.10 el 12 de diciembre de 2026. Antecedentes de 19.10 y 18.8: 15/15 criterios, 8/8 observaciones, nueve hallazgos AUD, 717 resultados históricos y dos ejecuciones separadas de 14/14 controles de lectura. MySQL histórico con 26 tablas, 305 filas y 108 asociaciones perfil_chip. SHA-256 agregado histórico df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd. No se revalidó la base en 19.11.

Se consultaron AGENTS.md, todos los documentos indicados abajo, TASK_REPORT anterior, los históricos de 18.8 y 19.10, el resto del historial y database/schema.sql. Antes de sustituir el informe se verificó su identidad con 019_10.md, SHA-256 915b4b0e5cd159373263b6ab996ee9b6801274ad2f2f82ef7390352dca2cb504.

## Cambios y decisiones

La corrección partió de diez archivos locales de 19.11, con nueve modificados y un histórico nuevo, y de 23 criterios satisfechos y uno parcial. El informe y su copia abierta tenían SHA-256 ba5f2502017338b71e70a100d33d07aee8cc7f0c178ab3e2ca3b20123607b3a8. Se preservó el trabajo local y se regeneró el histórico de esta tarea abierta con autorización expresa. Total frente a HEAD de diez documentos modificados y uno nuevo, sin eliminaciones.

- AGENTS.md formaliza la autonomía permanente sobre todos los componentes necesarios en tareas autorizadas, incluida la corrección y repetición de verificaciones. Mantiene los límites de seguridad, la preservación de históricos cerrados y el control de versiones del propietario.

- GAME_RULES.md desarrolla 19.11.1 a 19.11.6. Solo PRIVADA_1V1, máximo dos miembros y host único. La rendición conserva membresías. Al abandonar el invitado gana el host y conserva la sala. Si abandona el host gana el invitado de forma transitoria y se elimina la sala.
- DECISIONS.md consolida los identificadores DF19 y actualiza D19-07 a 10 sin alterar D19-05. El lobby protege personaje, ataques y Enekoro. Durante la partida se ven los cuatro ataques y los resultados de tiradas, nunca la configuración interna rival. Se conservan los perfiles y se reinicia la preparación de los miembros restantes.
- API.md exige autorización en el servidor. El historial propio requiere membresía vigente y participación. Se recupera al reingresar mientras exista la sala. No se definieron rutas activas nuevas.
- DATABASE.md distingue CERRADA y las FK actuales de ELIMINADA conceptual. La conservación anterior de registros no se aplica tras eliminar la sala. La eliminación funcional atómica incluye dependencias sin tocar perfiles ni exigir purga de respaldos.
- ARCHITECTURE.md registra ME-01 sala, ME-02 membresía, ME-03 preparación, ME-04 partida y ME-05 conectividad, reglas temporales y 20 invariantes. Pausa sin liberar ProfileGuard, snapshots independientes, notificaciones tras COMMIT y recuperación desde MySQL.
- PLAN_ETAPA_19.md conserva 93 subpasos y amplía 19.12–19.24 sin ejecutarlas. Se preservaron C19-01 a 20 y se incorporaron C19-21 a 36. Son escenarios futuros de concurrencia.
- PROJECT_STATUS.md y tasks/CURRENT_TASK.md registran aprobación anterior, alcance y estado. tasks/TASK_REPORT.md consolida la revisión. Se creó tasks/history/019_11.md como copia íntegra.

La invitación dura lo que la sala, sin regeneración manual ni historial permanente. Alfabeto `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` de 32 símbolos distintos. Doce selecciones independientes y uniformes aportan 12 × 5 = 60 bits. Es un requisito de generación criptográfica futura. Se precisaron alta e ingreso atómicos, recuperación idempotente, prohibición de expulsión unilateral, eliminación física de salas vacías y retorno al menú del invitado cuando el host sale del lobby.

## Límites y excepciones

Lobby 120 segundos, partida 60 acumulados por jugador y recuperación del servidor 60 sin consumo individual. Solo la última conexión perdida activa la desconexión. Reconectar antes del vencimiento permite continuar sin reponer el presupuesto. Decide el vencimiento efectivo. Al agotar el presupuesto pierde el desconectado y vence el rival conectado. DF19-52 cancela sin ganador y elimina la sala en agotamiento simultáneo. PEND-19.11-01 sigue sin ratificar cuando ambos están desconectados y los vencimientos difieren. No se adopta la recomendación de cancelación ni se decide el destino de la sala en ese supuesto.

60 de 72 decisiones con correspondencia individual verificable. DF19-19 a DF19-28 y DF19-30 a DF19-31 conservan sus reglas agrupadas en 19.11.3 sin asignaciones individuales inferidas. Se cotejaron las doce atribuciones de DF19-07 a DF19-18 y la confirmación de DF19-29 con la consigna correctiva. Son equivalencias semánticas. Los antecedentes, adjuntos y el historial consultado no aportaron la correspondencia restante. Se solicita a ChatGPT y al propietario su revisión sin introducir reglas nuevas.

Persisten los riesgos ARQ, SEC y DT del plan, especialmente coordinación transaccional, privacidad, eliminación y recuperación temporal. SEC-18.8-01 debe resolverse antes de exposición pública.

## Verificación documental

| ID | Criterio | Estado | Evidencia |
|---|---|---|---|
| CD19.11-01 | Línea base y estado inicial registrados. | SATISFECHO | main y tres referencias coincidentes |
| CD19.11-02 | Cierre formal de 19.10 registrado. | SATISFECHO | Confirmación del propietario en PROJECT_STATUS |
| CD19.11-03 | Seis subpasos funcionales documentados. | SATISFECHO | 19.11.1 a 19.11.6 en reglas y arquitectura |
| CD19.11-04 | Decisiones funcionales consolidadas con trazabilidad verificable. | PARCIAL | 60 decisiones identificadas. Faltan DF19-19 a DF19-28 y DF19-30 a DF19-31 |
| CD19.11-05 | D19-07 resuelta correctamente. | SATISFECHO | Alternativa B en DECISIONS y plan |
| CD19.11-06 | D19-08 actualizada correctamente. | SATISFECHO | Pausa, pérdida y excepción en D19-08 |
| CD19.11-07 | D19-09 actualizada correctamente. | SATISFECHO | Membresía y participación en D19-09 |
| CD19.11-08 | Eliminación definitiva de salas documentada. | SATISFECHO | GAME_RULES 19.11.2 y DATABASE |
| CD19.11-09 | Privacidad de personajes, ataques y Enekoro documentada. | SATISFECHO | GAME_RULES 19.11.3 y API |
| CD19.11-10 | Rendición y abandono diferenciados. | SATISFECHO | DF19-32 a 43 |
| CD19.11-11 | Derrota por desconexión y victoria del rival conectado documentadas. | SATISFECHO | DF19-51 y reglas de expiración |
| CD19.11-12 | Parámetros definitivos 120/60/60 registrados. | SATISFECHO | Tabla de plazos en GAME_RULES |
| CD19.11-13 | Excepción PEND-19.11-01 identificada. | SATISFECHO | Vencimientos diferentes sin resolver |
| CD19.11-14 | Cinco máquinas de estados documentadas. | SATISFECHO | ME-01 a ME-05 en ARCHITECTURE |
| CD19.11-15 | Veinte invariantes globales documentados. | SATISFECHO | INV-19-01 a 20 en ARCHITECTURE |
| CD19.11-16 | Treinta y seis escenarios de concurrencia documentados. | SATISFECHO | C19-01 a 36 en 19.25 |
| CD19.11-17 | Plan maestro actualizado sin renumeración. | SATISFECHO | 93 subpasos originales cotejados |
| CD19.11-18 | Documentación existente y futura claramente diferenciadas. | SATISFECHO | Secciones futuras en API, DATABASE y ARCHITECTURE |
| CD19.11-19 | Informes históricos anteriores conservados. | SATISFECHO | 15 históricos cotejados por SHA-256 |
| CD19.11-20 | Informe histórico de 19.11 generado. | SATISFECHO | Copia binaria comprobada |
| CD19.11-21 | Ausencia de modificaciones funcionales. | SATISFECHO | Diff solo Markdown |
| CD19.11-22 | Ausencia de migraciones y escrituras MySQL. | SATISFECHO | Sin SQL ni conexiones MySQL |
| CD19.11-23 | 19.12 permanece sin iniciar. | SATISFECHO | Plan y tarea sin inicio técnico |
| CD19.11-24 | Informe final y notas de GitHub Desktop disponibles. | SATISFECHO | Informe y propuesta al final |

Revisión local de diff, referencias, identificadores, conservación de históricos contra HEAD y comparación binaria y SHA-256 del nuevo histórico. Huellas definitivas entregadas por separado. Rama y HEAD sin cambios. Sin código funcional, migraciones, dependencias, configuración, credenciales ni archivos privados modificados. No hubo consultas ni escrituras MySQL, servidores, pruebas funcionales, operaciones sobre el entorno aislado, commit o push.

## Propuesta para GitHub Desktop

**Summary** — Consolidar el diseño de 19.11 y formalizar la autonomía de Codex

**Description** — Precisar membresía, invitaciones y eliminación de salas. Actualizar la trazabilidad de 60 decisiones individuales y conservar 12 en bloque. Documentar cinco máquinas de estados, veinte invariantes y 36 escenarios previstos. Regenerar el informe de la tarea abierta y mantener PEND-19.11-01 sin ratificar. Sin implementación ni inicio de 19.12.

## Veredicto de Codex

23 criterios satisfechos y uno parcial por trazabilidad. Entrega documental para revisión de ChatGPT y posterior aprobación del propietario. Sin cierre formal unilateral. La siguiente subetapa exige autorización independiente.
