-- DROPPER · 037 · 30 días gratis para cada local nuevo
-- Cada local que se crea desde ahora parte con 30 días gratis (gratis_hasta = hoy + 30).
-- Los que ya existen se quedan con su fecha (los fundadores mantienen sus meses).
alter table caserito.locales alter column gratis_hasta set default (current_date + 30);

-- Prueba: debería mostrar la fecha de hoy + 30 días
select column_default from information_schema.columns
where table_schema = 'caserito' and table_name = 'locales' and column_name = 'gratis_hasta';
