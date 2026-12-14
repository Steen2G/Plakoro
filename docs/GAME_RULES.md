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

Se aprobó restablecer los Enekoro de un perfil propio con la plantilla vigente. La función y su ruta HTTP están implementadas en 18.8. El restablecimiento es una modificación y está sujeto al mismo bloqueo.

## Acceso y disponibilidad en V1

Las solicitudes protegidas requieren una cuenta activa y se resuelven con la identidad y los roles vigentes en MySQL. La eliminación lógica de cuentas y catálogo conserva esos registros. La eliminación de salas tiene alcance propio. Los usuarios se gestionan mediante su estado de cuenta y los recursos que tienen `activo` se retiran mediante ese atributo.

## Salas y partidas · Diseño aprobado, persistencia en 19.12

### 19.11.1 · Modalidades

Solo PRIVADA_1V1, con modalidad inmutable, autenticación y código de invitación. PUBLICA_1V1 y TORNEO_PRIVADO quedan para el futuro.

- Salas privadas ordinarias exclusivamente 1 contra 1.
- Sin espectadores.
- Sin matchmaking.
- Sin clasificación competitiva.
- Sin transferencia del rol de host.
- Las salas privadas de torneo podrán contemplar espectadores en etapas futuras.
- No implementar estructuras de torneos anticipadamente.

### 19.11.2 · Membresía, capacidad y eliminación

- Máximo una sala abierta por usuario.
- Máximo dos participantes por sala ordinaria.
- Exactamente un host por sala existente.
- Máximo un invitado.
- No permitir espectadores.
- La desconexión temporal conserva la membresía.
- No permitir membresías duplicadas.
- No permitir ingresos incompatibles con partidas activas.
- El invitado no adquiere permisos de host.
- El código de invitación no sustituye la autenticación. Consta de doce caracteres elegidos uniforme e independientemente mediante generación criptográficamente segura del alfabeto `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (32 símbolos, 60 bits de entropía).
- El código es único entre salas existentes y válido durante toda la vida de la sala. No hay regeneración manual ni registro histórico permanente de códigos eliminados.
- Crear e ingresar son operaciones atómicas con revalidación transaccional. Recuperar una membresía existente es idempotente. Cada nueva membresía comienza en NO_PREPARADO.
- El host no puede expulsar unilateralmente al invitado. Si el host sale del lobby, terminan ambas membresías, se elimina la sala y el invitado vuelve al menú principal.
- Las solicitudes repetidas no deben duplicar membresías.
- La salida del invitado conserva la sala mientras exista el host.
- La salida del host implica eliminación completa de la sala.
- Eliminar físicamente las salas sin miembros.
- No conservar salas cerradas como registros históricos funcionales.

La eliminación definitiva alcanza las dependencias de la sala (DF19-16 a DF19-18).

La eliminación de una sala comprende:

- Registro de sala.
- Membresías.
- Partidas activas y terminadas.
- Participantes de partidas.
- Turnos.
- Ataques ejecutados.
- Tiradas.
- Estados alterados.
- Efectos temporales.
- Eventos.
- Logs.
- Snapshots.
- Historial funcional.
- Cachés funcionales recuperables.
- Temporizadores asociados.
- Autorizaciones y suscripciones correspondientes.

No eliminar:

- Usuarios.
- Personajes.
- Perfiles personales.
- Ataques del catálogo.
- Chips.
- Configuraciones personales.
- Favoritos.
- Desbloqueos.

La eliminación deberá ser atómica y no dejar registros huérfanos.

Diferenciar la eliminación funcional de registros respecto del borrado físico de respaldos, binlogs y otros mecanismos internos de infraestructura.

### 19.11.3 · Preparación y privacidad

- Cada jugador selecciona privadamente uno de sus perfiles autorizados.
- La configuración estratégica debe ser válida antes de marcar PREPARADO.
- El servidor verifica propiedad, disponibilidad y desbloqueo del personaje.
- Cada perfil válido contiene cuatro ataques y tres Enekoro configurados conforme a las reglas vigentes.
- La selección del personaje permanece privada durante el lobby.
- Los ataques seleccionados permanecen privados durante el lobby.
- Los Enekoro permanecen privados durante el lobby.
- El rival puede conocer el estado de preparación, pero no la configuración estratégica.
- Ambos participantes deben estar PREPARADO para iniciar.
- Ambos deben estar efectivamente conectados al autorizar el inicio.
- Únicamente el host puede iniciar.
- El host puede prepararse antes del ingreso del invitado. La preparación es individual e idempotente. Un perfil incompleto no permite marcar PREPARADO.
- En el lobby se puede editar incluso tras prepararse. Guardar los cambios autorizados en el perfil persistente. Solo el cambio estratégico efectivo de la configuración seleccionada invalida la preparación, en la misma transacción. Editar otro perfil o desconectarse temporalmente no la invalida.
- El servidor oculta también el identificador del perfil y el mote en el lobby. Solo tras confirmar la creación revela personaje, mote, estadísticas públicas y los cuatro ataques. El mote congelado no cambia al editar el persistente. Los efectos temporales no alteran perfiles ni snapshots originales.
- Revalidar todas las condiciones y configuraciones en la transacción de creación.
- Las configuraciones equivalentes no deben invalidar innecesariamente la preparación.
- Los cambios de mote y favoritos mantienen el comportamiento autorizado.
- El servidor revalida la configuración completa al iniciar.
- La configuración de partida queda congelada mediante snapshots.
- ProfileGuard protege las configuraciones incompatibles durante partidas activas.
- Los cuatro ataques del rival serán visibles durante la partida.
- La configuración interna de los Enekoro del rival permanecerá privada.
- Los resultados de las tiradas serán públicos para ambos participantes.

DF19-29: el acceso al historial requiere membresía vigente y participación en la partida consultada.

Un nuevo invitado no puede consultar partidas disputadas exclusivamente por invitados anteriores.

La serialización deberá diferenciar información pública, privada y autorizada.

No confiar en ocultar información únicamente desde el frontend.

D19-07 queda resuelta por la alternativa B. Salir revoca el acceso al historial. Reingresar a la misma sala permite consultar de nuevo las partidas propias mientras exista.

### 19.11.4 · Salida, cierre y resultado

Pedir confirmación visual para rendirse, abandonar o cerrar voluntariamente. La rendición en PREPARACION o EN_CURSO, en cualquier turno, da victoria al rival y mantiene ambas membresías. La salida del invitado conserva código, historial y selección del host, que vuelve a NO_PREPARADO. Si abandona una partida activa, gana el host. Si abandona el host, gana el invitado, terminan ambas membresías y se elimina la sala. Notificar la victoria transitoria tras confirmar la operación. Reservar CANCELADA para invalidaciones técnicas autorizadas y excepciones sin ganador aprobadas.

- Una rendición no requiere aprobación del rival.
- Una rendición no implica abandonar el lobby.
- El host no puede cerrar una partida activa para evitar su derrota por abandono.
- No existe transferencia del host.
- Si el host abandona, el resultado transitorio no será recuperable después de eliminar la sala.
- Una cancelación técnica no asigna ganador.
- Un fallo durante la creación de partida debe producir rollback, no una partida cancelada artificialmente.
- Los resultados ya confirmados no pueden sobrescribirse mediante solicitudes posteriores.

### 19.11.5 · Reconexión y partidas sucesivas

La pérdida de la última conexión válida pausa el combate y el reloj. En lobby, al expirar el plazo se aplica la salida del miembro según su rol.

#### Parámetros definitivos

| Parámetro conceptual | Segundos |
|---|---:|
| LOBBY_RECONNECT_TIMEOUT_SECONDS | 120 |
| MATCH_RECONNECT_TIMEOUT_SECONDS | 60 |
| SERVER_RECOVERY_TIMEOUT_SECONDS | 60 |

Estos valores están expresamente aprobados por el propietario.


#### Regla definitiva de derrota por desconexión

La derrota se produce al agotar el presupuesto de reconexión si el rival permanece conectado y esperando.

El servidor aplica las siguientes condiciones.

- La desconexión inicial activa el consumo del presupuesto restante.
- La reconexión antes del vencimiento permite continuar.
- Al agotar los 60 segundos acumulados, el desconectado pierde si el rival sigue conectado.
- El rival conectado obtiene la victoria.
- No restaurar el presupuesto al reconectar.
- Restablecer el presupuesto únicamente al comenzar una nueva partida.
- Utilizar TIEMPO_AGOTADO con motivo específico de expiración de reconexión.
- Diferenciarlo del agotamiento del reloj normal de turno.

Si el invitado pierde por desconexión prolongada:

- Victoria del host conectado.
- Finalización de la membresía del invitado.
- Conservación de sala e historial.
- Estado ESPERANDO.
- Host NO_PREPARADO.

Si el host pierde por desconexión prolongada:

- Victoria transitoria del invitado conectado.
- Finalización de ambas membresías.
- Eliminación completa de la sala.
- Sin historial persistente posterior.

#### PEND-19.11-01 — RESUELTA Y APROBADA.

Si ambos están desconectados al primer vencimiento efectivo, cancelar sin ganador y eliminar atómicamente la sala con todos sus registros funcionales, sin esperar al segundo vencimiento. Se aplica tanto a vencimientos simultáneos como diferentes. No hay victoria para un desconectado. No quedan historial, logs, snapshots ni dependencias. La cancelación conceptual no requiere conservar una fila intermedia.

#### Conexiones múltiples

- Un usuario puede mantener varias conexiones válidas.
- Todas representan una única identidad y membresía.
- No ocupan puestos adicionales.
- No conceden acciones adicionales.
- Solo la pérdida de la última conexión válida constituye desconexión efectiva.
- La autenticación y autorización deben mantenerse vigentes.

#### Recuperación del servidor

- MySQL es la fuente de verdad.
- Los identificadores Socket.IO anteriores al reinicio no se reutilizan.
- Conservar salas, membresías, snapshots y partidas activas.
- Conceder 60 segundos de recuperación especial.
- No consumir presupuesto individual durante dicho periodo.
- Conservar el tiempo consumido antes de la interrupción.
- Permitir recuperación anticipada cuando ambos participantes estén conectados y sincronizados.
- Al finalizar el periodo especial, continuar los plazos correspondientes a los usuarios ausentes.

La persistencia y la recuperación de plazos se describen en [arquitectura](ARCHITECTURE.md).

#### Partidas sucesivas

- Cada partida tendrá identificador propio.
- Numeración consecutiva dentro de la sala.
- Máximo una partida activa por sala.
- Nuevos snapshots.
- Nueva determinación aleatoria del jugador inicial.
- Condiciones iniciales independientes.
- Sin transferencia de estados alterados, efectos temporales o PS restantes.
- Conservación de perfiles seleccionados.
- Ambos jugadores vuelven a NO_PREPARADO.
- No iniciar revanchas automáticamente.
- El historial permanece únicamente mientras exista la sala.

### 19.11.6 · Estados

La [arquitectura](ARCHITECTURE.md) recoge las cinco máquinas, los vencimientos y los invariantes. Véase el [registro funcional](DECISIONS.md).

## PS autorizados en 19.12

Venusaur, Charizard y Blastoise tienen 120 PS máximos base. Nuevos personajes reciben 120 por defecto y admiten otros valores positivos, incluidos superiores. El snapshot conserva la base capturada. Los PS actuales permanecen entre cero y el máximo efectivo de la partida, inclusive. Los futuros efectos sobre el máximo efectivo no modificarán catálogo, perfil ni captura. No se determina aún el incremento ni el ajuste de PS actuales por evolución o pasivas.

## Combate aprobado en 020_01 y 020_02

Los tres personajes parten de 120 PS máximos base. Cada jugador mantiene cuatro ataques públicos y tres Enekoro de configuración privada. Se usan dos en el primer turno del jugador inicial y tres en turnos normales. El cuarto dado de posición, Pokédado, resuelve condiciones especiales. Las tiradas confirmadas son públicas para ambos. Sin fallo crítico. Si falta energía, el ataque no se realiza. NORMAL admite energía de cualquier elemento y nunca aparece en una cara. Puede existir una debilidad elemental. Los cambios de combate se limitan a la partida. Quedan fuera evoluciones y pasivas.

| Estado | Regla |
|---|---|
| Parálisis | Impide atacar y tirar dados. Se elimina automáticamente en el turno correspondiente. |
| Quemado | Causa 20 de daño y se elimina automáticamente en el turno correspondiente. |
| Envenenado | Causa 10 por turno. Al final del turno propio, cara lo elimina. |
| Dormido | Impide atacar. Al final del turno propio, cara lo elimina. |
| Confundido | Permite declarar y tirar. Después de los dados y solo con energía suficiente, cara elimina la confusión y permite ejecutar normalmente. Cruz conserva el estado, cancela ataque y Pokédado y causa 20 de daño propio. |

El servidor elige al inicial. Se declaran ataques permitidos dentro de los 45 segundos y se solicita la tirada sin reiniciar el reloj. Turno global 1 usa Enekoro 1 y 2. Los demás usan 1, 2 y 3. A cada intento se añade un Pokédado de seis caras equiprobables. Cada símbolo se cuenta una vez. Cubrir primero elementos específicos, incluido ELEMENTO_PROPIO según la captura, y después NORMAL. Descartar sobrantes salvo la consulta expresa de energía obtenida por Hierba Lazo. Si falta energía, cerrar sin moneda de confusión.

Sumar 20 de debilidad al daño directo coincidente. Ninguna fuente indirecta recibe ese incremento. Al llegar a cero PS se termina inmediatamente, sin retroceso, curación, monedas ni acciones pendientes. Cada ataque sigue su [definición y orden](MATRIZ_ATAQUES_20.md). Confusión es independiente. Los otros cuatro estados principales son exclusivos. Rechazar otro principal sin renovar el anterior salvo la sustitución expresa de Descanso. Parálisis y quemado afectan una vez y se retiran al inicio del turno propio posterior al afectado.

El cierre es automático por ejecución, fallo, cancelación, impedimento o tiempo agotado. Vencer pierde el turno. Aplicar en orden estado principal, Drenadoras y Aqua Aro. Quemado o veneno causan daño al final del turno propio. Tras sobrevivir al veneno o terminar dormido se tira la moneda, incluso al usar Descanso. Drenadoras quita 10 y después cura 10 al origen por tres cierres del afectado sin renovación. Aqua Aro cura 20 durante tres cierres propios contando el primero desde su uso y reinicia el contador al reaplicar. Toda curación respeta el máximo. Si la partida sigue activa pasa al rival. Las pausas conservan el saldo. [Decisiones D20](DECISIONS.md).

## D20-11 · Coexistencia de estados

| Categoría | Códigos vigentes | Con PRINCIPAL | Con ESPECIAL | Con APLICADO |
|---|---|---|---|---|
| PRINCIPAL | ENVENENADO, QUEMADO, PARALISIS, DORMIDO | Máximo uno, sin renovar | Sí | Sí |
| ESPECIAL | CONFUNDIDO | Sí | Sin duplicar CONFUNDIDO | Sí |
| APLICADO | DRENADORAS, ACUAARO | Sí | Sí | Ambos simultáneos |

Un personaje puede tener cuatro estados a la vez con el catálogo vigente. Rechazar un principal no altera los demás. Descanso puede sustituir el principal por DORMIDO y quitar CONFUNDIDO. Conserva los aplicados. Drenadoras no renueva su duración y Aqua Aro la reinicia al volver a usarse. No hay una regla común de acumulación para efectos futuros.

Si el turno propio afectado es el 2, la parálisis lo omite o el quemado causa 20 al cierre. Durante el turno 3 del rival el estado sigue presente. Expira al comenzar el turno 4 del afectado. No se tira por confusión al omitir el ataque. Tanto la omisión como el vencimiento conservan el orden de cierre y el corte por daño letal.
