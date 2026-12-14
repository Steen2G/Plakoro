# Etapa 20 · Motor de combate

Corte 020_02 del 14 de diciembre de 2026. El propietario aprobó el cierre de 19 en df43b03 y auditó [020_01](tasks/history/020_01.md) en 8b96707. La autorización incluye el motor, QA y ajustes necesarios de principal bajo respaldo. [Reglas](GAME_RULES.md), [decisiones](DECISIONS.md), [ataques](MATRIZ_ATAQUES_20.md) e [informe](tasks/TASK_REPORT.md).

| Subetapa | Estado | Evidencia o límite |
|---|---|---|
| 20.1 Contexto | Verificada | Seguimiento, consigna y aclaraciones |
| 20.2 Repositorio | Verificada | main y HEAD aprobados, árbol inicial limpio |
| 20.3 Línea base | Verificada | SHA-256 del informe, huellas y FK |
| 20.4 Plan | Implementada | Este registro |
| 20.5 Arquitectura | Implementada | Combat, CombatStore y dominio separado |
| 20.6 Fases | Verificada | Turno persistido, acción única, rechazo de obsoletas |
| 20.7 Primer turno | Verificada | Jugador inicial y 45 s en la transacción de inicio |
| 20.8 Ataques | Verificada | Posición, actor, fase y límite de Descanso |
| 20.9 Enekoro | Verificada | 1 y 2 en apertura, tres después, caras privadas |
| 20.10 Energía | Verificada | Específicos, flexible, propia, dobles y descarte |
| 20.11 Pokédado | Verificada | Seis caras y activación según orientación |
| 20.12 Daño | Verificada | PS, curación, retroceso y corte letal |
| 20.13 Debilidades | Verificada | +20 directo, exclusión de daño indirecto |
| 20.14 Estados | Verificada | Dominio, quemado también en Chrome. Estados sin emisor actual probados en aislamiento |
| 20.15 Temporales | Verificada | Drenadoras y Aqua Aro, orden y contadores en dominio |
| 20.16 Especiales | Verificada | 17 pruebas nominales y concordancia de catálogo QA |
| 20.17 Transición | Verificada | Alternancia, omisión y cierre automático |
| 20.18 Reloj | Verificada | Límite, pausa, recuperación y carrera en QA |
| 20.19 Derrota y victoria | Verificada | PS cero, historial y revancha en dos navegadores |
| 20.20 Persistencia | Verificada | Reversión inducida, declaraciones y resultados tras reinicio |
| 20.21 API y Socket.IO | Verificada | JWT, intenciones estrictas, vistas y eventos |
| 20.22 Interfaz provisional | Verificada | Dos sesiones Chrome hasta victoria y revancha |
| 20.23 Pruebas y seguridad | Verificada | Suites locales, MySQL aislado y auditoría de dependencias |
| 20.24 Auditoría y cierre | Parcial | Auditoría técnica local. Pendientes publicación, auditoría externa y decisión del propietario |

La etapa sigue abierta. No se inicia 21.
