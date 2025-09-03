-- Para time-series grandes
CREATE INDEX IF NOT EXISTS logeventos_brin_fecha ON mel2.logeventos USING BRIN (fecha);

-- Filtros frecuentes
CREATE INDEX IF NOT EXISTS logeventos_bt_fecha       ON mel2.logeventos (fecha);
CREATE INDEX IF NOT EXISTS logeventos_bt_fecha_action ON mel2.logeventos (fecha, "action");
CREATE INDEX IF NOT EXISTS logeventos_bt_fecha_code   ON mel2.logeventos (fecha, code);
CREATE INDEX IF NOT EXISTS logeventos_bt_action       ON mel2.logeventos ("action");
CREATE INDEX IF NOT EXISTS logeventos_bt_code         ON mel2.logeventos (code);

-- JSONB si se consulta (opcional)
-- CREATE INDEX IF NOT EXISTS logeventos_gin_data ON mel2.logeventos USING GIN ("data");
