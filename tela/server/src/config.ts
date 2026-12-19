// Configuração completa da instalação (só servidor): a parte pública
// (papel, versão, código de conferência, nomes) vem de
// config-publica.ts; aqui ficam os IDs e endereços desta instalação.
// Na exportação sanitizada do fonte de referência, estes valores viram
// marcadores para preencher na instalação — nenhum ID real sai daqui.
// Tudo é endereçado por id, nunca pelo nome: renomear planilha ou pasta
// no Drive não pode fazer o agente procurar pelo nome antigo nem criar
// pasta duplicada.
import { CONFIG_PUBLICA } from "./config-publica";

export const CONFIG = {
  ...CONFIG_PUBLICA,
  planilhaId: "PREENCHER_ID_DA_PLANILHA",
  // Subpasta de receitas dentro da pasta do projeto no Drive.
  pastaReceitasId: "PREENCHER_ID_PASTA_RECEITAS",
  // Pasta do projeto no Drive; dentro dela ficam as subpastas de
  // receitas e de exames.
  pastaProjetoId: "PREENCHER_ID_PASTA_PROJETO",
  // Subpasta de exames dentro da pasta do projeto; destino dos
  // arquivos de exame.
  pastaExamesId: "PREENCHER_ID_PASTA_EXAMES",
  // Repositório público da skill (verificação e atualização).
  repositorioSkill: "https://github.com/EXEMPLO/assistente-medicacoes",
  repositorioSkillRaw:
    "https://raw.githubusercontent.com/EXEMPLO/assistente-medicacoes/main",
  // Slug deste Space (o executor da atualização endereça por ele).
  slugSpace: "PREENCHER_SLUG_DO_SPACE",
} as const;
