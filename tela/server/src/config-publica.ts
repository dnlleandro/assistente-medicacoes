// Configuração pública da instalação — código-fonte de referência único
// da skill (opção A: os dois lados copiam o mesmo fonte; só a
// configuração muda). Este arquivo é só valores, sem lógica: é o único
// lugar onde papel, versão, código de conferência e nomes da instalação
// são definidos. A tela (client/src/App.tsx) e o servidor
// (server/src/actions.ts, via config.ts) leem daqui — nenhum outro
// arquivo repete esses valores.
//
// Papel da instalação, escolhido na instalação da skill:
// - "quem-cuida": acompanha e administra (registra compra, corrige
//   saldo); a tela inicial mostra o selo discreto "· quem cuida".
// - "quem-toma": a tela é da pessoa que toma a medicação; sem selo e
//   com o Estoque somente leitura (sem registrar compra nem corrigir
//   saldo, na tela e no servidor).
//
// codigoFonte: código curto de conferência do fonte — os 8 primeiros
// caracteres hexadecimais do SHA-256 dos arquivos-fonte de referência
// (sem os arquivos de configuração: papel, nomes e IDs não mudam o
// código). Os dois lados na mesma versão têm de mostrar o mesmo código
// no rodapé; código diferente = fonte divergente, mesmo com a mesma
// versão. O cálculo está documentado no manifesto da exportação.
export const CONFIG_PUBLICA = {
  papel: "quem-cuida" as "quem-cuida" | "quem-toma",
  versao: "1.3.0",
  dataVersao: "19/12/2026",
  codigoFonte: "785ea9f3",
  titulo: "Medicações de QUEM_TOMA",
  nomeQuemToma: "QUEM_TOMA",
  nomeQuemCuida: "QUEM_CUIDA",
  fuso: "America/Sao_Paulo",
} as const;

export type Papel = typeof CONFIG_PUBLICA.papel;
