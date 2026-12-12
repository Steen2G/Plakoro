-- 018 · Configuración predeterminada de dados por personaje.
-- Para una instalación existente de Plakoro con la base de datos seleccionada.
-- Aplicar una sola vez. El esquema de instalaciones nuevas ya incluye estos cambios.

ALTER TABLE `personaje_chip`
  ADD UNIQUE KEY `uq_personaje_chip` (`id_pj`,`id_chip`);

CREATE TABLE `personaje_chip_predeterminado` (
  `id_pj` int NOT NULL,
  `id_chip` int NOT NULL,
  `numero_dado` tinyint NOT NULL,
  PRIMARY KEY (`id_pj`,`id_chip`),
  CONSTRAINT `fk_chip_predeterminado_personaje` FOREIGN KEY (`id_pj`) REFERENCES `personajes` (`id_pj`) ON DELETE CASCADE,
  CONSTRAINT `fk_chip_predeterminado_chip` FOREIGN KEY (`id_pj`, `id_chip`) REFERENCES `personaje_chip` (`id_pj`, `id_chip`) ON DELETE RESTRICT,
  CONSTRAINT `chk_chip_predeterminado_dado` CHECK ((`numero_dado` between 1 and 3))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
