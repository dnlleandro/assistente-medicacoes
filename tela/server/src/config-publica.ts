// Configuração pública da instalação — código-fonte de referência único
// da skill (opção A: os dois lados copiam o mesmo fonte; só a
// configuração muda). Este arquivo é só valores, sem lógica: é o único
// lugar onde papel, versão, código de conferência e nomes da instalação
// são definidos. A tela (client/src/App.tsx) e o servidor
// (server/src/actions.ts, via config.ts) leem daqui — nenhum outro
// arquivo repete esses valores.
//
// Papel da instalação, escolhido na instalação da skill, junto com os
// nomes de quem cuida e de quem toma (perguntados na instalação —
// nenhum nome vem fixo no fonte):
// - "quem-cuida": acompanha e administra (registra compra, corrige
//   saldo, liga/desliga a notificação de confirmação, configura
//   lembretes e confirmações por bloco nas Configurações, cadastra,
//   edita, desativa, reativa e exclui medicação no menu Medicações,
//   separa as caixinhas na tela Separar medicamentos e configura a
//   retenção de registros e o backup da planilha nas Configurações
//   — áreas que quem toma não vê).
// - "quem-toma": a tela é da pessoa que toma a medicação, com o
//   Estoque somente leitura (sem registrar compra nem corrigir saldo,
//   na tela e no servidor).
// Acima dos menus, os dois lados mostram a mesma linha "Quem cuida:
// <nome> - Quem toma: <nome>", com o lado de quem está usando a tela
// em destaque (negrito) e o outro lado discreto. O título do
// assistente é só "Medicações", sem nome de pessoa.
//
// codigoFonte: código curto de conferência do fonte — os 8 primeiros
// caracteres hexadecimais do SHA-256 dos arquivos-fonte de referência
// (sem os arquivos de configuração: papel, nomes e IDs não mudam o
// código). Os dois lados na mesma versão têm de mostrar o mesmo código
// no rodapé; código diferente = fonte divergente, mesmo com a mesma
// versão. O cálculo está documentado no manifesto da exportação.
export const CONFIG_PUBLICA = {
  papel: "quem-cuida" as "quem-cuida" | "quem-toma",
  versao: "2.7.0",
  dataVersao: "20/12/2026",
  codigoFonte: "f8a73f78",
  titulo: "Medicações",
  // Nome da planilha Google compartilhada (fonte da verdade), como ela
  // se chama no Drive — separado do título da tela, que é genérico.
  nomePlanilha: "Medicações de QUEM_TOMA",
  nomeQuemToma: "QUEM_TOMA",
  nomeQuemCuida: "QUEM_CUIDA",
  fuso: "America/Sao_Paulo",
  // Tema escolhido na instalação desta conta (cor, fonte e tamanho
  // do texto — perguntado a cada lado na sua própria instalação,
  // quem cuida não escolhe por quem toma nem o contrário). O
  // instalador preenche com a escolha da pessoa; na referência
  // sanitizada fica null, e aí vale o padrão do papel (quem toma:
  // Rosa + Arredondada + texto Grande; quem cuida: Areia +
  // Arredondada + texto Normal). Depois, a pessoa troca quando
  // quiser no botão Temas do rodapé: a troca fica salva no aparelho
  // e vence este valor, sem escrever na planilha.
  temaInicial: null as null | {
    cor: "rosa" | "lavanda" | "menta" | "ceu" | "areia" | "noite";
    fonte: "arredondada" | "moderna" | "elegante" | "acessivel";
    tamanho: "normal" | "grande";
  },
} as const;

export type Papel = typeof CONFIG_PUBLICA.papel;
