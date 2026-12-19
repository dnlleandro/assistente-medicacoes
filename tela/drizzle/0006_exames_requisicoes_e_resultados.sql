CREATE TABLE exames (
  id integer PRIMARY KEY AUTOINCREMENT,
  medico text NOT NULL,
  data_solicitacao text NOT NULL,
  validade_dias integer NOT NULL DEFAULT 30,
  tipo text NOT NULL,
  exames text NOT NULL,
  preparo text NOT NULL DEFAULT '',
  observacao text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pendente',
  data_realizacao text,
  laboratorio text NOT NULL DEFAULT '',
  requisicao_link text,
  requisicao_nome text NOT NULL DEFAULT '',
  resultado_link text,
  resultado_nome text NOT NULL DEFAULT '',
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
