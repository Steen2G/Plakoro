# PLAKORO — Cierre técnico de 18.8

## 1. Resumen ejecutivo

La API de dados superó las pruebas de lectura, configuración y restablecimiento en aislamiento. Se corrigieron cuatro hallazgos. Se conserva la deuda de la conexión administrativa. La huella de la base principal permaneció idéntica.

## 2. Secuencia

- 18.8.7.8.122 aceptado. Se comprobó la coincidencia inicial de main y origin/main en 24fd9f4, la exclusión del manifiesto y la retirada efectiva del esquema, cuenta y manifiesto anteriores. La revisión posterior detectó un segundo GRANT en el blob Git 94260267cd0ec672a4ac78b3cfc30b1e7346d761.
- .123. Revisión integral del preparador, eliminación de la segunda concesión y comprobación de que no quedaban otras operaciones DDL duplicadas. Tras las pruebas locales con datos sintéticos y el diagnóstico se ejecutó una vez la creación con credenciales nuevas.
- .124 y .125. Auditoría separada de los permisos, ACL y datos reales. Cierre de SEC-18.8-03 y 04.
- 18.8.7 a 18.8.10. Colección Postman, integración HTTP, regresiones, concurrencia, diagnóstico final y documentación.

## 3. Archivos del cambio acumulado

- Modificados en server/ — server.js, routes/diceRoutes.js, tests/manual/prepararEntornoPostman.mysql.js y tests/manual/retirarEntornoPostman.mysql.js.
- Nuevos en server/tests/ — manual/seguridadPostman.js, manual/auditarPostman.js, manual/servidorPostman.js, manual/coleccionPostman.js e integration/dadosHTTP.mysql.js.
- Actualizados en docs/ — API.md, ARCHITECTURE.md, DATABASE.md, DECISIONS.md, GAME_RULES.md (estado de implementación), PROJECT_STATUS.md, tasks/CURRENT_TASK.md y tasks/TASK_REPORT.md. El archivo histórico tasks/history/018_7_10_B.md proviene de la transición anterior.

## 4. Evidencia de pruebas

Desde server/ se ejecutaron los siguientes comandos. Cada fila registra el resultado final sin sumar repeticiones ni solapamientos. Cero fallidas y cero omitidas en las series indicadas.

| Comando | Resultado |
|---|---|
| node --test --test-reporter=spec tests/manual/seguridadPostman.js | 46/46 |
| node tests/manual/auditarPostman.js | 14/14 |
| node tests/manual/coleccionPostman.js | 9/9 solicitudes |
| node --test --test-reporter=spec tests/*.test.js | 527/527, incluidas 340 de DiceController |
| node tests/integration/dadosHTTP.mysql.js --mysql-aislado | 40/40 |
| node tests/integration/bloqueoPerfiles.mysql.js --mysql-aislado | 30/30 |
| node tests/integration/bloqueoPerfilesHTTP.mysql.js --mysql-aislado | 15/15, cinco concurrentes |
| node tests/integration/integralDados.mysql.js --mysql-aislado | 36/36, seis concurrentes |

### Matriz A–G · 60/60

Se concretaron los criterios individuales según la distribución aprobada de 6, 10, 8, 6, 8, 10 y 12. Las dos primeras filas de comandos forman esta matriz. F prueba los controles del retirador. El retiro histórico y las ejecuciones preliminares no añaden casos.

| ID | Comprobación | Entorno | Resultado |
|---|---|---|---|
| A01 | gitignore | Local | Aprobada |
| A02 | esquema válido | Local | Aprobada |
| A03 | cuenta válida | Local | Aprobada |
| A04 | cuenta inválida | Local | Aprobada |
| A05 | destino distinto | Simulación | Aprobada |
| A06 | claves desactivadas | Simulación | Aprobada |
| B01 | OFF | Simulación | Aprobada |
| B02 | ON | Simulación | Aprobada |
| B03 | esquemas inválidos | Simulación | Aprobada |
| B04 | indicador inválido | Simulación | Aprobada |
| B05 | concesión única | Simulación | Aprobada |
| B06 | sin comodines | Simulación | Aprobada |
| B07 | grants exactos | Simulación | Aprobada |
| B08 | privilegio adicional | Simulación | Aprobada |
| B09 | lectura denegada en plakoro.usuarios | MySQL real | Aprobada |
| B10 | lectura denegada en mysql.user | MySQL real | Aprobada |
| C01 | creación Windows | Windows desechable | Aprobada |
| C02 | tres SID únicos | Windows desechable | Aprobada |
| C03 | permisos completos | Windows desechable | Aprobada |
| C04 | herencia protegida | Windows desechable | Aprobada |
| C05 | directorio exclusivo | Windows desechable | Aprobada |
| C06 | archivo heredado | Windows desechable | Aprobada |
| C07 | SID de archivo | Windows desechable | Aprobada |
| C08 | permisos de archivo | Windows desechable | Aprobada |
| D01 | archivo regular | Windows desechable | Aprobada |
| D02 | enlace único | Windows desechable | Aprobada |
| D03 | contenido persistido | Windows desechable | Aprobada |
| D04 | sobrescritura rechazada | Windows desechable | Aprobada |
| D05 | original conservado | Windows desechable | Aprobada |
| D06 | sin residuos | Windows desechable | Aprobada |
| E01 | fallo de ACL de archivo | Windows desechable | Aprobada |
| E02 | fallo de ACL de directorio | Windows desechable | Aprobada |
| E03 | sin recursos | Simulación | Aprobada |
| E04 | solo cuenta | Simulación | Aprobada |
| E05 | solo esquema | Simulación | Aprobada |
| E06 | ambos recursos | Simulación | Aprobada |
| E07 | fallo al retirar cuenta | Simulación | Aprobada |
| E08 | fallo al retirar esquema | Simulación | Aprobada |
| F01 | diagnóstico | Local | Aprobada |
| F02 | sin opciones | Local | Aprobada |
| F03 | sin confirmación | Local | Aprobada |
| F04 | confirmación exacta | Local | Aprobada |
| F05 | origen prohibido | Local | Aprobada |
| F06 | sufijos distintos | Local | Aprobada |
| F07 | cuenta ajena | Local | Aprobada |
| F08 | identificador inválido | Local | Aprobada |
| F09 | ámbito compatible | Local | Aprobada |
| F10 | error saneado | Local | Aprobada |
| G01 | nombre del esquema | MySQL real | Aprobada |
| G02 | cuenta efectiva correspondiente | MySQL real | Aprobada |
| G03 | SHOW GRANTS exacto | MySQL real | Aprobada |
| G04 | 26 tablas | MySQL real | Aprobada |
| G05 | 4 usuarios | MySQL real | Aprobada |
| G06 | 12 perfiles | MySQL real | Aprobada |
| G07 | 144 asociaciones | MySQL real | Aprobada |
| G08 | 36 Enekoro reconstruidos por DiceService | MySQL real | Aprobada |
| G09 | jugador C en PREPARACION | MySQL real | Aprobada |
| G10 | jugador D en EN_CURSO | MySQL real | Aprobada |
| G11 | propiedad y ACL efectivas | Windows real | Aprobada |
| G12 | plantilla de 36 y correspondencia de 144 asociaciones | MySQL real | Aprobada |

### Postman e integración

Se ejecutó la colección v2.1 con Postman CLI local. Pasaron acceso sin autenticar (401), catálogo, plantilla y lectura propia (200), lectura ajena (404), PUT incompleto (400), PUT válido (200), POST inválido (400) y POST válido (200).

| Escenarios aprobados | Comprobación HTTP y MySQL |
|---|---|
| T01–05 | Interfaz y PID, cuatro accesos, 401, catálogo y plantilla |
| T06–08 | PUT persistente, relectura e idempotencia |
| T09–11 | PUT, POST y GET ajenos devuelven 404 |
| T12–16 | Duplicado, incompleto y booleano dan 400. Chip ajeno y distribución inválida dan 422 |
| T17–20 | Texto, formulario, cuerpo sin tipo y binario dan 415 sin cambios |
| T21–26 | JSON roto, campos extra y arreglo dan 400. Exceso de tamaño da 413. Transferencia fragmentada no JSON y PUT de texto dan 415 |
| T27–28 | Fallo inducido tras insertar doce asociaciones en configuración y restablecimiento. Respuesta 500 saneada y recuperación de filas y fechas |
| T29–30 | Restablecimiento sin cuerpo y con objeto vacío |
| T31–36 | En PREPARACION y EN_CURSO, PUT y POST dan 409 y GET sigue permitido |
| T37–40 | Escrituras independientes, PUT frente a restablecimiento con resultado íntegro, bloqueo concurrente con acceso ajeno y retorno a las 144 asociaciones iniciales |

## 5. MySQL efectivo

Se ejecutó node tests/manual/prepararEntornoPostman.mysql.js --mysql-aislado tras el diagnóstico. La instancia tenía partial_revokes desactivado. Se escaparon los guiones bajos. SHOW GRANTS devolvió únicamente USAGE global y SELECT, INSERT, UPDATE, DELETE en el esquema previsto. Se denegaron ambas lecturas externas de la matriz. Se verificaron cuatro usuarios sintéticos, dos libres y dos con partida, doce perfiles y 36 Enekoro. Las escrituras se limitaron a recursos temporales. No se cambiaron variables globales ni privilegios administrativos.

## 6. Integridad de plakoro

La huella SHA-256 agregada de las 26 tablas fue idéntica al preparar y al terminar, y coincidió con la comprobación de la retirada anterior. Se usaron recuentos y huellas de filas serializadas ordenadas en lectura.

`df125e0e41eaff0150a79ee6b1b79af4c6b5060f3c88edf15cca1b33dce108cd`

La regresión verificó 305 filas en total. Para perfil_chip se registraron 108 filas y SHA-256 `1d6e287bf66c0e779966ff73e2074039df39e44e0f99c207af871b9dae172eb1`. Los id_chip son propios de la instancia.

## 7. Seguridad

- SEC-18.8-01 pendiente. La aplicación principal conserva la conexión administrativa.
- SEC-18.8-02 resuelto. Tras autenticar, PUT y POST de dados rechazan con 415 cuerpos presentes sin JSON procesable por el analizador de tipo. Se conserva el tratamiento de JSON malformado con 400.
- SEC-18.8-03 resuelto. Una sola concesión mediante ambitoPermisos. Se verifican tipos, coincidencia de sufijos y privilegios exactos.
- SEC-18.8-04 resuelto. PowerShell protege el directorio contra herencia y exige una entrada por SID del usuario local, SYSTEM y Administradores. El archivo hereda esas tres entradas. Se comprobó creación exclusiva, rechazo de sobrescritura y limpieza tras fallos inducidos antes de usar credenciales reales.
- SEC-18.8-05 resuelto. Se comprobó que el proceso aislado escucha exclusivamente en 127.0.0.1:3001.

## 8. Límites y deuda

La rama ON se simuló. Se comprobó el número de concesiones por revisión y ejecución simulada, y el resultado efectivo mediante SHOW GRANTS, sin activar registro general. Las denegaciones reales cubren dos destinos concretos. La colección se ejecutó por CLI sin repetir la interfaz gráfica. La concurrencia cubre intercalaciones observadas y no constituye una prueba de carga. La reducción de privilegios de la conexión principal requiere trabajo posterior autorizado.

## 9. Recursos al cierre

Servidor detenido. El diagnóstico final con node tests/manual/retirarEntornoPostman.mysql.js --dry-run verificó el entorno nuevo sin sesiones activas. Se conserva para reutilización el esquema, la cuenta restringida y el manifiesto privado ignorado por Git. Se retiraron los archivos transitorios de Postman y los tres esquemas de regresión. No volver a crear el entorno sobre el existente.

## 10. Decisiones técnicas

Express permite importar la aplicación sin abrir el puerto ordinario. El lanzador valida el manifiesto, la cuenta, el esquema, las claves foráneas y los permisos antes de cargar la aplicación con el pool aislado. Usa un secreto JWT propio del proceso. La colección utiliza un archivo exclusivo de corta duración en el directorio protegido y desactiva redirecciones y envío de eventos de informe.

## 11. Preparación para la etapa 19

18.8 queda técnicamente completa para revisión. No se inició la etapa 19 ni se cambiaron mecánicas. Sin commit ni push.

## 12. GitHub Desktop

**Summary**

Cierra 18.8 con aislamiento de Postman y regresión HTTP de dados

**Description**

Corrige la concesión duplicada, protege el manifiesto de Windows y limita el servidor de prueba a la interfaz local. Rechaza cuerpos no JSON en las escrituras de dados. Añade auditoría, colección Postman y pruebas de integridad, reversión y concurrencia. Documenta la matriz A–G y la deuda SEC-18.8-01.
