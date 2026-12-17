# Campaña de 022_03

## Reproducción

Desde server con las dependencias del lock y Node 24.20. Usar el entorno aislado autorizado de la [auditoría](AUDITORIA_ETAPA_22.md). No iniciar npm start con la configuración habitual. Validar identidad, permisos y ausencia de salas mediante node tests/integration/check22.js. El control de principal usa exclusivamente lectura consistente.

- npm test incluye Beta.test.js. Comprueba configuración, origen, simulación de proxy con Secure, denegación previa a MySQL, selección de sentencias del instalador, proyección y caché de texturas.
- Seguir el procedimiento de fixtures de la auditoría para registro, integralDados, autenticacion, bloqueoPerfiles, bloqueoPerfilesHTTP e inicializarDadosPerfiles con --mysql-aislado. auditoriaDados usa --solo-lectura. dadosHTTP requiere la instancia Postman local aislada. No heredar la configuración administrativa en el servidor.
- Ejecutar npm run load:22 -- --soak sin otro proceso de presencia. La primera iteración abre cinco partidas antes de resolverlas. Se incluyen rendiciones y revanchas. Los jugadores se crean en QA y se conservan allí.
- En serie ejecutar npm run test:21 con PROFILE22=1, npm run test:22, npm run test:20 y npm run test:19. VISUAL21 opcional apunta a un directorio privado de capturas. Repetir check22.js al terminar.

## Resultados

Chrome local con MySQL QA, test:21 correcto. Dos contextos independientes a 1440 y 1080 px, comprobación adicional a 1280 × 720 y movimiento reducido. Registro, login, perfiles, preparación privada, declaración, tiradas, daño, quemado, desconexión, reinicio, respuesta perdida, resultado, paginación, revancha, salida y cierre de sesión. El 409 al restablecer dados bloqueados es esperado. Las caras se fijan solo en el proceso de prueba. Se contrastaron profundidad, orientación, ocho cartas, dos barras, animación, Pokédado y destrucción de objetos. Sin errores JS inesperados. Perfil de doce reaperturas con cinco muestras a lo largo de 61712 ms. Un canvas, 78 escuchadores, 716 a 713 nodos y heap de 7503108 a 7828764 bytes tras GC. Se revisó visualmente la arena. La captura incluye el aviso de respuesta perdida inducido por la prueba.

Carga QA real con doce identidades, rampa 2/6/12 y doce ventanas adicionales de 30 s con reconexiones. 453178 ms hasta recuperación, 23217 solicitudes medidas, 504 eventos, cinco partidas simultáneas en la primera ventana, cero errores que interrumpieran la ejecución. Máximos entre percentiles por ventana de 170,46 ms p95 y 372,28 ms p99. RSS muestreado máximo 198676 KiB. Recuperación tras 5 s con RSS 196008 KiB y heap usado 23125 KiB. Diez conexiones MySQL en pool y cola cero antes del cierre, cero sockets activos y cero reservas de Live. Tras pool.end la muestra inmediata del contador interno de conexiones aún marcó nueve, el proceso terminó con código cero. Doce sesiones válidas persistieron y la caducada se purgó. Los contadores globales de InnoDB pasaron de 0 a 272 esperas y 47646 ms acumulados. Hubo fixtures simultáneos en otros esquemas de la instancia, por lo que no se atribuyen a un solo proceso.

El ensayo remoto con TLS, proxy real y usuarios invitados requiere autorización posterior. El instalador se comprobó localmente sin ejecutar la creación persistente de beta.

## Regresión y seguridad

- npm test completó 644/644, sin omisiones. Los dos ciclos de purga SQLite conservaron 122880 bytes. La prueba de recuperación tras fallo y la separación por destino pasaron.
- test:22 aprobó 128 admisiones de 140, cancelación, reapertura, apagado, límite de 12 sockets por usuario, rotación, revocación local y global, origen, entradas excesivas y rechazo por HTTP y Socket.IO.
- test:20 detectó que la validación impedía al diagnóstico arrancar con PORT=0. Se restituyó la asignación efímera exclusivamente en local. Se añadieron aserciones sobre cero y cadena vacía. Tras la corrección pasaron 42 pruebas específicas y una regresión de 641 unitarias sin Sesiones22.test.js, ya ejecutado íntegramente y ajeno al cambio. Los recuentos se solapan.
- test:19 y repetición completa de test:20 correctos tras la corrección. Cubren salas, privacidad, permisos, cascadas, presencia, reinicio, combate, estados D20-11 y navegador de diagnóstico. Los errores de emisión provocados por seguridad fueron esperados. Las verificaciones de integridad QA dejaron 54 FK coherentes y cero salas, reservas y partidas activas.
- Pasaron los seis fixtures MySQL aislados enumerados, dadosHTTP en Postman local y auditoriaDados de lectura. La principal conservó la huella de referencia según el control final, detallado en el informe.

## 022_04 · 17 de diciembre de 2026

Para repetir la simulación local desde server, en serie y con el entorno QA aislado, definir OPENSSL_EXE con la ruta de openssl.exe y ejecutar **node tests/integration/browser21.js --quick-local**. Genera un certificado efímero en memoria y acepta ese certificado solo en los contextos de prueba. Simula las cabeceras del proxy y comprueba WSS y los atributos de cookie. Reutiliza la fuente determinista de caras de browser21. No acredita DNS ni paso por Cloudflare.
