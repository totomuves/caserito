-- DROPPER · 041 · Horario de atención de los locales (opcional)
-- Formato: {"0": [["10:00","15:00"]], "1": [["09:00","22:00"]], ...} — 0 = domingo … 6 = sábado.
-- Día sin entrada o con [] = cerrado. Si el cierre es menor que la apertura, cierra al día siguiente (ej. 20:00 a 02:00).
-- null = el local no ha puesto su horario (la app no muestra nada).
alter table caserito.locales add column if not exists horario jsonb;
