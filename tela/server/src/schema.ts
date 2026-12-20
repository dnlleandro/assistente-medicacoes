import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Último retrato lido da planilha Google (fonte da verdade). Uma linha só.
export const snapshot = sqliteTable("snapshot", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
});

// Estado da atualização do assistente (skill 1.2.0): guardado no servidor
// para sobreviver a fechar e reabrir a tela, até o resultado ser visto.
// Uma linha só. Andamento sem progresso há mais de 15 min é tratado como
// travado na leitura, nunca como "em andamento" eterno.
export const atualizacaoAssistente = sqliteTable("atualizacao_assistente", {
  id: integer("id").primaryKey(),
  status: text("status", {
    enum: [
      "nenhuma",
      "verificando",
      "nova_disponivel",
      "em_andamento",
      "concluida",
      "erro",
    ],
  })
    .notNull()
    .default("nenhuma"),
  versaoPublicada: text("versao_publicada"),
  resumo: text("resumo"),
  erro: text("erro"),
  // Executor 1.2.1: passo atual registrado pelo executor a cada avanço
  // (atualizadoEm é o horário do último progresso) e quantas vezes o
  // vigia já retomou uma execução sem progresso. Sem progresso no prazo,
  // o vigia retoma sozinho; esgotadas as retomadas, marca erro de
  // verdade — nunca "em andamento" sem ninguém rodando.
  etapa: text("etapa"),
  tentativas: integer("tentativas").notNull().default(0),
  // Validação de incompatibilidade 1.2.2: esquema da planilha lido da
  // Config e resultado registrado com horário (atualizadoEm).
  esquemaPlanilha: text("esquema_planilha"),
  compatibilidade: text("compatibilidade"),
  iniciadoEm: integer("iniciado_em", { mode: "timestamp_ms" }),
  atualizadoEm: integer("atualizado_em", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  resultadoVisto: integer("resultado_visto", { mode: "boolean" })
    .notNull()
    .default(true),
});

// Escritas pedidas na tela (compra, receita, exame, infusão, cadastro
// de medicação) executadas
// pelo agente na planilha; a tela acompanha o andamento por aqui. Desde a
// v3.0 (19/12/2026) exames e infusão também moram na planilha (abas Exames
// e Infusões): este banco guarda só o retrato (snapshot) e as operações.
export const operacoes = sqliteTable("operacoes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tipo: text("tipo", {
    enum: [
      "compra",
      "receita-encerrada",
      "receita-lancada",
      "correcao-saldo",
      "cadastro-sus",
      "infusao-agenda",
      "infusao",
      "exame",
      "exame-arquivo",
      "confirmacao-dose",
      "configuracoes-notificacao",
      "configuracoes-retencao",
      "configuracoes-backup",
      "backup-planilha",
      "cadastro-medicamento",
      "edicao-medicamento",
      "status-medicamento",
      "exclusao-medicamento",
      "separacao-medicamento",
    ],
  }).notNull(),
  detalhe: text("detalhe").notNull(),
  status: text("status", { enum: ["pendente", "concluida", "erro"] })
    .notNull()
    .default("pendente"),
  erro: text("erro"),
  // Compra: medicamento e quantidade, e o saldo mínimo que a releitura da
  // planilha precisa mostrar para a operação contar como concluída. Sem
  // isso, uma leitura desatualizada (saldo de antes da compra) marcava a
  // compra como feita e o aviso da tela Hoje ficava.
  medicamento: text("medicamento"),
  quantidadeCp: real("quantidade_cp"),
  saldoMinimoCp: real("saldo_minimo_cp"),
  // Correção de saldo (nova contagem): saldo exato que a releitura precisa
  // mostrar. Sem isso, uma leitura desatualizada com saldo maior que o
  // corrigido para baixo passava como se estivesse tudo certo.
  saldoEsperadoCp: real("saldo_esperado_cp"),
  // Exame/infusão: o que a releitura da planilha precisa mostrar para a
  // operação contar como concluída (JSON: linha presente/ausente, campos,
  // link gravado, próxima infusão). Sem confirmar na releitura, a operação
  // continua pendente e a planilha é relida, sem registrar de novo.
  verificacao: text("verificacao"),
  tentativas: integer("tentativas").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
});
