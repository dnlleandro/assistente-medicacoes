CREATE TABLE atualizacao_assistente (
  id INTEGER PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'nenhuma',
  versao_publicada TEXT,
  resumo TEXT,
  erro TEXT,
  iniciado_em INTEGER,
  atualizado_em INTEGER NOT NULL,
  resultado_visto INTEGER NOT NULL DEFAULT 1
);
