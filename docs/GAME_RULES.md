# Reglas de Plakoro

Plakoro es un juego web para dos jugadores que se enfrentan por turnos. Las reglas de los Enekoro y la configuración inicial proceden de la tarea 18.7.9-A.

## Enekoro

Cada personaje tiene tres dados de seis caras. La distribución se aplica a cada dado.

| Cara | Contenido |
| --- | --- |
| 1 | Energía principal fija del personaje |
| 2 | Energía complementaria fija del dado |
| 3 y 4 | Un chip circular por cara, con una unidad de energía cada uno |
| 5 y 6 | Un chip cuadrado por cara, con dos unidades de energía cada uno |

Cada personaje dispone de 9 chips circulares y 9 cuadrados. Una configuración completa utiliza **12 chips distintos**, 6 circulares y 6 cuadrados. Cada dado lleva dos de cada tipo. Dentro de cada dado y tipo, el menor `id_chip` ocupa la primera cara del par y el mayor ocupa la segunda.

`NORMAL` representa un requisito energético flexible de un ataque. Ninguna cara fija ni chip puede producir ese símbolo.

## Caras fijas de los catálogos actuales

| Personaje | Cara 1 en los tres dados | Cara 2 del dado 1 | Cara 2 del dado 2 | Cara 2 del dado 3 |
| --- | --- | --- | --- | --- |
| Venusaur | PLANTA | LUCHA | SINIESTRO | ACERO |
| Charizard | FUEGO | VOLADOR | DRAGON | ELECTRICO |
| Blastoise | AGUA | ACERO | LUCHA | PSIQUICO |

Los códigos proceden de `database/dados/*.json`. El importador `server/scripts/seedDados.js` verifica que los tres complementos sean distintos entre sí y del elemento principal. En el inventario exige tres circulares principales, seis circulares secundarios distintos, cinco cuadrados dobles principales y cuatro cuadrados de cobertura. Estos conteos describen los 18 chips disponibles.

## Configuración del jugador

La [decisión aprobada](DECISIONS.md) establece que al desbloquear un personaje se copiará la plantilla administrativa al perfil. Las ediciones posteriores de la plantilla dejarán intactas las configuraciones de los jugadores.

## Ataques equipados

En la implementación actual, `AttackService.js` exige exactamente cuatro ataques distintos, activos y compatibles con el personaje, con elementos activos. El orden elegido fija las posiciones de 1 a 4. El servicio impide cambiar los ataques mientras el usuario tenga una participación activa en una partida.

## Cambios de configuración durante partidas

Criterio implementado en 18.7.10-B mediante `ProfileGuard`, compartido por AttackService y DiceService. Se aplica a todo el usuario, incluso al modificar otro perfil, con independencia de la conexión y del estado de participación. Estar únicamente en una sala no bloquea. Las consultas, los favoritos y los motes conservan su comportamiento existente.

| Situación | Modificar ataques y Enekoro | Modificar favoritos |
| --- | --- | --- |
| PREPARACION | Bloquear | Permitir |
| EN_CURSO | Bloquear | Permitir |
| EN_CURSO con desconexión | Bloquear | Permitir |
| FINALIZADA | Permitir | Permitir |
| CANCELADA | Permitir | Permitir |
| Sin partida activa | Permitir | Permitir |

Se aprobó restablecer los Enekoro de un perfil propio con la plantilla vigente. La función interna existe y su ruta HTTP está pendiente. El restablecimiento es una modificación y está sujeto al mismo bloqueo.

## Acceso y disponibilidad en V1

Las solicitudes protegidas requieren una cuenta activa y se resuelven con la identidad y los roles vigentes en MySQL. La política de eliminación lógica conserva los registros. Los usuarios se gestionan mediante su estado de cuenta y los recursos que tienen `activo` se retiran mediante ese atributo.

## Pendiente de definición o confirmación

Quedan pendientes la secuencia completa de una tirada durante el turno, el procedimiento para resolver los costes flexibles y la resolución de daño y efectos en combate. Los catálogos y las tablas de partida por sí solos no especifican el procedimiento completo.
