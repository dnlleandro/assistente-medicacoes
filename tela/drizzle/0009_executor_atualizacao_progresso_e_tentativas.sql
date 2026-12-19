ALTER TABLE atualizacao_assistente ADD COLUMN etapa TEXT;
--> statement-breakpoint
ALTER TABLE atualizacao_assistente ADD COLUMN tentativas INTEGER NOT NULL DEFAULT 0;
