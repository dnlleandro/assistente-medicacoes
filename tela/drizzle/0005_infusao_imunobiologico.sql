CREATE TABLE infusao_config (
  id integer PRIMARY KEY,
  medicamento text NOT NULL,
  dose text NOT NULL DEFAULT '',
  local text NOT NULL DEFAULT '',
  duracao_horas real NOT NULL DEFAULT 3,
  intervalo_semanas integer NOT NULL DEFAULT 6,
  proxima_data text,
  proxima_hora text NOT NULL DEFAULT '',
  observacao text NOT NULL DEFAULT '',
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE infusoes (
  id integer PRIMARY KEY AUTOINCREMENT,
  data text NOT NULL,
  hora text NOT NULL DEFAULT '',
  observacao text NOT NULL DEFAULT '',
  created_at integer NOT NULL
);
