-- Miniatura JPG de cada historia (story-backups/miniaturas/<id>.jpg). Se guarda
-- antes de sacar el video de Supabase, para que el panel de capturas siga
-- mostrando qué es aunque el archivo ya solo esté en Google Drive.
alter table historias_capturadas add column if not exists miniatura_path text;
