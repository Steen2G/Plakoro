CREATE TABLE schema_migrations (
 version varchar(32) NOT NULL,
 paso smallint unsigned NOT NULL,
 checksum char(64) NOT NULL,
 estado enum('INICIADA','ERROR','APLICADA') NOT NULL,
 inicio datetime(6) NOT NULL,
 fin datetime(6),
 diagnostico varchar(64),
 PRIMARY KEY(version,paso)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE personajes ADD ps_maximos_base int NOT NULL DEFAULT 120,
 ADD CONSTRAINT chk_ps_base CHECK(ps_maximos_base>0);

ALTER TABLE salas
 ADD modalidad enum('PRIVADA_1V1') NOT NULL DEFAULT 'PRIVADA_1V1',
 ADD ultimo_numero_partida int unsigned NOT NULL DEFAULT 0,
 MODIFY fecha_creacion datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
 DROP COLUMN fecha_cierre,
 MODIFY estado enum('ESPERANDO','PREPARANDO','EN_PARTIDA') NOT NULL DEFAULT 'ESPERANDO',
 ADD UNIQUE KEY uq_sala_host(id_sala,id_host),
 ADD CONSTRAINT chk_codigo CHECK(REGEXP_LIKE(codigo_invitacion,'^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$','c'));

ALTER TABLE sala_participante
 ADD id_host int NOT NULL,
 ADD posicion tinyint NOT NULL,
 ADD conectado tinyint NOT NULL DEFAULT 1,
 ADD version_conexion bigint unsigned NOT NULL DEFAULT 0,
 ADD desconexion_desde datetime(6),
 ADD vence_lobby datetime(6),
 MODIFY fecha_ingreso datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
 ADD UNIQUE KEY uq_miembro(id_usuario),
 ADD UNIQUE KEY uq_puesto(id_sala,posicion),
 ADD KEY idx_lobby(vence_lobby,id_usuario),
 ADD CONSTRAINT fk_miembro_host FOREIGN KEY(id_sala,id_host) REFERENCES salas(id_sala,id_host) ON DELETE CASCADE,
 ADD CONSTRAINT chk_rol CHECK((posicion=1 AND es_host=1 AND id_usuario=id_host) OR (posicion=2 AND es_host=0 AND id_usuario<>id_host)),
 ADD CONSTRAINT chk_preparado CHECK(estado_preparacion='NO_PREPARADO' OR id_perfil IS NOT NULL),
 ADD CONSTRAINT chk_conexion CHECK((conectado=1 AND desconexion_desde IS NULL AND vence_lobby IS NULL) OR (conectado=0 AND desconexion_desde IS NOT NULL AND (vence_lobby IS NULL OR vence_lobby>=desconexion_desde)));

ALTER TABLE partidas
 DROP FOREIGN KEY fk_partida_sala,
 ADD CONSTRAINT fk_partida_sala_19 FOREIGN KEY(id_sala) REFERENCES salas(id_sala) ON DELETE CASCADE,
 MODIFY fecha_inicio datetime(6),
 MODIFY fecha_fin datetime(6),
 ADD sala_activa int GENERATED ALWAYS AS (IF(estado IN ('PREPARACION','EN_CURSO'),id_sala,NULL)) VIRTUAL,
 ADD UNIQUE KEY uq_activa(sala_activa),
 ADD UNIQUE KEY uq_reserva(id_partida,id_sala),
 ADD estado_operativo enum('OPERATIVA','PAUSADA_DESCONEXION','RECUPERACION_SERVIDOR','TERMINADA') NOT NULL DEFAULT 'OPERATIVA',
 ADD version_temporal bigint unsigned NOT NULL DEFAULT 0,
 ADD transicion_utc datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
 ADD recuperacion_hasta datetime(6),
 ADD turno_restante_ms int unsigned,
 ADD motivo_expiracion enum('TURNO','RECONEXION'),
 ADD CONSTRAINT chk_numero_partida CHECK(numero_partida>0);

ALTER TABLE partida_jugador
 ADD snapshot_version smallint unsigned NOT NULL,
 ADD snapshot_json json NOT NULL,
 ADD consumo_ms int unsigned NOT NULL DEFAULT 0,
 ADD desconexion_desde datetime(6),
 ADD vence_reconexion datetime(6),
 ADD version_conexion bigint unsigned NOT NULL DEFAULT 0,
 MODIFY fecha_ingreso datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
 ADD KEY idx_vencimiento(vence_reconexion,id_usuario),
 ADD CONSTRAINT chk_presupuesto CHECK(consumo_ms<=60000 AND ((conectado=1 AND desconexion_desde IS NULL AND vence_reconexion IS NULL) OR (conectado=0 AND desconexion_desde IS NOT NULL AND (vence_reconexion IS NULL OR vence_reconexion>=desconexion_desde)))),
 ADD CONSTRAINT chk_snapshot CHECK(snapshot_version=1 AND COALESCE(JSON_TYPE(snapshot_json)='OBJECT' AND snapshot_json->'$.version'=1 AND snapshot_json->'$.id_usuario'=id_usuario AND snapshot_json->'$.id_perfil'=id_perfil AND snapshot_json->'$.ps_maximos_base'>0 AND JSON_LENGTH(snapshot_json,'$.ataques')=4 AND JSON_LENGTH(snapshot_json,'$.enekoro')=3,0));

CREATE TABLE partida_jugador_activo (
 id_usuario int NOT NULL PRIMARY KEY,
 id_partida int NOT NULL,
 id_sala int NOT NULL,
 CONSTRAINT fk_reserva_jugador FOREIGN KEY(id_partida,id_usuario) REFERENCES partida_jugador(id_partida,id_usuario) ON DELETE CASCADE,
 CONSTRAINT fk_reserva_sala FOREIGN KEY(id_partida,id_sala) REFERENCES partidas(id_partida,id_sala) ON DELETE CASCADE,
 CONSTRAINT fk_reserva_miembro FOREIGN KEY(id_sala,id_usuario) REFERENCES sala_participante(id_sala,id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE servidor_estado (
 id_ejecucion char(36) PRIMARY KEY,
 inicio_utc datetime(6) NOT NULL,
 heartbeat_utc datetime(6) NOT NULL,
 apagado_utc datetime(6),
 recuperacion_hasta datetime(6),
 CONSTRAINT chk_ejecucion CHECK(heartbeat_utc>=inicio_utc AND (apagado_utc IS NULL OR apagado_utc>=heartbeat_utc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE partida_estado DROP FOREIGN KEY fk_estado_aplicador,
 ADD CONSTRAINT fk_estado_origen FOREIGN KEY(id_partida,id_usuario_aplicador) REFERENCES partida_jugador(id_partida,id_usuario) ON DELETE CASCADE,
 MODIFY fecha_aplicacion datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)), MODIFY fecha_finalizacion datetime(6);

ALTER TABLE partida_efecto_temporal DROP FOREIGN KEY fk_efecto_temporal_aplicador,
 ADD CONSTRAINT fk_efecto_origen FOREIGN KEY(id_partida,id_usuario_aplicador) REFERENCES partida_jugador(id_partida,id_usuario) ON DELETE CASCADE,
 MODIFY fecha_aplicacion datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)), MODIFY fecha_finalizacion datetime(6);

ALTER TABLE partida_turno MODIFY fecha_inicio datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)), MODIFY fecha_limite datetime(6) NOT NULL, MODIFY fecha_finalizacion datetime(6);

ALTER TABLE partida_ataque MODIFY fecha_ejecucion datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6));

ALTER TABLE partida_tirada_dado MODIFY fecha_tirada datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6));

ALTER TABLE partida_evento MODIFY fecha_evento datetime(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6));

CREATE TRIGGER proteger_snapshot BEFORE UPDATE ON partida_jugador FOR EACH ROW SET NEW.snapshot_json=IF(NEW.snapshot_json=OLD.snapshot_json AND NEW.snapshot_version=OLD.snapshot_version AND NEW.id_partida=OLD.id_partida AND NEW.id_usuario=OLD.id_usuario AND NEW.id_perfil=OLD.id_perfil,OLD.snapshot_json,NULL);

CREATE TRIGGER proteger_host BEFORE UPDATE ON salas FOR EACH ROW SET NEW.id_host=IF(NEW.id_host=OLD.id_host AND CAST(NEW.codigo_invitacion AS BINARY)=CAST(OLD.codigo_invitacion AS BINARY),OLD.id_host,NULL);
