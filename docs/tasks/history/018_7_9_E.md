# Informe de la tarea 18.7.9-E

## 1. Estado de ejecución

**Importación completada en MySQL.** Se registraron las 36 asociaciones aprobadas. La segunda ejecución conservó el contenido de las 26 tablas. Solo cambió `personaje_chip_predeterminado` respecto al inicio. Se superaron las diez pruebas de integración y se retiró el esquema aislado. No se inicializaron perfiles reales.

## 2. Comprobaciones previas

El 12 de diciembre de 2026 a las 08:32:51, hora de Ciudad de México, se verificó la conexión del proyecto a `plakoro`, MySQL 26.7.0. Se compararon conteos y huellas con la medición de 18.7.9-B sin discrepancias.

- 26 tablas InnoDB y 161 filas. La plantilla y `perfil_chip` estaban vacías. Había nueve perfiles, 18 caras fijas y 54 chips activos de 54.
- Blastoise, Charizard y Venusaur estaban activos. Se verificaron la tabla de plantillas, `uq_personaje_chip (id_pj, id_chip)`, la primaria compuesta, las dos claves foráneas y el intervalo del dado.
- Se comprobaron las 50 claves foráneas mediante búsquedas de referencias sin padre, respetando los campos opcionales y las claves compuestas. Cero huérfanos al inicio y al cierre. Las comprobaciones de claves permanecieron habilitadas.

## 3. Respaldo previo

`mysqldump` terminó con código 0 a las 08:32:59. Se guardó `database/backups/plakoro_20261212_083259.sql` en el directorio local de acceso restringido. Tamaño de 53587 bytes. Se verificaron la selección de la base, las 26 definiciones, las 161 inserciones individuales, las cantidades por tabla, el marcador final y la lectura del archivo. El SHA-256 coincidió antes de ambas ejecuciones y al cierre.

`FF30FC22913634015BF61051B80969B5E9F89FA13FC5BCD9B1E1D10E0934E068`

Se incluyeron rutinas, disparadores y eventos con lectura transaccional. No se publicó ni restauró el respaldo.

## 4. Pruebas locales

Desde la raíz se ejecutaron ambos comandos con código de salida 0.

```powershell
node --check server/scripts/seedDados.js
node --test --test-reporter=spec server/tests/seedDados.test.js
```

Sintaxis válida. El segundo comando completó 26 pruebas, sin fallos, omisiones ni cancelaciones. Incluye pruebas unitarias de validación, pruebas con conexiones simuladas y revisión estática de la ausencia de acceso a perfiles. Las pruebas reales con MySQL se detallan aparte.

## 5. Primera importación

Desde `server/`, `npm run seed:dados` terminó con código 0.

```text
> server@1.0.0 seed:dados
> node scripts/seedDados.js

◇ injected env (9) from .env
========================================
 IMPORTADOR DE ENEKORO - PLAKORO
========================================
[OK] Blastoise: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.
[OK] Charizard: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.
[OK] Venusaur: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.
----------------------------------------
IMPORTACIÓN COMPLETADA
----------------------------------------
Personajes procesados: 3
Caras fijas insertadas: 0
Caras fijas conservadas: 18
Custom Chips insertados: 0
Custom Chips conservados: 54
Configuraciones predeterminadas procesadas: 3
Asociaciones predeterminadas insertadas: 36
Asociaciones predeterminadas conservadas: 0
Configuraciones predeterminadas validadas: 3
========================================
```

## 6. Asociaciones registradas

Se consultó la plantilla junto con personajes, chips y elementos. Para una comprobación independiente se agruparon las filas del catálogo de cada personaje por tipo y códigos de energía sin distinguir el orden de las parejas. Se ordenaron por identificador ascendente y se eligió la posición de cada ejemplar del JSON sin llamar al resolutor del importador. Las 36 referencias coincidieron con MySQL y con los identificadores de referencia de esta instancia.

Cada personaje tiene 12 identificadores distintos, seis circulares y seis cuadrados, y deja seis chips sin seleccionar. Los nueve dados tienen dos de cada tipo. Se comprobó la pertenencia y actividad de personajes, chips y elementos. La cara se dedujo por orden ascendente dentro de cada tipo.

| Personaje | Dado | Cara | id_chip | Tipo | Energía |
| --- | ---: | ---: | ---: | --- | --- |
| Blastoise | 1 | 3 | 1 | CIRCULAR | AGUA |
| Blastoise | 1 | 4 | 9 | CIRCULAR | ACERO |
| Blastoise | 1 | 5 | 10 | CUADRADO | AGUA/AGUA |
| Blastoise | 1 | 6 | 11 | CUADRADO | AGUA/AGUA |
| Blastoise | 2 | 3 | 2 | CIRCULAR | AGUA |
| Blastoise | 2 | 4 | 6 | CIRCULAR | LUCHA |
| Blastoise | 2 | 5 | 12 | CUADRADO | AGUA/AGUA |
| Blastoise | 2 | 6 | 13 | CUADRADO | AGUA/AGUA |
| Blastoise | 3 | 3 | 3 | CIRCULAR | AGUA |
| Blastoise | 3 | 4 | 7 | CIRCULAR | PSIQUICO |
| Blastoise | 3 | 5 | 14 | CUADRADO | AGUA/AGUA |
| Blastoise | 3 | 6 | 17 | CUADRADO | AGUA/PSIQUICO |
| Charizard | 1 | 3 | 19 | CIRCULAR | FUEGO |
| Charizard | 1 | 4 | 27 | CIRCULAR | VOLADOR |
| Charizard | 1 | 5 | 28 | CUADRADO | FUEGO/FUEGO |
| Charizard | 1 | 6 | 29 | CUADRADO | FUEGO/FUEGO |
| Charizard | 2 | 3 | 20 | CIRCULAR | FUEGO |
| Charizard | 2 | 4 | 26 | CIRCULAR | DRAGON |
| Charizard | 2 | 5 | 30 | CUADRADO | FUEGO/FUEGO |
| Charizard | 2 | 6 | 31 | CUADRADO | FUEGO/FUEGO |
| Charizard | 3 | 3 | 21 | CIRCULAR | FUEGO |
| Charizard | 3 | 4 | 23 | CIRCULAR | ELECTRICO |
| Charizard | 3 | 5 | 32 | CUADRADO | FUEGO/FUEGO |
| Charizard | 3 | 6 | 33 | CUADRADO | FUEGO/ELECTRICO |
| Venusaur | 1 | 3 | 37 | CIRCULAR | PLANTA |
| Venusaur | 1 | 4 | 40 | CIRCULAR | FUEGO |
| Venusaur | 1 | 5 | 46 | CUADRADO | PLANTA/PLANTA |
| Venusaur | 1 | 6 | 47 | CUADRADO | PLANTA/PLANTA |
| Venusaur | 2 | 3 | 38 | CIRCULAR | PLANTA |
| Venusaur | 2 | 4 | 42 | CIRCULAR | LUCHA |
| Venusaur | 2 | 5 | 48 | CUADRADO | PLANTA/PLANTA |
| Venusaur | 2 | 6 | 49 | CUADRADO | PLANTA/PLANTA |
| Venusaur | 3 | 3 | 39 | CIRCULAR | PLANTA |
| Venusaur | 3 | 4 | 44 | CIRCULAR | ACERO |
| Venusaur | 3 | 5 | 50 | CUADRADO | PLANTA/PLANTA |
| Venusaur | 3 | 6 | 51 | CUADRADO | PLANTA/LUCHA |

## 7. Segunda importación

Desde `server/`, `npm run seed:dados` terminó con código 0.

```text
> server@1.0.0 seed:dados
> node scripts/seedDados.js

◇ injected env (9) from .env
========================================
 IMPORTADOR DE ENEKORO - PLAKORO
========================================
[OK] Blastoise: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.
[OK] Charizard: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.
[OK] Venusaur: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.
----------------------------------------
IMPORTACIÓN COMPLETADA
----------------------------------------
Personajes procesados: 3
Caras fijas insertadas: 0
Caras fijas conservadas: 18
Custom Chips insertados: 0
Custom Chips conservados: 54
Configuraciones predeterminadas procesadas: 3
Asociaciones predeterminadas insertadas: 0
Asociaciones predeterminadas conservadas: 36
Configuraciones predeterminadas validadas: 3
========================================
```

## 8. Comprobación de idempotencia

Tras la primera carga se midieron 197 filas. Se repitió la medición justo antes de la segunda ejecución y se verificó de nuevo el respaldo. Tras la segunda carga y al cierre coincidieron los 26 conteos y las 26 huellas de contenido con los de la primera carga. Se repitieron la resolución independiente y la reconstrucción de dados al cierre con idénticos resultados.

## 9. Integración real en MySQL

Se creó el esquema desechable `plk_test_e_9d1cae3514765b70a7a09fa0` con nueve tablas. Se copiaron las definiciones necesarias y únicamente nombres y códigos de elementos y personajes del catálogo. Los identificadores se generaron localmente. Todos los datos de usuario y de perfil fueron sintéticos. Se verificó que las referencias quedaran dentro del esquema.

Antes de cada caso y de cada llamada al importador se comprobó `DATABASE()` contra el nombre aleatorio creado, distinto de `plakoro`, además de las comprobaciones de claves foráneas y el modo de confirmación automática. Se invocó la función exportada con un adaptador sobre una conexión real para observar las escrituras antes de la reversión. MySQL ejecutó las consultas, confirmaciones y reversiones. Se verificó la identidad del esquema y sus tablas antes de retirarlo y se confirmó su ausencia al cierre.

| Caso | Resultado | Evidencia |
| --- | --- | --- |
| I01 | Aprobada | Con elementos y personajes disponibles y las tres tablas de dados vacías, se insertaron 18 caras, 54 chips y 36 asociaciones. |
| I02 | Aprobada | Segunda ejecución sin cambios en las nueve tablas. Se conservaron las 36 asociaciones. |
| I03 | Aprobada | Se retiraron las cuatro asociaciones del primer dado de Venusaur. Se conservaron 32 y se completaron las cuatro faltantes. |
| I04 | Aprobada | Se rechazó un chip de Venusaur asignado al dado 2 en lugar del 1. |
| I05 | Aprobada | Se rechazó una asociación adicional que elevaba el total a 37. |
| I06 | Aprobada | Se rechazó un chip seleccionado inactivo. |
| I07 | Aprobada | Se rechazó el elemento PLANTA inactivo. |
| I08 | Aprobada | Un conflicto en Venusaur revirtió las escrituras de Blastoise y Charizard. Véase la evidencia inferior. |
| I09 | Aprobada | Tras corregir el dato sintético se insertaron 24 asociaciones y se conservaron 12. Se cotejaron las 36 por composición y ejemplar con identificadores distintos de desarrollo, entre 1037 y 1123. |
| I10 | Aprobada | Se creó un usuario sintético, su desbloqueo y un perfil con los 12 chips de Venusaur desplazados al siguiente dado de forma cíclica. Las 12 asignaciones diferían de la plantilla. Se conservaron las nueve tablas completas. |

### Evidencia de reversión

Las ternas indican caras fijas, chips y asociaciones. La primera medición de cada prueba incluye la condición de conflicto preparada en el esquema desechable. En cada caso se compararon por separado los conteos y las huellas de las nueve tablas. Se muestra el SHA-256 del conjunto de huellas por tabla, idéntico antes y después.

| Caso | Antes | Dentro de la transacción | Tras ROLLBACK | SHA-256 común |
| --- | --- | --- | --- | --- |
| I04 | 18 / 54 / 36 | 18 / 54 / 36 | 18 / 54 / 36 | `4AC2D165AF3D8EBCCAEE5B5576270C49621BF9BC07F3D2B2772A8F715FE76CE4` |
| I05 | 18 / 54 / 37 | 18 / 54 / 37 | 18 / 54 / 37 | `428A09F23904B7699A2BDDFB4796C63630A9C123AACB45BDE7BA791AFBFB4D85` |
| I06 | 18 / 54 / 36 | 18 / 54 / 36 | 18 / 54 / 36 | `82D0E4FB1DD1A67FF13C6E2EA2E582C99B279010884AF0B0489452D56E77E27D` |
| I07 | 18 / 54 / 36 | 18 / 54 / 36 | 18 / 54 / 36 | `E1FBADA2AC981773FDEA5F1C9CF07312F68168F5265D62DE749012D2AEED8EBF` |
| I08 | 6 / 18 / 12 | 18 / 54 / 36 | 6 / 18 / 12 | `69DADCB5C89BF2EDAC83704AF187829CA5B08095E1D82C785ACF13CE111AEA4F` |

En I08 se observaron 12 caras, 36 chips y 24 asociaciones adicionales dentro de la transacción antes de ejecutar la reversión real. Tras ella desaparecieron las 72 filas nuevas y se recuperó el contenido inicial. Los contadores de autoincremento quedan fuera de las huellas. La numeración puede presentar saltos al eliminar filas de prueba o revertir inserciones. No se presupone continuidad ni se atribuye un salto concreto solo a la reversión.

## 10. Balance energético

Se cotejaron las dos caras fijas de cada dado con los JSON y se añadieron las cuatro caras configurables en el orden indicado en el apartado 6. Cada circular aporta una unidad y cada cuadrado dos. Ninguna energía fue `NORMAL`.

| Personaje | Dados | Caras | Principal | Complementaria | Unidades |
| --- | ---: | ---: | ---: | ---: | ---: |
| Blastoise | 3 | 18 | 17 | 7 | 24 |
| Charizard | 3 | 18 | 17 | 7 | 24 |
| Venusaur | 3 | 18 | 17 | 7 | 24 |

## 11. Comparación de cantidades y huellas

Mediciones de inicio, primera carga, segunda carga y cierre a las 08:32:51, 08:33:36, 08:33:47, 08:34:59 respectivamente. En cada lectura consistente se contó cada tabla, se calculó SHA-256 por fila sobre un arreglo JSON en orden de columna y se aplicó SHA-256 a la concatenación de las huellas ordenadas. Esto conserva las repeticiones y evita depender del orden de lectura de las filas.

| Tabla | Inicio | Primera | Segunda | Cierre | Contenido |
| --- | ---: | ---: | ---: | ---: | --- |
| `ataques` | 17 | 17 | 17 | 17 | Igual |
| `elementos` | 11 | 11 | 11 | 11 | Igual |
| `partida_ataque` | 0 | 0 | 0 | 0 | Igual |
| `partida_efecto_temporal` | 0 | 0 | 0 | 0 | Igual |
| `partida_estado` | 0 | 0 | 0 | 0 | Igual |
| `partida_evento` | 0 | 0 | 0 | 0 | Igual |
| `partida_jugador` | 0 | 0 | 0 | 0 | Igual |
| `partida_tirada_dado` | 0 | 0 | 0 | 0 | Igual |
| `partida_turno` | 0 | 0 | 0 | 0 | Igual |
| `partidas` | 0 | 0 | 0 | 0 | Igual |
| `perfil_ataque` | 4 | 4 | 4 | 4 | Igual |
| `perfil_chip` | 0 | 0 | 0 | 0 | Igual |
| `perfil_personaje` | 9 | 9 | 9 | 9 | Igual |
| `personaje_ataque` | 21 | 21 | 21 | 21 | Igual |
| `personaje_chip` | 54 | 54 | 54 | 54 | Igual |
| `personaje_chip_predeterminado` | 0 | 36 | 36 | 36 | Cambió solo en la primera carga |
| `personaje_dado_cara_fija` | 18 | 18 | 18 | 18 | Igual |
| `personaje_debilidad` | 3 | 3 | 3 | 3 | Igual |
| `personajes` | 3 | 3 | 3 | 3 | Igual |
| `roles` | 2 | 2 | 2 | 2 | Igual |
| `sala_participante` | 0 | 0 | 0 | 0 | Igual |
| `salas` | 0 | 0 | 0 | 0 | Igual |
| `usuario_ataque_favorito` | 4 | 4 | 4 | 4 | Igual |
| `usuario_personaje` | 9 | 9 | 9 | 9 | Igual |
| `usuario_rol` | 3 | 3 | 3 | 3 | Igual |
| `usuarios` | 3 | 3 | 3 | 3 | Igual |
| **Total** | **161** | **197** | **197** | **197** | **25 tablas intactas desde el inicio** |

Los 54 chips siguieron activos en todas las mediciones. Las siguientes huellas iniciales también son las de las tres mediciones posteriores salvo la de la plantilla.

```text
ataques  349351534B93E3AB19F260AB8B42A527B3A3390D86D677C49A50CC9834118802
elementos  A4968483FCFE882ADB0CBE1FAD65886BFAD3823D64AE27D118C456CD3AB2A1FA
partida_ataque  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partida_efecto_temporal  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partida_estado  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partida_evento  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partida_jugador  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partida_tirada_dado  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partida_turno  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
partidas  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
perfil_ataque  690A0A7CE1D17DA2807F750E97F13E1BE1BF31DC85822198F5C0E44DAB091D38
perfil_chip  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
perfil_personaje  20A9E8BAF0138F9F59A310C9B2241B04736F4D237367BB8D1D57BF16A02F6D7C
personaje_ataque  8B3B4FC38F9E388EE876BF78AC81F94EC18EAD01CB87C159BE98720E3D2D1055
personaje_chip  9D1C87B877F433A35A4AD916BB31316B6F11A82627DA6C6845099F37BB3A82FF
personaje_chip_predeterminado  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
personaje_dado_cara_fija  FEDBEAC7EC07376C931BEFD40434FD5A2BB34AA3D5023CF77EC6970FF6A1052B
personaje_debilidad  1F4A86E6D83B2CEC3006FF800E064C1B5C8F36435B1D588E21733FEACB55B8C5
personajes  8944BBEA8682A4EE084C3AB2F63B565539E9BA9CD4BB006B589A2A1FBE7E87B7
roles  DFEB41085B97731755768CC391A260C4DF3BA6DAA625815D8BA7D0C2771C5FF6
sala_participante  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
salas  E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855
usuario_ataque_favorito  67560A304E680A8BE2A469C506E7AB053B60D14B7F17FF9C8C696D4327DFB7C6
usuario_personaje  7F82F3759FD192342DD595DEA65262D7DA62305F2D37DB1D11EF4A35A09F5EBD
usuario_rol  41F9277253FA3BD77F3F54F3E1008AB7DC22F6535566DEEC69D27551EE1DDD9A
usuarios  6AAACFCADADCD83EFBDC2CFFA58FC907EDC7242A2416EAD98B105333BFBEEAB2
```

SHA-256 de `personaje_chip_predeterminado` tras la primera ejecución, tras la segunda y al cierre, con el mismo valor en los tres casos.

`5D070ADA0F98942E693A3E5999CE43B67197FEFCA33C830ACC463734B0C760CB`

## 12. Archivos creados o modificados

Se crearon el respaldo local indicado en el apartado 3 y la copia literal del [informe de 18.7.9-D](history/018_7_9_D.md). Se actualizaron [CURRENT_TASK.md](CURRENT_TASK.md), este informe, [DATABASE.md](../DATABASE.md), [PROJECT_STATUS.md](../PROJECT_STATUS.md) y [DECISIONS.md](../DECISIONS.md). Se conservaron el código, los catálogos y los archivos SQL originales.

## 13. Errores y limitaciones

No hubo errores inesperados ni se detectaron defectos del importador en los escenarios ejecutados. Los rechazos I04–I08 eran esperados. La verificación del respaldo no incluyó una restauración. No se hicieron pruebas de concurrencia.

## 14. Decisiones técnicas adicionales

Se emplearon comprobaciones temporales en memoria, un esquema aleatorio y secuencias iniciadas en 1001 para separar los identificadores de prueba. Se verificó la misma instancia en las mediciones y se protegieron los archivos temporales de opciones de los clientes de MySQL, retirados al terminar. Las huellas documentadas son agregadas por tabla o conjunto de tablas.

## 15. Tareas pendientes

Esperar autorización antes de implementar `DiceService.js`. Quedan pendientes la copia al desbloquear, el tratamiento de los nueve perfiles y la ratificación definitiva de la propuesta de eliminación lógica.
