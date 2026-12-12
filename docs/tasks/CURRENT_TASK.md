# PLAKORO — Tarea 18.7.9-E

## Contexto

La tarea 18.7.9-D fue revisada y aprobada por arquitectura.

El importador seedDados.js está actualizado. Las 25 comprobaciones solicitadas y las dos adicionales fueron satisfactorias.

Se autoriza la ejecución controlada del importador contra la base de datos de desarrollo plakoro.

## 1. Objetivo

Importar las 36 asociaciones predeterminadas de Venusaur, Charizard y Blastoise, comprobar su correspondencia con los catálogos JSON y verificar la idempotencia e integridad transaccional del importador en MySQL.

## 2. Recuperación del contexto

Consulta AGENTS.md y la documentación relevante del directorio docs/.

Conserva el informe anterior en:

docs/tasks/history/018_7_9_D.md

Actualiza CURRENT_TASK.md con las instrucciones de esta tarea.

## 3. Comprobaciones previas

Verifica la conexión mediante la configuración existente del proyecto.

No muestres credenciales ni el contenido de .env.

Comprueba:

- Base de datos seleccionada: plakoro.
- Existencia de las 26 tablas.
- Existencia de personaje_chip_predeterminado.
- Existencia de uq_personaje_chip.
- Integridad de las claves foráneas.
- Existencia de los tres personajes activos.
- Existencia de las 18 caras fijas.
- Existencia de los 54 Custom Chips activos.
- Existencia de los nueve perfiles.
- Estado inicial de las configuraciones predeterminadas.
- Estado inicial de perfil_chip.

Registra los conteos y las huellas SHA-256 del contenido de todas las tablas antes de ejecutar el importador.

Si el estado encontrado difiere del esperado, documenta la discrepancia. Si afecta la seguridad o el alcance de la importación, detén la tarea.

## 4. Respaldo

Genera un nuevo respaldo completo de plakoro antes de importar.

Utiliza mysqldump y guarda el archivo en:

database/backups/

Incluye fecha y hora en el nombre.

Verifica:

- Código de salida exitoso.
- Archivo no vacío.
- Presencia de estructura y datos.
- Correspondencia con las cantidades iniciales.
- Huella SHA-256.

No publiques el respaldo ni expongas datos sensibles.

Si no puedes generar un respaldo válido, detén la tarea.

## 5. Repetición de pruebas locales

Desde la raíz del proyecto ejecuta:

node --check server/scripts/seedDados.js

node --test --test-reporter=spec server/tests/seedDados.test.js

Las pruebas deben finalizar correctamente antes de continuar.

## 6. Primera importación

Desde el directorio server ejecuta:

npm run seed:dados

Registra la salida completa, excluyendo cualquier información sensible.

Resultados esperados si las plantillas siguen vacías:

- Personajes procesados: 3.
- Caras fijas insertadas: 0.
- Caras fijas conservadas: 18.
- Custom Chips insertados: 0.
- Custom Chips conservados: 54.
- Configuraciones predeterminadas procesadas: 3.
- Asociaciones predeterminadas insertadas: 36.
- Asociaciones predeterminadas conservadas: 0.
- Configuraciones predeterminadas validadas: 3.

Si el importador falla, no repitas automáticamente la ejecución. Inspecciona el estado de la base de datos, verifica la reversión y genera el informe correspondiente.

## 7. Validación de las asociaciones

Consulta personaje_chip_predeterminado y relaciona sus registros con personajes, personaje_chip y elementos.

Comprueba que existan:

- 36 asociaciones totales.
- 12 asociaciones por personaje.
- 4 asociaciones por dado.
- 2 chips circulares por dado.
- 2 chips cuadrados por dado.
- 12 identificadores distintos por personaje.
- 6 chips circulares por personaje.
- 6 chips cuadrados por personaje.
- 6 chips sin seleccionar por personaje.

Comprueba que todos los chips seleccionados pertenezcan al personaje correspondiente y que los chips y sus elementos estén activos.

Resuelve independientemente las referencias JSON mediante composición y ejemplar para verificar que coincidan con las asociaciones almacenadas.

En la instancia actual se esperan los siguientes identificadores, siempre que el catálogo no haya cambiado:

Venusaur:

- Dado 1: 37, 40, 46, 47.
- Dado 2: 38, 42, 48, 49.
- Dado 3: 39, 44, 50, 51.

Charizard:

- Dado 1: 19, 27, 28, 29.
- Dado 2: 20, 26, 30, 31.
- Dado 3: 21, 23, 32, 33.

Blastoise:

- Dado 1: 1, 9, 10, 11.
- Dado 2: 2, 6, 12, 13.
- Dado 3: 3, 7, 14, 17.

Estos identificadores sirven exclusivamente como referencia de verificación de la instancia actual. La lógica del importador debe permanecer independiente de ellos.

## 8. Segunda importación

Registra las cantidades y huellas de contenido de todas las tablas después de la primera importación.

Ejecuta nuevamente:

npm run seed:dados

Resultados esperados:

- Personajes procesados: 3.
- Caras fijas insertadas: 0.
- Caras fijas conservadas: 18.
- Custom Chips insertados: 0.
- Custom Chips conservados: 54.
- Configuraciones predeterminadas procesadas: 3.
- Asociaciones predeterminadas insertadas: 0.
- Asociaciones predeterminadas conservadas: 36.
- Configuraciones predeterminadas validadas: 3.

Comprueba que todas las cantidades y huellas de contenido permanezcan idénticas después de esta segunda ejecución.

No confundas la igualdad de conteos con la igualdad del contenido.

## 9. Pruebas de integración en una base desechable

Realiza las siguientes pruebas utilizando una base de datos aislada, con datos sintéticos o copias exclusivamente de los catálogos necesarios.

No copies usuarios, contraseñas ni datos personales.

Antes de cada prueba, verifica explícitamente que la conexión corresponde al esquema desechable y no a plakoro.

I01. Importación desde catálogos vacíos.

I02. Segunda importación sin modificaciones.

I03. Importación de una plantilla parcial compatible.

I04. Rechazo de un chip asignado a un dado incorrecto.

I05. Rechazo de una asociación adicional.

I06. Rechazo de un chip seleccionado inactivo.

I07. Rechazo de un elemento inactivo.

I08. ROLLBACK completo ante un conflicto en el último personaje, después de que los personajes anteriores hayan generado escrituras.

I09. Resolución correcta con identificadores autoincrementales diferentes a los de plakoro.

I10. Conservación de configuraciones personalizadas existentes al repetir la importación.

Para I10, utiliza perfiles y usuarios exclusivamente sintéticos.

Verifica las cantidades y huellas antes y después de las pruebas que deban provocar ROLLBACK.

La prueba I08 debe demostrar la reversión real de las escrituras, no solamente la invocación del método rollback.

Los posibles saltos en secuencias AUTO_INCREMENT no se consideran pérdida de integridad de registros, pero deben documentarse.

Al finalizar, retira únicamente el esquema desechable creado para estas pruebas, previa comprobación de su identidad.

Si no tienes permisos para crear un esquema aislado, informa de la limitación y deja pendientes las pruebas correspondientes. No las ejecutes sobre plakoro.

## 10. Validación energética

Reconstruye los tres dados de cada personaje utilizando las caras fijas y los chips predeterminados almacenados.

Comprueba:

- 6 caras por dado.
- 2 caras fijas por dado.
- 2 chips circulares por dado.
- 2 chips cuadrados por dado.
- 17 unidades de energía principal por personaje.
- 7 unidades de energía complementaria por personaje.
- 24 unidades energéticas entre las 18 caras de cada personaje.
- Ausencia de NORMAL como símbolo energético.

## 11. Validación final

Compara el estado inicial de plakoro con el estado final.

La única tabla que deberá cambiar de contenido será personaje_chip_predeterminado.

Si las cantidades iniciales coinciden con la última revisión, se esperan:

- 26 tablas.
- 197 registros totales.
- 36 asociaciones predeterminadas.
- 54 Custom Chips activos.
- 18 caras fijas.
- 9 perfiles.
- 0 chips equipados.
- 0 tiradas registradas.

Comprueba que las huellas de contenido de las otras 25 tablas permanezcan intactas.

## 12. Restricciones

- No modificar DiceService.js.
- No modificar AuthService.js.
- No modificar los catálogos JSON.
- No modificar seedDados.js sin autorización adicional.
- No modificar schema.sql.
- No ejecutar nuevamente la migración 018.
- No inicializar los perfiles reales.
- No modificar configuraciones de ataques.
- No alterar credenciales.
- No instalar dependencias.
- No inicializar Git.
- No desactivar las comprobaciones de claves foráneas.
- No realizar pruebas destructivas sobre plakoro.
- No modificar las reglas del juego.

Si detectas un defecto en el importador, documenta el problema y detén la tarea antes de corregirlo.

## 13. Documentación

Actualiza DATABASE.md, PROJECT_STATUS.md y DECISIONS.md con los resultados realmente comprobados.

Mantén pendiente de ratificación la propuesta de eliminación lógica.

## 14. Entregable

Genera docs/tasks/TASK_REPORT.md incluyendo:

1. Estado de ejecución.
2. Comprobaciones previas.
3. Resultado del respaldo.
4. Resultado de las pruebas locales.
5. Salida de la primera importación.
6. Tabla de las 36 asociaciones registradas.
7. Salida de la segunda importación.
8. Comprobación de idempotencia.
9. Resultados individuales de I01 a I10.
10. Balance energético por personaje.
11. Comparación de cantidades y huellas.
12. Archivos creados o modificados.
13. Errores y limitaciones.
14. Decisiones técnicas adicionales.
15. Tareas pendientes.

Distingue las pruebas unitarias, simuladas y de integración real.

No declares aprobadas pruebas que no hayan sido ejecutadas.

Finaliza mostrando el resumen y espera autorización antes de implementar DiceService.js.