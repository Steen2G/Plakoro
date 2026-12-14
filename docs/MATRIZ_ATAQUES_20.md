# Matriz del catálogo · 020_03

Identificadores observados en QA, sin dependencia de su numeración en otra instalación. El motor contrasta cada captura con los JSON de database/ataques. La correspondencia técnica de caras usa el orden de validación de seedAtaques, equiprobable del 1 al 6. De pie, de cabeza, lado izquierdo, lado derecho, boca arriba y boca abajo. Cada fila tiene una prueba «Catálogo · nombre» en Rules20.test.js.

Tras cubrir energía y resolver confusión, el daño directo suma debilidad una vez. Solo las orientaciones indicadas disparan el efecto posicional. Las restricciones adicionales de Giro Fuego y retroceso se ejecutan al tener éxito independientemente de la cara. El primer daño letal corta la secuencia. Salvo indicación expresa no hay consumo limitado ni persistencia del efecto. Los estados principales siguen las ventanas de GAME_RULES.

| ID | Ataque | Elemento · tipo | Coste | Base | Restricción o acción adicional | Caras | Efecto, destino y orden | Estado |
|---|---|---|---|---|---|---|---|---|
| 1 | Pistola de agua | AGUA · DANIO | 1 AGUA | 10 | — | 1, 3, 4 | Suma al daño directo en orientación válida (+10 al rival) | Verificado en dominio |
| 2 | Burbujas | AGUA · DANIO | 2 AGUA | 20 | — | 3, 4, 5 | Suma al daño directo en orientación válida (+10 al rival) | Verificado en dominio |
| 3 | Aqua Aro | AGUA · EFECTO | 2 AGUA | 0 | — | 1, 2, 3, 4, 5, 6 | Curación propia al cierre, tres veces desde el uso, reinicia (+20) | Verificado en dominio |
| 4 | Surf | AGUA · DANIO | 2 AGUA | 20 | — | 1, 3, 4, 5 | Suma al daño directo en orientación válida (+20 al rival) | Verificado en dominio |
| 5 | Hidrobomba | AGUA · DANIO | 4 AGUA | 40 | — | 1, 5 | Suma al daño directo en orientación válida (+20 al rival) | Verificado en dominio |
| 6 | Ascuas | FUEGO · DANIO | 1 FUEGO | 10 | — | 1, 3, 4 | Daño al rival y luego quemado si coincide y está libre | Verificado en dominio |
| 7 | Puño Fuego | FUEGO · DANIO | 2 FUEGO | 20 | — | 1, 5, 6 | Suma al daño directo en orientación válida (+10 al rival) | Verificado en dominio |
| 8 | Giro Fuego | FUEGO · DANIO | 2 FUEGO | 10 | Aplica quemado al rival | 1, 2, 5, 6 | Suma al daño directo en orientación válida (+10 al rival) | Verificado en dominio |
| 9 | Lanzallamas | FUEGO · DANIO | 2 FUEGO | 20 | — | 1, 3, 4, 5 | Suma al daño directo en orientación válida (+20 al rival) | Verificado en dominio |
| 10 | Envite Ígneo | FUEGO · DANIO | 4 FUEGO | 50 | Después del daño rival, retroceso propio 20 | 3, 4 | Daño al rival y luego quemado si coincide y está libre | Verificado en dominio |
| 11 | Doble filo | NORMAL · DANIO | 1 ELEMENTO_PROPIO + 1 NORMAL | 30 | Después del daño rival, retroceso propio 10 | 1, 5 | Suma al daño directo en orientación válida (+20 al rival) | Verificado en dominio |
| 12 | Descanso | NORMAL · EFECTO | 1 NORMAL | 0 | Una ejecución exitosa por partida | 1, 2, 3, 4, 5, 6 | Curación total, quitar confusión, sustituir por dormido y moneda al cierre | Verificado en dominio |
| 13 | Látigo Cepa | PLANTA · DANIO | 1 PLANTA | 10 | — | 1, 5 | Suma al daño directo en orientación válida (+10 al rival) | Verificado en dominio |
| 14 | Hojas Navaja | PLANTA · DANIO | 2 PLANTA | 20 | — | 1, 5, 6 | Suma al daño directo en orientación válida (+20 al rival) | Verificado en dominio |
| 15 | Drenadoras | PLANTA · EFECTO | 2 PLANTA | 0 | — | 1, 2, 3, 4, 5, 6 | Tres cierres del rival sin renovar, daño 10 y luego cura 10 al origen | Verificado en dominio |
| 16 | Hierba Lazo | PLANTA · DANIO | 2 PLANTA | 10 | — | 1, 2, 3, 4, 5, 6 | Base más 10 por PLANTA obtenida, incluida la asignada | Verificado en dominio |
| 17 | Giga Drenado | PLANTA · DANIO | 4 PLANTA | 40 | — | 1, 2, 3, 4, 5, 6 | Daño al rival y después cura 20 propios con tope | Verificado en dominio |

## Aplicación de D20-11

Ascuas y Envite Ígneo por orientación y Giro Fuego por ejecución intentan aplicar QUEMADO (PRINCIPAL). Un principal existente impide el alta sin renovación. Descanso sustituye expresamente el principal por DORMIDO, elimina CONFUNDIDO (ESPECIAL) y respeta los APLICADO. Drenadoras y Aqua Aro son APLICADO, independientes entre sí. Los 17 ataques no originan PARALISIS, ENVENENADO ni CONFUNDIDO. Para verificar esas combinaciones se usan escenarios controlados fuera de producción.
