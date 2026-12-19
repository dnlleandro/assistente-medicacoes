ALTER TABLE operacoes ADD COLUMN medicamento TEXT;
--> statement-breakpoint
ALTER TABLE operacoes ADD COLUMN quantidade_cp REAL;
--> statement-breakpoint
ALTER TABLE operacoes ADD COLUMN saldo_minimo_cp REAL;
--> statement-breakpoint
ALTER TABLE operacoes ADD COLUMN tentativas INTEGER NOT NULL DEFAULT 0;
