# PLAKORO — Continuación de la etapa 18.8

Actúa como desarrollador senior y auditor técnico del proyecto Plakoro.

## 1. Contexto obligatorio

Antes de modificar archivos, consulta:

- AGENTS.md
- docs/GAME_RULES.md
- docs/ARCHITECTURE.md
- docs/DATABASE.md
- docs/API.md
- docs/PROJECT_STATUS.md
- docs/DECISIONS.md
- docs/tasks/CURRENT_TASK.md
- docs/tasks/TASK_REPORT.md
- docs/tasks/history/

Contrasta la documentación con la implementación actual. La documentación puede estar desactualizada respecto a los últimos avances descritos en este prompt.

## 2. Estado inicial histórico

La etapa 18.7.10-B está finalizada con 318 pruebas aprobadas.

En la etapa 18.8 se han implementado:

- DiceController.
- DiceRoutes.
- Integración con Express.
- Manejo específico de errores JSON.
- 340 pruebas unitarias de DiceController aprobadas.
- Pruebas manuales de Postman.
- Preparador del entorno aislado.
- Retirador seguro del entorno aislado.

El punto de continuación es **18.8.7.8.122 — Retirada controlada del entorno temporal**.

El retirador ha superado 10 pruebas preliminares del grupo F según confirmación del usuario. La retirada efectiva todavía no se ha ejecutado.

## 3. Recursos anteriores ya retirados

Esquema temporal:

`test_postman_35af90d5e9eb3419b9c63a83`

Cuenta MySQL temporal:

`pm_35af90d5e9eb3419b9c63a83@localhost`

Manifiesto:

`server/tests/manual/.postman-local/entorno.json`

Archivos relevantes:

- server/tests/manual/prepararEntornoPostman.mysql.js
- server/tests/manual/retirarEntornoPostman.mysql.js
- server/.gitignore

Comprueba su existencia local y su estado respecto al repositorio remoto.

No muestres el contenido del manifiesto, contraseñas, secretos JWT, tokens ni credenciales de .env.

## 4. Hallazgos de seguridad

### SEC-18.8-01

La conexión principal utiliza una cuenta administrativa MySQL. Es deuda técnica pendiente. No modificar sus privilegios ni credenciales sin autorización.

### SEC-18.8-02

El endpoint POST de restablecimiento de Enekoro puede aceptar incorrectamente cuerpos no JSON debido a que express.json() omite determinados Content-Type.

Corregir exclusivamente el alcance de /api/dados y añadir pruebas de regresión.

### SEC-18.8-03

Los guiones bajos del nombre del esquema temporal pueden interpretarse como comodines en GRANT cuando partial_revokes está desactivado.

La corrección manual ya se realizó. El preparador incorpora una corrección permanente pendiente de pruebas efectivas.

No modificar la configuración global de MySQL.

### SEC-18.8-04

El manifiesto inicialmente heredaba permisos demasiado amplios de Windows.

Las ACL existentes fueron corregidas manualmente. El preparador incorpora protección automática pendiente de validación efectiva.

Verificar la implementación de PowerShell y la limpieza ante fallos.

### SEC-18.8-05

El servidor de pruebas debe escuchar exclusivamente en 127.0.0.1:3001.

No permitir exposición en otras interfaces.

## 5. Actividades autorizadas

Ejecutar secuencialmente:

### 18.8.7.8.122 — Retirada controlada

- Revisar íntegramente el retirador.
- Ejecutar nuevamente su diagnóstico dry-run.
- Verificar ACL, manifiesto, esquema, cuenta y privilegios.
- Comprobar ausencia de sesiones activas y servidor detenido.
- Revisar posibles condiciones de carrera.
- Comprobar la huella inicial de la base principal.
- Retirar exclusivamente el entorno temporal identificado anteriormente si todas las comprobaciones son satisfactorias.
- Verificar la ausencia del esquema, cuenta y manifiesto.
- Comparar las huellas inicial y final de plakoro.

El usuario autoriza expresamente la retirada de estos recursos temporales, condicionada a las comprobaciones de seguridad.

### 18.8.7.8.123 — Creación del nuevo entorno

- Validar el preparador.
- Probar ambas interpretaciones de partial_revokes sin modificar su configuración global.
- Probar las ACL en Windows.
- Ejecutar dry-run.
- Crear un entorno aislado nuevo con credenciales nuevas.
- Verificar los cuatro usuarios sintéticos, doce perfiles, treinta y seis Enekoro y ciento cuarenta y cuatro asociaciones de chips.
- Verificar las partidas sintéticas PREPARACION y EN_CURSO.
- Comprobar la integridad de plakoro.

### 18.8.7.8.124 — Auditoría independiente

- Verificar privilegios MySQL exactos.
- Verificar ACL efectivas.
- Verificar aislamiento respecto a la base principal.
- Verificar que no se exponen secretos.
- Ejecutar las pruebas de regresión pertinentes.

### 18.8.7.8.125 — Cierre de seguridad

Documentar SEC-18.8-03 y SEC-18.8-04 como resueltos únicamente si las pruebas efectivas lo demuestran.

El plan aprobado contempla 60 pruebas distribuidas en siete grupos:

- A: Validaciones generales — 6.
- B: Privilegios MySQL — 10.
- C: Protección ACL — 8.
- D: Protección del manifiesto — 6.
- E: Limpieza ante errores — 8.
- F: Retirada controlada — 10.
- G: Creación efectiva e integridad — 12.

No contabilizar pruebas duplicadas ni declarar aprobadas pruebas no ejecutadas.

## 6. Continuación de la etapa 18.8

Una vez superadas las comprobaciones anteriores, continuar con:

- Finalización de 18.8.7 — Pruebas manuales de Postman.
- 18.8.8 — Pruebas automatizadas HTTP y MySQL.
- 18.8.9 — Seguridad, regresión y concurrencia.
- 18.8.10 — Auditoría final, documentación y cierre.

Implementar los componentes pendientes para iniciar y verificar el servidor aislado.

Completar las pruebas positivas y negativas de configuración y restablecimiento de Enekoro, incluyendo propiedad del perfil, partidas activas, chips inválidos, transacciones y concurrencia.

Las pruebas de escritura deben ejecutarse exclusivamente en esquemas temporales aislados.

## 7. Restricciones obligatorias

- No modificar la base principal plakoro.
- No modificar las reglas del videojuego.
- No alterar funcionalidades previamente aprobadas sin justificación.
- No instalar dependencias innecesarias.
- No exponer secretos.
- No modificar privilegios globales de MySQL.
- No eliminar archivos mediante operaciones recursivas indiscriminadas.
- No ejecutar commit ni push.
- No iniciar la etapa 19.
- No inventar resultados de pruebas.
- Detenerse ante cualquier fallo de seguridad, inconsistencia de datos o decisión arquitectónica no autorizada.

Trabajar autónomamente dentro del alcance autorizado, respetando las dependencias entre subpasos. Si una actividad requiere una autorización adicional, informar del bloqueo antes de continuar con ella.

## 8. Informe final obligatorio

Actualizar la documentación correspondiente y entregar un informe que incluya:

1. Resumen ejecutivo.
2. Subpasos completados.
3. Archivos creados y modificados.
4. Pruebas ejecutadas, aprobadas, fallidas y omitidas.
5. Resultados de MySQL.
6. Huellas de integridad.
7. Hallazgos de seguridad resueltos y pendientes.
8. Limitaciones y deuda técnica.
9. Estado final de los recursos temporales.
10. Decisiones técnicas adoptadas.
11. Estado de preparación para la etapa 19.
12. Summary y Description propuestos para GitHub Desktop.

No declarar finalizada la etapa 18.8 si existen requisitos obligatorios pendientes.

Comienza revisando el repositorio local y el estado real del entorno.

## 9. Desbloqueo y resultado vigente

Se aceptó 18.8.7.8.122 y se autorizó corregir la doble concesión detectada en el preparador y continuar hasta 18.8.10. Esta actualización sustituye el estado inicial. Se exigió una sola concesión con ambitoPermisos, comprobar ambas ramas de partial_revokes sin cambiar la instancia, probar ACL con datos desechables antes de generar credenciales y auditar el aislamiento real.

Se completó la secuencia hasta el cierre técnico de 18.8. El entorno nuevo permanece disponible. No repetir la creación ni reutilizar los identificadores históricos. Véase [informe de cierre](TASK_REPORT.md) para las 60 comprobaciones, las regresiones y la deuda pendiente. La etapa 19 queda fuera del alcance.
