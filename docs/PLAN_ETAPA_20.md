# Etapa 20 · Motor de combate

El 14 de diciembre de 2026 el propietario aprobó el cierre formal de la etapa 20 — Motor de combate. El dictamen de auditoría externa fue **FAVORABLE**. Commit técnico aprobado `6e930e3bf37e5105233fe6d857637cc21f6b951e`. Las 24 subetapas están finalizadas. Las intervenciones 020_01, 020_02 y 020_03 están aprobadas. [Reglas](GAME_RULES.md), [decisiones](DECISIONS.md), [ataques](MATRIZ_ATAQUES_20.md) e [informe de cierre](tasks/history/020_04.md).

| Subetapa | Estado | Evidencia o límite |
|---|---|---|
| 20.1 Contexto | Finalizada | Seguimiento, consigna y aclaraciones |
| 20.2 Repositorio | Finalizada | main y HEAD aprobados, árbol inicial limpio |
| 20.3 Línea base | Finalizada | SHA-256 del informe, huellas y FK |
| 20.4 Plan | Finalizada | Este registro |
| 20.5 Arquitectura | Finalizada | Combat, CombatStore y dominio separado |
| 20.6 Fases | Finalizada | Turno persistido, acción única, rechazo de obsoletas |
| 20.7 Primer turno | Finalizada | Jugador inicial y 45 s en la transacción de inicio |
| 20.8 Ataques | Finalizada | Posición, actor, fase y límite de Descanso |
| 20.9 Enekoro | Finalizada | 1 y 2 en apertura, tres después, caras privadas |
| 20.10 Energía | Finalizada | Específicos, flexible, propia, dobles y descarte |
| 20.11 Pokédado | Finalizada | Seis caras y activación según orientación |
| 20.12 Daño | Finalizada | PS, curación, retroceso y corte letal |
| 20.13 Debilidades | Finalizada | +20 directo, exclusión de daño indirecto |
| 20.14 Estados | Finalizada | D20-11, siete estados y tres categorías. Exclusividad, rechazo y expiración propia |
| 20.15 Temporales | Finalizada | Drenadoras y Aqua Aro simultáneos. Orden, renovación y persistencia de contadores |
| 20.16 Especiales | Finalizada | 17 pruebas nominales y concordancia de catálogo QA |
| 20.17 Transición | Finalizada | Alternancia, omisión y cierre automático |
| 20.18 Reloj | Finalizada | Límite, pausa, recuperación y carrera en QA |
| 20.19 Derrota y victoria | Finalizada | PS cero, historial y revancha en dos navegadores |
| 20.20 Persistencia | Finalizada | Origen, contadores, declaración y resultado tras reinicio. Expiración posterior |
| 20.21 API y Socket.IO | Finalizada | JWT, intenciones estrictas, vistas y eventos |
| 20.22 Interfaz provisional | Finalizada | Tres categorías simultáneas en dos sesiones Chrome de QA, victoria y revancha |
| 20.23 Pruebas y seguridad | Finalizada | Suites locales, MySQL aislado y auditoría de dependencias |
| 20.24 Auditoría y cierre | Completada | Dictamen externo favorable y aprobación formal del propietario. AUD-20-01 y AUD-20-02 resueltos |

## Deuda técnica

Estas limitaciones se conservan para seguimiento. Ninguna impide el cierre aprobado. No se identificaron bloqueos esenciales en el alcance auditado.

| ID | Limitación |
|---|---|
| DT20-01 | La interfaz gráfica es provisional. |
| DT20-02 | El catálogo actual no incluye ataques que originen parálisis, envenenamiento o confusión. |
| DT20-03 | No se han realizado pruebas de carga a gran escala. |
| DT20-04 | La presencia depende de una autoridad local por esquema. |
| DT20-05 | Una caída abrupta deja incertidumbre temporal desde la última marca persistida. |
| DT20-06 | Ampliar los códigos persistentes de estados requerirá revisar el enum y las restricciones de MySQL. |
| DT20-07 | Las colecciones manuales de Postman no se ejecutaron íntegramente. |

La etapa 21 no se ha iniciado y queda pendiente de autorización expresa del propietario.
