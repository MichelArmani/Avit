-- ============================================================================
--  AVIT · Migración 001 · Login por correo (LOGIN_METHOD=0)
--  Ejecutar SOLO si vas a usar el correo como identificador de sesión.
--  Es idempotente: se puede correr varias veces sin romper nada.
-- ============================================================================

USE `avit`;

-- El teléfono pasa a ser opcional (el correo lo reemplaza como identificador).
ALTER TABLE `users`
  MODIFY COLUMN `phone_number` VARCHAR(20) NULL;

-- No puede haber dos cuentas con el mismo correo.
ALTER TABLE `users`
  ADD UNIQUE INDEX `uq_users_email` (`email`);

-- El correo de verificación también se guarda en verification_codes
-- (columna nueva; el campo phone_number queda como identificador genérico).
ALTER TABLE `verification_codes`
  MODIFY COLUMN `phone_number` VARCHAR(100) NOT NULL;

-- Índice para búsquedas por correo en minúsculas.
CREATE INDEX `idx_users_email_lower` ON `users` ((LOWER(`email`)));
