-- Enlace a la copia de cada historia en Google Drive (Videos Seedings →
-- Historias capturadas → carpeta de su campaña). Lo llena el respaldo; el
-- panel de capturas muestra «Ver en Drive» cuando existe.
alter table historias_capturadas add column if not exists drive_url text;
