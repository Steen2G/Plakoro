# 021_02 · Auditoría y validación de etapa 21 · 14 de diciembre de 2026

Inicio en main limpio, HEAD y origin/main ba4bffcfba108f7feec0e0de4bb67f6d3bbe99d5. Resolver AUD-21-01 a 05 y defectos conexos, comprobar 27 criterios y regresiones, documentar y preparar auditoría externa. D21-01 a 04 y D20 vigentes. Solo QA para escrituras, sin cambios de reglas, principal, privilegios, publicación ni etapa 22.

Contexto y línea base verificados. npm test 617/617, huella y conteos de principal coincidentes con 021_01. Histórico 021_01 idéntico al informe por SHA-256. QA e identidad de aprovisionamiento comprobadas. Reproducción de AUD-21-02 con fetch pendiente y desconexión produjo cero temporizadores. Próximo bloque, reloj, transporte y sesión.

Bloque 1. routes/salas.js, net, model, app e index incorporan referencia temporal de milisegundos, reloj monotónico, cancelación, reintento independiente, limpieza y descarte de historial obsoleto. Cliente21 18/18. Pendientes pruebas adversas específicas, registro incremental y animaciones.

Bloque 2. events.mjs y battle.mjs pasan a lectura incremental por cursor con cancelación. arena.mjs, model, app y CSS distinguen ejecución, tirada anterior, estados, resultado y selección. Sintaxis de battle verificada. Pendientes validación en Chrome, pruebas deterministas y regresión completa.

Bloque 3. Auditoria21.test.js 12/12. browser21 amplía validaciones de catálogo, ProfileGuard, sesión, desconexión durante GET, desplazamiento y 105 eventos QA. Primer intento confirmó la recuperación HTTP y falló en el reinicio inmediato con SERVIDOR_ACTIVO. AUD-21-08, Presence ahora espera RELEASE_LOCK de su conexión al apagar y el test comprueba el bloqueo. Próximo paso, repetir navegador y regresiones.

Bloque 4. Reinicio verificado tras liberar el bloqueo, test:21 completó partida, historial y revancha. Live espera el cierre de Socket.IO. Inspección en Chrome de acceso, menú, catálogo, perfil, lobby, arena, resultado e historial. Auditoria21 incluye 13 casos. Versión final npm test 630/630, audit 0, ls, sintaxis, Prettier y diff sin errores. En curso regresión de integración 18 a 21. Pendientes matriz, revisión final de MySQL e informes.

Bloque 5. Registro 29, integralDados 36 y auditoriaDados 42 con salida 0. Ambos esquemas de escritura retirados. Se confirmó el vencimiento de los dos participantes de la sala 596 del primer ensayo mediante Presence.expire y cero salas antes de test:19. API, arquitectura y plan actualizados. Regresión compartida 19 → 20 → 21 en curso.

Bloque 6. test:19 definitivo terminó con salida 0 y QA sin salas, reservas ni activas. Se impidió animar monedas de páginas reconstruidas y se evitó reanimar insignias sin cambios. Las 630 unitarias y el formato siguen aprobados. AUDITORIA_ETAPA_21.md documenta las reproducciones. Faltan resultados de test:20 y test:21, matriz y dictamen.

Bloque 7. test:20 finalizado con salida 0 y sin reservas pendientes. Revisión del diff y de los dos módulos nuevos de código sin inserciones de HTML, secretos ni azar local detectados. test:21 alcanzó el reinicio con 409 esperado de ProfileGuard. Próximo paso, confirmar salida e integridad final.

Bloque final. test:21 salida 0. QA sin salas, reservas ni activas. Huella de principal idéntica. Inspección final de ambas perspectivas, 27 criterios documentados y seguimiento consolidado. Sin errores impeditivos. [Informe](TASK_REPORT.md).

Etapa 21 técnicamente completada. Hallazgos de auditoría atendidos. Pendiente de publicación de 021_02, auditoría externa definitiva y aprobación formal del propietario.
