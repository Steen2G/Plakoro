# Etapa 21 · Cliente gráfico e interfaz de juego

| Subetapa | Denominación | Criterio | Evidencia | Estado |
|---|---|---|---|---|
| 21.1 | Recuperación del contexto | Contrastar contratos e históricos | Informe 021_02 | Completada |
| 21.2 | Verificación del repositorio | HEAD limpio y línea base | Git y npm test | Completada |
| 21.3 | Definición funcional | Ciclo privado y autoridad según D21 | D21-01 a 04 | Completada |
| 21.4 | Plan maestro | 30 criterios versionados | Este plan | Completada |
| 21.5 | Arquitectura frontend | Módulos independientes en juego | ARCHITECTURE.md | Completada |
| 21.6 | Integración de Phaser | Canvas local en navegador | arena21.png | Completada |
| 21.7 | Comunicación con el servidor | HTTP y avisos sin repetir acciones | net.mjs y Cliente21 | Completada |
| 21.8 | Autenticación | Registro y recuperación JWT | browser21 | Completada |
| 21.9 | Menú principal | Acceso a salas y perfiles | app.mjs y browser21 | Completada |
| 21.10 | Selección de Pokémon | Catálogo con bloqueos | profiles.mjs | Completada |
| 21.11 | Perfil de personaje | Guardar mote propio | perfil21.png | Completada |
| 21.12 | Configuración de ataques | Equipar cuatro y marcar favoritos | browser21 y perfil21.png | Completada |
| 21.13 | Configuración de Enekoro | Guardar tres dados y restaurar | perfil21.png | Completada |
| 21.14 | Sistema de salas | Crear e ingresar con código | browser21 | Completada |
| 21.15 | Lobby | Privacidad y preparación de ambos | security19 y browser21 | Completada |
| 21.16 | Escenario de combate | Escenario activo en Chrome | arena21.png | Completada |
| 21.17 | Representación de personajes | PS y debilidad por jugador | compacta21.png | Completada |
| 21.18 | Representación de ataques | Ocho cartas y declaración | arena21.png | Completada |
| 21.19 | Representación de dados | Dos y tres dados confirmados | browser21 y Energy | Completada |
| 21.20 | Animaciones de combate | Transiciones interrumpibles | arena.mjs y Auditoria21 | Completada |
| 21.21 | Estados y efectos | Siete estados con categoría | Cliente21 y Rules20 | Completada |
| 21.22 | Gestión visual del turno | Acciones por versión y plazo | Auditoria21, browser21 y combat20 | Completada |
| 21.23 | Registro de combate | Eventos paginados sin duplicados | browser21 y Auditoria21 | Completada |
| 21.24 | Reconexión | Recarga y reinicio | browser21 y presencia19 | Completada |
| 21.25 | Finalización de partida | Resultado, historial y revancha | browser21 | Completada |
| 21.26 | Recursos gráficos | Geometría propia sustituible | arena.mjs y arena.css | Completada |
| 21.27 | Adaptación de interfaz | Inspección a dos tamaños | Capturas de ambos anchos | Completada |
| 21.28 | Seguridad del cliente | Revisar CSP, aislamiento y auditoría npm | security19 y npm audit | Completada |
| 21.29 | Pruebas integrales | Regresiones y dos contextos | Informe 021_02 | Completada |
| 21.30 | Auditoría y cierre | Publicación, auditoría externa y aprobación del propietario | AUD_21_FINAL y 021_03 | Completada |

Ver [arquitectura y ejecución](ARCHITECTURE.md), [informe inicial](tasks/history/021_01.md), [validación 021_02](tasks/history/021_02.md) y [matriz de aceptación](AUDITORIA_ETAPA_21.md), [perfil](perfil21.png), [arena](arena21.png) y [vista compacta](compacta21.png). Las pruebas están en server/tests y server/tests/integration.

## Cierre formal · 021_03

El 14 de diciembre de 2026 el propietario aprobó formalmente el cierre de la etapa 21 — Cliente gráfico e interfaz de juego, el dictamen AUD_21_FINAL y las limitaciones documentadas. Versión técnica aprobada `adff2ff58507582f7ec31b9518ce97c8f6e7fdc2`.

Las subetapas 21.1 a 21.29 quedaron completadas y verificadas conforme a los informes. La publicación técnica en GitHub, la auditoría externa documental y estática, la aprobación expresa del propietario y el [registro documental](tasks/history/021_03.md) completan 21.30. El propietario publicará este cierre documental por separado.

**30 de 30 subetapas completadas.**

**Etapa 21 cerrada formalmente.**

## Deuda técnica aceptada

| ID | Limitación | Trazabilidad |
|---|---|---|
| DT21-01 | Recursos gráficos provisionales y reemplazables | Continuidad de DT20-01 |
| DT21-02 | JavaScript del mismo origen puede acceder al JWT | AUD-21-04 |
| DT21-03 | Sin revocación global de JWT | AUD-21-04 |
| DT21-04 | Reloj visual sujeto a latencia y precisión de estimación | AUD-21-01 |
| DT21-05 | El registro en memoria crece en partidas prolongadas | AUD-21-03 |
| DT21-06 | Sin adaptación móvil definitiva | 21.27 |
| DT21-07 | Pruebas de carga masiva pendientes | Equivalente a DT20-03 |
| DT21-08 | Perfilado de memoria de larga duración pendiente | 21.29 |

Las equivalencias mantienen la trazabilidad de la [deuda anterior](PLAN_ETAPA_20.md#deuda-técnica) sin duplicar el trabajo pendiente. La aceptación conserva las limitaciones y no autoriza su implementación ni el inicio de la etapa 22.
