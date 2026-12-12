-- Plakoro V1 - Datos iniciales
-- Ejecutar después de schema.sql en una instalación nueva.
SET NAMES utf8mb4;
USE `plakoro`;
SET @plakoro_old_time_zone = @@SESSION.time_zone;
SET SESSION time_zone = '+00:00';
START TRANSACTION;

-- Tabla: roles
INSERT INTO `roles` (`id_rol`, `nombre_rol`, `descripcion`) VALUES (1,'JUGADOR','Usuario que participa en partidas');
INSERT INTO `roles` (`id_rol`, `nombre_rol`, `descripcion`) VALUES (2,'ADMIN','Administrador del catálogo y del sistema');

-- Tabla: elementos
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (1,'Planta','PLANTA',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (2,'Fuego','FUEGO',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (3,'Agua','AGUA',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (4,'Eléctrico','ELECTRICO',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (5,'Psíquico','PSIQUICO',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (6,'Lucha','LUCHA',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (7,'Siniestro','SINIESTRO',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (8,'Acero','ACERO',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (9,'Normal','NORMAL',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (10,'Dragón','DRAGON',NULL,1);
INSERT INTO `elementos` (`id_elemento`, `nombre`, `codigo`, `descripcion`, `activo`) VALUES (11,'Volador','VOLADOR',NULL,1);

-- Tabla: personajes
INSERT INTO `personajes` (`id_pj`, `nombre`, `id_elemento`, `descripcion`, `imagen`, `sprite`, `activo`, `fecha_creacion`) VALUES (1,'Venusaur',1,NULL,NULL,NULL,1,'2026-12-10 16:50:15');
INSERT INTO `personajes` (`id_pj`, `nombre`, `id_elemento`, `descripcion`, `imagen`, `sprite`, `activo`, `fecha_creacion`) VALUES (2,'Charizard',2,NULL,NULL,NULL,1,'2026-12-10 16:50:15');
INSERT INTO `personajes` (`id_pj`, `nombre`, `id_elemento`, `descripcion`, `imagen`, `sprite`, `activo`, `fecha_creacion`) VALUES (3,'Blastoise',3,NULL,NULL,NULL,1,'2026-12-10 16:50:15');

-- Tabla: personaje_debilidad
INSERT INTO `personaje_debilidad` (`id_pj`, `id_elemento`) VALUES (1,2);
INSERT INTO `personaje_debilidad` (`id_pj`, `id_elemento`) VALUES (2,3);
INSERT INTO `personaje_debilidad` (`id_pj`, `id_elemento`) VALUES (3,1);

-- Chips y caras fijas: pendientes de configuración.
-- Ataques: importar mediante npm run seed:ataques.
COMMIT;
SET SESSION time_zone = @plakoro_old_time_zone;
