# Decisiones de diseño

## 18.7.9-A · Configuración predeterminada por personaje

**Aprobada en la consigna de la tarea.** Cada personaje tendrá una plantilla administrativa de chips. Al desbloquearlo, el sistema copiará la selección y los números de dado al perfil del jugador. Modificar posteriormente la plantilla debe conservar tanto las copias iniciales como las configuraciones personalizadas existentes.

La plantilla se guarda en `personaje_chip_predeterminado`. Los perfiles guardan su selección en `perfil_chip`. Ambas tablas identifican chips del catálogo `personaje_chip`. La copia al perfil queda pendiente.

## 18.7.9-C · Identidad de los chips en las plantillas

Los tres archivos de `database/dados/` definen las selecciones aprobadas en `configuracion_predeterminada`. Dentro de cada personaje, el tipo, la composición y el número de `ejemplar` identifican cada chip. Para los cuadrados mixtos se consideran equivalentes ambos órdenes de los elementos.

La [resolución de ejemplares](DATABASE.md#resolución-de-ejemplares) cuenta también los chips inactivos al ordenar las coincidencias. Si el ejemplar seleccionado o alguno de sus elementos está inactivo, se rechaza la configuración. Así se evita que otro chip ocupe su lugar.

## 18.7.9-D · Importación de plantillas

La plantilla es obligatoria. El importador conserva asociaciones correctas y solo agrega las faltantes. Una asociación adicional o asignada a otro dado cancela la transacción de todos los personajes. Esta política protege las configuraciones existentes frente a sobrescrituras automáticas.

## 18.7.9-E · Verificación de la separación entre plantilla y perfil

La importación en MySQL confirmó las 36 asociaciones de la instancia de referencia. La repetición preservó el contenido de las 26 tablas. En un esquema aislado, el importador también conservó una selección personalizada distinta de la plantilla. Los nueve perfiles de desarrollo siguen sin inicializar sus chips. La carga de plantillas no determina cómo tratar esos perfiles.

## 18.7.9-C · Propuesta de eliminación lógica para V1

**Pendiente de ratificación definitiva por el usuario.** Arquitectura propone usar el campo `activo` de `personajes` y `personaje_chip` para retirar personajes y chips sin eliminarlos físicamente. La propuesta responde al error 1451 observado en las [pruebas de borrado](tasks/history/018_7_9_B.md). Se conservan las claves foráneas y restricciones actuales. Todavía no hay operaciones administrativas de desactivación implementadas.

## Selecciones aprobadas para la instancia actual

Cada celda recoge cuatro valores de `id_chip` del entorno MySQL indicado en la tarea. Se conservan como referencia documental para esa instancia. Al preparar una carga para otra instalación se deberá identificar allí cada chip correspondiente, sin asumir que los valores autoincrementales coincidan.

| Personaje | Dado 1 | Dado 2 | Dado 3 |
| --- | --- | --- | --- |
| Venusaur | 37, 40, 46, 47 | 38, 42, 48, 49 | 39, 44, 50, 51 |
| Charizard | 19, 27, 28, 29 | 20, 26, 30, 31 | 21, 23, 32, 33 |
| Blastoise | 1, 9, 10, 11 | 2, 6, 12, 13 | 3, 7, 14, 17 |

Las [reglas de los Enekoro](GAME_RULES.md) determinan las caras a partir del tipo y el orden de los chips.

## Pendiente

La decisión cubre los nuevos desbloqueos. Falta definir el tratamiento de los perfiles que ya existen sin chips equipados y qué hacer si al desbloquear falta una plantilla válida.
