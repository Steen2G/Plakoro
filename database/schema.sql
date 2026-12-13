CREATE TABLE `elementos` (
  `id_elemento` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `codigo` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_elemento`),
  UNIQUE KEY `nombre` (`nombre`),
  UNIQUE KEY `codigo` (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ataques` (
  `id_ataque` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_elemento` int NOT NULL,
  `dano_base` int NOT NULL DEFAULT '0',
  `costo_energetico` json NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `tipo` enum('DANIO','EFECTO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `orientaciones_efecto` json DEFAULT NULL,
  `configuracion_efecto` json DEFAULT NULL,
  `restricciones` json DEFAULT NULL,
  `imagen` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `animacion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_creacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_ataque`),
  UNIQUE KEY `nombre` (`nombre`),
  KEY `fk_ataque_elemento` (`id_elemento`),
  CONSTRAINT `fk_ataque_elemento` FOREIGN KEY (`id_elemento`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `chk_ataque_dano` CHECK ((`dano_base` >= 0)),
  CONSTRAINT `chk_ataque_restricciones` CHECK (((`restricciones` is null) or (json_type(`restricciones`) = _cp850'ARRAY')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personajes` (
  `id_pj` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_elemento` int NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `imagen` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sprite` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_creacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `ps_maximos_base` int NOT NULL DEFAULT '120',
  PRIMARY KEY (`id_pj`),
  UNIQUE KEY `nombre` (`nombre`),
  KEY `fk_personaje_elemento` (`id_elemento`),
  CONSTRAINT `fk_personaje_elemento` FOREIGN KEY (`id_elemento`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `chk_ps_base` CHECK ((`ps_maximos_base` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personaje_ataque` (
  `id_pj` int NOT NULL,
  `id_ataque` int NOT NULL,
  `fecha_asignacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pj`,`id_ataque`),
  KEY `fk_personaje_ataque_ataque` (`id_ataque`),
  CONSTRAINT `fk_personaje_ataque_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE CASCADE,
  CONSTRAINT `fk_personaje_ataque_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personaje_chip` (
  `id_chip` int NOT NULL AUTO_INCREMENT,
  `id_pj` int NOT NULL,
  `tipo_chip` enum('CIRCULAR','CUADRADO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_elemento_1` int NOT NULL,
  `id_elemento_2` int DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_chip`),
  UNIQUE KEY `uq_personaje_chip` (`id_pj`,`id_chip`),
  KEY `fk_chip_elemento_1` (`id_elemento_1`),
  KEY `fk_chip_elemento_2` (`id_elemento_2`),
  CONSTRAINT `fk_chip_elemento_1` FOREIGN KEY (`id_elemento_1`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `fk_chip_elemento_2` FOREIGN KEY (`id_elemento_2`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `fk_chip_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `chk_chip_energias` CHECK ((((`tipo_chip` = _utf8mb4'CIRCULAR') and (`id_elemento_2` is null)) or ((`tipo_chip` = _utf8mb4'CUADRADO') and (`id_elemento_2` is not null))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personaje_chip_predeterminado` (
  `id_pj` int NOT NULL,
  `id_chip` int NOT NULL,
  `numero_dado` tinyint NOT NULL,
  PRIMARY KEY (`id_pj`,`id_chip`),
  CONSTRAINT `fk_chip_predeterminado_chip` FOREIGN KEY (`id_pj`, `id_chip`) REFERENCES `personaje_chip` (`id_pj`, `id_chip`) ON DELETE RESTRICT,
  CONSTRAINT `fk_chip_predeterminado_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `chk_chip_predeterminado_dado` CHECK ((`numero_dado` between 1 and 3))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personaje_dado_cara_fija` (
  `id_pj` int NOT NULL,
  `numero_dado` tinyint NOT NULL,
  `numero_cara` tinyint NOT NULL,
  `id_elemento` int NOT NULL,
  PRIMARY KEY (`id_pj`,`numero_dado`,`numero_cara`),
  KEY `fk_cara_fija_elemento` (`id_elemento`),
  CONSTRAINT `fk_cara_fija_elemento` FOREIGN KEY (`id_elemento`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `fk_cara_fija_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `chk_numero_cara` CHECK ((`numero_cara` between 1 and 2)),
  CONSTRAINT `chk_numero_dado` CHECK ((`numero_dado` between 1 and 3))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personaje_debilidad` (
  `id_pj` int NOT NULL,
  `id_elemento` int NOT NULL,
  PRIMARY KEY (`id_pj`,`id_elemento`),
  UNIQUE KEY `uq_personaje_debilidad` (`id_pj`),
  KEY `fk_debilidad_elemento` (`id_elemento`),
  CONSTRAINT `fk_debilidad_elemento` FOREIGN KEY (`id_elemento`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `fk_debilidad_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `roles` (
  `id_rol` int NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_rol`),
  UNIQUE KEY `nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `schema_migrations` (
  `version` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `paso` smallint unsigned NOT NULL,
  `checksum` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('INICIADA','ERROR','APLICADA') COLLATE utf8mb4_unicode_ci NOT NULL,
  `inicio` datetime(6) NOT NULL,
  `fin` datetime(6) DEFAULT NULL,
  `diagnostico` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`version`,`paso`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `servidor_estado` (
  `id_ejecucion` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `inicio_utc` datetime(6) NOT NULL,
  `heartbeat_utc` datetime(6) NOT NULL,
  `apagado_utc` datetime(6) DEFAULT NULL,
  `recuperacion_hasta` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id_ejecucion`),
  CONSTRAINT `chk_ejecucion` CHECK (((`heartbeat_utc` >= `inicio_utc`) and ((`apagado_utc` is null) or (`apagado_utc` >= `heartbeat_utc`))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuarios` (
  `id_usuario` int NOT NULL AUTO_INCREMENT,
  `nombre_usuario` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `correo` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fecha_registro` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `estado` enum('ACTIVO','SUSPENDIDO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `nombre_usuario` (`nombre_usuario`),
  UNIQUE KEY `correo` (`correo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `salas` (
  `id_sala` int NOT NULL AUTO_INCREMENT,
  `codigo_invitacion` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_host` int NOT NULL,
  `estado` enum('ESPERANDO','PREPARANDO','EN_PARTIDA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ESPERANDO',
  `fecha_creacion` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `modalidad` enum('PRIVADA_1V1') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PRIVADA_1V1',
  `ultimo_numero_partida` int unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id_sala`),
  UNIQUE KEY `codigo_invitacion` (`codigo_invitacion`),
  UNIQUE KEY `uq_sala_host` (`id_sala`,`id_host`),
  KEY `fk_sala_host` (`id_host`),
  CONSTRAINT `fk_sala_host` FOREIGN KEY (`id_host`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `chk_codigo` CHECK (regexp_like(`codigo_invitacion`,_utf8mb4'^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$',_utf8mb4'c'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partidas` (
  `id_partida` int NOT NULL AUTO_INCREMENT,
  `id_sala` int NOT NULL,
  `numero_partida` int NOT NULL,
  `estado` enum('PREPARACION','EN_CURSO','FINALIZADA','CANCELADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PREPARACION',
  `id_usuario_inicial` int DEFAULT NULL,
  `fecha_inicio` datetime(6) DEFAULT NULL,
  `fecha_fin` datetime(6) DEFAULT NULL,
  `resultado` enum('VICTORIA','RENDICION','TIEMPO_AGOTADO','ABANDONO','CANCELADA') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id_ganador` int DEFAULT NULL,
  `sala_activa` int GENERATED ALWAYS AS (if((`estado` in (_utf8mb4'PREPARACION',_utf8mb4'EN_CURSO')),`id_sala`,NULL)) VIRTUAL,
  `estado_operativo` enum('OPERATIVA','PAUSADA_DESCONEXION','RECUPERACION_SERVIDOR','TERMINADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'OPERATIVA',
  `version_temporal` bigint unsigned NOT NULL DEFAULT '0',
  `transicion_utc` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `recuperacion_hasta` datetime(6) DEFAULT NULL,
  `turno_restante_ms` int unsigned DEFAULT NULL,
  `motivo_expiracion` enum('TURNO','RECONEXION') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_partida`),
  UNIQUE KEY `uq_partida_numero` (`id_sala`,`numero_partida`),
  UNIQUE KEY `uq_reserva` (`id_partida`,`id_sala`),
  UNIQUE KEY `uq_activa` (`sala_activa`),
  KEY `fk_partida_usuario_inicial` (`id_usuario_inicial`),
  KEY `fk_partida_ganador` (`id_ganador`),
  CONSTRAINT `fk_partida_ganador` FOREIGN KEY (`id_ganador`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_partida_sala_19` FOREIGN KEY (`id_sala`) REFERENCES `salas` (`id_sala`) ON DELETE CASCADE,
  CONSTRAINT `fk_partida_usuario_inicial` FOREIGN KEY (`id_usuario_inicial`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `chk_numero_partida` CHECK ((`numero_partida` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuario_ataque_favorito` (
  `id_usuario` int NOT NULL,
  `id_ataque` int NOT NULL,
  `fecha_agregado` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_usuario`,`id_ataque`),
  KEY `fk_favorito_ataque` (`id_ataque`),
  CONSTRAINT `fk_favorito_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE CASCADE,
  CONSTRAINT `fk_favorito_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuario_personaje` (
  `id_usuario` int NOT NULL,
  `id_pj` int NOT NULL,
  `fecha_desbloqueo` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_usuario`,`id_pj`),
  KEY `fk_usuario_personaje_personaje` (`id_pj`),
  CONSTRAINT `fk_usuario_personaje_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `fk_usuario_personaje_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `perfil_personaje` (
  `id_perfil` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int NOT NULL,
  `id_pj` int NOT NULL,
  `mote` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_creacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_actualizacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_perfil`),
  UNIQUE KEY `uq_perfil_usuario_personaje` (`id_usuario`,`id_pj`),
  UNIQUE KEY `uq_perfil_id_usuario` (`id_perfil`,`id_usuario`),
  CONSTRAINT `fk_perfil_personaje_desbloqueado` FOREIGN KEY (`id_usuario`, `id_pj`) REFERENCES `usuario_personaje` (`id_usuario`, `id_pj`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_jugador` (
  `id_partida` int NOT NULL,
  `id_usuario` int NOT NULL,
  `id_perfil` int NOT NULL,
  `orden_jugador` tinyint NOT NULL,
  `ps_actual` int NOT NULL,
  `ps_maximos` int NOT NULL,
  `estado_participacion` enum('ACTIVO','VICTORIA','DERROTA','ABANDONO','DESCONEXION') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVO',
  `conectado` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_ingreso` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `snapshot_version` smallint unsigned NOT NULL,
  `snapshot_json` json NOT NULL,
  `consumo_ms` int unsigned NOT NULL DEFAULT '0',
  `desconexion_desde` datetime(6) DEFAULT NULL,
  `vence_reconexion` datetime(6) DEFAULT NULL,
  `version_conexion` bigint unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id_partida`,`id_usuario`),
  UNIQUE KEY `uq_partida_orden` (`id_partida`,`orden_jugador`),
  KEY `fk_partida_jugador_usuario` (`id_usuario`),
  KEY `fk_partida_perfil_usuario` (`id_perfil`,`id_usuario`),
  KEY `idx_vencimiento` (`vence_reconexion`,`id_usuario`),
  CONSTRAINT `fk_partida_jugador_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `fk_partida_jugador_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_partida_perfil_usuario` FOREIGN KEY (`id_perfil`, `id_usuario`) REFERENCES `perfil_personaje` (`id_perfil`, `id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `chk_partida_orden` CHECK ((`orden_jugador` in (1,2))),
  CONSTRAINT `chk_partida_ps` CHECK (((`ps_actual` >= 0) and (`ps_maximos` > 0) and (`ps_actual` <= `ps_maximos`))),
  CONSTRAINT `chk_presupuesto` CHECK (((`consumo_ms` <= 60000) and (((`conectado` = 1) and (`desconexion_desde` is null) and (`vence_reconexion` is null)) or ((`conectado` = 0) and (`desconexion_desde` is not null) and ((`vence_reconexion` is null) or (`vence_reconexion` >= `desconexion_desde`)))))),
  CONSTRAINT `chk_snapshot` CHECK (((`snapshot_version` = 1) and (0 <> coalesce(((json_type(`snapshot_json`) = _utf8mb4'OBJECT') and (json_extract(`snapshot_json`,_utf8mb4'$.version') = 1) and (json_extract(`snapshot_json`,_utf8mb4'$.id_usuario') = `id_usuario`) and (json_extract(`snapshot_json`,_utf8mb4'$.id_perfil') = `id_perfil`) and (json_extract(`snapshot_json`,_utf8mb4'$.ps_maximos_base') > 0) and (json_length(json_extract(`snapshot_json`,_utf8mb4'$.ataques')) = 4) and (json_length(json_extract(`snapshot_json`,_utf8mb4'$.enekoro')) = 3)),0))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_estado` (
  `id_estado` int NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `id_usuario_afectado` int NOT NULL,
  `id_usuario_aplicador` int DEFAULT NULL,
  `tipo_estado` enum('PARALISIS','QUEMADO','ENVENENADO','DORMIDO','CONFUNDIDO','DRENADORAS','ACUAARO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `turno_aplicacion` int NOT NULL,
  `configuracion` json DEFAULT NULL,
  `fecha_aplicacion` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `fecha_finalizacion` datetime(6) DEFAULT NULL,
  `estado_activo_unico` varchar(20) COLLATE utf8mb4_unicode_ci GENERATED ALWAYS AS ((case when (`activo` = 1) then `tipo_estado` else NULL end)) STORED,
  `principal_activo` tinyint GENERATED ALWAYS AS ((case when ((`activo` = 1) and (`tipo_estado` in (_utf8mb4'PARALISIS',_utf8mb4'QUEMADO',_utf8mb4'ENVENENADO',_utf8mb4'DORMIDO'))) then 1 else NULL end)) STORED,
  PRIMARY KEY (`id_estado`),
  UNIQUE KEY `uq_estado_activo` (`id_partida`,`id_usuario_afectado`,`estado_activo_unico`),
  UNIQUE KEY `uq_estado_principal_activo` (`id_partida`,`id_usuario_afectado`,`principal_activo`),
  KEY `fk_estado_origen` (`id_partida`,`id_usuario_aplicador`),
  CONSTRAINT `fk_estado_afectado` FOREIGN KEY (`id_partida`, `id_usuario_afectado`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_estado_origen` FOREIGN KEY (`id_partida`, `id_usuario_aplicador`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_estado_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `chk_estado_turno` CHECK ((`turno_aplicacion` >= 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_turno` (
  `id_turno` int NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `numero_turno` int NOT NULL,
  `id_usuario_activo` int NOT NULL,
  `estado` enum('EN_CURSO','COMPLETADO','OMITIDO','CANCELADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EN_CURSO',
  `fecha_inicio` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `fecha_limite` datetime(6) NOT NULL,
  `fecha_finalizacion` datetime(6) DEFAULT NULL,
  `motivo_finalizacion` enum('ATAQUE','PARALISIS','DORMIDO','RENDICION','TIEMPO_AGOTADO','ABANDONO','OTRO') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_turno`),
  UNIQUE KEY `uq_partida_numero_turno` (`id_partida`,`numero_turno`),
  KEY `fk_turno_usuario` (`id_partida`,`id_usuario_activo`),
  CONSTRAINT `fk_turno_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `fk_turno_usuario` FOREIGN KEY (`id_partida`, `id_usuario_activo`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `chk_numero_turno` CHECK ((`numero_turno` >= 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_ataque` (
  `id_partida_ataque` int NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `id_turno` int NOT NULL,
  `id_usuario` int NOT NULL,
  `id_ataque` int NOT NULL,
  `estado` enum('DECLARADO','FALLIDO_ENERGIA','CANCELADO_CONFUSION','EJECUTADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DECLARADO',
  `dano_base` int NOT NULL DEFAULT '0',
  `dano_debilidad` int NOT NULL DEFAULT '0',
  `dano_total` int NOT NULL DEFAULT '0',
  `energia_validada` tinyint(1) DEFAULT '0',
  `efecto_activado` tinyint(1) DEFAULT '0',
  `fecha_ejecucion` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  PRIMARY KEY (`id_partida_ataque`),
  KEY `fk_pa_turno` (`id_turno`),
  KEY `fk_pa_jugador` (`id_partida`,`id_usuario`),
  KEY `fk_pa_ataque` (`id_ataque`),
  CONSTRAINT `fk_pa_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE RESTRICT,
  CONSTRAINT `fk_pa_jugador` FOREIGN KEY (`id_partida`, `id_usuario`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_pa_turno` FOREIGN KEY (`id_turno`) REFERENCES `partida_turno` (`id_turno`) ON DELETE CASCADE,
  CONSTRAINT `chk_pa_danos` CHECK (((`dano_base` >= 0) and (`dano_debilidad` >= 0) and (`dano_total` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_efecto_temporal` (
  `id_efecto_temporal` int NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `id_usuario_afectado` int NOT NULL,
  `id_usuario_aplicador` int DEFAULT NULL,
  `id_partida_ataque` int DEFAULT NULL,
  `tipo_efecto` enum('AUMENTAR_COSTO','REDUCIR_COSTO','MODIFICAR_DADO','OTRO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `configuracion` json NOT NULL,
  `turno_aplicacion` int NOT NULL,
  `turno_finalizacion` int DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_aplicacion` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `fecha_finalizacion` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id_efecto_temporal`),
  KEY `fk_efecto_temporal_afectado` (`id_partida`,`id_usuario_afectado`),
  KEY `fk_efecto_temporal_ataque` (`id_partida_ataque`),
  KEY `fk_efecto_origen` (`id_partida`,`id_usuario_aplicador`),
  CONSTRAINT `fk_efecto_origen` FOREIGN KEY (`id_partida`, `id_usuario_aplicador`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_efecto_temporal_afectado` FOREIGN KEY (`id_partida`, `id_usuario_afectado`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_efecto_temporal_ataque` FOREIGN KEY (`id_partida_ataque`) REFERENCES `partida_ataque` (`id_partida_ataque`) ON DELETE SET NULL,
  CONSTRAINT `fk_efecto_temporal_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `chk_efecto_temporal_turnos` CHECK (((`turno_aplicacion` >= 1) and ((`turno_finalizacion` is null) or (`turno_finalizacion` >= `turno_aplicacion`))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_evento` (
  `id_evento` bigint NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `id_turno` int DEFAULT NULL,
  `id_usuario` int DEFAULT NULL,
  `tipo_evento` enum('PARTIDA_INICIADA','TURNO_INICIADO','ATAQUE_DECLARADO','DADOS_LANZADOS','ENERGIA_VALIDADA','ATAQUE_FALLIDO','ATAQUE_CANCELADO','DANIO_APLICADO','EFECTO_ACTIVADO','ESTADO_APLICADO','ESTADO_ELIMINADO','RECUPERACION','CAMBIO_PS','TURNO_FINALIZADO','JUGADOR_DESCONECTADO','JUGADOR_RECONECTADO','JUGADOR_RENDIDO','TIEMPO_AGOTADO','PARTIDA_FINALIZADA','OTRO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `datos` json DEFAULT NULL,
  `fecha_evento` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  PRIMARY KEY (`id_evento`),
  KEY `fk_evento_turno` (`id_turno`),
  KEY `fk_evento_usuario` (`id_usuario`),
  KEY `idx_evento_partida_fecha` (`id_partida`,`fecha_evento`,`id_evento`),
  CONSTRAINT `fk_evento_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `fk_evento_turno` FOREIGN KEY (`id_turno`) REFERENCES `partida_turno` (`id_turno`) ON DELETE SET NULL,
  CONSTRAINT `fk_evento_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_tirada_dado` (
  `id_tirada` int NOT NULL AUTO_INCREMENT,
  `id_partida_ataque` int NOT NULL,
  `tipo_dado` enum('ENERGIA','POKE','MONEDA') COLLATE utf8mb4_unicode_ci NOT NULL,
  `numero_dado` tinyint DEFAULT NULL,
  `resultado` json NOT NULL,
  `fecha_tirada` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  PRIMARY KEY (`id_tirada`),
  KEY `fk_tirada_ataque` (`id_partida_ataque`),
  CONSTRAINT `fk_tirada_ataque` FOREIGN KEY (`id_partida_ataque`) REFERENCES `partida_ataque` (`id_partida_ataque`) ON DELETE CASCADE,
  CONSTRAINT `chk_tirada_numero` CHECK ((((`tipo_dado` = _utf8mb4'ENERGIA') and (`numero_dado` between 1 and 3)) or ((`tipo_dado` in (_utf8mb4'POKE',_utf8mb4'MONEDA')) and (`numero_dado` is null))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `perfil_ataque` (
  `id_perfil` int NOT NULL,
  `posicion` tinyint NOT NULL,
  `id_ataque` int NOT NULL,
  PRIMARY KEY (`id_perfil`,`posicion`),
  UNIQUE KEY `uq_perfil_ataque` (`id_perfil`,`id_ataque`),
  KEY `fk_perfil_ataque_ataque` (`id_ataque`),
  CONSTRAINT `fk_perfil_ataque_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE RESTRICT,
  CONSTRAINT `fk_perfil_ataque_perfil` FOREIGN KEY (`id_perfil`) REFERENCES `perfil_personaje` (`id_perfil`) ON DELETE CASCADE,
  CONSTRAINT `chk_perfil_ataque_posicion` CHECK ((`posicion` between 1 and 4))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `perfil_chip` (
  `id_perfil` int NOT NULL,
  `id_chip` int NOT NULL,
  `numero_dado` tinyint NOT NULL,
  PRIMARY KEY (`id_perfil`,`id_chip`),
  KEY `fk_perfil_chip_chip` (`id_chip`),
  CONSTRAINT `fk_perfil_chip_chip` FOREIGN KEY (`id_chip`) REFERENCES `personaje_chip` (`id_chip`) ON DELETE RESTRICT,
  CONSTRAINT `fk_perfil_chip_perfil` FOREIGN KEY (`id_perfil`) REFERENCES `perfil_personaje` (`id_perfil`) ON DELETE CASCADE,
  CONSTRAINT `chk_perfil_chip_dado` CHECK ((`numero_dado` between 1 and 3))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `sala_participante` (
  `id_sala` int NOT NULL,
  `id_usuario` int NOT NULL,
  `es_host` tinyint(1) NOT NULL DEFAULT '0',
  `estado_preparacion` enum('NO_PREPARADO','PREPARADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NO_PREPARADO',
  `id_perfil` int DEFAULT NULL,
  `fecha_ingreso` datetime(6) NOT NULL DEFAULT (utc_timestamp(6)),
  `id_host` int NOT NULL,
  `posicion` tinyint NOT NULL,
  `conectado` tinyint NOT NULL DEFAULT '1',
  `version_conexion` bigint unsigned NOT NULL DEFAULT '0',
  `desconexion_desde` datetime(6) DEFAULT NULL,
  `vence_lobby` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id_sala`,`id_usuario`),
  UNIQUE KEY `uq_miembro` (`id_usuario`),
  UNIQUE KEY `uq_puesto` (`id_sala`,`posicion`),
  KEY `fk_participante_perfil_usuario` (`id_perfil`,`id_usuario`),
  KEY `idx_lobby` (`vence_lobby`,`id_usuario`),
  KEY `fk_miembro_host` (`id_sala`,`id_host`),
  CONSTRAINT `fk_miembro_host` FOREIGN KEY (`id_sala`, `id_host`) REFERENCES `salas` (`id_sala`, `id_host`) ON DELETE CASCADE,
  CONSTRAINT `fk_participante_perfil_usuario` FOREIGN KEY (`id_perfil`, `id_usuario`) REFERENCES `perfil_personaje` (`id_perfil`, `id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_participante_sala` FOREIGN KEY (`id_sala`) REFERENCES `salas` (`id_sala`) ON DELETE CASCADE,
  CONSTRAINT `fk_participante_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `chk_conexion` CHECK ((((`conectado` = 1) and (`desconexion_desde` is null) and (`vence_lobby` is null)) or ((`conectado` = 0) and (`desconexion_desde` is not null) and ((`vence_lobby` is null) or (`vence_lobby` >= `desconexion_desde`))))),
  CONSTRAINT `chk_preparado` CHECK (((`estado_preparacion` = _utf8mb4'NO_PREPARADO') or (`id_perfil` is not null))),
  CONSTRAINT `chk_rol` CHECK ((((`posicion` = 1) and (`es_host` = 1) and (`id_usuario` = `id_host`)) or ((`posicion` = 2) and (`es_host` = 0) and (`id_usuario` <> `id_host`))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `partida_jugador_activo` (
  `id_usuario` int NOT NULL,
  `id_partida` int NOT NULL,
  `id_sala` int NOT NULL,
  PRIMARY KEY (`id_usuario`),
  KEY `fk_reserva_jugador` (`id_partida`,`id_usuario`),
  KEY `fk_reserva_sala` (`id_partida`,`id_sala`),
  KEY `fk_reserva_miembro` (`id_sala`,`id_usuario`),
  CONSTRAINT `fk_reserva_jugador` FOREIGN KEY (`id_partida`, `id_usuario`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_reserva_miembro` FOREIGN KEY (`id_sala`, `id_usuario`) REFERENCES `sala_participante` (`id_sala`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_reserva_sala` FOREIGN KEY (`id_partida`, `id_sala`) REFERENCES `partidas` (`id_partida`, `id_sala`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuario_rol` (
  `id_usuario` int NOT NULL,
  `id_rol` int NOT NULL,
  PRIMARY KEY (`id_usuario`,`id_rol`),
  KEY `fk_usuario_rol_rol` (`id_rol`),
  CONSTRAINT `fk_usuario_rol_rol` FOREIGN KEY (`id_rol`) REFERENCES `roles` (`id_rol`) ON DELETE RESTRICT,
  CONSTRAINT `fk_usuario_rol_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TRIGGER proteger_host BEFORE UPDATE ON salas FOR EACH ROW SET NEW.id_host=IF(NEW.id_host=OLD.id_host AND CAST(NEW.codigo_invitacion AS BINARY)=CAST(OLD.codigo_invitacion AS BINARY),OLD.id_host,NULL);

CREATE TRIGGER proteger_snapshot BEFORE UPDATE ON partida_jugador FOR EACH ROW SET NEW.snapshot_json=IF(NEW.snapshot_json=OLD.snapshot_json AND NEW.snapshot_version=OLD.snapshot_version AND NEW.id_partida=OLD.id_partida AND NEW.id_usuario=OLD.id_usuario AND NEW.id_perfil=OLD.id_perfil,OLD.snapshot_json,NULL);
