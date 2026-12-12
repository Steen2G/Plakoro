-- MySQL dump 10.13  Distrib 26.7.0, for Win64 (x86_64)
--
-- Host: localhost    Database: plakoro
-- ------------------------------------------------------
-- Server version	26.7.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `plakoro`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `plakoro` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `plakoro`;

--
-- Table structure for table `ataques`
--

DROP TABLE IF EXISTS `ataques`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ataques`
--

LOCK TABLES `ataques` WRITE;
/*!40000 ALTER TABLE `ataques` DISABLE KEYS */;
INSERT INTO `ataques` VALUES (1,'Pistola de agua',3,10,'{\"AGUA\": 1}','Dispara un chorro de agua a presión contra su objetivo.','DANIO','[\"DE_PIE\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 10, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (2,'Burbujas',3,20,'{\"AGUA\": 2}','Dispara un enjambre de burbujas contra sus objetivos.','DANIO','[\"BOCA_ARRIBA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 10, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (3,'Aqua Aro',3,0,'{\"AGUA\": 2}','Se rodea de un manto o anillo de agua para curarse poco a poco al final de cada turno.','EFECTO','[\"DE_PIE\", \"DE_CABEZA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"BOCA_ARRIBA\", \"BOCA_ABAJO\"]','{\"tipo\": \"ACUAARO\", \"objetivo\": \"PROPIO\", \"turnos_restantes\": 3, \"curacion_por_turno\": 20}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (4,'Surf',3,20,'{\"AGUA\": 2}','Inunda el campo de batalla con una ola gigante para golpear a sus objetivos','DANIO','[\"BOCA_ARRIBA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"DE_PIE\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 20, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (5,'Hidrobomba',3,40,'{\"AGUA\": 4}','Lanza un potente chorro o gran masa de agua a presión contra su objetivo.','DANIO','[\"DE_PIE\", \"BOCA_ARRIBA\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 20, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (6,'Ascuas',2,10,'{\"FUEGO\": 1}','Dispara pequeñas llamas para quemar al objetivo.','DANIO','[\"DE_PIE\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\"]','{\"tipo\": \"QUEMADO\", \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (7,'Puño Fuego',2,20,'{\"FUEGO\": 2}','Golpea al objetivo con un puño envuelto en llamas.','DANIO','[\"BOCA_ARRIBA\", \"DE_PIE\", \"BOCA_ABAJO\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 10, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (8,'Giro Fuego',2,10,'{\"FUEGO\": 2}','Atrapa al objetivo dentro de un torbellino de llamas que le causa daño continuo.','DANIO','[\"DE_PIE\", \"DE_CABEZA\", \"BOCA_ARRIBA\", \"BOCA_ABAJO\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 10, \"objetivo\": \"RIVAL\"}','[{\"tipo\": \"QUEMADO\", \"objetivo\": \"RIVAL\"}]',NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (9,'Lanzallamas',2,20,'{\"FUEGO\": 2}','Dispara una potente ráfaga de fuego contra su objetivo.','DANIO','[\"BOCA_ARRIBA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"DE_PIE\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 20, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (10,'Envite Ígneo',2,50,'{\"FUEGO\": 4}','Se envuelve en llamas y embiste con fuerza al objetivo, recibiendo también daño de retroceso.','DANIO','[\"LADO_IZQUIERDO\", \"LADO_DERECHO\"]','{\"tipo\": \"QUEMADO\", \"objetivo\": \"RIVAL\"}','[{\"tipo\": \"RETROCESO\", \"cantidad\": 20, \"objetivo\": \"PROPIO\"}]',NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (11,'Doble filo',9,30,'{\"NORMAL\": 1, \"ELEMENTO_PROPIO\": 1}','Embiste con todas sus fuerzas al objetivo, recibiendo también un fuerte daño de retroceso.','DANIO','[\"BOCA_ARRIBA\", \"DE_PIE\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 20, \"objetivo\": \"RIVAL\"}','[{\"tipo\": \"RETROCESO\", \"cantidad\": 10, \"objetivo\": \"PROPIO\"}]',NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (12,'Descanso',9,0,'{\"NORMAL\": 1}','El Pokémon se duerme para recuperar la totalidad de sus puntos de salud y curar cualquier problema de estado.','EFECTO','[\"DE_PIE\", \"DE_CABEZA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"BOCA_ARRIBA\", \"BOCA_ABAJO\"]','{\"tipo\": \"COMPUESTO\", \"acciones\": [{\"tipo\": \"CURACION_TOTAL\", \"objetivo\": \"PROPIO\"}, {\"tipo\": \"ELIMINAR_ESTADO\", \"estado\": \"CONFUNDIDO\", \"objetivo\": \"PROPIO\"}, {\"tipo\": \"DORMIDO\", \"objetivo\": \"PROPIO\", \"sustituir_estado_principal\": true}]}','[{\"tipo\": \"LIMITE_USOS\", \"contabilizar_uso\": \"EJECUCION_EXITOSA\", \"max_usos_por_partida\": 1}]',NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (13,'Látigo Cepa',1,10,'{\"PLANTA\": 1}','Golpea al rival con ramas o lianas','DANIO','[\"BOCA_ARRIBA\", \"DE_PIE\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 10, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (14,'Hojas Navaja',1,20,'{\"PLANTA\": 2}','Lanza hojas con bordes afilados para cortar a su objetivo.','DANIO','[\"BOCA_ARRIBA\", \"DE_PIE\", \"BOCA_ABAJO\"]','{\"tipo\": \"DANIO_ADICIONAL\", \"cantidad\": 20, \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (15,'Drenadoras',1,0,'{\"PLANTA\": 2}','Planta una semilla en el objetivo para robarle puntos de salud al final de cada turno y curarse a sí mismo.','EFECTO','[\"DE_PIE\", \"DE_CABEZA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"BOCA_ARRIBA\", \"BOCA_ABAJO\"]','{\"tipo\": \"DRENADORAS\", \"objetivo\": \"RIVAL\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (16,'Hierba Lazo',1,10,'{\"PLANTA\": 2}','Enreda con hierba al objetivo para hacerlo tropezar y derribarlo, infligiendo más daño cuanto más pesado sea el rival.','DANIO','[\"DE_PIE\", \"DE_CABEZA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"BOCA_ARRIBA\", \"BOCA_ABAJO\"]','{\"tipo\": \"DANIO_POR_ENERGIA\", \"origen\": \"ENERGIA_OBTENIDA\", \"elemento\": \"PLANTA\", \"objetivo\": \"RIVAL\", \"cantidad_por_energia\": 10}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
INSERT INTO `ataques` VALUES (17,'Giga Drenado',1,40,'{\"PLANTA\": 4}','Absorbe nutrientes del objetivo para infligir daño y recuperar la mitad de los puntos de salud restados al rival.','DANIO','[\"DE_PIE\", \"DE_CABEZA\", \"LADO_IZQUIERDO\", \"LADO_DERECHO\", \"BOCA_ARRIBA\", \"BOCA_ABAJO\"]','{\"tipo\": \"CURACION\", \"cantidad\": 20, \"objetivo\": \"PROPIO\"}',NULL,NULL,NULL,1,'2026-12-10 20:17:48');
/*!40000 ALTER TABLE `ataques` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `elementos`
--

DROP TABLE IF EXISTS `elementos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `elementos` (
  `id_elemento` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `codigo` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_elemento`),
  UNIQUE KEY `nombre` (`nombre`),
  UNIQUE KEY `codigo` (`codigo`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `elementos`
--

LOCK TABLES `elementos` WRITE;
/*!40000 ALTER TABLE `elementos` DISABLE KEYS */;
INSERT INTO `elementos` VALUES (1,'Planta','PLANTA',NULL,1);
INSERT INTO `elementos` VALUES (2,'Fuego','FUEGO',NULL,1);
INSERT INTO `elementos` VALUES (3,'Agua','AGUA',NULL,1);
INSERT INTO `elementos` VALUES (4,'El├®ctrico','ELECTRICO',NULL,1);
INSERT INTO `elementos` VALUES (5,'Ps├¡quico','PSIQUICO',NULL,1);
INSERT INTO `elementos` VALUES (6,'Lucha','LUCHA',NULL,1);
INSERT INTO `elementos` VALUES (7,'Siniestro','SINIESTRO',NULL,1);
INSERT INTO `elementos` VALUES (8,'Acero','ACERO',NULL,1);
INSERT INTO `elementos` VALUES (9,'Normal','NORMAL',NULL,1);
INSERT INTO `elementos` VALUES (10,'Drag├│n','DRAGON',NULL,1);
INSERT INTO `elementos` VALUES (11,'Volador','VOLADOR',NULL,1);
/*!40000 ALTER TABLE `elementos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_ataque`
--

DROP TABLE IF EXISTS `partida_ataque`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
  `fecha_ejecucion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_partida_ataque`),
  KEY `fk_pa_turno` (`id_turno`),
  KEY `fk_pa_jugador` (`id_partida`,`id_usuario`),
  KEY `fk_pa_ataque` (`id_ataque`),
  CONSTRAINT `fk_pa_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE RESTRICT,
  CONSTRAINT `fk_pa_jugador` FOREIGN KEY (`id_partida`, `id_usuario`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_pa_turno` FOREIGN KEY (`id_turno`) REFERENCES `partida_turno` (`id_turno`) ON DELETE CASCADE,
  CONSTRAINT `chk_pa_danos` CHECK (((`dano_base` >= 0) and (`dano_debilidad` >= 0) and (`dano_total` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_ataque`
--

LOCK TABLES `partida_ataque` WRITE;
/*!40000 ALTER TABLE `partida_ataque` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_ataque` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_efecto_temporal`
--

DROP TABLE IF EXISTS `partida_efecto_temporal`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
  `fecha_aplicacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_finalizacion` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id_efecto_temporal`),
  KEY `fk_efecto_temporal_afectado` (`id_partida`,`id_usuario_afectado`),
  KEY `fk_efecto_temporal_aplicador` (`id_partida`,`id_usuario_aplicador`),
  KEY `fk_efecto_temporal_ataque` (`id_partida_ataque`),
  CONSTRAINT `fk_efecto_temporal_afectado` FOREIGN KEY (`id_partida`, `id_usuario_afectado`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_efecto_temporal_aplicador` FOREIGN KEY (`id_partida`, `id_usuario_aplicador`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_efecto_temporal_ataque` FOREIGN KEY (`id_partida_ataque`) REFERENCES `partida_ataque` (`id_partida_ataque`) ON DELETE SET NULL,
  CONSTRAINT `fk_efecto_temporal_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `chk_efecto_temporal_turnos` CHECK (((`turno_aplicacion` >= 1) and ((`turno_finalizacion` is null) or (`turno_finalizacion` >= `turno_aplicacion`))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_efecto_temporal`
--

LOCK TABLES `partida_efecto_temporal` WRITE;
/*!40000 ALTER TABLE `partida_efecto_temporal` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_efecto_temporal` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_estado`
--

DROP TABLE IF EXISTS `partida_estado`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partida_estado` (
  `id_estado` int NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `id_usuario_afectado` int NOT NULL,
  `id_usuario_aplicador` int DEFAULT NULL,
  `tipo_estado` enum('PARALISIS','QUEMADO','ENVENENADO','DORMIDO','CONFUNDIDO','DRENADORAS','ACUAARO') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `turno_aplicacion` int NOT NULL,
  `configuracion` json DEFAULT NULL,
  `fecha_aplicacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_finalizacion` timestamp NULL DEFAULT NULL,
  `estado_activo_unico` varchar(20) COLLATE utf8mb4_unicode_ci GENERATED ALWAYS AS ((case when (`activo` = 1) then `tipo_estado` else NULL end)) STORED,
  `principal_activo` tinyint GENERATED ALWAYS AS ((case when ((`activo` = 1) and (`tipo_estado` in (_utf8mb4'PARALISIS',_utf8mb4'QUEMADO',_utf8mb4'ENVENENADO',_utf8mb4'DORMIDO'))) then 1 else NULL end)) STORED,
  PRIMARY KEY (`id_estado`),
  UNIQUE KEY `uq_estado_activo` (`id_partida`,`id_usuario_afectado`,`estado_activo_unico`),
  UNIQUE KEY `uq_estado_principal_activo` (`id_partida`,`id_usuario_afectado`,`principal_activo`),
  KEY `fk_estado_aplicador` (`id_partida`,`id_usuario_aplicador`),
  CONSTRAINT `fk_estado_afectado` FOREIGN KEY (`id_partida`, `id_usuario_afectado`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `fk_estado_aplicador` FOREIGN KEY (`id_partida`, `id_usuario_aplicador`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_estado_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `chk_estado_turno` CHECK ((`turno_aplicacion` >= 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_estado`
--

LOCK TABLES `partida_estado` WRITE;
/*!40000 ALTER TABLE `partida_estado` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_estado` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_evento`
--

DROP TABLE IF EXISTS `partida_evento`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partida_evento` (
  `id_evento` bigint NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `id_turno` int DEFAULT NULL,
  `id_usuario` int DEFAULT NULL,
  `tipo_evento` enum('PARTIDA_INICIADA','TURNO_INICIADO','ATAQUE_DECLARADO','DADOS_LANZADOS','ENERGIA_VALIDADA','ATAQUE_FALLIDO','ATAQUE_CANCELADO','DANIO_APLICADO','EFECTO_ACTIVADO','ESTADO_APLICADO','ESTADO_ELIMINADO','RECUPERACION','CAMBIO_PS','TURNO_FINALIZADO','JUGADOR_DESCONECTADO','JUGADOR_RECONECTADO','JUGADOR_RENDIDO','TIEMPO_AGOTADO','PARTIDA_FINALIZADA','OTRO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `datos` json DEFAULT NULL,
  `fecha_evento` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_evento`),
  KEY `fk_evento_turno` (`id_turno`),
  KEY `fk_evento_usuario` (`id_usuario`),
  KEY `idx_evento_partida_fecha` (`id_partida`,`fecha_evento`,`id_evento`),
  CONSTRAINT `fk_evento_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `fk_evento_turno` FOREIGN KEY (`id_turno`) REFERENCES `partida_turno` (`id_turno`) ON DELETE SET NULL,
  CONSTRAINT `fk_evento_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_evento`
--

LOCK TABLES `partida_evento` WRITE;
/*!40000 ALTER TABLE `partida_evento` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_evento` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_jugador`
--

DROP TABLE IF EXISTS `partida_jugador`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partida_jugador` (
  `id_partida` int NOT NULL,
  `id_usuario` int NOT NULL,
  `id_perfil` int NOT NULL,
  `orden_jugador` tinyint NOT NULL,
  `ps_actual` int NOT NULL,
  `ps_maximos` int NOT NULL,
  `estado_participacion` enum('ACTIVO','VICTORIA','DERROTA','ABANDONO','DESCONEXION') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVO',
  `conectado` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_ingreso` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_partida`,`id_usuario`),
  UNIQUE KEY `uq_partida_orden` (`id_partida`,`orden_jugador`),
  KEY `fk_partida_jugador_usuario` (`id_usuario`),
  KEY `fk_partida_perfil_usuario` (`id_perfil`,`id_usuario`),
  CONSTRAINT `fk_partida_jugador_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `fk_partida_jugador_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_partida_perfil_usuario` FOREIGN KEY (`id_perfil`, `id_usuario`) REFERENCES `perfil_personaje` (`id_perfil`, `id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `chk_partida_orden` CHECK ((`orden_jugador` in (1,2))),
  CONSTRAINT `chk_partida_ps` CHECK (((`ps_actual` >= 0) and (`ps_maximos` > 0) and (`ps_actual` <= `ps_maximos`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_jugador`
--

LOCK TABLES `partida_jugador` WRITE;
/*!40000 ALTER TABLE `partida_jugador` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_jugador` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_tirada_dado`
--

DROP TABLE IF EXISTS `partida_tirada_dado`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partida_tirada_dado` (
  `id_tirada` int NOT NULL AUTO_INCREMENT,
  `id_partida_ataque` int NOT NULL,
  `tipo_dado` enum('ENERGIA','POKE','MONEDA') COLLATE utf8mb4_unicode_ci NOT NULL,
  `numero_dado` tinyint DEFAULT NULL,
  `resultado` json NOT NULL,
  `fecha_tirada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_tirada`),
  KEY `fk_tirada_ataque` (`id_partida_ataque`),
  CONSTRAINT `fk_tirada_ataque` FOREIGN KEY (`id_partida_ataque`) REFERENCES `partida_ataque` (`id_partida_ataque`) ON DELETE CASCADE,
  CONSTRAINT `chk_tirada_numero` CHECK ((((`tipo_dado` = _cp850'ENERGIA') and (`numero_dado` between 1 and 3)) or ((`tipo_dado` in (_cp850'POKE',_cp850'MONEDA')) and (`numero_dado` is null))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_tirada_dado`
--

LOCK TABLES `partida_tirada_dado` WRITE;
/*!40000 ALTER TABLE `partida_tirada_dado` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_tirada_dado` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partida_turno`
--

DROP TABLE IF EXISTS `partida_turno`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partida_turno` (
  `id_turno` int NOT NULL AUTO_INCREMENT,
  `id_partida` int NOT NULL,
  `numero_turno` int NOT NULL,
  `id_usuario_activo` int NOT NULL,
  `estado` enum('EN_CURSO','COMPLETADO','OMITIDO','CANCELADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EN_CURSO',
  `fecha_inicio` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_limite` datetime NOT NULL,
  `fecha_finalizacion` timestamp NULL DEFAULT NULL,
  `motivo_finalizacion` enum('ATAQUE','PARALISIS','DORMIDO','RENDICION','TIEMPO_AGOTADO','ABANDONO','OTRO') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_turno`),
  UNIQUE KEY `uq_partida_numero_turno` (`id_partida`,`numero_turno`),
  KEY `fk_turno_usuario` (`id_partida`,`id_usuario_activo`),
  CONSTRAINT `fk_turno_partida` FOREIGN KEY (`id_partida`) REFERENCES `partidas` (`id_partida`) ON DELETE CASCADE,
  CONSTRAINT `fk_turno_usuario` FOREIGN KEY (`id_partida`, `id_usuario_activo`) REFERENCES `partida_jugador` (`id_partida`, `id_usuario`) ON DELETE CASCADE,
  CONSTRAINT `chk_numero_turno` CHECK ((`numero_turno` >= 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partida_turno`
--

LOCK TABLES `partida_turno` WRITE;
/*!40000 ALTER TABLE `partida_turno` DISABLE KEYS */;
/*!40000 ALTER TABLE `partida_turno` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partidas`
--

DROP TABLE IF EXISTS `partidas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partidas` (
  `id_partida` int NOT NULL AUTO_INCREMENT,
  `id_sala` int NOT NULL,
  `numero_partida` int NOT NULL,
  `estado` enum('PREPARACION','EN_CURSO','FINALIZADA','CANCELADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PREPARACION',
  `id_usuario_inicial` int DEFAULT NULL,
  `fecha_inicio` timestamp NULL DEFAULT NULL,
  `fecha_fin` timestamp NULL DEFAULT NULL,
  `resultado` enum('VICTORIA','RENDICION','TIEMPO_AGOTADO','ABANDONO','CANCELADA') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id_ganador` int DEFAULT NULL,
  PRIMARY KEY (`id_partida`),
  UNIQUE KEY `uq_partida_numero` (`id_sala`,`numero_partida`),
  KEY `fk_partida_usuario_inicial` (`id_usuario_inicial`),
  KEY `fk_partida_ganador` (`id_ganador`),
  CONSTRAINT `fk_partida_ganador` FOREIGN KEY (`id_ganador`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_partida_sala` FOREIGN KEY (`id_sala`) REFERENCES `salas` (`id_sala`) ON DELETE RESTRICT,
  CONSTRAINT `fk_partida_usuario_inicial` FOREIGN KEY (`id_usuario_inicial`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partidas`
--

LOCK TABLES `partidas` WRITE;
/*!40000 ALTER TABLE `partidas` DISABLE KEYS */;
/*!40000 ALTER TABLE `partidas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `perfil_ataque`
--

DROP TABLE IF EXISTS `perfil_ataque`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `perfil_ataque`
--

LOCK TABLES `perfil_ataque` WRITE;
/*!40000 ALTER TABLE `perfil_ataque` DISABLE KEYS */;
INSERT INTO `perfil_ataque` VALUES (4,3,11);
INSERT INTO `perfil_ataque` VALUES (4,4,12);
INSERT INTO `perfil_ataque` VALUES (4,2,13);
INSERT INTO `perfil_ataque` VALUES (4,1,14);
/*!40000 ALTER TABLE `perfil_ataque` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `perfil_chip`
--

DROP TABLE IF EXISTS `perfil_chip`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `perfil_chip`
--

LOCK TABLES `perfil_chip` WRITE;
/*!40000 ALTER TABLE `perfil_chip` DISABLE KEYS */;
/*!40000 ALTER TABLE `perfil_chip` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `perfil_personaje`
--

DROP TABLE IF EXISTS `perfil_personaje`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `perfil_personaje`
--

LOCK TABLES `perfil_personaje` WRITE;
/*!40000 ALTER TABLE `perfil_personaje` DISABLE KEYS */;
INSERT INTO `perfil_personaje` VALUES (1,3,3,NULL,'2026-12-10 16:59:32','2026-12-10 16:59:32');
INSERT INTO `perfil_personaje` VALUES (2,3,2,NULL,'2026-12-10 16:59:32','2026-12-10 16:59:32');
INSERT INTO `perfil_personaje` VALUES (3,3,1,'Guardian Verde','2026-12-10 16:59:32','2026-12-10 17:22:35');
INSERT INTO `perfil_personaje` VALUES (4,1,1,NULL,'2026-12-10 17:00:09','2026-12-11 03:53:56');
INSERT INTO `perfil_personaje` VALUES (5,2,1,NULL,'2026-12-10 17:00:09','2026-12-10 17:00:09');
INSERT INTO `perfil_personaje` VALUES (6,1,2,NULL,'2026-12-10 17:00:09','2026-12-10 17:00:09');
INSERT INTO `perfil_personaje` VALUES (7,2,2,NULL,'2026-12-10 17:00:09','2026-12-10 17:00:09');
INSERT INTO `perfil_personaje` VALUES (8,1,3,NULL,'2026-12-10 17:00:09','2026-12-10 17:00:09');
INSERT INTO `perfil_personaje` VALUES (9,2,3,NULL,'2026-12-10 17:00:09','2026-12-10 17:00:09');
/*!40000 ALTER TABLE `perfil_personaje` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personaje_ataque`
--

DROP TABLE IF EXISTS `personaje_ataque`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personaje_ataque` (
  `id_pj` int NOT NULL,
  `id_ataque` int NOT NULL,
  `fecha_asignacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pj`,`id_ataque`),
  KEY `fk_personaje_ataque_ataque` (`id_ataque`),
  CONSTRAINT `fk_personaje_ataque_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE CASCADE,
  CONSTRAINT `fk_personaje_ataque_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personaje_ataque`
--

LOCK TABLES `personaje_ataque` WRITE;
/*!40000 ALTER TABLE `personaje_ataque` DISABLE KEYS */;
INSERT INTO `personaje_ataque` VALUES (1,11,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (1,12,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (1,13,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (1,14,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (1,15,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (1,16,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (1,17,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,6,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,7,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,8,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,9,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,10,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,11,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (2,12,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,1,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,2,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,3,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,4,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,5,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,11,'2026-12-10 20:17:48');
INSERT INTO `personaje_ataque` VALUES (3,12,'2026-12-10 20:17:48');
/*!40000 ALTER TABLE `personaje_ataque` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personaje_chip`
--

DROP TABLE IF EXISTS `personaje_chip`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=55 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personaje_chip`
--

LOCK TABLES `personaje_chip` WRITE;
/*!40000 ALTER TABLE `personaje_chip` DISABLE KEYS */;
INSERT INTO `personaje_chip` VALUES (1,3,'CIRCULAR',3,NULL,1);
INSERT INTO `personaje_chip` VALUES (2,3,'CIRCULAR',3,NULL,1);
INSERT INTO `personaje_chip` VALUES (3,3,'CIRCULAR',3,NULL,1);
INSERT INTO `personaje_chip` VALUES (4,3,'CIRCULAR',2,NULL,1);
INSERT INTO `personaje_chip` VALUES (5,3,'CIRCULAR',4,NULL,1);
INSERT INTO `personaje_chip` VALUES (6,3,'CIRCULAR',6,NULL,1);
INSERT INTO `personaje_chip` VALUES (7,3,'CIRCULAR',5,NULL,1);
INSERT INTO `personaje_chip` VALUES (8,3,'CIRCULAR',7,NULL,1);
INSERT INTO `personaje_chip` VALUES (9,3,'CIRCULAR',8,NULL,1);
INSERT INTO `personaje_chip` VALUES (10,3,'CUADRADO',3,3,1);
INSERT INTO `personaje_chip` VALUES (11,3,'CUADRADO',3,3,1);
INSERT INTO `personaje_chip` VALUES (12,3,'CUADRADO',3,3,1);
INSERT INTO `personaje_chip` VALUES (13,3,'CUADRADO',3,3,1);
INSERT INTO `personaje_chip` VALUES (14,3,'CUADRADO',3,3,1);
INSERT INTO `personaje_chip` VALUES (15,3,'CUADRADO',3,8,1);
INSERT INTO `personaje_chip` VALUES (16,3,'CUADRADO',3,6,1);
INSERT INTO `personaje_chip` VALUES (17,3,'CUADRADO',3,5,1);
INSERT INTO `personaje_chip` VALUES (18,3,'CUADRADO',7,7,1);
INSERT INTO `personaje_chip` VALUES (19,2,'CIRCULAR',2,NULL,1);
INSERT INTO `personaje_chip` VALUES (20,2,'CIRCULAR',2,NULL,1);
INSERT INTO `personaje_chip` VALUES (21,2,'CIRCULAR',2,NULL,1);
INSERT INTO `personaje_chip` VALUES (22,2,'CIRCULAR',1,NULL,1);
INSERT INTO `personaje_chip` VALUES (23,2,'CIRCULAR',4,NULL,1);
INSERT INTO `personaje_chip` VALUES (24,2,'CIRCULAR',6,NULL,1);
INSERT INTO `personaje_chip` VALUES (25,2,'CIRCULAR',8,NULL,1);
INSERT INTO `personaje_chip` VALUES (26,2,'CIRCULAR',10,NULL,1);
INSERT INTO `personaje_chip` VALUES (27,2,'CIRCULAR',11,NULL,1);
INSERT INTO `personaje_chip` VALUES (28,2,'CUADRADO',2,2,1);
INSERT INTO `personaje_chip` VALUES (29,2,'CUADRADO',2,2,1);
INSERT INTO `personaje_chip` VALUES (30,2,'CUADRADO',2,2,1);
INSERT INTO `personaje_chip` VALUES (31,2,'CUADRADO',2,2,1);
INSERT INTO `personaje_chip` VALUES (32,2,'CUADRADO',2,2,1);
INSERT INTO `personaje_chip` VALUES (33,2,'CUADRADO',2,4,1);
INSERT INTO `personaje_chip` VALUES (34,2,'CUADRADO',2,8,1);
INSERT INTO `personaje_chip` VALUES (35,2,'CUADRADO',2,11,1);
INSERT INTO `personaje_chip` VALUES (36,2,'CUADRADO',10,10,1);
INSERT INTO `personaje_chip` VALUES (37,1,'CIRCULAR',1,NULL,1);
INSERT INTO `personaje_chip` VALUES (38,1,'CIRCULAR',1,NULL,1);
INSERT INTO `personaje_chip` VALUES (39,1,'CIRCULAR',1,NULL,1);
INSERT INTO `personaje_chip` VALUES (40,1,'CIRCULAR',2,NULL,1);
INSERT INTO `personaje_chip` VALUES (41,1,'CIRCULAR',3,NULL,1);
INSERT INTO `personaje_chip` VALUES (42,1,'CIRCULAR',6,NULL,1);
INSERT INTO `personaje_chip` VALUES (43,1,'CIRCULAR',7,NULL,1);
INSERT INTO `personaje_chip` VALUES (44,1,'CIRCULAR',8,NULL,1);
INSERT INTO `personaje_chip` VALUES (45,1,'CIRCULAR',11,NULL,1);
INSERT INTO `personaje_chip` VALUES (46,1,'CUADRADO',1,1,1);
INSERT INTO `personaje_chip` VALUES (47,1,'CUADRADO',1,1,1);
INSERT INTO `personaje_chip` VALUES (48,1,'CUADRADO',1,1,1);
INSERT INTO `personaje_chip` VALUES (49,1,'CUADRADO',1,1,1);
INSERT INTO `personaje_chip` VALUES (50,1,'CUADRADO',1,1,1);
INSERT INTO `personaje_chip` VALUES (51,1,'CUADRADO',1,6,1);
INSERT INTO `personaje_chip` VALUES (52,1,'CUADRADO',1,6,1);
INSERT INTO `personaje_chip` VALUES (53,1,'CUADRADO',7,8,1);
INSERT INTO `personaje_chip` VALUES (54,1,'CUADRADO',6,6,1);
/*!40000 ALTER TABLE `personaje_chip` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personaje_chip_predeterminado`
--

DROP TABLE IF EXISTS `personaje_chip_predeterminado`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personaje_chip_predeterminado` (
  `id_pj` int NOT NULL,
  `id_chip` int NOT NULL,
  `numero_dado` tinyint NOT NULL,
  PRIMARY KEY (`id_pj`,`id_chip`),
  CONSTRAINT `fk_chip_predeterminado_chip` FOREIGN KEY (`id_pj`, `id_chip`) REFERENCES `personaje_chip` (`id_pj`, `id_chip`) ON DELETE RESTRICT,
  CONSTRAINT `fk_chip_predeterminado_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `chk_chip_predeterminado_dado` CHECK ((`numero_dado` between 1 and 3))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personaje_chip_predeterminado`
--

LOCK TABLES `personaje_chip_predeterminado` WRITE;
/*!40000 ALTER TABLE `personaje_chip_predeterminado` DISABLE KEYS */;
/*!40000 ALTER TABLE `personaje_chip_predeterminado` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personaje_dado_cara_fija`
--

DROP TABLE IF EXISTS `personaje_dado_cara_fija`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personaje_dado_cara_fija`
--

LOCK TABLES `personaje_dado_cara_fija` WRITE;
/*!40000 ALTER TABLE `personaje_dado_cara_fija` DISABLE KEYS */;
INSERT INTO `personaje_dado_cara_fija` VALUES (1,1,1,1);
INSERT INTO `personaje_dado_cara_fija` VALUES (1,2,1,1);
INSERT INTO `personaje_dado_cara_fija` VALUES (1,3,1,1);
INSERT INTO `personaje_dado_cara_fija` VALUES (2,1,1,2);
INSERT INTO `personaje_dado_cara_fija` VALUES (2,2,1,2);
INSERT INTO `personaje_dado_cara_fija` VALUES (2,3,1,2);
INSERT INTO `personaje_dado_cara_fija` VALUES (3,1,1,3);
INSERT INTO `personaje_dado_cara_fija` VALUES (3,2,1,3);
INSERT INTO `personaje_dado_cara_fija` VALUES (3,3,1,3);
INSERT INTO `personaje_dado_cara_fija` VALUES (2,3,2,4);
INSERT INTO `personaje_dado_cara_fija` VALUES (3,3,2,5);
INSERT INTO `personaje_dado_cara_fija` VALUES (1,1,2,6);
INSERT INTO `personaje_dado_cara_fija` VALUES (3,2,2,6);
INSERT INTO `personaje_dado_cara_fija` VALUES (1,2,2,7);
INSERT INTO `personaje_dado_cara_fija` VALUES (1,3,2,8);
INSERT INTO `personaje_dado_cara_fija` VALUES (3,1,2,8);
INSERT INTO `personaje_dado_cara_fija` VALUES (2,2,2,10);
INSERT INTO `personaje_dado_cara_fija` VALUES (2,1,2,11);
/*!40000 ALTER TABLE `personaje_dado_cara_fija` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personaje_debilidad`
--

DROP TABLE IF EXISTS `personaje_debilidad`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personaje_debilidad` (
  `id_pj` int NOT NULL,
  `id_elemento` int NOT NULL,
  PRIMARY KEY (`id_pj`,`id_elemento`),
  UNIQUE KEY `uq_personaje_debilidad` (`id_pj`),
  KEY `fk_debilidad_elemento` (`id_elemento`),
  CONSTRAINT `fk_debilidad_elemento` FOREIGN KEY (`id_elemento`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT,
  CONSTRAINT `fk_debilidad_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personaje_debilidad`
--

LOCK TABLES `personaje_debilidad` WRITE;
/*!40000 ALTER TABLE `personaje_debilidad` DISABLE KEYS */;
INSERT INTO `personaje_debilidad` VALUES (1,2);
INSERT INTO `personaje_debilidad` VALUES (2,3);
INSERT INTO `personaje_debilidad` VALUES (3,1);
/*!40000 ALTER TABLE `personaje_debilidad` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personajes`
--

DROP TABLE IF EXISTS `personajes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personajes` (
  `id_pj` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_elemento` int NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `imagen` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sprite` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `fecha_creacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pj`),
  UNIQUE KEY `nombre` (`nombre`),
  KEY `fk_personaje_elemento` (`id_elemento`),
  CONSTRAINT `fk_personaje_elemento` FOREIGN KEY (`id_elemento`) REFERENCES `elementos` (`id_elemento`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personajes`
--

LOCK TABLES `personajes` WRITE;
/*!40000 ALTER TABLE `personajes` DISABLE KEYS */;
INSERT INTO `personajes` VALUES (1,'Venusaur',1,NULL,NULL,NULL,1,'2026-12-10 16:50:15');
INSERT INTO `personajes` VALUES (2,'Charizard',2,NULL,NULL,NULL,1,'2026-12-10 16:50:15');
INSERT INTO `personajes` VALUES (3,'Blastoise',3,NULL,NULL,NULL,1,'2026-12-10 16:50:15');
/*!40000 ALTER TABLE `personajes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id_rol` int NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_rol`),
  UNIQUE KEY `nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES (1,'JUGADOR','Usuario que participa en partidas');
INSERT INTO `roles` VALUES (2,'ADMIN','Administrador del cat├ílogo y del sistema');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sala_participante`
--

DROP TABLE IF EXISTS `sala_participante`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sala_participante` (
  `id_sala` int NOT NULL,
  `id_usuario` int NOT NULL,
  `es_host` tinyint(1) NOT NULL DEFAULT '0',
  `estado_preparacion` enum('NO_PREPARADO','PREPARADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NO_PREPARADO',
  `id_perfil` int DEFAULT NULL,
  `fecha_ingreso` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_sala`,`id_usuario`),
  KEY `fk_participante_usuario` (`id_usuario`),
  KEY `fk_participante_perfil_usuario` (`id_perfil`,`id_usuario`),
  CONSTRAINT `fk_participante_perfil_usuario` FOREIGN KEY (`id_perfil`, `id_usuario`) REFERENCES `perfil_personaje` (`id_perfil`, `id_usuario`) ON DELETE RESTRICT,
  CONSTRAINT `fk_participante_sala` FOREIGN KEY (`id_sala`) REFERENCES `salas` (`id_sala`) ON DELETE CASCADE,
  CONSTRAINT `fk_participante_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sala_participante`
--

LOCK TABLES `sala_participante` WRITE;
/*!40000 ALTER TABLE `sala_participante` DISABLE KEYS */;
/*!40000 ALTER TABLE `sala_participante` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `salas`
--

DROP TABLE IF EXISTS `salas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `salas` (
  `id_sala` int NOT NULL AUTO_INCREMENT,
  `codigo_invitacion` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_host` int NOT NULL,
  `estado` enum('ESPERANDO','PREPARANDO','EN_PARTIDA','CERRADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ESPERANDO',
  `fecha_creacion` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_cierre` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id_sala`),
  UNIQUE KEY `codigo_invitacion` (`codigo_invitacion`),
  KEY `fk_sala_host` (`id_host`),
  CONSTRAINT `fk_sala_host` FOREIGN KEY (`id_host`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `salas`
--

LOCK TABLES `salas` WRITE;
/*!40000 ALTER TABLE `salas` DISABLE KEYS */;
/*!40000 ALTER TABLE `salas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuario_ataque_favorito`
--

DROP TABLE IF EXISTS `usuario_ataque_favorito`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuario_ataque_favorito` (
  `id_usuario` int NOT NULL,
  `id_ataque` int NOT NULL,
  `fecha_agregado` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_usuario`,`id_ataque`),
  KEY `fk_favorito_ataque` (`id_ataque`),
  CONSTRAINT `fk_favorito_ataque` FOREIGN KEY (`id_ataque`) REFERENCES `ataques` (`id_ataque`) ON DELETE CASCADE,
  CONSTRAINT `fk_favorito_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuario_ataque_favorito`
--

LOCK TABLES `usuario_ataque_favorito` WRITE;
/*!40000 ALTER TABLE `usuario_ataque_favorito` DISABLE KEYS */;
INSERT INTO `usuario_ataque_favorito` VALUES (1,5,'2026-12-11 04:00:15');
INSERT INTO `usuario_ataque_favorito` VALUES (1,9,'2026-12-11 04:00:11');
INSERT INTO `usuario_ataque_favorito` VALUES (1,13,'2026-12-11 04:00:07');
INSERT INTO `usuario_ataque_favorito` VALUES (2,9,'2026-12-11 04:09:38');
/*!40000 ALTER TABLE `usuario_ataque_favorito` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuario_personaje`
--

DROP TABLE IF EXISTS `usuario_personaje`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuario_personaje` (
  `id_usuario` int NOT NULL,
  `id_pj` int NOT NULL,
  `fecha_desbloqueo` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_usuario`,`id_pj`),
  KEY `fk_usuario_personaje_personaje` (`id_pj`),
  CONSTRAINT `fk_usuario_personaje_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `fk_usuario_personaje_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuario_personaje`
--

LOCK TABLES `usuario_personaje` WRITE;
/*!40000 ALTER TABLE `usuario_personaje` DISABLE KEYS */;
INSERT INTO `usuario_personaje` VALUES (1,1,'2026-12-10 16:54:11');
INSERT INTO `usuario_personaje` VALUES (1,2,'2026-12-10 16:54:11');
INSERT INTO `usuario_personaje` VALUES (1,3,'2026-12-10 16:54:11');
INSERT INTO `usuario_personaje` VALUES (2,1,'2026-12-10 16:53:35');
INSERT INTO `usuario_personaje` VALUES (2,2,'2026-12-10 16:53:35');
INSERT INTO `usuario_personaje` VALUES (2,3,'2026-12-10 16:53:35');
INSERT INTO `usuario_personaje` VALUES (3,1,'2026-12-10 16:59:32');
INSERT INTO `usuario_personaje` VALUES (3,2,'2026-12-10 16:59:32');
INSERT INTO `usuario_personaje` VALUES (3,3,'2026-12-10 16:59:32');
/*!40000 ALTER TABLE `usuario_personaje` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuario_rol`
--

DROP TABLE IF EXISTS `usuario_rol`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuario_rol` (
  `id_usuario` int NOT NULL,
  `id_rol` int NOT NULL,
  PRIMARY KEY (`id_usuario`,`id_rol`),
  KEY `fk_usuario_rol_rol` (`id_rol`),
  CONSTRAINT `fk_usuario_rol_rol` FOREIGN KEY (`id_rol`) REFERENCES `roles` (`id_rol`) ON DELETE RESTRICT,
  CONSTRAINT `fk_usuario_rol_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuario_rol`
--

LOCK TABLES `usuario_rol` WRITE;
/*!40000 ALTER TABLE `usuario_rol` DISABLE KEYS */;
INSERT INTO `usuario_rol` VALUES (1,1);
INSERT INTO `usuario_rol` VALUES (2,1);
INSERT INTO `usuario_rol` VALUES (3,1);
/*!40000 ALTER TABLE `usuario_rol` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuarios`
--

LOCK TABLES `usuarios` WRITE;
/*!40000 ALTER TABLE `usuarios` DISABLE KEYS */;
INSERT INTO `usuarios` VALUES (1,'prueba_plakoro01','prueba01@example.com','$2b$12$1vShfGxoVjdMnVTxzeC6QexvU0dSQ1EEadAwwEkmMR11pwqk7uFHm','2026-12-10 16:20:31','ACTIVO');
INSERT INTO `usuarios` VALUES (2,'prueba_plakoro02','prueba02@example.com','$2b$12$1vShfGxoVjdMnVTxzeC6QexvU0dSQ1EEadAwwEkmMR11pwqk7uFHm','2026-12-10 16:53:35','ACTIVO');
INSERT INTO `usuarios` VALUES (3,'prueba_plakoro03','prueba03@example.com','$2b$12$1vShfGxoVjdMnVTxzeC6QexvU0dSQ1EEadAwwEkmMR11pwqk7uFHm','2026-12-10 16:59:32','ACTIVO');
/*!40000 ALTER TABLE `usuarios` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'plakoro'
--

--
-- Dumping routines for database 'plakoro'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-12  8:32:59
