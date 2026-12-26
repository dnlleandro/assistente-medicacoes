import {
useEffect,
useMemo,
useRef,
useState,
type CSSProperties,
type ReactNode,
type RefObject,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, fileToBase64 } from "@hatch/space-sdk/client";
import { createRoot } from "react-dom/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../server/src/actions";
import { CONFIG_PUBLICA } from "../../server/src/config-publica";

const FIELDS = actionFields<typeof Actions>();

type Dados = ApiResponse<typeof api, "obterDados">;
type Snapshot = NonNullable<Dados["dados"]>;
type Infusao = Dados["infusao"];
type Exame = Dados["exames"][number];
type Medicacao = Snapshot["medicacoes"][number];
type Aba =
  | "hoje"
  | "estoque"
  | "receitas"
  | "exames"
  | "lista"
  | "configuracoes"
  | "medicamentos"
  | "separar";

// Papel, versão, código de conferência do fonte, título e nomes vêm da
// configuração da instalação (server/src/config-publica.ts) — este é o
// código-fonte de referência único dos dois lados (quem cuida e quem
// toma); só a configuração muda entre instalações.
const PAPEL = CONFIG_PUBLICA.papel;
const QUEM_CUIDA = PAPEL === "quem-cuida";
const FUSO = CONFIG_PUBLICA.fuso;

// Temas (2.7.0): cor, fonte e tamanho do texto escolhidos no botão
// Temas do rodapé, salvos neste aparelho — cada lado escolhe o seu,
// sem escrever na planilha e sem um lado sobrescrever o outro. Sem
// escolha salva neste aparelho, vale o temaInicial gravado na
// configuração da instalação (a escolha feita na instalação); sem
// ele (instalação antiga atualizada, configuração preservada), vale
// o padrão do papel: quem toma Rosa + Arredondada + texto Grande,
// quem cuida Areia + Arredondada + texto Normal. As paletas e fontes
// moram no theme.css (data-tema/data-fonte/data-tamanho no <html>);
// aqui ficam só os nomes, a validação e o painel. Cores semânticas
// das tags não mudam com o tema, e o cartão da Lista (que vira a
// imagem compartilhada) continua no rosa de sempre.
type TemaCor = "rosa" | "lavanda" | "menta" | "ceu" | "areia" | "noite";
type TemaFonte = "arredondada" | "moderna" | "elegante" | "acessivel";
type TemaTamanho = "normal" | "grande";

interface EscolhaTema {
  cor: TemaCor;
  fonte: TemaFonte;
  tamanho: TemaTamanho;
}

const TEMAS_COR: { id: TemaCor; nome: string; bolinhas: [string, string, string] }[] = [
  { id: "rosa", nome: "Rosa", bolinhas: ["#fdeef3", "#f9c5d5", "#c2436f"] },
  { id: "lavanda", nome: "Lavanda", bolinhas: ["#f1eafd", "#d8c7f7", "#6d4bb0"] },
  { id: "menta", nome: "Menta", bolinhas: ["#e6f6ef", "#b7e6cf", "#1e7a55"] },
  { id: "ceu", nome: "Céu", bolinhas: ["#e8f2fd", "#bcd9f8", "#2563a8"] },
  { id: "areia", nome: "Areia", bolinhas: ["#faf1e3", "#f3ddba", "#9a6414"] },
  { id: "noite", nome: "Noite", bolinhas: ["#17141f", "#4b3a6e", "#c4a7f5"] },
];

const TEMAS_FONTE: { id: TemaFonte; nome: string; familia: string }[] = [
  {
    id: "arredondada",
    nome: "Arredondada",
    familia: 'ui-rounded, system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  {
    id: "moderna",
    nome: "Moderna",
    familia: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  { id: "elegante", nome: "Elegante", familia: 'Georgia, "Times New Roman", serif' },
  {
    id: "acessivel",
    nome: "Acessível",
    familia: "Verdana, Geneva, system-ui, sans-serif",
  },
];

const TEMA_PADRAO_POR_PAPEL: EscolhaTema = QUEM_CUIDA
  ? { cor: "areia", fonte: "arredondada", tamanho: "normal" }
  : { cor: "rosa", fonte: "arredondada", tamanho: "grande" };

const TEMA_CHAVE = "assistente-medicacoes:tema:v1";

// Valor vindo de fora (localStorage ou configuração preservada de
// instalação antiga, que pode não ter temaInicial): cada campo só
// vale se for uma opção conhecida; o resto cai para a base.
function normalizarEscolhaTema(
  valor: unknown,
  base: EscolhaTema,
): EscolhaTema | null {
  if (!valor || typeof valor !== "object") return null;
  const v = valor as Record<string, unknown>;
  return {
    cor: TEMAS_COR.some((t) => t.id === v.cor) ? (v.cor as TemaCor) : base.cor,
    fonte: TEMAS_FONTE.some((f) => f.id === v.fonte)
      ? (v.fonte as TemaFonte)
      : base.fonte,
    tamanho:
      v.tamanho === "normal" || v.tamanho === "grande"
        ? v.tamanho
        : base.tamanho,
  };
}

function escolhaTemaInicial(): EscolhaTema {
  const daInstalacao = normalizarEscolhaTema(
    (CONFIG_PUBLICA as { temaInicial?: unknown }).temaInicial,
    TEMA_PADRAO_POR_PAPEL,
  );
  const base = daInstalacao ?? TEMA_PADRAO_POR_PAPEL;
  try {
    const salvo = window.localStorage.getItem(TEMA_CHAVE);
    if (salvo) {
      const escolha = normalizarEscolhaTema(JSON.parse(salvo), base);
      if (escolha) return escolha;
    }
  } catch {
    // armazenamento indisponível ou valor estragado: vale a base
  }
  return base;
}

function aplicarTema(escolha: EscolhaTema) {
  const raiz = document.documentElement;
  raiz.dataset.tema = escolha.cor;
  raiz.dataset.fonte = escolha.fonte;
  raiz.dataset.tamanho = escolha.tamanho;
}

function guardarEscolhaTema(escolha: EscolhaTema) {
  try {
    window.localStorage.setItem(TEMA_CHAVE, JSON.stringify(escolha));
  } catch {
    // sem armazenamento, a escolha vale só nesta abertura
  }
}

function BolinhasTema({ cores }: { cores: [string, string, string] }) {
  return (
    <span aria-hidden="true" className="inline-flex gap-[3px]">
      {cores.map((cor) => (
        <span
          key={cor}
          className="h-3 w-3 rounded-full border border-black/20"
          style={{ background: cor }}
        />
      ))}
    </span>
  );
}

// Painel expansível do botão Temas do rodapé: aplica na hora e salva
// neste aparelho a cada toque; Fechar recolhe.
function PainelTemas({
  escolha,
  aoEscolher,
  fechar,
}: {
  escolha: EscolhaTema;
  aoEscolher: (nova: EscolhaTema) => void;
  fechar: () => void;
}) {
  const classeOpcao = (selecionada: boolean) =>
    `min-h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-left text-sm text-[var(--text)] ${
      selecionada
        ? "font-extrabold ring-2 ring-[var(--accent-strong)]"
        : "font-medium"
    }`;
  const nomeCor = TEMAS_COR.find((t) => t.id === escolha.cor)?.nome ?? "";
  const nomeFonte = TEMAS_FONTE.find((f) => f.id === escolha.fonte)?.nome ?? "";
  return (
    <section
      aria-label="Temas"
      className="mx-auto mt-4 max-w-md rounded-[var(--radius)] bg-[var(--surface)] p-5 text-left"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Temas</h2>
        <button
          type="button"
          onClick={fechar}
          className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-bold"
        >
          Fechar
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        A escolha vale neste aparelho e aplica na hora.
      </p>

      <p className="mt-4 mb-2 text-sm font-extrabold">Cor</p>
      <div className="grid grid-cols-3 gap-2">
        {TEMAS_COR.map((tema) => (
          <button
            key={tema.id}
            type="button"
            aria-pressed={escolha.cor === tema.id}
            onClick={() => aoEscolher({ ...escolha, cor: tema.id })}
            className={classeOpcao(escolha.cor === tema.id)}
          >
            <BolinhasTema cores={tema.bolinhas} />
            <span className="mt-1.5 block">{tema.nome}</span>
          </button>
        ))}
      </div>

      <p className="mt-4 mb-2 text-sm font-extrabold">Fonte</p>
      <div className="grid grid-cols-2 gap-2">
        {TEMAS_FONTE.map((fonte) => (
          <button
            key={fonte.id}
            type="button"
            aria-pressed={escolha.fonte === fonte.id}
            onClick={() => aoEscolher({ ...escolha, fonte: fonte.id })}
            className={classeOpcao(escolha.fonte === fonte.id)}
            style={{ fontFamily: fonte.familia }}
          >
            {fonte.nome}
            <span className="mt-0.5 block text-base">Medicações · 08:00</span>
          </button>
        ))}
      </div>

      <p className="mt-4 mb-2 text-sm font-extrabold">Tamanho do texto</p>
      <div className="flex gap-2">
        {(
          [
            ["normal", "Normal"],
            ["grande", "Grande"],
          ] as [TemaTamanho, string][]
        ).map(([id, nome]) => (
          <button
            key={id}
            type="button"
            aria-pressed={escolha.tamanho === id}
            onClick={() => aoEscolher({ ...escolha, tamanho: id })}
            className={`${classeOpcao(escolha.tamanho === id)} flex-1 text-center`}
          >
            {nome}
          </button>
        ))}
      </div>

      <p className="mt-4 text-sm text-[var(--dim)]" aria-live="polite">
        Escolhido: {nomeCor} · fonte {nomeFonte} · texto{" "}
        {escolha.tamanho === "grande" ? "grande" : "normal"}
      </p>
    </section>
  );
}

const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function numeroPt(valor: string): number | null {
  const limpo = valor.trim().replace(/\./g, "").replace(",", ".");
  if (!limpo) return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

function formatarNumero(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

// "Hoje" e relógio no fuso da instalação, não no do aparelho.
function agoraSP(): { data: Date; minutos: number; diaSemana: number; rotuloData: string } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(new Date());
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  const data = new Date(Number(p("year")), Number(p("month")) - 1, Number(p("day")));
  const mapa: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const rotuloData = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  return {
    data,
    minutos: Number(p("hour")) * 60 + Number(p("minute")),
    diaSemana: mapa[p("weekday")] ?? data.getDay(),
    rotuloData,
  };
}

function parseDataBR(valor: string): Date | null {
  const m = valor.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
}

function diasEntre(de: Date, ate: Date): number {
  return Math.round((ate.getTime() - de.getTime()) / 86400000);
}

interface Bloco {
  horario: string;
  minutos: number;
  itens: Medicacao[];
}

function montarBlocos(meds: Medicacao[]): Bloco[] {
  const mapa = new Map<string, Medicacao[]>();
  for (const med of meds) {
    if (med.status.toLowerCase() !== "ativo") continue;
    if (!med.frequencia.toLowerCase().startsWith("di")) continue;
    for (const h of med.horarios.split(",")) {
      const horario = h.trim();
      if (!/^\d{1,2}:\d{2}$/.test(horario)) continue;
      const lista = mapa.get(horario) ?? [];
      lista.push(med);
      mapa.set(horario, lista);
    }
  }
  return [...mapa.entries()]
    .map(([horario, itens]) => {
      const [h = 0, m = 0] = horario.split(":").map(Number);
      return { horario, minutos: h * 60 + m, itens };
    })
    .sort((a, b) => a.minutos - b.minutos);
}

interface Semanal {
  med: Medicacao;
  diaSemana: number;
  horario: string;
  minutos: number;
}

function montarSemanais(meds: Medicacao[]): Semanal[] {
  const resultado: Semanal[] = [];
  for (const med of meds) {
    if (med.status.toLowerCase() !== "ativo") continue;
    if (!med.frequencia.toLowerCase().startsWith("sem")) continue;
    const texto = med.horarios.toLowerCase();
    const dia = DIAS_SEMANA.findIndex((d) => texto.includes(d) || texto.includes(d.replace("ç", "c")));
    const hora = texto.match(/(\d{1,2}):(\d{2})/);
    if (dia < 0 || !hora) continue;
    resultado.push({
      med,
      diaSemana: dia,
      horario: `${hora[1]?.padStart(2, "0")}:${hora[2]}`,
      minutos: Number(hora[1]) * 60 + Number(hora[2]),
    });
  }
  return resultado;
}

// Dose placeholder do cadastro ("a validar", "a conferir"): é o estado
// de uma dose ainda não confirmada, não uma dose — não entra colada no
// nome nem na descrição (o campo Dose da listagem continua mostrando o
// cadastro como está, para quem cuida completar na edição).
function doseExibivel(dose: string | undefined): string {
  const limpa = dose?.trim() ?? "";
  const normalizada = limpa.toLowerCase();
  if (
    normalizada.startsWith("a validar") ||
    normalizada.startsWith("a conferir") ||
    normalizada === "validar" ||
    normalizada === "conferir" ||
    normalizada === "-" ||
    normalizada === "—"
  ) {
    return "";
  }
  return limpa;
}

function descricaoDose(med: Medicacao): string {
  const partes: string[] = [];
  const dose = doseExibivel(med.dose);
  if (dose) partes.push(dose);
  if (med.cpPorDose) partes.push(`${med.cpPorDose} cp`);
  return partes.join(" · ");
}

// Nome com a dose cadastrada (ex.: "Medicamento 150 mg"); sem dose
// confirmada no cadastro, só o nome — como ele está no cadastro.
function nomeComDose(medicamento: string, dose: string | undefined): string {
  const limpa = doseExibivel(dose);
  if (!limpa) return medicamento;
  return `${medicamento} ${/^[\d.,]+$/.test(limpa) ? `${limpa} mg` : limpa}`;
}

type Receita = Snapshot["receitas"][number];
type TipoReceita = "impressa" | "digital";

// Impressa: receita que o médico prescreve no consultório — levar o papel na hora da compra.
// Digital: médico envia pelo sistema Memed ou CRM — arquivo na pasta de receitas do Drive,
// para visualizar/baixar aqui. Receita antiga sem tipo registrado: as
// lançadas até 19/12/2026 são impressas; se tiver arquivo, é digital.
function tipoDaReceita(receita: Receita): TipoReceita {
  const tipo = receita.tipo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (tipo.includes("digital")) return "digital";
  if (tipo.includes("impress") || tipo.includes("papel")) return "impressa";
  return receita.foto.trim().startsWith("http") ? "digital" : "impressa";
}

// Linha placeholder de controlado ainda sem receita lançada (sem emissão nem
// vencimento): não tem registro, então não ganha selo de tipo — nem o
// "impressa · levar na compra", que só faz sentido com receita registrada.
function receitaRegistrada(receita: Receita): boolean {
  return Boolean(receita.dataEmissao.trim() || receita.venceEm.trim());
}

function linkArquivoReceita(receita: Receita): string | null {
  const foto = receita.foto.trim();
  return foto.startsWith("http") ? foto : null;
}

// Link de download direto do Drive, derivado do id do arquivo no link
// guardado na planilha (webViewLink). Sem id reconhecível, baixa pelo
// próprio link.
function linkDownloadDrive(link: string): string {
  const id =
    link.match(/drive\.google\.com\/file\/d\/([\w-]+)/)?.[1] ??
    link.match(/[?&]id=([\w-]+)/)?.[1];
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : link;
}

// Paleta única de tags/selos (2.1.2): cada tag tem cor própria, sem
// repetir, e a mesma cor em todas as telas (Hoje, Estoque, Receitas,
// Exames, Medicações e Separar). Todo selo passa pelo componente Selo
// com a variante daqui — nenhuma tela define cor de tag por conta
// própria. Botões de escolha do mesmo conceito (impressa/digital,
// receita do SUS) usam a cor da tag correspondente.
const CORES_SELO = {
  diaria: "bg-[#fce7f3] text-[#9d174d]",
  semanal: "bg-[#e0f2fe] text-[#075985]",
  controlado: "bg-[#ffedd5] text-[#9a3412]",
  sus: "bg-[#dcfce7] text-[#166534]",
  ficaComQuemToma: "bg-[#ede9fe] text-[#5b21b6]",
  ativo: "bg-[#ecfccb] text-[#3f6212]",
  inativo: "bg-[#e5e7eb] text-[#374151]",
  impressa: "bg-[#fef3c7] text-[#92400e]",
  digital: "bg-[#dbeafe] text-[#1e40af]",
  segundaVia: "bg-[#fae8ff] text-[#86198f]",
  proximo: "bg-[var(--accent)] text-[var(--on-accent)]",
  contagemAvisos: "bg-[#fbe3e3] text-[#a33b3b]",
  contagem: "bg-[var(--bg)] text-[var(--dim)]",
  comprar: "bg-[#fee2e2] text-[#991b1b]",
  aConferir: "bg-[#e7e5e4] text-[#44403c]",
  receitaVigente: "bg-[#d1fae5] text-[#065f46]",
  receitaAlerta: "bg-[#fecaca] text-[#7f1d1d]",
  receitaEncerrada: "bg-[#e2e8f0] text-[#334155]",
  exameRealizado: "bg-[#ccfbf1] text-[#115e59]",
  exameVigente: "bg-[#cffafe] text-[#155e75]",
  exameAlerta: "bg-[#fecdd3] text-[#881337]",
  exameCancelado: "bg-[#f4f4f5] text-[#3f3f46]",
  resultadoGuardado: "bg-[#99f6e4] text-[#134e4a]",
} as const;

type VarianteSelo = keyof typeof CORES_SELO;

// Nome de tag padronizado (2.6.0): primeira letra maiúscula em todas
// as telas — "Impressa", "Digital", "Comprar", "Vence em 5d" etc.
// Valor vindo da planilha (status, frequência) passa por aqui antes
// de virar selo, para não aparecer minúsculo numa tela e maiúsculo
// noutra.
function primeiraMaiuscula(texto: string): string {
  const limpo = texto.trim();
  return limpo ? limpo[0]?.toUpperCase() + limpo.slice(1) : "";
}

function Selo({
  variante,
  children,
}: {
  variante: VarianteSelo;
  children: ReactNode;
}) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-bold ${CORES_SELO[variante]}`}
    >
      {children}
    </span>
  );
}

function SeloTipoReceita({ receita }: { receita: Receita }) {
  if (!receitaRegistrada(receita)) return null;
  const tipo = tipoDaReceita(receita);
  const temArquivo = linkArquivoReceita(receita) !== null;
  return tipo === "impressa" ? (
    <Selo variante="impressa">🖨️ Impressa · levar na compra</Selo>
  ) : (
    <Selo variante="digital">
      📱 Digital{temArquivo ? " · arquivo no Drive" : " · sem arquivo"}
    </Selo>
  );
}


// Medicamento SUS — retirar no SUS (colunas K-N da aba Medicações): o processo dura
// alguns meses (padrão 6) e a receita entregue pode ser mensal (uma por
// mês) ou semestral (uma receita vale o processo inteiro; o aviso de
// renovação aparece no mês em que o processo vence, para levar a nova
// receita no mês seguinte).
// Fica com quem toma (2.0.0, coluna R da aba Medicações): medicamento
// que fica com quem toma, fora da separação nas caixinhas — não entra
// na tela Separar medicamentos, e a tag só aparece para quem cuida
// (listagem do menu Medicações).
function ficaComQuemToma(med: Medicacao | undefined): boolean {
  return med?.ficaComQuemToma.trim().toLowerCase() === "sim";
}

// Separações (2.3.0): as marcações da tela Separar medicamentos moram
// na aba Separações da planilha (a retenção configurada nas
// Configurações decide quantos dias ficam guardados — padrão 7 — e
// cada gravação apaga o que passou disso). Quem entra na separação de
// um dia: ativo, sem "fica com quem toma", diário todo dia e semanal
// só no dia da semana dele — a mesma regra da tela Separar. A tela
// Hoje dos dois lados usa isto para mostrar até que dia há remédio
// separado completo e avisar quando amanhã ainda não está separado.
function medicamentosParaSeparar(dados: Snapshot, data: Date): Medicacao[] {
  return dados.medicacoes.filter((med) => {
    if (med.status.trim().toLowerCase() !== "ativo") return false;
    if (ficaComQuemToma(med)) return false;
    if (!/\d{1,2}:\d{2}/.test(med.horarios)) return false;
    const frequencia = med.frequencia.trim().toLowerCase();
    if (frequencia.startsWith("di")) return true;
    if (!frequencia.startsWith("sem")) return false;
    const texto = med.horarios.toLowerCase();
    const dia = DIAS_SEMANA.findIndex(
      (d) => texto.includes(d) || texto.includes(d.replace("ç", "c")),
    );
    return dia === data.getDay();
  });
}

function separacaoDoDia(
  dados: Snapshot,
  data: Date,
): { total: number; feitos: number; completo: boolean } | null {
  // Retrato antigo, ainda sem a aba Separações: sem indicativo nem
  // aviso até a releitura trazer a aba (nada de aviso falso).
  if (!dados.separacoes) return null;
  const esperados = medicamentosParaSeparar(dados, data);
  const marcados = new Set(
    dados.separacoes
      .filter((l) => {
        if (l.separado.trim().toLowerCase() !== "sim") return false;
        const d = parseDataBR(l.data);
        return d !== null && diasEntre(data, d) === 0;
      })
      .map((l) => l.medicamento.trim().toLowerCase()),
  );
  const feitos = esperados.filter((med) =>
    marcados.has(med.medicamento.trim().toLowerCase()),
  ).length;
  return {
    total: esperados.length,
    feitos,
    completo: esperados.length > 0 && feitos === esperados.length,
  };
}

// Tag de frequência com inicial maiúscula: "Diária"/"Semanal" (na
// planilha fica minúsculo, como nas linhas existentes).
function rotuloFrequencia(med: Medicacao): string {
  const f = med.frequencia.trim().toLowerCase();
  if (f.startsWith("sem")) return "Semanal";
  if (f.startsWith("di")) return "Diária";
  return primeiraMaiuscula(med.frequencia);
}

function ehSus(med: Medicacao | undefined): boolean {
  return med?.sus.trim().toLowerCase() === "sim";
}

function processoSusMeses(med: Medicacao | undefined): number {
  const n = med ? numeroPt(med.processoSusMeses) : null;
  return n !== null && n > 0 ? n : 6;
}

function receitaSusTipo(med: Medicacao | undefined): "mensal" | "semestral" {
  return med?.receitaSus.trim().toLowerCase().startsWith("mens")
    ? "mensal"
    : "semestral";
}

// "01/2027" → primeiro dia do mês; também aceita dd/mm/aaaa.
function parseMesAno(valor: string): Date | null {
  const texto = valor.trim();
  const mesAno = texto.match(/^(\d{2})\/(\d{4})$/);
  if (mesAno) return new Date(Number(mesAno[2]), Number(mesAno[1]) - 1, 1);
  const completa = parseDataBR(texto);
  return completa
    ? new Date(completa.getFullYear(), completa.getMonth(), 1)
    : null;
}

function rotuloMesAno(data: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" })
    .format(data)
    .replace(".", "");
}

function somarMeses(data: Date, meses: number): Date {
  return new Date(data.getFullYear(), data.getMonth() + meses, 1);
}

// Mês em que o processo SUS atual vence: o cadastrado, ou emissão da
// receita registrada mais recente + meses do processo.
function processoSusVence(
  med: Medicacao,
  receitas: Receita[],
): Date | null {
  const cadastrado = parseMesAno(med.processoSusVenceEm);
  if (cadastrado) return cadastrado;
  const emissoes = receitas
    .filter(
      (r) =>
        r.medicamento.trim().toLowerCase() ===
          med.medicamento.trim().toLowerCase() &&
        r.status.toLowerCase() !== "encerrada" &&
        receitaRegistrada(r),
    )
    .map((r) => parseDataBR(r.dataEmissao))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => b.getTime() - a.getTime());
  const ultima = emissoes[0];
  return ultima ? somarMeses(ultima, processoSusMeses(med)) : null;
}

function SeloSus({ med }: { med: Medicacao | undefined }) {
  if (!ehSus(med)) return null;
  return (
    <Selo variante="sus">🏥 SUS · Receita {receitaSusTipo(med)}</Selo>
  );
}

// Avisos de receita (regra única, a mesma dos Avisos da tela Hoje):
// um aviso por medicamento que exige receita (controlado ou SUS; SUS
// semestral é governado pelo processo, fora daqui), pela receita
// registrada de vencimento mais distante — sem registro ou vencida
// vai para "para resolver"; vigente vencendo em até 10 dias vai para
// "vencendo". Linha placeholder "sem registro" de medicamento que já
// tem receita registrada não avisa. `destaque` traz, por nome
// normalizado, o rótulo curto do aviso: é ele que pinta de vermelho
// fraco o bloco do medicamento na listagem e no Separar (2.1.0) —
// quem está nos avisos de receita aparece destacado, quem não está,
// não.
interface AvisoReceita {
  chave: string;
  titulo: string;
  detalhe: string;
}

function avisosDeReceita(
  dados: Snapshot,
  hoje: Date,
): {
  paraResolver: AvisoReceita[];
  vencendo: AvisoReceita[];
  destaque: Map<string, string>;
} {
  const paraResolver: AvisoReceita[] = [];
  const vencendo: AvisoReceita[] = [];
  const destaque = new Map<string, string>();
  const cadastroPorNome = new Map(
    dados.medicacoes.map((m) => [m.medicamento.trim().toLowerCase(), m]),
  );
  const nomesQueExigemReceita = new Map<string, string>();
  for (const med of dados.medicacoes) {
    if (med.status.toLowerCase() !== "ativo") continue;
    if (med.controlado.trim().toLowerCase() === "sim" || ehSus(med)) {
      nomesQueExigemReceita.set(
        med.medicamento.trim().toLowerCase(),
        med.medicamento,
      );
    }
  }
  for (const r of dados.receitas) {
    if (r.status.toLowerCase() === "encerrada") continue;
    const chaveNome = r.medicamento.trim().toLowerCase();
    if (!nomesQueExigemReceita.has(chaveNome)) {
      nomesQueExigemReceita.set(chaveNome, r.medicamento);
    }
  }
  for (const [chaveNome, nome] of nomesQueExigemReceita) {
    const med = cadastroPorNome.get(chaveNome);
    if (med && med.status.toLowerCase() !== "ativo") continue;
    const sus = ehSus(med);
    if (sus && receitaSusTipo(med) === "semestral") continue;
    const registradas = dados.receitas
      .filter(
        (r) =>
          r.medicamento.trim().toLowerCase() === chaveNome &&
          r.status.toLowerCase() !== "encerrada" &&
          receitaRegistrada(r),
      )
      .map((r) => ({ receita: r, vence: parseDataBR(r.venceEm) }))
      .filter(
        (x): x is { receita: Receita; vence: Date } => x.vence !== null,
      )
      .sort((a, b) => b.vence.getTime() - a.vence.getTime());
    const maisDistante = registradas[0];
    if (!maisDistante) {
      paraResolver.push({
        chave: `sem-registro-${nome}`,
        titulo: `${nome}${sus ? " · 🏥 SUS · receita mensal" : ""}`,
        detalhe: sus ? "sem receita do mês" : "sem registro",
      });
      destaque.set(
        chaveNome,
        sus ? "⚠️ Sem receita do mês" : "⚠️ Sem receita vigente",
      );
      continue;
    }
    const dias = diasEntre(hoje, maisDistante.vence);
    if (dias > 10) continue;
    const r = maisDistante.receita;
    const titulo = [
      nome,
      r.medico,
      r.segundaVia.trim().toLowerCase() === "sim" ? "2ª via" : "",
      sus
        ? "🏥 SUS · receita mensal"
        : tipoDaReceita(r) === "impressa"
          ? "🖨️ impressa (levar na compra)"
          : "📱 digital",
    ]
      .filter(Boolean)
      .join(" · ");
    if (dias < 0) {
      paraResolver.push({
        chave: `vencida-${nome}`,
        titulo,
        detalhe: sus
          ? "levar a receita do mês"
          : `vencida há ${-dias} ${-dias === 1 ? "dia" : "dias"}`,
      });
      destaque.set(
        chaveNome,
        sus
          ? "⚠️ Levar a receita do mês"
          : `⚠️ Receita vencida há ${-dias} ${-dias === 1 ? "dia" : "dias"}`,
      );
    } else {
      vencendo.push({
        chave: `vencendo-${nome}`,
        titulo,
        detalhe:
          dias === 0
            ? "vence hoje"
            : `vence em ${dias} ${dias === 1 ? "dia" : "dias"}`,
      });
      destaque.set(
        chaveNome,
        dias === 0
          ? "⚠️ Receita vence hoje"
          : `⚠️ Receita vence em ${dias} ${dias === 1 ? "dia" : "dias"}`,
      );
    }
  }
  return { paraResolver, vencendo, destaque };
}

// Tags do cadastro (2.1.0/2.1.1): Controlado e SUS vêm das colunas
// Controlado e SUS da aba Medicações (sim/não) — a mesma informação do
// cadastro, na listagem e no Separar. Frequência (Diária/Semanal) e
// Fica com quem toma também são selos únicos da paleta (2.1.2): a
// mesma cor na listagem e no Separar, diferente de todas as outras.
function SeloControlado({ med }: { med: Medicacao }) {
  if (med.controlado.trim().toLowerCase() !== "sim") return null;
  return <Selo variante="controlado">Controlado</Selo>;
}

function SeloTagSus({ med }: { med: Medicacao }) {
  if (!ehSus(med)) return null;
  return <Selo variante="sus">SUS</Selo>;
}

function SeloFrequencia({ med }: { med: Medicacao }) {
  const rotulo = rotuloFrequencia(med);
  if (!rotulo) return null;
  return (
    <Selo variante={rotulo === "Semanal" ? "semanal" : "diaria"}>
      {rotulo}
    </Selo>
  );
}

function SeloFicaComQuemToma({ med }: { med: Medicacao }) {
  if (!ficaComQuemToma(med)) return null;
  return <Selo variante="ficaComQuemToma">Fica com quem toma</Selo>;
}

const VERSICULOS: { texto: string; referencia: string }[] = [
  { texto: "Não temas, porque eu sou contigo; não te assombres, porque eu sou o teu Deus; eu te fortaleço, e te ajudo, e te sustento com a destra da minha justiça.", referencia: "Isaías 41:10" },
  { texto: "Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.", referencia: "Salmos 46:1" },
  { texto: "A minha graça te basta, porque o meu poder se aperfeiçoa na fraqueza.", referencia: "2 Coríntios 12:9" },
  { texto: "Ainda que eu andasse pelo vale da sombra da morte, não temeria mal algum, porque tu estás comigo; a tua vara e o teu cajado me consolam.", referencia: "Salmos 23:4" },
  { texto: "Sê forte e corajoso; não temas, nem te espantes, porque o Senhor, teu Deus, é contigo por onde quer que andares.", referencia: "Josué 1:9" },
  { texto: "Elevo os meus olhos para os montes; de onde me virá o socorro? O meu socorro vem do Senhor, que fez o céu e a terra.", referencia: "Salmos 121:1-2" },
  { texto: "Os que esperam no Senhor renovarão as suas forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.", referencia: "Isaías 40:31" },
  { texto: "Posso todas as coisas naquele que me fortalece.", referencia: "Filipenses 4:13" },
  { texto: "Perto está o Senhor dos que têm o coração quebrantado e salva os contritos de espírito.", referencia: "Salmos 34:18" },
  { texto: "Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.", referencia: "Mateus 11:28" },
];

function versiculoDoDia(): { texto: string; referencia: string } {
  const agora = agoraSP();
  const inicioAno = new Date(agora.data.getFullYear(), 0, 0);
  const diaDoAno = diasEntre(inicioAno, agora.data);
  return VERSICULOS[diaDoAno % VERSICULOS.length] ?? VERSICULOS[0]!;
}

function BotaoVersiculo() {
  const [aberto, setAberto] = useState(false);
  const versiculo = versiculoDoDia();
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label="Abrir o versículo do dia"
        className="rounded-full bg-[var(--surface)] px-3.5 py-2 text-lg leading-none shadow-sm ring-1 ring-[var(--border)]"
      >
        <span aria-hidden="true">✝️</span>
      </button>
      {aberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Versículo do dia"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setAberto(false)}
        >
          <div
            className="w-full max-w-md rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-3xl" aria-hidden="true">✝️</p>
            <p className="mt-3 text-lg leading-relaxed">“{versiculo.texto}”</p>
            <p className="mt-3 font-bold text-[var(--accent-strong)]">{versiculo.referencia}</p>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="mt-5 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
}


// Texto explicativo atrás de ⓘ: tocar abre um popup com a explicação.
// Avisos e alertas nunca ficam escondidos aqui — só textos informativos
// de seção (como funciona, onde fica o arquivo etc.).
function BotaoInfo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={`Informações: ${titulo}`}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] text-base font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
      >
        <span aria-hidden="true">ⓘ</span>
      </button>
      {aberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={titulo}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setAberto(false)}
        >
          <div
            className="w-full max-w-md rounded-[var(--radius)] bg-[var(--surface)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-lg font-bold">{titulo}</p>
            <div className="mt-2 space-y-2 text-base leading-relaxed">{children}</div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="mt-5 w-full rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// A aba ativa fica guardada por alguns minutos: se a tela recarregar logo
// depois de um registro (compra/receita), ela volta para a aba onde o
// quem cuida estava, com a posição de rolagem — em vez de cair na Hoje.
// Passado esse tempo, abrir o Space começa na Hoje, como sempre.
const ABA_GUARDADA_CHAVE = "medicacoes-aba";
const ABA_GUARDADA_MS = 15 * 60 * 1000;

function abaGuardada(): { aba: Aba; scrollY: number; restaurada: boolean } {
  try {
    const bruto = window.localStorage.getItem(ABA_GUARDADA_CHAVE);
    if (bruto) {
      const salvo = JSON.parse(bruto) as {
        aba?: string;
        scrollY?: number;
        ts?: number;
      };
      // Medicações e Configurações só existem para quem cuida: aba
      // guardada de outra instalação (quem toma) nunca restaura para
      // elas. "administracao" é o nome antigo das Configurações
      // (antes da 1.6.0).
      if (salvo.aba === "administracao") salvo.aba = "configuracoes";
      const abas: Aba[] = QUEM_CUIDA
        ? [
            "hoje",
            "estoque",
            "receitas",
            "exames",
            "lista",
            "configuracoes",
            "medicamentos",
            "separar",
          ]
        : ["hoje", "estoque", "receitas", "exames", "lista"];
      if (
        salvo.aba &&
        abas.includes(salvo.aba as Aba) &&
        salvo.ts &&
        Date.now() - salvo.ts < ABA_GUARDADA_MS
      ) {
        return {
          aba: salvo.aba as Aba,
          scrollY: salvo.scrollY ?? 0,
          // Restaurar também na Hoje: um recarregamento da tela (o
          // aparelho descarta a página em segundo plano) não pode
          // jogar quem usa de volta ao topo.
          restaurada: true,
        };
      }
    }
  } catch {
    // armazenamento indisponível: começa na Hoje
  }
  return { aba: "hoje", scrollY: 0, restaurada: false };
}

function guardarAba(aba: Aba) {
  try {
    window.localStorage.setItem(
      ABA_GUARDADA_CHAVE,
      JSON.stringify({ aba, scrollY: window.scrollY, ts: Date.now() }),
    );
  } catch {
    // sem armazenamento, a tela só não restaura a aba num recarregamento
  }
}

export function App() {
  const queryClient = useQueryClient();
  const [inicial] = useState(abaGuardada);
  const [aba, setAba] = useState<Aba>(inicial.aba);
  const [sobreAberto, setSobreAberto] = useState(false);
  // Tema deste aparelho: aplicado já na primeira pintura (sem piscar
  // no padrão) e reaplicado a cada escolha no painel do rodapé.
  const [tema, setTema] = useState<EscolhaTema>(() => {
    const inicial = escolhaTemaInicial();
    aplicarTema(inicial);
    return inicial;
  });
  const [temasAberto, setTemasAberto] = useState(false);
  const escolherTema = (nova: EscolhaTema) => {
    setTema(nova);
    aplicarTema(nova);
    guardarEscolhaTema(nova);
  };
  const scrollRestaurado = useRef(false);

  // Guarda aba + rolagem ao trocar de aba, ao rolar e de minuto em minuto
  // (para o prazo de restauração contar do último uso, não da troca de aba).
  useEffect(() => {
    guardarAba(aba);
    let pendente: number | undefined;
    const aoRolar = () => {
      window.clearTimeout(pendente);
      pendente = window.setTimeout(() => guardarAba(aba), 200);
    };
    window.addEventListener("scroll", aoRolar, { passive: true });
    // Guardar também ao sair/esconder a tela: é nesse momento que o
    // aparelho pode descartar a página e recarregá-la ao voltar.
    const aoEsconder = () => {
      if (document.visibilityState === "hidden") guardarAba(aba);
    };
    const aoSair = () => guardarAba(aba);
    document.addEventListener("visibilitychange", aoEsconder);
    window.addEventListener("pagehide", aoSair);
    const relogio = window.setInterval(() => guardarAba(aba), 60 * 1000);
    return () => {
      window.removeEventListener("scroll", aoRolar);
      document.removeEventListener("visibilitychange", aoEsconder);
      window.removeEventListener("pagehide", aoSair);
      window.clearInterval(relogio);
      window.clearTimeout(pendente);
    };
  }, [aba]);

  // A tela não se atualiza sozinha: mostra o retrato de quando abriu e só
  // troca quando quem cuida toca em Atualizar (ou registra compra/receita).
  // Atualizações em segundo plano (cron, baixa da noite) ficam guardadas no
  // servidor e só aparecem no próximo toque no botão. Enquanto uma ação
  // dele está em andamento, `aguardando` mantém a tela acompanhando até o
  // retrato novo chegar — inclusive o novo saldo depois de uma compra,
  // para o aviso da tela Hoje sair sem ele precisar tocar em Atualizar.
  const [exibido, setExibido] = useState<Dados | null>(null);
  const [aguardando, setAguardando] = useState(false);
  // Assinatura do que estava na tela quando o acompanhamento foi armado.
  // Sem isso, o efeito desarmava com os dados antigos (antes da releitura
  // chegar) e um registro sem operação pendente — cadastrar exame, salvar
  // data da infusão — nunca aparecia na tela.
  const aguardandoBase = useRef<string | null>(null);
  const aguardandoDesde = useRef(0);
  const assinatura = (x: Dados) =>
    [
      x.atualizadoEm ?? "",
      x.status.running ? "1" : "0",
      x.status.error ?? "",
      x.operacoes.map((op) => `${op.id}:${op.status}`).join(","),
      JSON.stringify(x.infusao),
      JSON.stringify(x.exames),
      JSON.stringify(x.dados?.confirmacoes ?? []),
      JSON.stringify(x.dados?.separacoes ?? []),
      JSON.stringify(x.dados?.config ?? []),
    ].join("|");
  const armarAcompanhamento = () => {
    aguardandoBase.current = exibido ? assinatura(exibido) : null;
    aguardandoDesde.current = Date.now();
    setAguardando(true);
  };

  const consulta = useQuery({
    queryKey: ["dados"],
    queryFn: () => api.obterDados({}),
    // A tela aberta nunca busca dados sozinha: nada de foco, reconexão,
    // remontagem, invalidação do servidor ou consulta periódica. Os
    // dados nunca ficam "velhos" para o React Query (staleTime/gcTime
    // infinitos) e remontar não busca de novo. A única busca depois da
    // abertura é o acompanhamento de uma atualização pedida nesta tela
    // (botão Atualizar ou registro de compra/receita/exame), armado
    // por aguardando — a rotina de segundo plano (retrato a cada 4
    // horas, baixa da noite) guarda o retrato novo sem tocar na tela.
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: () => (aguardando ? 8000 : false),
  });

  useEffect(() => {
    const d = consulta.data;
    if (!d) return;
    const pendente = d.operacoes.some((op) => op.status === "pendente");
    if (exibido === null) {
      setExibido(d);
      // Ao abrir, só acompanha se ainda não houver dado nenhum para
      // mostrar (primeira leitura). Registro pendente ou leitura de
      // segundo plano em andamento (rotina das 4 horas) NÃO armam o
      // acompanhamento: era isso que fazia a tela trocar sozinha,
      // volta e meia, logo depois de abrir. O retrato novo fica
      // guardado e entra no próximo toque em Atualizar.
      if (!d.dados) {
        aguardandoBase.current = assinatura(d);
        aguardandoDesde.current = Date.now();
        setAguardando(true);
      }
      return;
    }
    // Depois da abertura, o que está na tela só troca durante o
    // acompanhamento de um Atualizar/registro feito nesta tela.
    // Operação pendente vinda de fora (outro aparelho, rotina) não
    // troca a tela sozinha.
    if (!aguardando) return;
    // Só troca o que está na tela quando algo visível mudou (retrato novo,
    // operação concluída/erro, exame cadastrado): as consultas de
    // acompanhamento a cada 8s não redesenham a página à toa enquanto o
    // registro anda. E só desarma depois que os dados novos chegam (a
    // assinatura muda em relação à de quando armou) — ou após 30s, para
    // não ficar acompanhando para sempre se nada mudar.
    if (assinatura(d) !== assinatura(exibido)) setExibido(d);
    const dadosNovosChegaram =
      aguardandoBase.current === null ||
      assinatura(d) !== aguardandoBase.current ||
      Date.now() - aguardandoDesde.current > 30 * 1000;
    if (!d.status.running && !pendente && dadosNovosChegaram) {
      aguardandoBase.current = null;
      setAguardando(false);
    }
  }, [consulta.data, exibido, aguardando]);

  // Depois de um recarregamento, volta à posição onde quem usa estava
  // (qualquer aba, inclusive a Hoje). Tenta por até ~1s porque a
  // altura da página ainda cresce enquanto os cartões entram; para
  // na hora se a pessoa tocar/rolar.
  useEffect(() => {
    if (!exibido?.dados || !inicial.restaurada || scrollRestaurado.current) return;
    scrollRestaurado.current = true;
    if (inicial.scrollY <= 0) return;
    let tentativas = 0;
    let cancelado = false;
    const cancelar = () => {
      cancelado = true;
    };
    window.addEventListener("touchstart", cancelar, { passive: true, once: true });
    window.addEventListener("wheel", cancelar, { passive: true, once: true });
    const tentar = () => {
      if (cancelado) return;
      window.scrollTo(0, inicial.scrollY);
      tentativas += 1;
      if (Math.abs(window.scrollY - inicial.scrollY) > 4 && tentativas < 10) {
        window.setTimeout(tentar, 100);
      }
    };
    requestAnimationFrame(tentar);
    return () => {
      cancelado = true;
      window.removeEventListener("touchstart", cancelar);
      window.removeEventListener("wheel", cancelar);
    };
  }, [exibido, inicial]);

  const acompanharOperacao = () => {
    armarAcompanhamento();
    void queryClient.invalidateQueries({ queryKey: ["dados"] });
  };

  // Separar (2.3.1): as marcações são edição local até o botão Salvar
  // gravar na planilha. Sair da tela (trocar de aba/menu) com
  // alterações não salvas pede confirmação — Salvar, Descartar ou
  // Continuar aqui — em vez de perder as marcações em silêncio.
  const separarControleRef = useRef<SepararControle | null>(null);
  const [saidaSepararPendente, setSaidaSepararPendente] =
    useState<Aba | null>(null);
  const [salvandoParaSair, setSalvandoParaSair] = useState(false);
  const irParaAba = (destino: Aba) => {
    if (
      destino !== aba &&
      aba === "separar" &&
      separarControleRef.current?.temAlteracoesNaoSalvas()
    ) {
      setSaidaSepararPendente(destino);
      return;
    }
    setAba(destino);
  };

  const atualizar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (forcar: boolean) => api.atualizarDados({ forcar }),
    onMutate: () => {
      armarAcompanhamento();
    },
    // Sem desarmar no erro: a releitura do onSettled traz o status de falha
    // para a tela mostrar o aviso, e o efeito desarma ao recebê-la.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  // Estado da atualização do assistente guardado no servidor: andamento,
  // travado ou resultado ainda não visto reaparecem ao reabrir a tela.
  const atualizacaoAssistente = useQuery({
    queryKey: ["atualizacao-assistente"],
    queryFn: () => api.estadoAtualizacaoAssistente({}),
    // Sem busca sozinha (foco, reconexão, remontagem, invalidação):
    // só o acompanhamento de uma verificação/atualização em andamento
    // pedida nesta tela consulta de novo, pelo refetchInterval abaixo.
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Consulta enquanto houver andamento, mesmo sem progresso: é essa
    // leitura que aciona o vigia no servidor para retomar ou encerrar
    // a execução — nunca "em andamento" sem ninguém rodando.
    refetchInterval: (q) => {
      const s = q.state.data;
      return s && (s.status === "verificando" || s.status === "em_andamento")
        ? 8000
        : false;
    },
  });
  const estadoAssistente = atualizacaoAssistente.data;
  const avisoAssistente =
    estadoAssistente &&
    estadoAssistente.status !== "nenhuma" &&
    (!estadoAssistente.resultadoVisto ||
      estadoAssistente.status === "em_andamento")
      ? estadoAssistente
      : null;

  const carregando = exibido === null && !consulta.isError;
  const dados = exibido?.dados ?? null;
  const status = exibido?.status;
  const operacoes = exibido?.operacoes ?? [];
  const pendentes = operacoes.filter((op) => op.status === "pendente");
  const ultimaFalha = operacoes.find(
    (op) => op.status === "erro" && Date.now() - new Date(op.createdAt).getTime() < 30 * 60 * 1000,
  );

  const atualizadoAs = exibido?.atualizadoEm
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: FUSO,
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(exibido.atualizadoEm))
    : null;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-2xl px-4 pb-6">
        {/* Quem é quem nesta instalação (nomes perguntados na
            instalação): a mesma linha nos dois lados, com destaque
            para o lado de quem está usando a tela — quem cuida neste
            aparelho, quem toma no aparelho dela. */}
        <p className="pt-4 text-center text-sm">
          <span
            className={
              QUEM_CUIDA
                ? "font-extrabold text-[var(--accent-strong)]"
                : "text-[var(--dim)]"
            }
          >
            Quem cuida: {CONFIG_PUBLICA.nomeQuemCuida}
          </span>
          <span className="text-[var(--dim)]"> - </span>
          <span
            className={
              QUEM_CUIDA
                ? "text-[var(--dim)]"
                : "font-extrabold text-[var(--accent-strong)]"
            }
          >
            Quem toma: {CONFIG_PUBLICA.nomeQuemToma}
          </span>
        </p>
        {/* Menu: uma barra branca única; a aba selecionada pinta toda a
            região dela, sem botões soltos arredondados. */}
        <nav
          aria-label="Abas"
          className="mt-4 mb-3 grid grid-cols-5 overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]"
        >
          {(
            [
              ["hoje", "☀️", "Hoje"],
              ["estoque", "📦", "Estoque"],
              ["receitas", "🧾", "Receitas"],
              ["exames", "🧪", "Exames"],
              ["lista", "📝", "Lista"],
            ] as [Aba, string, string][]
          ).map(([id, icone, rotulo], indice) => (
            <button
              key={id}
              type="button"
              aria-pressed={aba === id}
              onClick={() => irParaAba(id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-1 py-2.5 text-[13px] leading-tight font-bold sm:flex-row sm:gap-1.5 sm:text-base ${
                indice > 0 ? "border-l border-[var(--border)]" : ""
              } ${
                aba === id
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              <span aria-hidden="true">{icone}</span>
              {rotulo}
            </button>
          ))}
        </nav>

        {/* Separar, Medicações e Configurações: menus só de quem cuida, lado a
            lado, fora da barra de abas para o menu ficar igual nos
            dois lados; quem toma nem vê os botões. A listagem de
            medicamentos é menu próprio (Medicações), não fica dentro
            das Configurações. */}
        {QUEM_CUIDA && (
          <div className="mb-3 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              aria-pressed={aba === "separar"}
              onClick={() => irParaAba("separar")}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                aba === "separar"
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              🧺 Separar
            </button>
            <button
              type="button"
              aria-pressed={aba === "medicamentos"}
              onClick={() => irParaAba("medicamentos")}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                aba === "medicamentos"
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              💊 Medicações
            </button>
            <button
              type="button"
              aria-pressed={aba === "configuracoes"}
              onClick={() => irParaAba("configuracoes")}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                aba === "configuracoes"
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              ⚙️ Configurações
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pb-4">
          <BotaoVersiculo />
          <div className="flex items-center gap-3 text-sm text-[var(--dim)]">
            <span>
              {aguardando && status?.running
                ? "Atualizando da planilha…"
                : atualizadoAs
                  ? `atualizado às ${atualizadoAs}`
                  : "ainda sem dados da planilha"}
            </span>
            <button
              type="button"
              onClick={() => atualizar.mutate(true)}
              disabled={atualizar.isPending}
              className="rounded-full bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--on-accent)] disabled:opacity-50"
            >
              Atualizar
            </button>
          </div>
        </div>
        {status?.error && dados && (
            <p className="mb-3 text-sm text-[var(--alerta-text)]">
              Não consegui reler a planilha agora; mostrando os dados de {atualizadoAs}. Toque em
              Atualizar para tentar de novo.
            </p>
          )}
          {pendentes.map((op) => (
            <p key={op.id} className="mb-3 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm font-medium">
              ⏳{" "}
              {op.tipo === "exame-arquivo" || op.tipo === "infusao-agenda"
                ? `${op.detalhe}…`
                : `Registrando na planilha: ${op.detalhe}…`}
            </p>
          ))}
          {ultimaFalha && pendentes.length === 0 && (
            <div className="mb-3 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm text-[var(--alerta-text)]">
              {ultimaFalha.tipo === "exame-arquivo" ? (
                <>
                  <p>
                    ⚠️ O exame ficou cadastrado, mas o arquivo não foi salvo no Drive
                    {ultimaFalha.erro ? `: ${ultimaFalha.erro}` : "."} Anexe a foto/arquivo de
                    novo no exame já cadastrado, na aba Exames.
                  </p>
                  <button
                    type="button"
                    onClick={() => irParaAba("exames")}
                    className="mt-2 rounded-full bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--on-accent)]"
                  >
                    Ir para a aba Exames
                  </button>
                </>
              ) : ultimaFalha.tipo === "infusao-agenda" ? (
                <p>⚠️ {ultimaFalha.erro ?? "Não consegui concluir o registro."}</p>
              ) : (
                <p>
                  ⚠️ Não deu certo: {ultimaFalha.detalhe}. Confira a planilha antes de repetir,
                  para não lançar duas vezes.
                </p>
              )}
            </div>
        )}
        {avisoAssistente && (
          <div className="mb-3 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm font-medium" aria-live="polite">
            <p>
              {avisoAssistente.travada
                ? `⚠️ Atualização do assistente sem progresso desde ${formatarDesde(avisoAssistente.atualizadoEm)} (horário de São Paulo) — retomando sozinha ou encerrando com o motivo, veja no rodapé.`
                : avisoAssistente.status === "em_andamento"
                  ? `⏳ Atualização do assistente para a versão ${avisoAssistente.versaoPublicada} em andamento${avisoAssistente.etapa ? `: ${avisoAssistente.etapa}` : ""} (desde ${formatarDesde(avisoAssistente.iniciadoEm)}, horário de São Paulo).`
                  : avisoAssistente.status === "nova_disponivel"
                    ? `Tem versão nova do assistente: ${avisoAssistente.versaoPublicada} (a sua é a ${avisoAssistente.versaoInstalada}).`
                    : avisoAssistente.status === "erro"
                      ? "⚠️ A verificação/atualização do assistente não deu certo."
                      : "✅ Assistente na versão mais recente."}
            </p>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("atualizacao-assistente")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
              className="mt-2 rounded-full bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--on-accent)]"
            >
              Ver no rodapé
            </button>
          </div>
        )}
        {carregando && <p className="py-10 text-center text-[var(--dim)]">Carregando…</p>}

        {!carregando && !dados && (
          <section className="rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center">
            <p className="text-lg font-semibold">Ainda não consegui ler a planilha</p>
            <p className="mt-2 text-sm text-[var(--dim)]">
              {status?.running
                ? "Estou lendo a planilha agora; os dados aparecem aqui em instantes."
                : "Sem dados para mostrar por enquanto. Toque para tentar de novo."}
            </p>
            <button
              type="button"
              onClick={() => atualizar.mutate(true)}
              disabled={atualizar.isPending}
              className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              Tentar de novo
            </button>
          </section>
        )}

        {dados && aba === "hoje" && (
          <Hoje
            dados={dados}
            infusao={exibido?.infusao ?? { config: null, historico: [] }}
            exames={exibido?.exames ?? []}
            irPara={irParaAba}
            acompanharOperacao={acompanharOperacao}
          />
        )}
        {dados && aba === "estoque" && (
          <Estoque
            dados={dados}
            somenteLeitura={!QUEM_CUIDA}
            acompanharOperacao={acompanharOperacao}
          />
        )}
        {dados && aba === "receitas" && (
          <Receitas dados={dados} acompanharOperacao={acompanharOperacao} />
        )}
        {dados && aba === "exames" && (
          <Exames
            exames={exibido?.exames ?? []}
            acompanharOperacao={acompanharOperacao}
          />
        )}
        {dados && aba === "lista" && (
          <Lista
            dados={dados}
            infusao={exibido?.infusao ?? { config: null, historico: [] }}
          />
        )}
        {dados && QUEM_CUIDA && aba === "configuracoes" && (
          <Configuracoes
            dados={dados}
            operacoes={operacoes}
            acompanharOperacao={acompanharOperacao}
          />
        )}
        {dados && QUEM_CUIDA && aba === "separar" && (
          <SepararMedicamentos
            dados={dados}
            operacoes={operacoes}
            acompanharOperacao={acompanharOperacao}
            controleRef={separarControleRef}
          />
        )}
        {dados && QUEM_CUIDA && aba === "medicamentos" && (
          <MedicamentosCadastrados
            dados={dados}
            operacoes={operacoes}
            acompanharOperacao={acompanharOperacao}
          />
        )}

        <footer className="pt-8 pb-safe text-center">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              aria-expanded={temasAberto}
              onClick={() => setTemasAberto((aberto) => !aberto)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--surface)] px-5 py-2.5 font-semibold ${
                temasAberto ? "ring-2 ring-[var(--accent-strong)]" : ""
              }`}
            >
              <BolinhasTema cores={["#f9c5d5", "#b7e6cf", "#bcd9f8"]} />
              Temas
            </button>
            <button
              type="button"
              onClick={() => setSobreAberto(true)}
              className="min-h-11 rounded-full bg-[var(--surface)] px-5 py-2.5 font-semibold"
            >
              ℹ️ Sobre este assistente
            </button>
          </div>
          <p className="mt-3 text-sm text-[var(--dim)]">
            Assistente de Medicações · versão {CONFIG_PUBLICA.versao} · código{" "}
            {CONFIG_PUBLICA.codigoFonte} · {CONFIG_PUBLICA.dataVersao}
            <br />
            idealizado por {CONFIG_PUBLICA.nomeQuemCuida}
          </p>
          {temasAberto && (
            <PainelTemas
              escolha={tema}
              aoEscolher={escolherTema}
              fechar={() => setTemasAberto(false)}
            />
          )}
          <AtualizacaoAssistente />
        </footer>
      </main>

      {saidaSepararPendente && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Alterações não salvas na tela Separar"
        >
          <div className="w-full max-w-sm rounded-[var(--radius)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-bold">⚠️ Alterações não salvas</h2>
            <p className="mt-2 text-sm text-[var(--dim)]">
              Você marcou medicamentos na tela Separar e ainda não salvou.
              Se sair agora sem salvar, as marcações se perdem.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={salvandoParaSair}
                onClick={async () => {
                  const destino = saidaSepararPendente;
                  setSalvandoParaSair(true);
                  const salvou =
                    (await separarControleRef.current?.salvar()) ?? false;
                  setSalvandoParaSair(false);
                  setSaidaSepararPendente(null);
                  // Se não salvou, fica na tela Separar, onde o erro e
                  // o botão Salvar aparecem para tentar de novo.
                  if (salvou) setAba(destino);
                }}
                className="rounded-full bg-[var(--accent-strong)] px-5 py-2.5 font-bold text-[var(--on-strong)] disabled:opacity-50"
              >
                {salvandoParaSair ? "Salvando…" : "Salvar e sair"}
              </button>
              <button
                type="button"
                disabled={salvandoParaSair}
                onClick={() => {
                  const destino = saidaSepararPendente;
                  separarControleRef.current?.descartar();
                  setSaidaSepararPendente(null);
                  setAba(destino);
                }}
                className="rounded-full bg-[var(--bg)] px-5 py-2.5 font-bold text-[var(--alerta-text)] disabled:opacity-50"
              >
                Descartar e sair
              </button>
              <button
                type="button"
                disabled={salvandoParaSair}
                onClick={() => setSaidaSepararPendente(null)}
                className="rounded-full bg-[var(--bg)] px-5 py-2.5 font-bold text-[var(--dim)] disabled:opacity-50"
              >
                Continuar aqui
              </button>
            </div>
          </div>
        </div>
      )}

      {sobreAberto && (
        <Sobre
          dados={dados}
          infusao={exibido?.infusao ?? { config: null, historico: [] }}
          exames={exibido?.exames ?? []}
          fechar={() => setSobreAberto(false)}
        />
      )}
    </div>
  );
}

function Hoje({
  dados,
  infusao,
  exames,
  irPara,
  acompanharOperacao,
}: {
  dados: Snapshot;
  infusao: Infusao;
  exames: Exame[];
  irPara: (aba: Aba) => void;
  acompanharOperacao: () => void;
}) {
  const agora = agoraSP();
  const blocos = useMemo(() => montarBlocos(dados.medicacoes), [dados]);
  const semanais = useMemo(() => montarSemanais(dados.medicacoes), [dados]);
  // 1.2.3: semanais só aparecem quando há medicamento do dia da semana
  // atual, mostrando só os daquele dia (só os daquele dia da semana).
  const semanalHoje = semanais.filter((s) => s.diaSemana === agora.diaSemana);

  // Confirmações de hoje da aba Confirmações (v3.1): Data, Bloco,
  // Resposta, Horário da resposta, Quem registrou. Linha antiga (antes
  // da aba própria) só tem dataHora/medicamento/observação — continua
  // contando até a primeira releitura na v3.1.
  const confirmacoesHoje = dados.confirmacoes.filter((c) => {
    const d = parseDataBR(c.data || c.dataHora);
    return d && diasEntre(agora.data, d) === 0;
  });
  const normalizarHorario = (valor: string) => {
    const [h = "0", m = "00"] = valor.trim().split(":");
    return `${h.padStart(2, "0")}:${m}`;
  };
  // Bloco confirmado hoje: linha da aba Confirmações com este bloco e
  // resposta "tomou". No formato antigo, a confirmação menciona o bloco
  // (ex.: "08:00" ou "8h"); sem menção ao horário, não dá para atribuir
  // a um bloco específico — aí quem recolhe é o relógio.
  // Vale o registro mais recente do bloco no dia: "não tomou" e depois
  // "tomou" (ou o inverso) são linhas diferentes na aba Confirmações, e
  // o estado exibido é o da última — pela ordem da planilha, que é a
  // ordem em que foram registradas.
  const ultimaRespostaBloco = (horario: string): string | null => {
    const alvo = normalizarHorario(horario);
    const doBloco = confirmacoesHoje.filter(
      (c) => c.bloco && normalizarHorario(c.bloco) === alvo,
    );
    const ultima = doBloco[doBloco.length - 1];
    return ultima ? ultima.resposta.trim().toLowerCase() : null;
  };
  const horarioConfirmado = (horario: string) => {
    const ultima = ultimaRespostaBloco(horario);
    if (ultima !== null) return ultima === "tomou";
    const [h = "0", m = "00"] = horario.split(":");
    const padrao = new RegExp(
      `(^|\\D)0?${Number(h)}:${m}(\\D|$)${m === "00" ? `|(^|\\D)0?${Number(h)}h(\\D|$)` : ""}`,
    );
    return confirmacoesHoje.some(
      (c) =>
        !c.bloco &&
        padrao.test(`${c.medicamento} ${c.observacao}`.toLowerCase()),
    );
  };
  // "Não tomou" é o registro mais recente do bloco hoje (ainda dá para
  // confirmar que tomou depois; aí o estado vira confirmado).
  const horarioNaoTomou = (horario: string) =>
    ultimaRespostaBloco(horario)?.startsWith("não") ?? false;
  // Blocos que já passaram do horário, ou já confirmados, vão recolhidos
  // para o fim da lista; os que ainda vêm ficam abertos, próximo primeiro.
  const [blocosAbertos, setBlocosAbertos] = useState<ReadonlySet<string>>(new Set());
  const alternarBloco = (horario: string) =>
    setBlocosAbertos((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(horario)) proximo.delete(horario);
      else proximo.add(horario);
      return proximo;
    });
  const blocosFuturos = blocos.filter(
    (b) => b.minutos > agora.minutos && !horarioConfirmado(b.horario),
  );
  const blocosPassados = blocos.filter((b) => !blocosFuturos.includes(b));
  const proximoBloco = blocosFuturos[0] ?? null;

  // Avisos determinísticos (skill 1.2.4, references/regras-avisos.md):
  // mesma planilha e mesma data produzem os mesmos avisos e a mesma
  // contagem nos dois lados. Grupos em ordem fixa — receitas para
  // resolver, receita vencendo, estoque, exame, processo SUS — cada um
  // recolhido com a contagem, e o total visível no título. A infusão é
  // o cartão próprio abaixo, só nos 7 dias anteriores.
  interface AvisoItem {
    chave: string;
    titulo: string;
    detalhe: string;
  }
  const processoSus: AvisoItem[] = [];
  const mesAtual = new Date(agora.data.getFullYear(), agora.data.getMonth(), 1);

  // Processo SUS (semestral): só a partir do mês do vencimento do
  // processo. Com o processo vigente
  // não entra em aviso nenhum.
  for (const med of dados.medicacoes) {
    if (!ehSus(med) || med.status.toLowerCase() !== "ativo") continue;
    if (receitaSusTipo(med) !== "semestral") continue;
    const venceProcesso = processoSusVence(med, dados.receitas);
    if (!venceProcesso) {
      processoSus.push({
        chave: `sus-${med.medicamento}`,
        titulo: `${med.medicamento} · 🏥 SUS`,
        detalhe: "informar quando o processo vence",
      });
    } else if (mesAtual.getTime() >= venceProcesso.getTime()) {
      processoSus.push({
        chave: `sus-${med.medicamento}`,
        titulo: `${med.medicamento} · 🏥 SUS`,
        detalhe:
          mesAtual.getTime() === venceProcesso.getTime()
            ? `processo vence em ${rotuloMesAno(venceProcesso)} · levar nova receita em ${rotuloMesAno(somarMeses(venceProcesso, 1))}`
            : `processo vencido desde ${rotuloMesAno(venceProcesso)} · levar nova receita`,
      });
    }
  }

  // Receitas: regra única em avisosDeReceita (a mesma que destaca o
  // bloco do medicamento na listagem e no Separar).
  const avisosReceita = avisosDeReceita(dados, agora.data);
  const receitasParaResolver: AvisoItem[] = avisosReceita.paraResolver;
  const receitasVencendo: AvisoItem[] = avisosReceita.vencendo;

  // Estoque: saldo para até 14 dias (marcos 14/3/0). Item "a conferir"
  // (frasco, "a conferir") não entra em Avisos — só no Estoque, com o selo.
  const estoqueAcabando: AvisoItem[] = dados.estoque
    .map((e) => ({ ...e, dias: numeroPt(e.diasRestantes) }))
    .filter(
      (e) =>
        e.dias !== null &&
        e.dias <= 14 &&
        !e.etiqueta.toLowerCase().includes("conferir"),
    )
    .sort((a, b) => (a.dias ?? 0) - (b.dias ?? 0))
    .map((e) => ({
      chave: `estoque-${e.medicamento}`,
      titulo: e.medicamento,
      detalhe:
        (e.dias ?? 0) <= 0
          ? "acabou"
          : `${formatarNumero(e.dias ?? 0)} ${e.dias === 1 ? "dia" : "dias"}`,
    }));

  // Exame pendente: só entra quando a requisição vence em até 10 dias
  // (1.2.4; antes eram 7). Fora disso, fica só na aba Exames — ex.:
  // requisição vencendo em 25 dias não avisa.
  const examesParaFazer: AvisoItem[] = exames
    .filter((e) => e.status === "pendente")
    .map((e) => {
      const solicitacao = parseDataISO(e.dataSolicitacao);
      const vence = solicitacao ? somarDias(solicitacao, e.validadeDias) : null;
      return { exame: e, dias: vence ? diasEntre(agora.data, vence) : null };
    })
    .filter((x) => x.dias !== null && x.dias <= 10)
    .sort((a, b) => (a.dias ?? 0) - (b.dias ?? 0))
    .map(({ exame, dias }) => ({
      chave: `exame-${exame.id}`,
      titulo: `🧪 ${primeiroExame(exame)} · ${exame.medico}${
        exame.tipo === "impressa" ? " · 🖨️ levar o papel" : " · 📱 digital"
      }`,
      detalhe:
        dias !== null && dias < 0
          ? `requisição vencida há ${-dias} ${-dias === 1 ? "dia" : "dias"}`
          : dias === 0
            ? "requisição vence hoje"
            : `requisição vence em ${dias} ${dias === 1 ? "dia" : "dias"}`,
    }));

  const gruposAvisos = [
    {
      chave: "receitas-resolver",
      titulo: "Receitas para resolver",
      itens: receitasParaResolver,
      acaoRotulo: "Ver receitas",
      acao: () => irPara("receitas"),
    },
    {
      chave: "receita-vencendo",
      titulo: "Receita vencendo",
      itens: receitasVencendo,
      acaoRotulo: "Ver receitas",
      acao: () => irPara("receitas"),
    },
    {
      chave: "estoque",
      titulo: "Estoque acabando",
      itens: estoqueAcabando,
      acaoRotulo: "Ver estoque e registrar compra",
      acao: () => irPara("estoque"),
    },
    {
      chave: "exames",
      titulo: "Exames para fazer",
      itens: examesParaFazer,
      acaoRotulo: "Ver exames",
      acao: () => irPara("exames"),
    },
    {
      chave: "processo-sus",
      titulo: "Processo SUS",
      itens: processoSus,
      acaoRotulo: "Ver receitas",
      acao: () => irPara("receitas"),
    },
  ].filter((g) => g.itens.length > 0);
  const totalAvisos = gruposAvisos.reduce((soma, g) => soma + g.itens.length, 0);
  const [gruposAbertos, setGruposAbertos] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const alternarGrupo = (chave: string) =>
    setGruposAbertos((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(chave)) proximo.delete(chave);
      else proximo.add(chave);
      return proximo;
    });

  // Separação das caixinhas (2.3.0, aba Separações da planilha): até
  // que dia, a partir de hoje sem buraco, o remédio já está separado
  // completo — e aviso visível nos dois lados quando amanhã ainda não
  // está separado completo.
  const separacaoAmanha = separacaoDoDia(dados, somarDias(agora.data, 1));
  let separadoAteDeslocamento = -1;
  if (separacaoAmanha) {
    for (let desloc = 0; desloc <= 30; desloc++) {
      const dia = separacaoDoDia(dados, somarDias(agora.data, desloc));
      if (!dia?.completo) break;
      separadoAteDeslocamento = desloc;
    }
  }
  const rotuloDiaSeparacao = (desloc: number) => {
    const data = somarDias(agora.data, desloc);
    const diaMes = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }).format(data);
    if (desloc === 0) return `hoje (${diaMes})`;
    if (desloc === 1) return `amanhã (${diaMes})`;
    return `${DIAS_SEMANA[data.getDay()]} (${diaMes})`;
  };

  return (
    <div className="space-y-4">
      {separacaoAmanha && separacaoAmanha.total > 0 && (
        <section
          aria-label="Remédio separado"
          className={`rounded-[var(--radius)] p-5 ${
            separacaoAmanha.completo
              ? "bg-[var(--surface)]"
              : "bg-[var(--alerta-bg)] ring-1 ring-[var(--alerta-border)]"
          }`}
        >
          <p className="font-bold">
            🧺{" "}
            {separadoAteDeslocamento >= 0
              ? `Remédio separado até ${rotuloDiaSeparacao(separadoAteDeslocamento)} — ${separadoAteDeslocamento + 1} dia${separadoAteDeslocamento === 0 ? "" : "s"} a partir de hoje.`
              : separacaoAmanha.completo
                ? "Amanhã já está separado; hoje ainda não está completo."
                : "Ainda não há dia com o remédio separado completo."}
          </p>
          {!separacaoAmanha.completo && (
            <>
              <p className="mt-1 font-bold text-[var(--alerta-text)]" aria-live="polite">
                ⚠️ Amanhã o remédio ainda não está separado
                {separacaoAmanha.feitos > 0
                  ? ` — faltam ${separacaoAmanha.total - separacaoAmanha.feitos} de ${separacaoAmanha.total} medicamentos`
                  : ""}
                .
              </p>
              {QUEM_CUIDA && (
                <button
                  type="button"
                  onClick={() => irPara("separar")}
                  className="mt-2 rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]"
                >
                  Separar agora
                </button>
              )}
            </>
          )}
        </section>
      )}
      {/* Avisos logo depois da linha da cruz e do Atualizar, agrupados
          por tipo em ordem fixa, recolhidos com a contagem (1.2.4). */}
      {totalAvisos > 0 && (
        <section aria-label="Avisos" className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
          <h2 className="text-lg font-bold">⚠️ Avisos ({totalAvisos})</h2>
          {gruposAvisos.map((grupo) => {
            const aberto = gruposAbertos.has(grupo.chave);
            return (
              <div key={grupo.chave} className="mt-3">
                <button
                  type="button"
                  aria-expanded={aberto}
                  onClick={() => alternarGrupo(grupo.chave)}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <span className="font-semibold">
                    {grupo.titulo}{" "}
                    <Selo variante="contagemAvisos">
                      {grupo.itens.length}
                    </Selo>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-xl font-bold text-[var(--accent-strong)]"
                  >
                    {aberto ? "▾" : "▸"}
                  </span>
                </button>
                {aberto && (
                  <>
                    <ul className="mt-1 space-y-1">
                      {grupo.itens.map((aviso) => (
                        <li
                          key={aviso.chave}
                          className="flex justify-between gap-3"
                        >
                          <span>{aviso.titulo}</span>
                          <span className="text-right font-bold text-[var(--alerta-text)]">
                            {aviso.detalhe}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={grupo.acao}
                      className="mt-2 rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]"
                    >
                      {grupo.acaoRotulo}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <p className="text-sm font-medium text-[var(--dim)] first-letter:uppercase">{agora.rotuloData}</p>
        {proximoBloco ? (
          <>
            <p className="mt-1 text-sm text-[var(--dim)]">Próximo horário</p>
            <p className="text-5xl font-extrabold text-[var(--accent-strong)]">
              {proximoBloco.horario}
            </p>
            {/* Só os nomes, sem mg — igual nos dois lados. */}
            <p className="mt-1 font-medium">
              {proximoBloco.itens.map((i) => i.medicamento).join(", ")}
            </p>
          </>
        ) : (
          <p className="mt-2 text-xl font-bold">
            Blocos de hoje encerrados
            {blocos[0] ? ` · amanhã começa às ${blocos[0].horario}` : ""}
          </p>
        )}
        {confirmacoesHoje.length > 0 ? (
          <div className="mt-4 rounded-xl bg-[var(--bg)] px-3 py-2 text-sm">
            <p className="font-semibold">✅ Confirmações registradas hoje</p>
            <ul className="mt-1 space-y-0.5">
              {confirmacoesHoje.map((c, i) => (
                <li key={c.id || i}>
                  {c.bloco
                    ? `${c.bloco} — ${c.resposta}${c.horarioResposta ? ` às ${c.horarioResposta}` : ""}${c.quemRegistrou ? ` · registrado por ${c.quemRegistrou}` : ""}`
                    : `${c.dataHora}${c.medicamento ? ` — ${c.medicamento}` : ""}`}
                  {c.observacao ? ` (${c.observacao})` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-4 text-sm text-[var(--dim)]">Sem confirmação registrada hoje.</p>
        )}
      </section>

      <InfusaoCard infusao={infusao} acompanharOperacao={acompanharOperacao} />

      {semanalHoje.length > 0 && (
        <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
          <h2 className="text-lg font-bold">Semanal de hoje</h2>
          {semanalHoje.map((s) => {
            const confirmado = horarioConfirmado(s.horario);
            const recolhido = s.minutos <= agora.minutos || confirmado;
            const chave = `semanal-${s.med.medicamento}`;
            const aberto = !recolhido || blocosAbertos.has(chave);
            const titulo = `${s.horario} — ${s.med.medicamento}${s.med.cpPorDose ? ` · ${s.med.cpPorDose} cp` : ""}`;
            return (
              <div
                key={s.med.medicamento}
                className={`mt-2 rounded-xl px-3 py-2 ${
                  ehSus(s.med) && receitaSusTipo(s.med) === "semestral" && !recolhido
                    ? "border-2 border-[var(--accent-strong)] bg-[var(--bg)]"
                    : "bg-[var(--bg)]"
                }`}
              >
                {recolhido ? (
                  <button
                    type="button"
                    aria-expanded={aberto}
                    onClick={() => alternarBloco(chave)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <span className="font-bold text-[var(--dim)]">
                      {titulo}
                      <span className="ml-2 text-xs font-semibold">
                        {confirmado ? "✅ confirmado" : "já passou"}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-xl font-bold text-[var(--accent-strong)]"
                    >
                      {aberto ? "▾" : "▸"}
                    </span>
                  </button>
                ) : (
                  <p className="font-bold">{titulo}</p>
                )}
                {aberto && (
                  <p className="text-sm text-[var(--dim)]">
                    {descricaoDose(s.med)}
                    {s.med.observacao ? ` · ${s.med.observacao}` : ""}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Horários que ainda vêm, abertos (próximo primeiro); depois da
          divisória, os que já passaram ou já foram confirmados, recolhidos
          no fim da lista — tocar abre para conferir. */}
      <section aria-label="Blocos do dia" className="space-y-3">
        {blocosFuturos.map((bloco) => {
          const ehProximo = proximoBloco?.horario === bloco.horario;
          return (
            <article
              key={bloco.horario}
              className={`rounded-[var(--radius)] bg-[var(--surface)] p-5 ${
                ehProximo ? "ring-2 ring-[var(--accent)]" : ""
              }`}
            >
              <h2 className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold">{bloco.horario}</span>
                {ehProximo && (
                  <Selo variante="proximo">Próximo</Selo>
                )}
              </h2>
              <ul className="mt-2 divide-y divide-[var(--border)]">
                {bloco.itens.map((med) => (
                  <li key={med.medicamento} className="flex justify-between gap-3 py-2">
                    <span className="font-medium">{med.medicamento}</span>
                    <span className="text-right text-sm text-[var(--dim)]">
                      {descricaoDose(med)}
                    </span>
                  </li>
                ))}
              </ul>
              {confirmacaoAtivaDoBloco(dados, bloco.horario) && (
                <ConfirmarBloco
                  bloco={bloco.horario}
                  naoTomouRegistrado={horarioNaoTomou(bloco.horario)}
                  acompanharOperacao={acompanharOperacao}
                />
              )}
            </article>
          );
        })}

        {blocosPassados.length > 0 && (
          <>
            <div aria-hidden="true" className="flex items-center gap-3 pt-1">
              <span className="h-px flex-1 bg-[var(--border)]" />
              <span className="text-xs font-semibold tracking-wide text-[var(--dim)]">
                horários anteriores
              </span>
              <span className="h-px flex-1 bg-[var(--border)]" />
            </div>
            {blocosPassados.map((bloco) => {
              const confirmado = horarioConfirmado(bloco.horario);
              const aberto = blocosAbertos.has(bloco.horario);
              return (
                <article
                  key={bloco.horario}
                  className="rounded-[var(--radius)] bg-[var(--surface)] px-5 py-3"
                >
                  <h2>
                    <button
                      type="button"
                      aria-expanded={aberto}
                      onClick={() => alternarBloco(bloco.horario)}
                      className="flex w-full items-center justify-between gap-3 text-left"
                    >
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-xl font-extrabold text-[var(--dim)]">
                          {bloco.horario}
                        </span>
                        <span className="text-xs font-semibold text-[var(--dim)]">
                          {confirmado ? "✅ confirmado" : "já passou"} ·{" "}
                          {bloco.itens.length}{" "}
                          {bloco.itens.length === 1 ? "medicamento" : "medicamentos"}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-xl font-bold text-[var(--accent-strong)]"
                      >
                        {aberto ? "▾" : "▸"}
                      </span>
                    </button>
                  </h2>
                  {aberto && (
                    <>
                      <ul className="mt-1 divide-y divide-[var(--border)]">
                        {bloco.itens.map((med) => (
                          <li
                            key={med.medicamento}
                            className="flex justify-between gap-3 py-2"
                          >
                            <span className="font-medium">{med.medicamento}</span>
                            <span className="text-right text-sm text-[var(--dim)]">
                              {descricaoDose(med)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {!confirmado &&
                        confirmacaoAtivaDoBloco(dados, bloco.horario) && (
                          <ConfirmarBloco
                            bloco={bloco.horario}
                            naoTomouRegistrado={horarioNaoTomou(bloco.horario)}
                            acompanharOperacao={acompanharOperacao}
                          />
                        )}
                    </>
                  )}
                </article>
              );
            })}
          </>
        )}
      </section>
    </div>
  );
}

// ---- Confirmação de dose (1.4.0) ----
// Quem toma confirma o bloco aqui na tela; antes de registrar, uma
// conferência curta ("Registrar que tomou o bloco das 14:00?"). O
// registro vai para a aba Confirmações da planilha e só conta como
// feito quando a releitura mostrar a linha — é ele que a notificação
// de quem cuida confere, no lugar do e-mail. Quem cuida também pode
// registrar da tela dele; a planilha guarda quem registrou.
function ConfirmarBloco({
  bloco,
  naoTomouRegistrado,
  acompanharOperacao,
}: {
  bloco: string;
  naoTomouRegistrado: boolean;
  acompanharOperacao: () => void;
}) {
  const [conferindo, setConferindo] = useState<"tomou" | "não tomou" | null>(
    null,
  );
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState("");
  const [registrando, setRegistrando] = useState(false);

  const confirmar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      bloco: string;
      resposta: "tomou" | "não tomou";
      observacao: string;
    }) => api.confirmarDose(args),
    onSuccess: () => {
      setRegistrando(true);
      setConferindo(null);
      setObservacao("");
      acompanharOperacao();
    },
    onError: (e) =>
      setErro(
        e instanceof Error
          ? e.message
          : "Não consegui registrar a confirmação. Tente de novo.",
      ),
  });

  if (registrando) {
    return (
      <p className="mt-3 text-sm font-medium" aria-live="polite">
        ⏳ Registrando a confirmação do bloco das {bloco} na planilha…
      </p>
    );
  }

  if (conferindo) {
    return (
      <div className="mt-3 rounded-xl bg-[var(--bg)] px-3 py-3">
        <p className="font-semibold">
          Registrar que {conferindo === "tomou" ? "tomou" : "não tomou"} o
          bloco das {bloco}?
        </p>
        <label className="mt-2 block text-sm text-[var(--dim)]">
          Observação (opcional)
          <input
            {...FIELDS.confirmarDose.observacao}
            aria-label="Observação (opcional)"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)]"
          />
        </label>
        {erro && (
          <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
            {erro}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={confirmar.isPending}
            onClick={() =>
              confirmar.mutate({ bloco, resposta: conferindo, observacao })
            }
            className="rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            {confirmar.isPending ? "Registrando…" : "Confirmar registro"}
          </button>
          <button
            type="button"
            disabled={confirmar.isPending}
            onClick={() => {
              setConferindo(null);
              setErro("");
            }}
            className="rounded-full bg-[var(--surface)] px-4 py-2 font-semibold text-[var(--dim)] disabled:opacity-50"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3">
      {naoTomouRegistrado && (
        <p className="mb-2 text-sm font-medium text-[var(--alerta-text)]">
          Registrado como não tomou hoje. Se tomar depois, confirme aqui.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConferindo("tomou")}
          className="rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)]"
        >
          ✅ Confirmar que tomou
        </button>
        {!naoTomouRegistrado && (
          <button
            type="button"
            onClick={() => setConferindo("não tomou")}
            className="rounded-full bg-[var(--surface)] px-4 py-2 font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]"
          >
            Não tomou
          </button>
        )}
      </div>
    </div>
  );
}

// ---- Lembretes e confirmações configuráveis (1.5.0) ----
// A configuração mora na Config da planilha: por bloco, as chaves
// "bloco HH:MM lembrete", "bloco HH:MM confirmação" e
// "bloco HH:MM avisar quem cuida" (sim/não), mais os tempos gerais.
// Chave ausente vale o padrão combinado: lembrete ligado em todos os
// blocos; confirmação ligada, menos no bloco das 07:00; avisar quem
// cuida só nos blocos das 08:00 e das 14:00; aviso após 90 minutos sem
// confirmação, retorno do "ainda não" em 10 minutos, no máximo 3
// retornos por bloco. Nas Configurações, mexer é edição local e o
// botão "Salvar e aplicar" grava todas as chaves de uma vez (1.5.1).
// A pausa de quem toma ("lembretes pausados por quem toma")
// vence qualquer configuração e só é mostrada aqui, nunca mudada.
const CHAVE_AVISO_SEM_CONFIRMACAO = "aviso sem confirmação após (minutos)";
const CHAVE_RETORNO_AINDA_NAO = "retorno do ainda não (minutos)";
const CHAVE_RETORNOS_MAXIMOS = "retornos máximos por bloco";
const CHAVE_PAUSA_LEMBRETES = "lembretes pausados por quem toma";
const BLOCOS_PADRAO = ["07:00", "08:00", "14:00", "20:00", "21:00"];

function normalizarHorario(valor: string): string {
  const [h = "0", m = "00"] = valor.trim().split(":");
  return `${h.padStart(2, "0")}:${m}`;
}

function valorConfig(dados: Snapshot, chave: string): string | null {
  const linha = dados.config.find(
    (c) => c.chave.trim().toLowerCase() === chave,
  );
  return linha ? linha.valor.trim() : null;
}

function configSimNao(
  dados: Snapshot,
  chave: string,
  padrao: boolean,
): boolean {
  const valor = valorConfig(dados, chave);
  if (valor === null || valor === "") return padrao;
  return ["sim", "true", "ativo", "ligado", "pausado"].includes(
    valor.toLowerCase(),
  );
}

function configNumero(
  dados: Snapshot,
  chave: string,
  padrao: number,
): number {
  const valor = valorConfig(dados, chave);
  const n = valor === null ? null : numeroPt(valor);
  return n !== null && Number.isFinite(n) ? Math.round(n) : padrao;
}

interface ConfigBloco {
  bloco: string;
  lembrete: boolean;
  confirmacao: boolean;
  avisarQuemCuida: boolean;
}

function configDoBloco(dados: Snapshot, bloco: string): ConfigBloco {
  const horario = normalizarHorario(bloco);
  return {
    bloco: horario,
    lembrete: configSimNao(dados, `bloco ${horario} lembrete`, true),
    confirmacao: configSimNao(
      dados,
      `bloco ${horario} confirmação`,
      horario !== "07:00",
    ),
    avisarQuemCuida: configSimNao(
      dados,
      `bloco ${horario} avisar quem cuida`,
      horario === "08:00" || horario === "14:00",
    ),
  };
}


// ---- Retenção de registros (2.4.0, manutenção das Configurações,
// só quem cuida) ----
// As tabelas que crescem sem parar — Separações, Confirmações e
// Movimentos — têm interruptor e dias para manter na Config da
// planilha (chaves "retenção <tabela> ativa" sim/não e "retenção
// <tabela> dias"). Chave ausente vale o padrão: Separações 7 dias,
// Confirmações 90 dias, Movimentos 1 dia (só hoje — exclui o dia
// anterior; 7 mantém a última semana). A leitura tolera grafia um
// pouco diferente da chave semeada (sem acento, por exemplo), igual
// ao servidor. A limpeza roda nas gravações de cada tabela e ao
// salvar aqui; nos Movimentos, o saldo de cada medicamento é
// consolidado numa linha de saldo de abertura antes de apagar, para
// o saldo não mudar.
type TabelaRetencao = "separacoes" | "confirmacoes" | "movimentos";
interface RetencaoTabela {
  ativa: boolean;
  dias: number;
}
const RETENCAO_PADRAO: Record<TabelaRetencao, RetencaoTabela> = {
  separacoes: { ativa: true, dias: 7 },
  confirmacoes: { ativa: true, dias: 90 },
  movimentos: { ativa: true, dias: 1 },
};
const CHAVES_RETENCAO: Record<
  TabelaRetencao,
  { ativa: string; dias: string; token: string }
> = {
  separacoes: {
    ativa: "retenção separações ativa",
    dias: "retenção separações dias",
    token: "separac",
  },
  confirmacoes: {
    ativa: "retenção confirmações ativa",
    dias: "retenção confirmações dias",
    token: "confirmac",
  },
  movimentos: {
    ativa: "retenção movimentos ativa",
    dias: "retenção movimentos dias",
    token: "movimento",
  },
};

function normalizarChaveConfig(chave: string): string {
  return chave
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function retencaoDaConfig(
  dados: Snapshot,
): Record<TabelaRetencao, RetencaoTabela> {
  const resultado: Record<TabelaRetencao, RetencaoTabela> = {
    separacoes: { ...RETENCAO_PADRAO.separacoes },
    confirmacoes: { ...RETENCAO_PADRAO.confirmacoes },
    movimentos: { ...RETENCAO_PADRAO.movimentos },
  };
  const tabelas: TabelaRetencao[] = [
    "separacoes",
    "confirmacoes",
    "movimentos",
  ];
  for (const tabela of tabelas) {
    const chaves = CHAVES_RETENCAO[tabela];
    const achar = (canonica: string, campo: "ativa" | "dias") =>
      dados.config.find(
        (c) =>
          normalizarChaveConfig(c.chave) ===
          normalizarChaveConfig(canonica),
      ) ??
      dados.config.find((c) => {
        const chave = normalizarChaveConfig(c.chave);
        return (
          chave.includes("retencao") &&
          chave.includes(chaves.token) &&
          (campo === "ativa"
            ? chave.includes("ativa") || chave.includes("ativo")
            : chave.includes("dia"))
        );
      });
    const linhaAtiva = achar(chaves.ativa, "ativa");
    if (linhaAtiva && linhaAtiva.valor.trim() !== "") {
      resultado[tabela].ativa = [
        "sim",
        "true",
        "ativo",
        "ativa",
        "ligado",
      ].includes(linhaAtiva.valor.trim().toLowerCase());
    }
    const linhaDias = achar(chaves.dias, "dias");
    const dias = linhaDias ? numeroPt(linhaDias.valor) : null;
    if (dias !== null && Number.isFinite(dias)) {
      resultado[tabela].dias = Math.min(3650, Math.max(1, Math.round(dias)));
    }
  }
  return resultado;
}

// ---- Backup da planilha (2.5.0, Configurações, só quem cuida) ----
// Cópia da planilha inteira na pasta do projeto no Drive, com a data
// no nome ("<nome da planilha> — backup automático/manual AAAA-MM-DD
// HHmm"). O automático vem desligado por padrão; ligado, quem cuida
// escolhe a frequência (Diário, Semanal ou Mensal) e por quantos
// dias manter os backups. As chaves moram na Config da planilha
// ("backup automático ativo", "backup frequência", "backup manter
// dias", "último backup automático"); chave ausente vale o padrão
// desligado/semanal/30 dias. A leitura tolera grafia um pouco
// diferente da chave semeada (sem acento, por exemplo), igual ao
// servidor. Ao fazer um backup — pelo botão "Fazer backup agora"
// (manual) ou pela rotina do automático — os backups automáticos
// mais antigos que os dias configurados vão para a lixeira do
// Drive; backup manual nunca é apagado nessa limpeza.
type FrequenciaBackup = "diario" | "semanal" | "mensal";
interface ConfigBackup {
  ativo: boolean;
  frequencia: FrequenciaBackup;
  manterDias: number;
  ultimoAutomatico: string;
}
const BACKUP_PADRAO: ConfigBackup = {
  ativo: false,
  frequencia: "semanal",
  manterDias: 30,
  ultimoAutomatico: "",
};

function backupDaConfig(dados: Snapshot): ConfigBackup {
  const achar = (canonica: string, aceita: (chave: string) => boolean) =>
    dados.config.find(
      (c) =>
        normalizarChaveConfig(c.chave) === normalizarChaveConfig(canonica),
    ) ??
    dados.config.find((c) => aceita(normalizarChaveConfig(c.chave)));
  const resultado: ConfigBackup = { ...BACKUP_PADRAO };
  const linhaAtivo = achar(
    "backup automático ativo",
    (chave) =>
      chave.includes("backup") &&
      chave.includes("automatico") &&
      !chave.includes("ultimo"),
  );
  if (linhaAtivo && linhaAtivo.valor.trim() !== "") {
    resultado.ativo = ["sim", "true", "ativo", "ativa", "ligado"].includes(
      linhaAtivo.valor.trim().toLowerCase(),
    );
  }
  const linhaFrequencia = achar(
    "backup frequência",
    (chave) => chave.includes("backup") && chave.includes("frequencia"),
  );
  if (linhaFrequencia) {
    const valor = normalizarChaveConfig(linhaFrequencia.valor);
    if (valor.startsWith("diari")) resultado.frequencia = "diario";
    else if (valor.startsWith("semanal")) resultado.frequencia = "semanal";
    else if (valor.startsWith("mensal")) resultado.frequencia = "mensal";
  }
  const linhaDias = achar(
    "backup manter dias",
    (chave) =>
      chave.includes("backup") &&
      chave.includes("manter") &&
      chave.includes("dia"),
  );
  const dias = linhaDias ? numeroPt(linhaDias.valor) : null;
  if (dias !== null && Number.isFinite(dias)) {
    resultado.manterDias = Math.min(3650, Math.max(1, Math.round(dias)));
  }
  const linhaUltimo = achar(
    "último backup automático",
    (chave) => chave.includes("backup") && chave.includes("ultimo"),
  );
  if (linhaUltimo) resultado.ultimoAutomatico = linhaUltimo.valor.trim();
  return resultado;
}

// Bloco sem confirmação configurada não pede confirmação na tela Hoje.
function confirmacaoAtivaDoBloco(dados: Snapshot, bloco: string): boolean {
  return configDoBloco(dados, bloco).confirmacao;
}

function Interruptor({
  ligado,
  rotulo,
  disabled,
  onClick,
}: {
  ligado: boolean;
  rotulo: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
        ligado ? "bg-[var(--accent-strong)]" : "bg-[var(--border)]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 h-6 w-6 rounded-full bg-[var(--surface)] shadow transition-all ${
          ligado ? "left-7" : "left-1"
        }`}
      />
    </button>
  );
}

// ---- Configurações (1.4.0 como Administração + lembretes
// configuráveis 1.5.0, só quem cuida; edição local + salvar de uma
// vez na 1.5.1; renomeada para Configurações na 1.6.0) ----
// Liga/desliga o serviço de notificação de confirmação e configura,
// por bloco, lembrete, confirmação e aviso a quem cuida, gravando na
// Config da planilha. Quem toma não vê esta área (nem o botão), e o
// servidor recusa a mudança fora do papel quem-cuida. A pausa de quem
// toma aparece aqui e vence a configuração.
//
// Mexer nos interruptores e nos tempos é edição local: nada grava na
// hora. Antes (1.5.0) cada toque disparava a gravação inteira e o
// interruptor só se mexia quando o agente terminava de gravar e reler
// a planilha (~1 minuto, tudo desabilitado no caminho) — parecia que
// ligar não funcionava. Agora o interruptor responde na hora, e o
// botão "Salvar e aplicar" grava todas as alterações de uma vez; só
// conta como salvo com a releitura confirmando cada chave.
interface EdicaoConfiguracoes {
  notificacaoAtiva: boolean;
  blocos: ConfigBloco[];
  avisoAposMinutos: number;
  retornoAindaNaoMinutos: number;
  retornosMaximos: number;
}

function Configuracoes({
  dados,
  operacoes,
  acompanharOperacao,
}: {
  dados: Snapshot;
  operacoes: Dados["operacoes"];
  acompanharOperacao: () => void;
}) {
  const agora = agoraSP();
  const [erro, setErro] = useState("");
  // Resultado do último salvar pedido nesta tela: "salvando" até a
  // operação concluir com a releitura confirmando; aí "salvo".
  const [resultado, setResultado] = useState<"" | "salvando" | "salvo">("");
  const linha = dados.config.find(
    (c) =>
      c.chave.trim().toLowerCase() === "notificação de confirmação ativa",
  );
  const ativaPlanilha = linha
    ? ["sim", "true", "ativo", "ligado"].includes(
        linha.valor.trim().toLowerCase(),
      )
    : false;

  // Blocos do cadastro (diários), na ordem do dia; sem cadastro lido,
  // os blocos padrão combinados.
  const horariosCadastro = montarBlocos(dados.medicacoes).map((b) =>
    normalizarHorario(b.horario),
  );
  const daPlanilha: EdicaoConfiguracoes = {
    notificacaoAtiva: ativaPlanilha,
    blocos: (
      horariosCadastro.length > 0 ? horariosCadastro : BLOCOS_PADRAO
    ).map((horario) => configDoBloco(dados, horario)),
    avisoAposMinutos: configNumero(dados, CHAVE_AVISO_SEM_CONFIRMACAO, 90),
    retornoAindaNaoMinutos: configNumero(dados, CHAVE_RETORNO_AINDA_NAO, 10),
    retornosMaximos: configNumero(dados, CHAVE_RETORNOS_MAXIMOS, 3),
  };

  // Edição local: começa igual à planilha e acompanha dado novo só
  // quando não há alteração pendente — edição em curso nunca é
  // apagada por uma releitura.
  const [edicao, setEdicao] = useState<EdicaoConfiguracoes>(daPlanilha);
  const planilhaAnterior = useRef(daPlanilha);
  const assinaturaPlanilha = JSON.stringify(daPlanilha);
  useEffect(() => {
    const anterior = planilhaAnterior.current;
    planilhaAnterior.current = daPlanilha;
    setEdicao((atual) =>
      JSON.stringify(atual) === JSON.stringify(anterior) ? daPlanilha : atual,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinaturaPlanilha]);
  const alterado = JSON.stringify(edicao) !== assinaturaPlanilha;
  const temposValidos =
    Number.isInteger(edicao.avisoAposMinutos) &&
    edicao.avisoAposMinutos >= 5 &&
    edicao.avisoAposMinutos <= 1440 &&
    Number.isInteger(edicao.retornoAindaNaoMinutos) &&
    edicao.retornoAindaNaoMinutos >= 1 &&
    edicao.retornoAindaNaoMinutos <= 180 &&
    Number.isInteger(edicao.retornosMaximos) &&
    edicao.retornosMaximos >= 0 &&
    edicao.retornosMaximos <= 10;

  const salvando = operacoes.some(
    (op) => op.tipo === "configuracoes-notificacao" && op.status === "pendente",
  );
  const ultimaOperacao = operacoes.find(
    (op) => op.tipo === "configuracoes-notificacao",
  );

  const salvar = useMutation({
    meta: { skipAutoInvalidate: true },
    mutationFn: (nova: EdicaoConfiguracoes) =>
      api.salvarConfiguracaoLembretes(nova),
    onSuccess: () => {
      setErro("");
      setResultado("salvando");
      acompanharOperacao();
    },
    onError: (e) => {
      setResultado("");
      setErro(
        e instanceof Error
          ? e.message
          : "Não consegui salvar a configuração. Tente de novo.",
      );
    },
  });
  const ocupado = salvando || salvar.isPending;

  // O salvar só vira "salvo" quando a operação conclui (o servidor só
  // conclui com a releitura confirmando todas as chaves) e a tela já
  // mostra os valores novos, sem alteração pendente.
  useEffect(() => {
    if (resultado !== "salvando" || salvando) return;
    if (ultimaOperacao?.status === "concluida" && !alterado) {
      setResultado("salvo");
    } else if (ultimaOperacao?.status === "erro") {
      setResultado("");
      setErro(
        ultimaOperacao.erro ??
          "Não consegui salvar na planilha. Suas alterações continuam aqui; tente de novo.",
      );
    }
  }, [resultado, salvando, ultimaOperacao, alterado]);

  const alternarBloco = (
    bloco: string,
    campo: "lembrete" | "confirmacao" | "avisarQuemCuida",
  ) => {
    setResultado("");
    setEdicao((atual) => ({
      ...atual,
      blocos: atual.blocos.map((b) =>
        b.bloco === bloco ? { ...b, [campo]: !b[campo] } : b,
      ),
    }));
  };

  // Retenção de registros (2.4.0): edição local própria, com o mesmo
  // padrão dos lembretes — mexer não grava nada, "Salvar e aplicar"
  // grava as seis chaves e já aplica a limpeza das tabelas ligadas.
  const retencaoPlanilha = retencaoDaConfig(dados);
  const [edicaoRetencao, setEdicaoRetencao] =
    useState<Record<TabelaRetencao, RetencaoTabela>>(retencaoPlanilha);
  const retencaoAnterior = useRef(retencaoPlanilha);
  const assinaturaRetencao = JSON.stringify(retencaoPlanilha);
  useEffect(() => {
    const anterior = retencaoAnterior.current;
    retencaoAnterior.current = retencaoPlanilha;
    setEdicaoRetencao((atual) =>
      JSON.stringify(atual) === JSON.stringify(anterior)
        ? retencaoPlanilha
        : atual,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinaturaRetencao]);
  const retencaoAlterada =
    JSON.stringify(edicaoRetencao) !== assinaturaRetencao;
  const diasRetencaoValidos = (
    ["separacoes", "confirmacoes", "movimentos"] as TabelaRetencao[]
  ).every((tabela) => {
    const dias = edicaoRetencao[tabela].dias;
    return Number.isInteger(dias) && dias >= 1 && dias <= 3650;
  });
  const [erroRetencao, setErroRetencao] = useState("");
  const [resultadoRetencao, setResultadoRetencao] = useState<
    "" | "salvando" | "salvo"
  >("");
  const salvandoRetencao = operacoes.some(
    (op) => op.tipo === "configuracoes-retencao" && op.status === "pendente",
  );
  const ultimaOperacaoRetencao = operacoes.find(
    (op) => op.tipo === "configuracoes-retencao",
  );
  const salvarRetencao = useMutation({
    meta: { skipAutoInvalidate: true },
    mutationFn: (nova: Record<TabelaRetencao, RetencaoTabela>) =>
      api.salvarConfiguracaoRetencao({
        separacoesAtiva: nova.separacoes.ativa,
        separacoesDias: nova.separacoes.dias,
        confirmacoesAtiva: nova.confirmacoes.ativa,
        confirmacoesDias: nova.confirmacoes.dias,
        movimentosAtiva: nova.movimentos.ativa,
        movimentosDias: nova.movimentos.dias,
      }),
    onSuccess: () => {
      setErroRetencao("");
      setResultadoRetencao("salvando");
      acompanharOperacao();
    },
    onError: (e) => {
      setResultadoRetencao("");
      setErroRetencao(
        e instanceof Error
          ? e.message
          : "Não consegui salvar a retenção. Tente de novo.",
      );
    },
  });
  const ocupadoRetencao = salvandoRetencao || salvarRetencao.isPending;
  useEffect(() => {
    if (resultadoRetencao !== "salvando" || salvandoRetencao) return;
    if (ultimaOperacaoRetencao?.status === "concluida" && !retencaoAlterada) {
      setResultadoRetencao("salvo");
    } else if (ultimaOperacaoRetencao?.status === "erro") {
      setResultadoRetencao("");
      setErroRetencao(
        ultimaOperacaoRetencao.erro ??
          "Não consegui salvar na planilha. Suas alterações continuam aqui; tente de novo.",
      );
    }
  }, [
    resultadoRetencao,
    salvandoRetencao,
    ultimaOperacaoRetencao,
    retencaoAlterada,
  ]);

  // Backup da planilha (2.5.0): edição local própria, mesmo padrão
  // da retenção — interruptor do automático (padrão desligado),
  // frequência Diário/Semanal/Mensal e dias para manter; "Salvar e
  // aplicar backup" grava as três chaves. O botão "Fazer backup
  // agora" faz a cópia manual na hora, mesmo com o automático
  // desligado, e a limpeza dos automáticos vencidos usa os dias já
  // salvos na planilha.
  const backupPlanilha = backupDaConfig(dados);
  const [edicaoBackup, setEdicaoBackup] = useState<ConfigBackup>(backupPlanilha);
  const backupAnterior = useRef(backupPlanilha);
  // A assinatura da edição não inclui o último backup automático:
  // ele muda sozinho quando um automático conclui e não é alteração
  // de quem está editando aqui.
  const assinaturaEdicaoBackup = (b: ConfigBackup) =>
    JSON.stringify({
      ativo: b.ativo,
      frequencia: b.frequencia,
      manterDias: b.manterDias,
    });
  const assinaturaBackup = assinaturaEdicaoBackup(backupPlanilha);
  useEffect(() => {
    const anterior = backupAnterior.current;
    backupAnterior.current = backupPlanilha;
    setEdicaoBackup((atual) =>
      assinaturaEdicaoBackup(atual) === assinaturaEdicaoBackup(anterior)
        ? backupPlanilha
        : atual,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinaturaBackup]);
  const backupAlterado =
    assinaturaEdicaoBackup(edicaoBackup) !== assinaturaBackup;
  const diasBackupValidos =
    Number.isInteger(edicaoBackup.manterDias) &&
    edicaoBackup.manterDias >= 1 &&
    edicaoBackup.manterDias <= 3650;
  const [erroBackup, setErroBackup] = useState("");
  const [resultadoBackup, setResultadoBackup] = useState<
    "" | "salvando" | "salvo"
  >("");
  const salvandoBackup = operacoes.some(
    (op) => op.tipo === "configuracoes-backup" && op.status === "pendente",
  );
  const ultimaOperacaoBackup = operacoes.find(
    (op) => op.tipo === "configuracoes-backup",
  );
  const salvarBackup = useMutation({
    meta: { skipAutoInvalidate: true },
    mutationFn: (nova: ConfigBackup) =>
      api.salvarConfiguracaoBackup({
        ativo: nova.ativo,
        frequencia: nova.frequencia,
        manterDias: nova.manterDias,
      }),
    onSuccess: () => {
      setErroBackup("");
      setResultadoBackup("salvando");
      acompanharOperacao();
    },
    onError: (e) => {
      setResultadoBackup("");
      setErroBackup(
        e instanceof Error
          ? e.message
          : "Não consegui salvar o backup. Tente de novo.",
      );
    },
  });
  const ocupadoBackup = salvandoBackup || salvarBackup.isPending;
  useEffect(() => {
    if (resultadoBackup !== "salvando" || salvandoBackup) return;
    if (ultimaOperacaoBackup?.status === "concluida" && !backupAlterado) {
      setResultadoBackup("salvo");
    } else if (ultimaOperacaoBackup?.status === "erro") {
      setResultadoBackup("");
      setErroBackup(
        ultimaOperacaoBackup.erro ??
          "Não consegui salvar na planilha. Suas alterações continuam aqui; tente de novo.",
      );
    }
  }, [resultadoBackup, salvandoBackup, ultimaOperacaoBackup, backupAlterado]);

  const [erroBackupAgora, setErroBackupAgora] = useState("");
  const [resultadoBackupAgora, setResultadoBackupAgora] = useState<
    "" | "fazendo" | "feito"
  >("");
  const [operacaoBackupAgora, setOperacaoBackupAgora] = useState<number | null>(
    null,
  );
  const fazendoBackup = operacoes.some(
    (op) => op.tipo === "backup-planilha" && op.status === "pendente",
  );
  const ultimaOperacaoBackupAgora = operacoes.find(
    (op) => op.tipo === "backup-planilha",
  );
  const fazerBackupAgora = useMutation({
    meta: { skipAutoInvalidate: true },
    mutationFn: () => api.fazerBackupPlanilha({ automatico: false }),
    onSuccess: (resposta) => {
      setErroBackupAgora("");
      if (resposta.executado && resposta.operacaoId !== null) {
        setOperacaoBackupAgora(resposta.operacaoId);
        setResultadoBackupAgora("fazendo");
        acompanharOperacao();
      } else {
        setResultadoBackupAgora("");
        setErroBackupAgora(
          resposta.motivo || "O backup não foi feito. Tente de novo.",
        );
      }
    },
    onError: (e) => {
      setResultadoBackupAgora("");
      setErroBackupAgora(
        e instanceof Error
          ? e.message
          : "Não consegui fazer o backup agora. Tente de novo.",
      );
    },
  });
  const ocupadoBackupAgora = fazendoBackup || fazerBackupAgora.isPending;
  useEffect(() => {
    if (resultadoBackupAgora !== "fazendo" || fazendoBackup) return;
    if (
      ultimaOperacaoBackupAgora?.id === operacaoBackupAgora &&
      ultimaOperacaoBackupAgora.status === "concluida"
    ) {
      setResultadoBackupAgora("feito");
    } else if (
      ultimaOperacaoBackupAgora?.id === operacaoBackupAgora &&
      ultimaOperacaoBackupAgora.status === "erro"
    ) {
      setResultadoBackupAgora("");
      setErroBackupAgora(
        ultimaOperacaoBackupAgora.erro ??
          "Não consegui fazer o backup. Tente de novo.",
      );
    }
  }, [
    resultadoBackupAgora,
    fazendoBackup,
    ultimaOperacaoBackupAgora,
    operacaoBackupAgora,
  ]);

  const pausaValor = valorConfig(dados, CHAVE_PAUSA_LEMBRETES);
  const pausados = configSimNao(dados, CHAVE_PAUSA_LEMBRETES, false);

  const confirmacoesHoje = dados.confirmacoes.filter((c) => {
    const d = parseDataBR(c.data || c.dataHora);
    return d && diasEntre(agora.data, d) === 0;
  });

  const campoTempo = (
    rotulo: string,
    chave: "avisoAposMinutos" | "retornoAindaNaoMinutos" | "retornosMaximos",
    campos: Record<string, unknown>,
  ) => (
    <label className="block text-sm font-medium">
      {rotulo}
      <input
        {...campos}
        aria-label={rotulo}
        disabled={ocupado}
        value={Number.isNaN(edicao[chave]) ? "" : edicao[chave]}
        onChange={(e) => {
          setResultado("");
          setEdicao((atual) => ({
            ...atual,
            [chave]: e.target.value === "" ? NaN : Number(e.target.value),
          }));
        }}
        className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] disabled:opacity-50"
      />
    </label>
  );

  return (
    <div className="space-y-4">
      <section aria-label="Configurações" className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <h2 className="text-lg font-bold">⚙️ Configurações</h2>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold">Notificação de confirmação</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {edicao.notificacaoAtiva
                ? `Ligada: se ${CONFIG_PUBLICA.nomeQuemToma} não registrar a confirmação do bloco, você é avisado aqui no Muse — sem e-mail.`
                : `Desligada: nenhum aviso sai se a confirmação do bloco não for registrada.`}
            </p>
            {!linha && (
              <p className="mt-1 text-sm text-[var(--dim)]">
                A chave ainda não aparece na planilha lida; toque em
                Atualizar para reler, ou ligue aqui e salve para criá-la.
              </p>
            )}
          </div>
          <Interruptor
            ligado={edicao.notificacaoAtiva}
            rotulo="Notificação de confirmação"
            disabled={ocupado}
            onClick={() => {
              setResultado("");
              setEdicao((atual) => ({
                ...atual,
                notificacaoAtiva: !atual.notificacaoAtiva,
              }));
            }}
          />
        </div>
        <p className="mt-2 text-sm font-semibold" aria-live="polite">
          {ocupado
            ? "Salvando e aplicando na planilha…"
            : alterado
              ? "Alterações ainda não salvas — use “Salvar e aplicar” abaixo."
              : ativaPlanilha
                ? "Serviço ligado"
                : "Serviço desligado"}
        </p>
      </section>

      <section
        aria-label="Lembretes e confirmações por bloco"
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold">Lembretes e confirmações</h2>
          <BotaoInfo titulo="Lembretes e confirmações">
            <p>
              Por bloco: <strong>lembrete</strong> avisa{" "}
              {CONFIG_PUBLICA.nomeQuemToma} na hora de tomar, com as opções
              “Tomei” e “Ainda não”; <strong>confirmação</strong> pede o
              registro de que tomou; <strong>avisar quem cuida</strong>{" "}
              avisa você aqui no Muse se a confirmação não vier no tempo
              configurado (só com o serviço de notificação ligado). “Ainda
              não” volta a perguntar no tempo de retorno, até o máximo de
              retornos por bloco; depois, silêncio até a janela do seu
              aviso. Mexer nos interruptores não grava nada: o botão
              “Salvar e aplicar” grava todas as alterações de uma vez na
              planilha, e a configuração vale pros dois lados.
            </p>
          </BotaoInfo>
        </div>

        {pausados ? (
          <p
            className="mt-3 rounded-xl bg-[var(--aviso-bg)] px-3 py-2 text-sm font-semibold text-[var(--aviso-text)]"
            role="status"
          >
            ⏸️ Lembretes pausados por {CONFIG_PUBLICA.nomeQuemToma}
            {pausaValor &&
            !["sim", "true", "ativo", "ligado", "pausado"].includes(
              pausaValor.toLowerCase(),
            )
              ? `: ${pausaValor}`
              : ""}
            . A pausa dela vence esta configuração: nenhum lembrete ou
            aviso sai enquanto estiver pausado.
          </p>
        ) : (
          <p className="mt-3 text-sm text-[var(--dim)]" role="status">
            Lembretes não estão pausados por {CONFIG_PUBLICA.nomeQuemToma}.
          </p>
        )}

        <div
          className="mt-4 grid grid-cols-[3.25rem_1fr_1fr_1fr] items-end gap-2 text-center text-xs font-bold text-[var(--dim)]"
          aria-hidden="true"
        >
          <span className="text-left">Bloco</span>
          <span>Lembrete</span>
          <span>Confirmação</span>
          <span>Avisar quem cuida</span>
        </div>
        <ul className="divide-y divide-[var(--border)]">
          {edicao.blocos.map((b) => (
            <li
              key={b.bloco}
              className="grid grid-cols-[3.25rem_1fr_1fr_1fr] items-center gap-2 py-3"
            >
              <span className="text-base font-extrabold">{b.bloco}</span>
              <span className="flex justify-center">
                <Interruptor
                  ligado={b.lembrete}
                  rotulo={`Lembrete do bloco das ${b.bloco}`}
                  disabled={ocupado}
                  onClick={() => alternarBloco(b.bloco, "lembrete")}
                />
              </span>
              <span className="flex justify-center">
                <Interruptor
                  ligado={b.confirmacao}
                  rotulo={`Confirmação do bloco das ${b.bloco}`}
                  disabled={ocupado}
                  onClick={() => alternarBloco(b.bloco, "confirmacao")}
                />
              </span>
              <span className="flex justify-center">
                <Interruptor
                  ligado={b.avisarQuemCuida}
                  rotulo={`Avisar quem cuida no bloco das ${b.bloco}`}
                  disabled={ocupado}
                  onClick={() => alternarBloco(b.bloco, "avisarQuemCuida")}
                />
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-3">
          {campoTempo(
            "Avisar quem cuida após sem confirmação (minutos)",
            "avisoAposMinutos",
            FIELDS.salvarConfiguracaoLembretes.avisoAposMinutos,
          )}
          {campoTempo(
            "Retorno do “ainda não” (minutos)",
            "retornoAindaNaoMinutos",
            FIELDS.salvarConfiguracaoLembretes.retornoAindaNaoMinutos,
          )}
          {campoTempo(
            "Retornos máximos por bloco",
            "retornosMaximos",
            FIELDS.salvarConfiguracaoLembretes.retornosMaximos,
          )}
          {!temposValidos && (
            <p className="text-sm text-[var(--alerta-text)]" role="alert">
              Confira os tempos: aviso de 5 a 1440 minutos, retorno de 1 a
              180 minutos e retornos de 0 a 10.
            </p>
          )}
        </div>

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={ocupado || !alterado || !temposValidos}
              onClick={() => salvar.mutate(edicao)}
              className="rounded-full bg-[var(--accent-strong)] px-5 py-2.5 font-bold text-[var(--on-strong)] disabled:opacity-50"
            >
              {ocupado ? "Salvando e aplicando…" : "Salvar e aplicar"}
            </button>
            {alterado && !ocupado && (
              <button
                type="button"
                onClick={() => {
                  setErro("");
                  setResultado("");
                  setEdicao(daPlanilha);
                }}
                className="rounded-full bg-[var(--surface)] px-4 py-2 font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]"
              >
                Desfazer alterações
              </button>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold" aria-live="polite">
            {ocupado
              ? "Gravando na planilha e relendo para confirmar… pode levar um minuto."
              : resultado === "salvo" && !alterado
                ? "✅ Salvo e aplicado — conferido na releitura da planilha."
                : alterado
                  ? "Você tem alterações não salvas. Nada muda na planilha até salvar."
                  : "Nenhuma alteração para salvar."}
          </p>
          {erro && (
            <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
              {erro}
            </p>
          )}
        </div>
      </section>

      <section
        aria-label="Retenção de registros"
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold">🧹 Manutenção</h2>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <h3 className="text-base font-bold">Retenção de registros</h3>
          <BotaoInfo titulo="Retenção de registros">
            <p>
              Separações, Confirmações e Movimentos são as tabelas que
              crescem sem parar. Aqui você liga ou desliga a limpeza de
              cada uma e escolhe <strong>quantos dias manter</strong>{" "}
              (contando hoje): registro mais antigo que isso sai da
              planilha na próxima gravação daquela tabela — e também ao
              salvar aqui, porque o botão é{" "}
              <strong>Salvar e aplicar</strong>.
            </p>
            <p>
              Padrões: <strong>Separações 7 dias</strong>,{" "}
              <strong>Confirmações 90 dias</strong> e{" "}
              <strong>Movimentos 1 dia</strong> — só hoje, exclui o dia
              anterior. Para manter a última semana de Movimentos,
              escolha 7. Desligar uma tabela guarda tudo, sem prazo.
            </p>
            <p>
              Nos <strong>Movimentos</strong>, que são o livro do
              estoque, apagar sem cuidado quebraria o saldo: antes de
              apagar o que passou do prazo, a soma antiga de cada
              medicamento vira uma linha de{" "}
              <strong>saldo de abertura</strong>, e a limpeza só conta
              como feita com a releitura conferindo os saldos iguais
              aos de antes. Apagar é definitivo — o que sai não volta
              pela tela.
            </p>
          </BotaoInfo>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          Quanto tempo cada tabela guarda os registros. Mexer aqui é
          edição local: nada muda na planilha até salvar.
        </p>

        <ul className="mt-2 divide-y divide-[var(--border)]">
          {(
            [
              {
                tabela: "separacoes" as TabelaRetencao,
                titulo: "Separações",
                descricao:
                  "Marcações das caixinhas separadas. Padrão: manter 7 dias.",
                campos: FIELDS.salvarConfiguracaoRetencao.separacoesDias,
              },
              {
                tabela: "confirmacoes" as TabelaRetencao,
                titulo: "Confirmações",
                descricao:
                  "Registros de tomou/não tomou por bloco. Padrão: manter 90 dias.",
                campos: FIELDS.salvarConfiguracaoRetencao.confirmacoesDias,
              },
              {
                tabela: "movimentos" as TabelaRetencao,
                titulo: "Movimentos",
                descricao:
                  "Livro do estoque: compras, baixas e ajustes. Padrão: manter 1 dia (só hoje, exclui o dia anterior); 7 mantém a última semana. O saldo é consolidado antes de apagar, para não mudar.",
                campos: FIELDS.salvarConfiguracaoRetencao.movimentosDias,
              },
            ]
          ).map((item) => {
            const edicaoTabela = edicaoRetencao[item.tabela];
            return (
              <li key={item.tabela} className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold">{item.titulo}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      {item.descricao}
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {edicaoTabela.ativa
                        ? edicaoTabela.dias === 1
                          ? "Ligada: mantém só hoje."
                          : `Ligada: mantém os últimos ${Number.isNaN(edicaoTabela.dias) ? "…" : edicaoTabela.dias} dias.`
                        : "Desligada: guarda tudo, sem prazo."}
                    </p>
                  </div>
                  <Interruptor
                    ligado={edicaoTabela.ativa}
                    rotulo={`Retenção de ${item.titulo}`}
                    disabled={ocupadoRetencao}
                    onClick={() => {
                      setResultadoRetencao("");
                      setEdicaoRetencao((atual) => ({
                        ...atual,
                        [item.tabela]: {
                          ...atual[item.tabela],
                          ativa: !atual[item.tabela].ativa,
                        },
                      }));
                    }}
                  />
                </div>
                <label className="mt-3 block text-sm font-medium">
                  {`Manter por quantos dias — ${item.titulo}`}
                  <input
                    {...item.campos}
                    aria-label={`Manter por quantos dias — ${item.titulo}`}
                    disabled={ocupadoRetencao || !edicaoTabela.ativa}
                    value={
                      Number.isNaN(edicaoTabela.dias) ? "" : edicaoTabela.dias
                    }
                    onChange={(e) => {
                      setResultadoRetencao("");
                      setEdicaoRetencao((atual) => ({
                        ...atual,
                        [item.tabela]: {
                          ...atual[item.tabela],
                          dias:
                            e.target.value === ""
                              ? NaN
                              : Number(e.target.value),
                        },
                      }));
                    }}
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] disabled:opacity-50"
                  />
                </label>
              </li>
            );
          })}
        </ul>
        {!diasRetencaoValidos && (
          <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
            Confira os dias: de 1 a 3650 em cada tabela.
          </p>
        )}
        <p
          className="mt-3 rounded-xl bg-[var(--aviso-bg)] px-3 py-2 text-sm font-semibold text-[var(--aviso-text)]"
          role="status"
        >
          ⚠️ Apagar é definitivo: ao salvar e aplicar, o que estiver
          fora do prazo sai da planilha. Nos Movimentos, o saldo de
          abertura é consolidado antes e conferido na releitura, para o
          saldo não mudar.
        </p>

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={
                ocupadoRetencao || !retencaoAlterada || !diasRetencaoValidos
              }
              onClick={() => salvarRetencao.mutate(edicaoRetencao)}
              className="rounded-full bg-[var(--accent-strong)] px-5 py-2.5 font-bold text-[var(--on-strong)] disabled:opacity-50"
            >
              {ocupadoRetencao
                ? "Salvando e aplicando…"
                : "Salvar e aplicar retenção"}
            </button>
            {retencaoAlterada && !ocupadoRetencao && (
              <button
                type="button"
                onClick={() => {
                  setErroRetencao("");
                  setResultadoRetencao("");
                  setEdicaoRetencao(retencaoPlanilha);
                }}
                className="rounded-full bg-[var(--surface)] px-4 py-2 font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]"
              >
                Desfazer alterações da retenção
              </button>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold" aria-live="polite">
            {ocupadoRetencao
              ? "Gravando na planilha, aplicando a limpeza e relendo para confirmar… pode levar um minuto."
              : resultadoRetencao === "salvo" && !retencaoAlterada
                ? "✅ Salvo e aplicado — conferido na releitura da planilha."
                : retencaoAlterada
                  ? "Você tem alterações de retenção não salvas. Nada muda na planilha até salvar."
                  : "Nenhuma alteração de retenção para salvar."}
          </p>
          {erroRetencao && (
            <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
              {erroRetencao}
            </p>
          )}
        </div>
      </section>

      <section
        aria-label="Backup da planilha"
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold">💾 Backup da planilha</h2>
          <BotaoInfo titulo="Backup da planilha">
            <p>
              Backup é uma <strong>cópia da planilha inteira</strong> na
              pasta do projeto no Drive, com a data no nome:{" "}
              <strong>
                “{CONFIG_PUBLICA.nomePlanilha} — backup automático
                AAAA-MM-DD HHmm”
              </strong>{" "}
              ou <strong>“— backup manual …”</strong> quando é pelo
              botão “Fazer backup agora”. Se algo der errado na
              planilha, é dessa cópia que se volta.
            </p>
            <p>
              O <strong>backup automático</strong> vem{" "}
              <strong>desligado por padrão</strong>. Ligando, você
              escolhe se ele roda <strong>Diário</strong>,{" "}
              <strong>Semanal</strong> ou <strong>Mensal</strong> e{" "}
              <strong>por quantos dias manter</strong> os backups
              (padrão: Semanal, manter 30 dias). Mexer aqui é edição
              local: o botão <strong>Salvar e aplicar backup</strong>{" "}
              grava na planilha e vale pros dois lados.
            </p>
            <p>
              Ao fazer um backup — automático ou pelo botão — os{" "}
              <strong>backups automáticos mais antigos</strong> que os
              dias configurados vão para a lixeira do Drive.{" "}
              <strong>Backup manual nunca é apagado</strong> nessa
              limpeza: o que você fez pelo botão fica guardado até
              você mesmo apagar no Drive.
            </p>
          </BotaoInfo>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          Cópia da planilha inteira na pasta do projeto no Drive, com a
          data no nome. Mexer aqui é edição local: nada muda na
          planilha até salvar.
        </p>

        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold">Backup automático</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {edicaoBackup.ativo
                ? `Ligado: a planilha é copiada ${
                    edicaoBackup.frequencia === "diario"
                      ? "todo dia"
                      : edicaoBackup.frequencia === "semanal"
                        ? "toda semana"
                        : "todo mês"
                  } para a pasta do projeto no Drive.`
                : "Desligado (padrão): nenhum backup automático é feito. O botão “Fazer backup agora” continua funcionando."}
            </p>
            {backupPlanilha.ultimoAutomatico && (
              <p className="mt-1 text-sm font-medium">
                Último backup automático: {backupPlanilha.ultimoAutomatico}
              </p>
            )}
          </div>
          <Interruptor
            ligado={edicaoBackup.ativo}
            rotulo="Backup automático"
            disabled={ocupadoBackup}
            onClick={() => {
              setResultadoBackup("");
              setEdicaoBackup((atual) => ({
                ...atual,
                ativo: !atual.ativo,
              }));
            }}
          />
        </div>

        <div className="mt-4">
          <p className="text-sm font-medium" id="backup-frequencia-rotulo">
            Frequência do backup automático
          </p>
          <div
            className="mt-2 flex flex-wrap gap-2"
            role="group"
            aria-labelledby="backup-frequencia-rotulo"
          >
            {(
              [
                { valor: "diario", rotulo: "Diário" },
                { valor: "semanal", rotulo: "Semanal" },
                { valor: "mensal", rotulo: "Mensal" },
              ] as { valor: FrequenciaBackup; rotulo: string }[]
            ).map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                aria-pressed={edicaoBackup.frequencia === opcao.valor}
                aria-label={`Frequência do backup: ${opcao.rotulo}`}
                disabled={ocupadoBackup || !edicaoBackup.ativo}
                onClick={() => {
                  setResultadoBackup("");
                  setEdicaoBackup((atual) => ({
                    ...atual,
                    frequencia: opcao.valor,
                  }));
                }}
                className={`rounded-full px-5 py-2.5 font-bold disabled:opacity-50 ${
                  edicaoBackup.frequencia === opcao.valor
                    ? "bg-[var(--accent-strong)] text-[var(--on-strong)]"
                    : "bg-[var(--surface)] text-[var(--dim)] ring-1 ring-[var(--border)]"
                }`}
              >
                {opcao.rotulo}
              </button>
            ))}
          </div>
          {!edicaoBackup.ativo && (
            <p className="mt-2 text-sm text-[var(--dim)]">
              Ligue o backup automático para escolher a frequência e os
              dias para manter.
            </p>
          )}
        </div>

        <label className="mt-4 block text-sm font-medium">
          Manter os backups por quantos dias
          <input
            {...FIELDS.salvarConfiguracaoBackup.manterDias}
            aria-label="Manter os backups por quantos dias"
            disabled={ocupadoBackup || !edicaoBackup.ativo}
            value={
              Number.isNaN(edicaoBackup.manterDias)
                ? ""
                : edicaoBackup.manterDias
            }
            onChange={(e) => {
              setResultadoBackup("");
              setEdicaoBackup((atual) => ({
                ...atual,
                manterDias:
                  e.target.value === "" ? NaN : Number(e.target.value),
              }));
            }}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] disabled:opacity-50"
          />
        </label>
        {!diasBackupValidos && (
          <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
            Confira os dias: de 1 a 3650.
          </p>
        )}
        <p className="mt-2 text-sm text-[var(--dim)]">
          Ao fazer um backup, os automáticos mais antigos que{" "}
          {Number.isNaN(edicaoBackup.manterDias)
            ? "…"
            : edicaoBackup.manterDias}{" "}
          dias vão para a lixeira do Drive. Backup manual nunca é
          apagado nessa limpeza.
        </p>

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={ocupadoBackup || !backupAlterado || !diasBackupValidos}
              onClick={() => salvarBackup.mutate(edicaoBackup)}
              className="rounded-full bg-[var(--accent-strong)] px-5 py-2.5 font-bold text-[var(--on-strong)] disabled:opacity-50"
            >
              {ocupadoBackup
                ? "Salvando e aplicando…"
                : "Salvar e aplicar backup"}
            </button>
            {backupAlterado && !ocupadoBackup && (
              <button
                type="button"
                onClick={() => {
                  setErroBackup("");
                  setResultadoBackup("");
                  setEdicaoBackup(backupPlanilha);
                }}
                className="rounded-full bg-[var(--surface)] px-4 py-2 font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]"
              >
                Desfazer alterações do backup
              </button>
            )}
            <button
              type="button"
              disabled={ocupadoBackupAgora}
              onClick={() => fazerBackupAgora.mutate()}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              {ocupadoBackupAgora ? "Fazendo backup…" : "Fazer backup agora"}
            </button>
          </div>
          <p className="mt-2 text-sm font-semibold" aria-live="polite">
            {ocupadoBackup
              ? "Gravando na planilha e relendo para confirmar… pode levar um minuto."
              : resultadoBackup === "salvo" && !backupAlterado
                ? "✅ Salvo e aplicado — conferido na releitura da planilha."
                : backupAlterado
                  ? "Você tem alterações de backup não salvas. Nada muda na planilha até salvar."
                  : "Nenhuma alteração de backup para salvar."}
          </p>
          {backupAlterado && !ocupadoBackupAgora && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              “Fazer backup agora” usa os dias já salvos na planilha para
              limpar os automáticos vencidos — salve antes se quiser que
              os dias novos valham já nesta cópia.
            </p>
          )}
          <p className="mt-2 text-sm font-semibold" aria-live="polite">
            {ocupadoBackupAgora
              ? "Copiando a planilha para a pasta do projeto no Drive e limpando os automáticos vencidos… pode levar um minuto."
              : resultadoBackupAgora === "feito"
                ? "✅ Backup feito — cópia guardada na pasta do projeto no Drive, com a data no nome."
                : ""}
          </p>
          {erroBackup && (
            <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
              {erroBackup}
            </p>
          )}
          {erroBackupAgora && (
            <p className="mt-2 text-sm text-[var(--alerta-text)]" role="alert">
              {erroBackupAgora}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <h2 className="text-lg font-bold">Confirmações de hoje</h2>
        {confirmacoesHoje.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {confirmacoesHoje.map((c, i) => (
              <li key={c.id || i}>
                {c.bloco
                  ? `${c.bloco} — ${c.resposta}${c.horarioResposta ? ` às ${c.horarioResposta}` : ""}${c.quemRegistrou ? ` · registrado por ${c.quemRegistrou}` : ""}`
                  : `${c.dataHora}${c.medicamento ? ` — ${c.medicamento}` : ""}`}
                {c.observacao ? ` (${c.observacao})` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">
            Sem confirmação registrada hoje.
          </p>
        )}
      </section>
    </div>
  );
}

// ---- Medicações (1.6.0 como tela dentro das Configurações; menu
// próprio ao lado das Configurações na 1.6.1; cadastro de medicação
// nova na 1.7.0 — tudo só quem cuida) ----
// Listagem do cadastro (aba Medicações da planilha): dose, cp por
// dose, intervalo, horário de início e horários de cada medicamento.
// Intervalo e horário de início são colunas da planilha (O/P) desde a
// 1.7.0; cadastro antigo sem essas colunas preenchidas deriva os dois
// dos horários para exibição — o início é o primeiro horário do dia e
// o intervalo é a diferença entre os horários quando ela é regular;
// sem diferença regular, "irregular"; semanal mostra o dia da semana.
// Cadastrar medicação nova é a seção expansível no topo desta tela
// (nunca popup): os horários são calculados de intervalo + início
// dentro do dia e mostrados antes de salvar, para conferência.
// Desde a 1.8.0 cada medicamento também tem Editar (mesmos campos,
// horários recalculados, grava na mesma linha) e Desativar (Status
// inativo: sai da Hoje, dos lembretes e dos avisos, histórico e
// estoque preservados); inativos ficam recolhidos no fim da listagem,
// com Reativar e Excluir definitivo (só inativo, com confirmação
// explícita mostrando o nome, apaga a linha do cadastro).
interface HorariosDerivados {
  inicio: string;
  intervalo: string;
  horarios: string;
}

function formatarIntervalo(minutos: number): string {
  if (minutos < 60) return `a cada ${minutos} minutos`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (resto === 0) return horas === 1 ? "a cada 1 hora" : `a cada ${horas} horas`;
  return `a cada ${horas}h${String(resto).padStart(2, "0")}`;
}

function derivarHorarios(med: Medicacao): HorariosDerivados {
  const texto = med.horarios.trim();
  const encontrados = [...texto.matchAll(/(\d{1,2}):(\d{2})/g)].map((m) => ({
    rotulo: `${(m[1] ?? "0").padStart(2, "0")}:${m[2] ?? "00"}`,
    minutos: Number(m[1]) * 60 + Number(m[2]),
  }));
  const unicos = [...new Map(encontrados.map((h) => [h.minutos, h])).values()].sort(
    (a, b) => a.minutos - b.minutos,
  );
  const primeiro = unicos[0];
  if (med.frequencia.trim().toLowerCase().startsWith("sem")) {
    const minusculas = texto.toLowerCase();
    const dia = DIAS_SEMANA.find(
      (d) => minusculas.includes(d) || minusculas.includes(d.replace("ç", "c")),
    );
    return {
      inicio: med.horarioInicio.trim() || primeiro?.rotulo || "—",
      intervalo: dia ? `1x por semana · ${dia}` : "1x por semana",
      horarios: texto || "—",
    };
  }
  if (!primeiro) {
    return {
      inicio: med.horarioInicio.trim() || "—",
      intervalo: med.frequencia.trim() || "—",
      horarios: texto || "sem horário cadastrado",
    };
  }
  const horarios = unicos.map((h) => h.rotulo).join(" · ");
  // Colunas O/P preenchidas (cadastro feito pela tela desde a 1.7.0):
  // intervalo e início vêm do cadastro, não da derivação.
  const intervaloColuna = numeroPt(med.intervaloHoras);
  if (intervaloColuna !== null && intervaloColuna > 0) {
    return {
      inicio: med.horarioInicio.trim() || primeiro.rotulo,
      intervalo: formatarIntervalo(Math.round(intervaloColuna * 60)),
      horarios,
    };
  }
  if (unicos.length === 1) {
    return {
      inicio: med.horarioInicio.trim() || primeiro.rotulo,
      intervalo: "1x ao dia",
      horarios,
    };
  }
  const diferencas = unicos
    .slice(1)
    .map((h, i) => h.minutos - (unicos[i]?.minutos ?? h.minutos));
  const regular = diferencas.every((d) => d === diferencas[0]);
  return {
    inicio: med.horarioInicio.trim() || primeiro.rotulo,
    intervalo: regular ? formatarIntervalo(diferencas[0] ?? 0) : "irregular",
    horarios,
  };
}

// Cadastro e edição de medicação (1.7.0/1.8.0/1.9.0, só quem cuida):
// formulário inline nesta tela, nunca popup — seção expansível para
// cadastrar, aberto dentro do cartão para editar. Nome, dose, cp por
// dose, intervalo em horas, horário de início, frequência (diária ou
// semanal com o dia), controlado e SUS (no cadastro, sim/não sem
// pré-seleção; na edição, vêm como estão no cadastro). Os horários
// são calculados de intervalo + início dentro do dia e aparecem antes
// de salvar, para conferência; salvar só conta como feito com a
// releitura confirmando. Nome já cadastrado avisa aqui e não grava (o
// servidor confere de novo). Na edição o nome vem DESATIVADO (1.9.0):
// Estoque, Receitas e histórico referenciam a medicação pelo nome, e
// a linha é localizada pelo ID incremental (coluna Q da planilha,
// informação interna que não aparece na tela) — cadastro novo ganha
// sempre um ID novo, nunca
// o de um excluído. Na edição, cp por dose em branco mantém
// cp/consumo/total da linha (medicação sem comprimido, ex.: gotas),
// e Status, observação e processo SUS não são tocados. Quem toma não
// vê este formulário e o servidor recusa.
function calcularHorariosCadastro(
  inicio: string,
  intervaloHoras: number | null,
  frequencia: "diaria" | "semanal",
  diaSemana: string,
): string[] | null {
  const m = inicio.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const inicioMinutos = Number(m[1]) * 60 + Number(m[2]);
  if (Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const formatar = (minutos: number) =>
    `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(
      Math.round(minutos % 60),
    ).padStart(2, "0")}`;
  if (frequencia === "semanal") {
    return diaSemana ? [`${diaSemana} ${formatar(inicioMinutos)}`] : null;
  }
  if (intervaloHoras === null || intervaloHoras <= 0) return null;
  const lista: string[] = [];
  for (let t = inicioMinutos; t < 24 * 60; t += intervaloHoras * 60) {
    lista.push(formatar(t));
  }
  return lista;
}


// Valores iniciais do formulário de edição, a partir do cadastro
// atual: intervalo/início das colunas O/P quando preenchidas; no
// cadastro antigo, derivados dos horários (um horário só = intervalo
// de 24 horas; diferença regular = intervalo; irregular = em branco,
// para quem cuida informar e conferir os horários recalculados).
function valoresIniciaisMedicacao(med: Medicacao) {
  const semanal = med.frequencia.trim().toLowerCase().startsWith("sem");
  const encontrados = [...med.horarios.matchAll(/(\d{1,2}):(\d{2})/g)].map(
    (m) => ({
      rotulo: `${(m[1] ?? "0").padStart(2, "0")}:${m[2] ?? "00"}`,
      minutos: Number(m[1]) * 60 + Number(m[2]),
    }),
  );
  const unicos = [
    ...new Map(encontrados.map((h) => [h.minutos, h])).values(),
  ].sort((a, b) => a.minutos - b.minutos);
  const inicioColuna = med.horarioInicio.trim().match(/^(\d{1,2}):(\d{2})$/);
  const inicio = inicioColuna
    ? `${(inicioColuna[1] ?? "0").padStart(2, "0")}:${inicioColuna[2] ?? "00"}`
    : (unicos[0]?.rotulo ?? "");
  let intervalo = "";
  if (!semanal) {
    const intervaloColuna = numeroPt(med.intervaloHoras);
    if (intervaloColuna !== null && intervaloColuna > 0) {
      intervalo = med.intervaloHoras.trim();
    } else if (unicos.length === 1) {
      intervalo = "24";
    } else if (unicos.length > 1) {
      const diferencas = unicos
        .slice(1)
        .map((h, i) => h.minutos - (unicos[i]?.minutos ?? h.minutos));
      if (diferencas.every((d) => d === diferencas[0])) {
        intervalo = String((diferencas[0] ?? 0) / 60).replace(".", ",");
      }
    }
  }
  const minusculas = med.horarios.toLowerCase();
  const diaSemana = semanal
    ? (DIAS_SEMANA.find(
        (d) => minusculas.includes(d) || minusculas.includes(d.replace("ç", "c")),
      ) ?? "")
    : "";
  return {
    nome: med.medicamento,
    dose: med.dose.trim(),
    cpPorDose: med.cpPorDose.trim(),
    intervalo,
    inicio,
    frequencia: (semanal ? "semanal" : "diaria") as "diaria" | "semanal",
    diaSemana,
    controlado: med.controlado.trim().toLowerCase() === "sim",
    sus: ehSus(med),
    ficaComQuemToma: ficaComQuemToma(med),
    ativo: med.status.trim().toLowerCase() === "ativo",
    horariosAtuais: med.horarios.trim(),
    intervaloIrregular: !semanal && intervalo === "",
  };
}

function FormularioMedicacao({
  dados,
  operacoes,
  acompanharOperacao,
  medExistente = null,
  aoConcluir,
  aoCancelar,
}: {
  dados: Snapshot;
  operacoes: Dados["operacoes"];
  acompanharOperacao: () => void;
  // Sem medExistente é cadastro novo; com ele, edição do cadastro.
  medExistente?: Medicacao | null;
  aoConcluir?: (mensagem: string) => void;
  aoCancelar?: () => void;
}) {
  const queryClient = useQueryClient();
  const iniciais = medExistente ? valoresIniciaisMedicacao(medExistente) : null;
  const idBase = medExistente ? "edit" : "cad";
  const [expandido, setExpandido] = useState(Boolean(medExistente));
  const [nome, setNome] = useState(iniciais?.nome ?? "");
  const [dose, setDose] = useState(iniciais?.dose ?? "");
  const [cpPorDose, setCpPorDose] = useState(iniciais?.cpPorDose ?? "");
  const [intervalo, setIntervalo] = useState(iniciais?.intervalo ?? "");
  const [inicio, setInicio] = useState(iniciais?.inicio ?? "");
  const [frequencia, setFrequencia] = useState<"diaria" | "semanal">(
    iniciais?.frequencia ?? "diaria",
  );
  const [diaSemana, setDiaSemana] = useState(iniciais?.diaSemana ?? "");
  // Controlado e SUS sem pré-seleção no cadastro: null até quem cuida
  // escolher. Na edição, vêm como estão no cadastro.
  const [controlado, setControlado] = useState<boolean | null>(
    iniciais ? iniciais.controlado : null,
  );
  const [sus, setSus] = useState<boolean | null>(iniciais ? iniciais.sus : null);
  // Fica com quem toma (2.0.0): interruptor igual ao das
  // Configurações, desligado por padrão no cadastro.
  const [fica, setFica] = useState(iniciais?.ficaComQuemToma ?? false);
  // Desativar é interruptor dentro do Editar (2.0.0): ligado = ativo,
  // desligado = inativo ao salvar. Só aparece na edição.
  const [ativo, setAtivo] = useState(iniciais?.ativo ?? true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [operacaoId, setOperacaoId] = useState<number | null>(null);

  const cp = numeroPt(cpPorDose);
  const intervaloHoras = numeroPt(intervalo);
  const horariosCalculados = calcularHorariosCadastro(
    inicio,
    intervaloHoras,
    frequencia,
    diaSemana,
  );
  const doses = horariosCalculados?.length ?? 0;
  const consumoCpDia =
    cp !== null && doses > 0
      ? frequencia === "semanal"
        ? Math.round((cp / 7) * 10000) / 10000
        : cp * doses
      : null;
  const duplicado = nome.trim()
    ? dados.medicacoes.find(
        (m) =>
          m.medicamento.trim().toLowerCase() === nome.trim().toLowerCase() &&
          m.medicamento.trim().toLowerCase() !==
            medExistente?.medicamento.trim().toLowerCase(),
      )
    : undefined;
  const salvando =
    operacaoId !== null &&
    operacoes.some((op) => op.id === operacaoId && op.status === "pendente");

  const limpar = () => {
    setNome("");
    setDose("");
    setCpPorDose("");
    setIntervalo("");
    setInicio("");
    setFrequencia("diaria");
    setDiaSemana("");
    setControlado(null);
    setSus(null);
    setFica(false);
  };

  // Cadastro/edição só viram sucesso quando a operação conclui — o
  // servidor só conclui com a releitura mostrando a linha na planilha.
  useEffect(() => {
    if (operacaoId === null) return;
    const op = operacoes.find((o) => o.id === operacaoId);
    if (!op || op.status === "pendente") return;
    if (op.status === "concluida") {
      setErro("");
      if (medExistente) {
        const mudouStatus = iniciais && ativo !== iniciais.ativo;
        aoConcluir?.(
          `✅ Alterações de ${nome.trim() || medExistente.medicamento} salvas na mesma linha e conferidas na releitura da planilha.${
            mudouStatus
              ? ativo
                ? " Medicamento reativado: voltou para a Hoje, os lembretes e os avisos."
                : " Medicamento desativado: saiu da Hoje, dos lembretes e dos avisos; histórico e estoque ficam."
              : ""
          }`,
        );
      } else {
        setSucesso(
          "✅ Medicação cadastrada e conferida na releitura da planilha. Ela já aparece na listagem abaixo.",
        );
        limpar();
      }
    } else {
      setErro(
        op.erro ??
          (medExistente
            ? "Não consegui confirmar a edição na planilha. Confira a planilha antes de tentar de novo."
            : "Não consegui confirmar o cadastro na planilha. Confira a planilha antes de tentar de novo, para não cadastrar duas vezes."),
      );
    }
    setOperacaoId(null);
  }, [operacoes, operacaoId]);

  const salvar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: async (args: {
      nome: string;
      dose: string;
      cpPorDose: number | null;
      intervaloHoras: number | null;
      horarioInicio: string;
      frequencia: "diaria" | "semanal";
      diaSemana:
        | "segunda"
        | "terça"
        | "quarta"
        | "quinta"
        | "sexta"
        | "sábado"
        | "domingo"
        | null;
      controlado: boolean;
      sus: boolean;
      ficaComQuemToma: boolean;
    }) =>
      medExistente
        ? await api.editarMedicamento({
            ...args,
            id: numeroPt(medExistente.id) ?? 0,
            ativo,
          })
        : await api.cadastrarMedicamento({
            ...args,
            cpPorDose: args.cpPorDose ?? 0,
          }),
    onSuccess: (r) => {
      setOperacaoId(r.operacaoId);
      setErro("");
      setSucesso(
        medExistente
          ? `Salvando as alterações de ${nome.trim()} na planilha (${r.horarios}) e relendo para confirmar… pode levar um minuto.`
          : `Gravando ${nome.trim()} na planilha (${r.horarios}) e relendo para confirmar… pode levar um minuto.`,
      );
      acompanharOperacao();
    },
    onError: (e) => {
      setSucesso("");
      setErro(
        e instanceof Error
          ? e.message
          : medExistente
            ? "Não consegui editar a medicação. Tente de novo."
            : "Não consegui cadastrar a medicação. Tente de novo.",
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });
  const ocupado = salvando || salvar.isPending;

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setSucesso("");
    if (!nome.trim()) return setErro("Informe o nome da medicação.");
    if (duplicado) {
      return setErro(
        `Já existe "${duplicado.medicamento}" no cadastro — nada foi gravado. Se for outra dose do mesmo medicamento, inclua a dose no nome para diferenciar.`,
      );
    }
    if (!dose.trim()) return setErro("Informe a dose (ex.: 150 mg).");
    if (!medExistente && (cp === null || cp <= 0)) {
      return setErro("Informe quantos comprimidos por dose (ex.: 1 ou 0,5).");
    }
    if (medExistente && cpPorDose.trim() && (cp === null || cp <= 0)) {
      return setErro(
        "Cp por dose inválido: informe quantos comprimidos por dose (ex.: 1 ou 0,5), ou deixe em branco para manter o atual.",
      );
    }
    if (
      frequencia === "diaria" &&
      (intervaloHoras === null || intervaloHoras < 0.25 || intervaloHoras > 24)
    ) {
      return setErro("Informe o intervalo em horas (ex.: 6, 8, 12 ou 24).");
    }
    if (!inicio) return setErro("Informe o horário de início.");
    if (frequencia === "semanal" && !diaSemana) {
      return setErro("Escolha o dia da semana da medicação semanal.");
    }
    if (!horariosCalculados) {
      return setErro("Confira o horário de início e o intervalo.");
    }
    if (controlado === null) {
      return setErro("Informe se é medicamento controlado: sim ou não.");
    }
    if (sus === null) {
      return setErro("Informe se é medicamento do SUS: sim ou não.");
    }
    if (medExistente && numeroPt(medExistente.id) === null) {
      return setErro(
        "Este cadastro ainda não foi lido por completo da planilha — toque em Atualizar e tente de novo. Nada foi gravado.",
      );
    }
    setErro("");
    salvar.mutate({
      nome: nome.trim(),
      dose: dose.trim(),
      cpPorDose: cp,
      intervaloHoras: frequencia === "semanal" ? null : intervaloHoras,
      horarioInicio: inicio,
      frequencia,
      diaSemana:
        frequencia === "semanal"
          ? (diaSemana as
              | "segunda"
              | "terça"
              | "quarta"
              | "quinta"
              | "sexta"
              | "sábado"
              | "domingo")
          : null,
      controlado,
      sus,
      ficaComQuemToma: fica,
    });
  }

  const classeInput =
    "mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 disabled:opacity-50";
  const escolhaSimNao = (
    rotulo: string,
    valor: boolean | null,
    definir: (v: boolean) => void,
  ) => (
    <div>
      <p className="text-sm font-semibold">{rotulo}</p>
      <div
        className="mt-1 grid grid-cols-2 gap-2"
        role="group"
        aria-label={`${rotulo}: sim ou não`}
      >
        {(
          [
            [true, "Sim"],
            [false, "Não"],
          ] as [boolean, string][]
        ).map(([opcao, textoOpcao]) => (
          <button
            key={textoOpcao}
            type="button"
            aria-pressed={valor === opcao}
            disabled={ocupado}
            onClick={() => definir(opcao)}
            className={`rounded-full py-2.5 font-bold disabled:opacity-50 ${
              valor === opcao
                ? "bg-[var(--accent)] text-[var(--on-accent)] ring-2 ring-[var(--accent-strong)]"
                : "bg-[var(--bg)] text-[var(--dim)]"
            }`}
          >
            {textoOpcao}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section
      aria-label={
        medExistente
          ? `Editar ${medExistente.medicamento}`
          : "Cadastrar medicação"
      }
      className={
        medExistente
          ? "rounded-xl bg-[var(--bg)] p-4"
          : "rounded-[var(--radius)] bg-[var(--surface)] p-5"
      }
    >
      {medExistente ? (
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-base font-bold">
            ✏️ Editar {medExistente.medicamento}
          </h4>
          <button
            type="button"
            disabled={ocupado}
            onClick={aoCancelar}
            className="rounded-full bg-[var(--surface)] px-4 py-2 font-bold text-[var(--dim)] disabled:opacity-50"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-expanded={expandido}
          onClick={() => setExpandido((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="text-lg font-bold">➕ Cadastrar medicação</span>
          <span
            aria-hidden="true"
            className="text-xl font-bold text-[var(--accent-strong)]"
          >
            {expandido ? "▾" : "▸"}
          </span>
        </button>
      )}
      {!expandido && sucesso && (
        <p className="mt-2 text-sm font-medium text-[var(--ok-text)]" aria-live="polite">
          {sucesso}
        </p>
      )}
      {expandido && (
        <form onSubmit={enviar} className="mt-3 space-y-3">
          <div>
            <label htmlFor={`${idBase}-nome`} className="text-sm font-semibold">
              Nome da medicação
            </label>
            <input
              id={`${idBase}-nome`}
              {...FIELDS.cadastrarMedicamento.nome}
              value={nome}
              disabled={ocupado || Boolean(medExistente)}
              aria-describedby={
                medExistente ? `${idBase}-nome-ajuda` : undefined
              }
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Nome do medicamento"
              className={classeInput}
            />
            {medExistente && (
              <p
                id={`${idBase}-nome-ajuda`}
                className="mt-1.5 text-sm text-[var(--dim)]"
              >
                🔒 O nome não muda na edição: estoque, receitas e
                histórico referenciam a medicação pelo nome. Para outro
                nome, desative esta e cadastre uma nova.
              </p>
            )}
            {duplicado && (
              <p className="mt-1.5 text-sm font-medium text-[var(--alerta-text)]" role="alert">
                ⚠️ Já existe “{duplicado.medicamento}” no cadastro — salvar
                não grava de novo. Se for outra dose do mesmo medicamento,
                inclua a dose no nome para diferenciar.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${idBase}-dose`} className="text-sm font-semibold">
                Dose
              </label>
              <input
                id={`${idBase}-dose`}
                {...FIELDS.cadastrarMedicamento.dose}
                value={dose}
                disabled={ocupado}
                onChange={(e) => setDose(e.target.value)}
                placeholder="Ex.: 150 mg"
                className={classeInput}
              />
            </div>
            <div>
              <label htmlFor={`${idBase}-cp`} className="text-sm font-semibold">
                Cp por dose
              </label>
              <input
                id={`${idBase}-cp`}
                {...FIELDS.cadastrarMedicamento.cpPorDose}
                type="text"
                inputMode="decimal"
                value={cpPorDose}
                disabled={ocupado}
                onChange={(e) => setCpPorDose(e.target.value)}
                placeholder={medExistente ? "Em branco mantém o atual" : "Ex.: 1"}
                className={classeInput}
              />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Frequência</p>
            <div
              className="mt-1 grid grid-cols-2 gap-2"
              role="group"
              aria-label="Frequência: diária ou semanal"
            >
              {(
                [
                  ["diaria", "Diária"],
                  ["semanal", "Semanal"],
                ] as ["diaria" | "semanal", string][]
              ).map(([opcao, textoOpcao]) => (
                <button
                  key={opcao}
                  type="button"
                  aria-pressed={frequencia === opcao}
                  disabled={ocupado}
                  onClick={() => setFrequencia(opcao)}
                  className={`rounded-full py-2.5 font-bold disabled:opacity-50 ${
                    frequencia === opcao
                      ? "bg-[var(--accent)] text-[var(--on-accent)] ring-2 ring-[var(--accent-strong)]"
                      : "bg-[var(--bg)] text-[var(--dim)]"
                  }`}
                >
                  {textoOpcao}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {frequencia === "diaria" ? (
              <div>
                <label htmlFor={`${idBase}-intervalo`} className="text-sm font-semibold">
                  Intervalo (horas)
                </label>
                <input
                  id={`${idBase}-intervalo`}
                  type="text"
                  inputMode="decimal"
                  value={intervalo}
                  disabled={ocupado}
                  onChange={(e) => setIntervalo(e.target.value)}
                  placeholder="Ex.: 6"
                  className={classeInput}
                />
              </div>
            ) : (
              <div>
                <label htmlFor={`${idBase}-dia`} className="text-sm font-semibold">
                  Dia da semana
                </label>
                <select
                  id={`${idBase}-dia`}
                  aria-label="Dia da semana"
                  value={diaSemana}
                  disabled={ocupado}
                  onChange={(e) => setDiaSemana(e.target.value)}
                  className={classeInput}
                >
                  <option value="">Escolher…</option>
                  {[
                    "segunda",
                    "terça",
                    "quarta",
                    "quinta",
                    "sexta",
                    "sábado",
                    "domingo",
                  ].map((dia) => (
                    <option key={dia} value={dia}>
                      {dia}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor={`${idBase}-inicio`} className="text-sm font-semibold">
                Horário de início
              </label>
              <input
                id={`${idBase}-inicio`}
                aria-label="Horário de início"
                type="time"
                value={inicio}
                disabled={ocupado}
                onChange={(e) => setInicio(e.target.value)}
                className={classeInput}
              />
            </div>
          </div>
          <div
            className="rounded-xl bg-[var(--bg)] px-3 py-3"
            aria-live="polite"
          >
            {horariosCalculados ? (
              <>
                <p className="text-sm font-semibold">
                  Horários calculados: {horariosCalculados.join(" · ")}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {frequencia === "semanal"
                    ? `1 dose por semana${consumoCpDia !== null ? ` · consumo médio de ${formatarNumero(consumoCpDia)} cp/dia` : ""}. Confira antes de salvar.`
                    : `${doses} ${doses === 1 ? "dose" : "doses"} por dia${consumoCpDia !== null ? ` · consumo de ${formatarNumero(consumoCpDia)} cp/dia` : ""}. Confira antes de salvar.`}
                </p>
              </>
            ) : (
              <p className="text-sm text-[var(--dim)]">
                {frequencia === "semanal"
                  ? "Escolha o dia da semana e o horário de início para ver o horário calculado."
                  : "Informe o intervalo e o horário de início para ver os horários calculados dentro do dia."}
              </p>
            )}
          </div>
          {medExistente && iniciais && (
            <div className="space-y-1.5 text-sm" aria-live="polite">
              <p className="text-[var(--dim)]">
                Horários atuais: {iniciais.horariosAtuais || "—"}. Salvar
                grava na mesma linha, sem tocar observação nem processo
                SUS.
              </p>
              {iniciais.intervaloIrregular && (
                <p className="font-medium text-[var(--alerta-text)]" role="alert">
                  ⚠️ Os horários atuais não têm intervalo regular: informe o
                  intervalo e o horário de início e confira os horários
                  recalculados antes de salvar.
                </p>
              )}
              {!cpPorDose.trim() && (
                <p className="text-[var(--dim)]">
                  Cp por dose em branco mantém o cp, o consumo e o total que
                  já estão no cadastro.
                </p>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {escolhaSimNao("Controlado?", controlado, setControlado)}
            {escolhaSimNao("Medicamento do SUS?", sus, setSus)}
          </div>
          <div className="flex items-start justify-between gap-4 rounded-xl bg-[var(--bg)] px-3 py-3">
            <div>
              <p className="text-sm font-semibold">Fica com quem toma</p>
              <p className="mt-0.5 text-sm text-[var(--dim)]">
                {fica
                  ? `Ligado: fica com ${CONFIG_PUBLICA.nomeQuemToma} e não entra na tela Separar medicamentos.`
                  : "Desligado: entra na separação das caixinhas, na tela Separar medicamentos."}
              </p>
            </div>
            <Interruptor
              ligado={fica}
              rotulo="Fica com quem toma"
              disabled={ocupado}
              onClick={() => setFica((v) => !v)}
            />
          </div>
          {medExistente && (
            <div className="flex items-start justify-between gap-4 rounded-xl bg-[var(--bg)] px-3 py-3">
              <div>
                <p className="text-sm font-semibold">
                  Medicamento ativo
                </p>
                <p className="mt-0.5 text-sm text-[var(--dim)]">
                  {ativo
                    ? "Ligado: ativo, entra na Hoje, nos lembretes e nos avisos. Desligar desativa ao salvar."
                    : "Desligado: ao salvar fica inativo — sai da Hoje, dos lembretes e dos avisos; histórico e estoque ficam, e dá para reativar depois."}
                </p>
              </div>
              <Interruptor
                ligado={ativo}
                rotulo={`Medicamento ativo: ${medExistente.medicamento}`}
                disabled={ocupado}
                onClick={() => setAtivo((v) => !v)}
              />
            </div>
          )}
          {erro && (
            <p className="text-sm font-medium text-[var(--alerta-text)]" role="alert">
              {erro}
            </p>
          )}
          {sucesso && (
            <p className="text-sm font-medium text-[var(--ok-text)]" aria-live="polite">
              {sucesso}
            </p>
          )}
          <button
            type="submit"
            disabled={ocupado || Boolean(duplicado)}
            className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            {ocupado
              ? "Salvando na planilha…"
              : medExistente
                ? "Salvar alterações"
                : "Salvar medicação"}
          </button>
        </form>
      )}
    </section>
  );
}

// Um medicamento da listagem, com Editar (ativo e inativo) e, no
// inativo, Reativar e Excluir definitivo. Desativar é o interruptor
// "Medicamento ativo" dentro do Editar (2.0.0, ligado = ativo) — não
// há botão Desativar fora da edição. Excluir pede confirmação inline
// mostrando o nome, só aparece em inativo e apaga a linha do
// cadastro. Só conta como feito com a operação concluída — o
// servidor só conclui com a releitura confirmando.
function MedicamentoItem({
  med,
  dados,
  operacoes,
  acompanharOperacao,
  onMensagem,
  avisoReceita,
}: {
  med: Medicacao;
  dados: Snapshot;
  operacoes: Dados["operacoes"];
  acompanharOperacao: () => void;
  onMensagem: (mensagem: string) => void;
  // Rótulo do aviso de receita (avisosDeReceita), quando o medicamento
  // está nos avisos de receita por vencer ou sem receita vigente:
  // o bloco inteiro fica com fundo vermelho fraco e o rótulo visível.
  avisoReceita?: string;
}) {
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [confirmacao, setConfirmacao] = useState<"excluir" | null>(null);
  const [erro, setErro] = useState("");
  const [operacaoId, setOperacaoId] = useState<number | null>(null);
  const [acao, setAcao] = useState<"reativar" | "excluir" | null>(null);

  const derivado = derivarHorarios(med);
  const ativo = med.status.trim().toLowerCase() === "ativo";
  const salvando =
    operacaoId !== null &&
    operacoes.some((op) => op.id === operacaoId && op.status === "pendente");

  useEffect(() => {
    if (operacaoId === null) return;
    const op = operacoes.find((o) => o.id === operacaoId);
    if (!op || op.status === "pendente") return;
    if (op.status === "concluida") {
      setErro("");
      onMensagem(
        acao === "reativar"
            ? `✅ ${med.medicamento} reativado e conferido na releitura da planilha.`
            : `✅ ${med.medicamento} excluído definitivamente e conferido na releitura da planilha.`,
      );
    } else {
      setErro(
        op.erro ??
          "Não consegui confirmar na planilha. Confira a planilha antes de tentar de novo.",
      );
    }
    setOperacaoId(null);
    setAcao(null);
    setConfirmacao(null);
  }, [operacoes, operacaoId, acao, med.medicamento, onMensagem]);

  const executar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: async (tipo: "reativar" | "excluir") => {
      const id = numeroPt(med.id);
      if (id === null) {
        throw new Error(
          "Este cadastro ainda não foi lido por completo da planilha — toque em Atualizar e tente de novo. Nada foi gravado.",
        );
      }
      return tipo === "excluir"
        ? await api.excluirMedicamento({ id })
        : await api.definirStatusMedicamento({ id, status: "ativo" });
    },
    onSuccess: (r, tipo) => {
      setOperacaoId(r.operacaoId);
      setAcao(tipo);
      setErro("");
      onMensagem(
        tipo === "reativar"
            ? `Reativando ${med.medicamento} na planilha e relendo para confirmar… pode levar um minuto.`
            : `Excluindo ${med.medicamento} do cadastro na planilha e relendo para confirmar… pode levar um minuto.`,
      );
      acompanharOperacao();
    },
    onError: (e) => {
      setConfirmacao(null);
      setErro(
        e instanceof Error ? e.message : "Não consegui concluir. Tente de novo.",
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });
  const ocupado = salvando || executar.isPending;

  const campo = (rotulo: string, valor: string) => (
    <div>
      <dt className="text-xs font-bold tracking-wide text-[var(--dim)] uppercase">
        {rotulo}
      </dt>
      <dd className="mt-0.5 font-semibold break-words">{valor || "—"}</dd>
    </div>
  );
  const classeBotao =
    "rounded-full bg-[var(--bg)] px-4 py-2.5 font-bold disabled:opacity-50";

  return (
    <article
      aria-label={
        avisoReceita
          ? `${med.medicamento}, ${avisoReceita.replace("⚠️ ", "").toLowerCase()}`
          : med.medicamento
      }
      className={`rounded-[var(--radius)] p-5 ${
        avisoReceita
          ? "bg-[var(--alerta-bg)] ring-1 ring-[var(--alerta-border)]"
          : "bg-[var(--surface)]"
      } ${ativo ? "" : "opacity-90"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-extrabold">{med.medicamento}</h3>
        <Selo variante={ativo ? "ativo" : "inativo"}>
          {ativo ? "Ativo" : primeiraMaiuscula(med.status) || "Inativo"}
        </Selo>
        <SeloControlado med={med} />
        <SeloTagSus med={med} />
        <SeloFrequencia med={med} />
        <SeloFicaComQuemToma med={med} />
      </div>
      {avisoReceita && (
        <p className="mt-2 text-sm font-bold text-[var(--alerta-text)]">
          {avisoReceita}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {campo("Dose", med.dose.trim())}
        {campo("Cp por dose", med.cpPorDose.trim())}
        {campo("Intervalo", derivado.intervalo)}
        {campo("Horário de início", derivado.inicio)}
        <div className="col-span-2">
          <dt className="text-xs font-bold tracking-wide text-[var(--dim)] uppercase">
            Horários
          </dt>
          <dd className="mt-0.5 font-semibold break-words">
            {derivado.horarios}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Editar ${med.medicamento}`}
          aria-expanded={editando}
          disabled={ocupado}
          onClick={() => {
            setEditando((v) => !v);
            setConfirmacao(null);
            setErro("");
          }}
          className={classeBotao}
        >
          ✏️ Editar
        </button>
        {!ativo && (
          <>
            <button
              type="button"
              aria-label={`Reativar ${med.medicamento}`}
              disabled={ocupado}
              onClick={() => executar.mutate("reativar")}
              className={classeBotao}
            >
              {ocupado && acao === "reativar" ? "Reativando…" : "Reativar"}
            </button>
            <button
              type="button"
              aria-label={`Excluir ${med.medicamento} definitivamente`}
              disabled={ocupado}
              onClick={() => {
                setConfirmacao("excluir");
                setEditando(false);
                setErro("");
              }}
              className="rounded-full bg-[var(--alerta-bg)] px-4 py-2.5 font-bold text-[var(--alerta-text)] disabled:opacity-50"
            >
              Excluir
            </button>
          </>
        )}
      </div>

      {confirmacao === "excluir" && (
        <div className="mt-3 rounded-xl bg-[var(--alerta-bg)] p-4" role="alert">
          <p className="text-sm">
            Excluir definitivamente <strong>{med.medicamento}</strong>?
            Apaga a linha do cadastro na planilha e não dá para desfazer
            pela tela. Histórico e estoque não são apagados.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              aria-label={`Confirmar excluir ${med.medicamento} definitivamente`}
              disabled={ocupado}
              onClick={() => executar.mutate("excluir")}
              className="rounded-full bg-[#a33b3b] px-4 py-2.5 font-bold text-white disabled:opacity-50"
            >
              {ocupado
                ? "Excluindo…"
                : `Excluir ${med.medicamento} definitivamente`}
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setConfirmacao(null)}
              className="rounded-full bg-[var(--surface)] px-4 py-2.5 font-bold text-[var(--dim)] disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {erro && (
        <p className="mt-3 text-sm font-medium text-[var(--alerta-text)]" role="alert">
          {erro}
        </p>
      )}

      {editando && (
        <div className="mt-4">
          <FormularioMedicacao
            dados={dados}
            operacoes={operacoes}
            acompanharOperacao={acompanharOperacao}
            medExistente={med}
            aoCancelar={() => setEditando(false)}
            aoConcluir={(mensagem) => {
              setEditando(false);
              onMensagem(mensagem);
            }}
          />
        </div>
      )}
    </article>
  );
}

function MedicamentosCadastrados({
  dados,
  operacoes,
  acompanharOperacao,
}: {
  dados: Snapshot;
  operacoes: Dados["operacoes"];
  acompanharOperacao: () => void;
}) {
  const meds = dados.medicacoes;
  const ativos = meds.filter(
    (m) => m.status.trim().toLowerCase() === "ativo",
  );
  const inativos = meds.filter(
    (m) => m.status.trim().toLowerCase() !== "ativo",
  );
  const [inativosExpandidos, setInativosExpandidos] = useState(false);
  const [mensagem, setMensagem] = useState("");
  // Destaque de receita: mesma regra dos Avisos da tela Hoje — quem
  // está em receita por vencer ou sem receita vigente fica com o
  // bloco em vermelho fraco aqui e no Separar.
  const destaqueReceita = avisosDeReceita(dados, agoraSP().data).destaque;
  return (
    <div className="space-y-4">
      <section
        aria-label="Medicações"
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold">💊 Medicações</h2>
          <BotaoInfo titulo="Medicações">
            <p>
              Esta listagem mostra o cadastro como está na planilha: dose,
              cp por dose, intervalo, horário de início e horários. No
              cadastro novo e na edição, os{" "}
              <strong>horários são calculados</strong> do intervalo +
              horário de início dentro do dia (por exemplo, a cada 6 horas
              começando às 08:00 = 08:00, 14:00 e 20:00) e aparecem para
              conferência antes de salvar. Cadastro antigo sem
              intervalo/início gravados deriva os dois dos horários; sem
              diferença regular, o intervalo aparece como “irregular”, e
              medicamento semanal mostra o dia da semana.
            </p>
            <p>
              Na edição, o <strong>nome fica desativado</strong>: estoque,
              receitas e histórico referenciam a medicação pelo nome.
              Para outro nome, desative esta e cadastre uma nova.
            </p>
            <p>
              As tags <strong>Controlado</strong> e <strong>SUS</strong>{" "}
              vêm do cadastro; cada tag tem uma cor própria, sem repetir,
              e a mesma cor em todas as telas. Quando o
              medicamento está nos avisos de{" "}
              <strong>receita por vencer</strong> ou{" "}
              <strong>sem receita vigente</strong> (os mesmos Avisos da
              tela Hoje), o bloco inteiro fica com fundo{" "}
              <strong>vermelho fraco</strong> e o aviso escrito embaixo
              do nome — aqui e na tela Separar medicamentos.
            </p>
            <p>
              <strong>Desativar</strong> é o interruptor “Medicamento
              ativo” dentro do <strong>Editar</strong> (ligado = ativo):
              desligar e salvar marca o medicamento como inativo — sai da
              Hoje, dos lembretes e dos avisos, com histórico e estoque
              preservados. Inativos ficam recolhidos no fim da listagem,
              com <strong>Reativar</strong> e <strong>Excluir</strong>{" "}
              definitivo — excluir só aparece em medicamento já inativo,
              pede confirmação mostrando o nome e apaga a linha do
              cadastro.
            </p>
            <p>
              O interruptor <strong>Fica com quem toma</strong> (no
              cadastro e na edição) marca o medicamento que fica com{" "}
              {CONFIG_PUBLICA.nomeQuemToma}: ele ganha a tag na listagem
              — que só você vê — e não entra na tela{" "}
              <strong>Separar medicamentos</strong>.
            </p>
          </BotaoInfo>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          {meds.length === 0
            ? "Nenhum medicamento no cadastro lido da planilha."
            : `${ativos.length} ativo${ativos.length === 1 ? "" : "s"} · ${inativos.length} inativo${inativos.length === 1 ? "" : "s"}`}
        </p>
        {mensagem && (
          <p
            className="mt-2 text-sm font-medium text-[var(--ok-text)]"
            aria-live="polite"
          >
            {mensagem}
          </p>
        )}
      </section>

      <FormularioMedicacao
        dados={dados}
        operacoes={operacoes}
        acompanharOperacao={acompanharOperacao}
      />

      {ativos.map((med, i) => (
        <MedicamentoItem
          key={med.id.trim() ? `id-${med.id.trim()}` : `${med.medicamento}-${i}`}
          med={med}
          dados={dados}
          operacoes={operacoes}
          acompanharOperacao={acompanharOperacao}
          onMensagem={setMensagem}
          avisoReceita={destaqueReceita.get(
            med.medicamento.trim().toLowerCase(),
          )}
        />
      ))}

      {inativos.length > 0 && (
        <section aria-label="Medicamentos inativos" className="space-y-4">
          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
            <button
              type="button"
              aria-expanded={inativosExpandidos}
              onClick={() => setInativosExpandidos((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span className="text-lg font-bold">
                Inativos ({inativos.length})
              </span>
              <span
                aria-hidden="true"
                className="text-xl font-bold text-[var(--accent-strong)]"
              >
                {inativosExpandidos ? "▾" : "▸"}
              </span>
            </button>
            {inativosExpandidos && (
              <p className="mt-1 text-sm text-[var(--dim)]">
                Desativados: fora da Hoje, dos lembretes e dos avisos, com
                histórico e estoque preservados. Reativar volta para a
                listagem; Excluir definitivo apaga a linha do cadastro.
              </p>
            )}
          </div>
          {inativosExpandidos &&
            inativos.map((med, i) => (
              <MedicamentoItem
                key={med.id.trim() ? `id-${med.id.trim()}` : `${med.medicamento}-${i}`}
                med={med}
                dados={dados}
                operacoes={operacoes}
                acompanharOperacao={acompanharOperacao}
                onMensagem={setMensagem}
                avisoReceita={destaqueReceita.get(
                  med.medicamento.trim().toLowerCase(),
                )}
              />
            ))}
        </section>
      )}
    </div>
  );
}

// ---- Separar medicamentos (2.0.0, só quem cuida; vários dias na 2.2.0;
// marcações na planilha na 2.3.0; botão Salvar na 2.3.1) ----
// Quem cuida separa os medicamentos nas caixinhas de cada horário,
// pegando um medicamento por vez e distribuindo nos horários dele —
// por isso a lista é por medicamento, ordenada por mais horários
// primeiro e, no empate, pelo horário mais cedo primeiro. Vários
// dias podem ser selecionados de uma vez, sem limite (hoje já vem
// selecionado; "Mostrar mais dias" estende a janela): pega-se o
// medicamento uma vez e já se distribui nas caixinhas de todos os
// dias escolhidos. Diários entram em todos os dias selecionados;
// semanais só entram quando o dia da semana deles está selecionado,
// com a tag "Semanal" e o bloco destacado em azul-céu (a cor da tag).
// Medicamento que fica com quem toma (interruptor no cadastro,
// coluna R) NÃO entra nesta tela. À direita de cada bloco, um
// checkbox por dia selecionado em que o medicamento entra — no
// semanal, só o checkbox do dia dele. Marcar todos os dias risca o
// medicamento, sem sumir da lista; o progresso conta as marcações
// possíveis (medicamento × dia). As marcações moram na aba Separações
// da planilha (2.3.0) — marcar cria o registro do dia+medicamento,
// desmarcar apaga, e cada gravação apaga os registros fora do prazo
// da retenção configurada (2.4.0; padrão: manter 7 dias). Desde a
// 2.3.1, marcar/desmarcar é edição
// local: nada vai para a planilha até o botão Salvar (fixo no rodapé
// da tela) gravar tudo de uma vez, e "Salvo" só aparece depois que a
// releitura confirma. Com alterações não salvas, a tela avisa e sair
// (trocar de aba/menu ou fechar) pede confirmação: Salvar, Descartar
// ou Continuar aqui. É desta aba que a tela Hoje dos dois
// lados lê até que dia há remédio separado e o aviso de amanhã.

interface DiaSeparar {
  deslocamento: number;
  data: Date;
  iso: string;
}

interface ItemSeparar {
  med: Medicacao;
  chave: string;
  horarios: string[];
  primeiroMinutos: number;
  semanal: boolean;
  // Dia da semana do semanal (0 = domingo); null no diário.
  diaSemana: number | null;
  // Dias selecionados em que o medicamento entra: todos no diário,
  // só o dia dele no semanal. É um checkbox para cada um destes.
  dias: DiaSeparar[];
}

// Controle que a tela Separar expõe para o App (2.3.1): sair da tela
// com alterações não salvas pede confirmação (Salvar / Descartar /
// Continuar aqui) em vez de perder as marcações em silêncio.
interface SepararControle {
  temAlteracoesNaoSalvas: () => boolean;
  salvar: () => Promise<boolean>;
  descartar: () => void;
}

function SepararMedicamentos({
  dados,
  operacoes,
  acompanharOperacao,
  controleRef,
}: {
  dados: Snapshot;
  operacoes: Dados["operacoes"];
  acompanharOperacao: () => void;
  controleRef: RefObject<SepararControle | null>;
}) {
  const agora = agoraSP();
  const retencaoSeparacoes = retencaoDaConfig(dados).separacoes;
  // Janela de dias mostrada; "Mostrar mais dias" estende sem limite.
  const [quantidadeDias, setQuantidadeDias] = useState(7);
  const dias = useMemo<DiaSeparar[]>(
    () =>
      Array.from({ length: quantidadeDias }, (_, i) => {
        const data = somarDias(agora.data, i);
        return { deslocamento: i, data, iso: paraISO(data) };
      }),
    // A base é o dia de hoje na abertura da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quantidadeDias],
  );
  // Vários dias de uma vez, sem limite; hoje já vem selecionado.
  const [selecionados, setSelecionados] = useState<number[]>([0]);
  const alternarDia = (deslocamento: number) =>
    setSelecionados((atual) =>
      atual.includes(deslocamento)
        ? atual.filter((d) => d !== deslocamento)
        : [...atual, deslocamento].sort((a, b) => a - b),
    );
  const diasSelecionados = useMemo(
    () => dias.filter((d) => selecionados.includes(d.deslocamento)),
    [dias, selecionados],
  );

  const itens = useMemo<ItemSeparar[]>(() => {
    const lista: ItemSeparar[] = [];
    if (diasSelecionados.length === 0) return lista;
    for (const med of dados.medicacoes) {
      if (med.status.trim().toLowerCase() !== "ativo") continue;
      // Fica com quem toma: fora da separação das caixinhas.
      if (ficaComQuemToma(med)) continue;
      const semanal = med.frequencia.trim().toLowerCase().startsWith("sem");
      let diaSemana: number | null = null;
      let diasDoItem = diasSelecionados;
      if (semanal) {
        const texto = med.horarios.toLowerCase();
        const dia = DIAS_SEMANA.findIndex(
          (d) => texto.includes(d) || texto.includes(d.replace("ç", "c")),
        );
        // Semanal só entra quando o dia da semana dele está
        // selecionado — e só com o checkbox desse dia.
        diasDoItem = diasSelecionados.filter(
          (d) => d.data.getDay() === dia,
        );
        if (dia < 0 || diasDoItem.length === 0) continue;
        diaSemana = dia;
      } else if (!med.frequencia.trim().toLowerCase().startsWith("di")) {
        continue;
      }
      const encontrados = [...med.horarios.matchAll(/(\d{1,2}):(\d{2})/g)].map(
        (m) => ({
          rotulo: `${(m[1] ?? "0").padStart(2, "0")}:${m[2] ?? "00"}`,
          minutos: Number(m[1]) * 60 + Number(m[2]),
        }),
      );
      const unicos = [
        ...new Map(encontrados.map((h) => [h.minutos, h])).values(),
      ].sort((a, b) => a.minutos - b.minutos);
      if (unicos.length === 0) continue;
      lista.push({
        med,
        chave: med.id.trim() ? `id-${med.id.trim()}` : med.medicamento,
        horarios: unicos.map((h) => h.rotulo),
        primeiroMinutos: unicos[0]?.minutos ?? 0,
        semanal,
        diaSemana,
        dias: diasDoItem,
      });
    }
    // Mais horários primeiro; no empate, horário mais cedo primeiro
    // (e, persistindo o empate, nome).
    return lista.sort(
      (a, b) =>
        b.horarios.length - a.horarios.length ||
        a.primeiroMinutos - b.primeiroMinutos ||
        a.med.medicamento.localeCompare(b.med.medicamento, "pt-BR"),
    );
  }, [dados, diasSelecionados]);

  // Marcações como estão na planilha (aba Separações do retrato).
  const separadosPlanilha = useMemo(() => {
    const conjunto = new Set<string>();
    for (const linha of dados.separacoes ?? []) {
      if (linha.separado.trim().toLowerCase() !== "sim") continue;
      const data = parseDataBR(linha.data);
      if (!data) continue;
      conjunto.add(
        `${paraISO(data)}|${linha.medicamento.trim().toLowerCase()}`,
      );
    }
    return conjunto;
  }, [dados]);
  // Edição local (2.3.1): marcar/desmarcar mexe só nesta tela. Nada
  // vai para a planilha até o botão Salvar (fixo no rodapé da tela)
  // gravar tudo de uma vez na aba Separações; "Salvo" só aparece
  // depois que a releitura confirma a gravação. Sair da tela com
  // alterações não salvas pede confirmação (ver SepararControle).
  const [edicoes, setEdicoes] = useState<
    Record<string, { data: string; medicamento: string; separado: boolean }>
  >({});
  const [salvandoLocal, setSalvandoLocal] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [erroGravacao, setErroGravacao] = useState<string | null>(null);
  // Retorno do Salvar (2.7.1): a gravação é mediada pelo agente e a
  // confirmação (releitura da planilha) pode demorar minutos. Demora
  // NÃO é falha: passados ~45s a tela diz "ainda confirmando — não
  // precisa salvar de novo" e continua esperando a operação; só um
  // erro da operação vira mensagem de erro. Se a confirmação passar
  // de 10 minutos, o resultado é incerto (pode já ter gravado): a
  // tela diz isso, orienta conferir em Atualizar e libera salvar de
  // novo, que é idempotente (mesmo par dia+medicamento, sem duplicar
  // nem apagar marcação). Nunca afirmar "não foi salvo" sem o erro.
  const [demorando, setDemorando] = useState(false);
  const [avisoIncerto, setAvisoIncerto] = useState<string | null>(null);
  const [esperaEncerrada, setEsperaEncerrada] = useState(false);
  // Operação de gravação aguardando a releitura confirmar.
  const [operacaoSalvandoId, setOperacaoSalvandoId] = useState<number | null>(
    null,
  );
  const enviadasRef = useRef<
    { data: string; medicamento: string; separado: boolean }[]
  >([]);
  const resolverSalvarRef = useRef<((ok: boolean) => void) | null>(null);
  const promessaSalvarRef = useRef<Promise<boolean> | null>(null);
  const timersSalvarRef = useRef<number[]>([]);
  const operacaoAdotadaRef = useRef<number | null>(null);

  // O que difere da planilha é o que falta salvar (marcar e desmarcar
  // de volta ao estado da planilha não conta como alteração).
  const pendentes = useMemo(
    () =>
      Object.entries(edicoes)
        .filter(([chave, e]) => e.separado !== separadosPlanilha.has(chave))
        .map(([, e]) => e),
    [edicoes, separadosPlanilha],
  );
  const temNaoSalvas = pendentes.length > 0;

  // Operação de separação ainda pendente no servidor — inclusive uma
  // começada antes de fechar a tela. O estado "salvando" deriva dela
  // (como nas Configurações), então reabrir a tela no meio da
  // gravação mostra "confirmando" em vez de parecer que nada foi
  // enviado, e o Salvar não cria uma segunda gravação igual.
  const operacaoPendente = operacoes.find(
    (op) => op.tipo === "separacao-medicamento" && op.status === "pendente",
  );
  const salvando =
    (salvandoLocal || Boolean(operacaoPendente)) && !esperaEncerrada;

  const limparTimersSalvar = () => {
    for (const timer of timersSalvarRef.current) {
      window.clearTimeout(timer);
    }
    timersSalvarRef.current = [];
  };

  // Arma os avisos de demora a partir do clique (ou da idade da
  // operação adotada ao reabrir): 45s vira "ainda confirmando"; 10
  // minutos sem confirmação vira resultado incerto — destrava a tela
  // sem afirmar falha, mantendo a operação acompanhada para, se ela
  // concluir depois, a tela mostrar "Salvo" sozinha.
  const armarAvisosDemora = (idadeMs = 0) => {
    limparTimersSalvar();
    if (idadeMs >= 45 * 1000) setDemorando(true);
    else {
      timersSalvarRef.current.push(
        window.setTimeout(() => setDemorando(true), 45 * 1000 - idadeMs),
      );
    }
    const encerrarEspera = () => {
      setEsperaEncerrada(true);
      setSalvandoLocal(false);
      setAvisoIncerto(
        "A confirmação está demorando mais que o normal. A gravação pode já ter acontecido na planilha — toque em Atualizar para conferir. Se as marcações não aparecerem, toque em Salvar de novo: salvar de novo não duplica nada.",
      );
      promessaSalvarRef.current = null;
      resolverSalvarRef.current?.(false);
      resolverSalvarRef.current = null;
    };
    if (idadeMs >= 10 * 60 * 1000) encerrarEspera();
    else {
      timersSalvarRef.current.push(
        window.setTimeout(encerrarEspera, 10 * 60 * 1000 - idadeMs),
      );
    }
  };

  const encerrarSalvar = (ok: boolean, erro?: string) => {
    limparTimersSalvar();
    setSalvandoLocal(false);
    setDemorando(false);
    setEsperaEncerrada(false);
    if (ok) setAvisoIncerto(null);
    setOperacaoSalvandoId(null);
    promessaSalvarRef.current = null;
    if (erro) setErroGravacao(erro);
    resolverSalvarRef.current?.(ok);
    resolverSalvarRef.current = null;
  };

  const gravar = useMutation({
    meta: { skipAutoInvalidate: true },
    mutationFn: (
      alteracoes: { data: string; medicamento: string; separado: boolean }[],
    ) => api.registrarSeparacoes({ alteracoes }),
    onSuccess: (resultado) => {
      // Gravando na planilha pelo agente: só conclui quando a
      // releitura confirmar (operação concluída, efeito abaixo).
      // Sem prazo de "falha" no cliente: demora vira aviso de
      // "ainda confirmando" (armarAvisosDemora, no clique).
      setOperacaoSalvandoId(resultado.operacaoId);
      acompanharOperacao();
    },
    onError: (erro) => {
      encerrarSalvar(
        false,
        erro instanceof Error
          ? erro.message
          : "Não consegui gravar as marcações na planilha.",
      );
    },
  });

  // A releitura confirma (ou não) a gravação: operação concluída =
  // marcações na planilha, mostra "Salvo"; operação com erro mantém
  // as edições locais para tentar de novo.
  useEffect(() => {
    if (operacaoSalvandoId === null) return;
    const op = operacoes.find((o) => o.id === operacaoSalvandoId);
    if (!op || op.status === "pendente") return;
    if (op.status === "concluida") {
      const enviadas = enviadasRef.current;
      setEdicoes((atual) => {
        const resto = { ...atual };
        for (const alt of enviadas) {
          const chave = `${alt.data}|${alt.medicamento.trim().toLowerCase()}`;
          if (resto[chave]?.separado === alt.separado) delete resto[chave];
        }
        return resto;
      });
      setSalvo(true);
      setErroGravacao(null);
      encerrarSalvar(true);
    } else {
      encerrarSalvar(
        false,
        op.erro ??
          "Não consegui gravar as marcações na planilha. Confira e toque em Salvar para tentar de novo.",
      );
    }
    // encerrarSalvar é estável o bastante para este efeito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operacoes, operacaoSalvandoId]);

  // Reabrir a tela com uma gravação ainda pendente: adota a operação
  // (acompanha até concluir/errar e resolve a promessa de quem
  // espera), em vez de mostrar as marcações como não salvas e deixar
  // salvar de novo por cima. Os avisos de demora contam da criação
  // da operação, não da reabertura.
  useEffect(() => {
    if (!operacaoPendente || operacaoSalvandoId !== null) return;
    if (esperaEncerrada) return;
    setOperacaoSalvandoId(operacaoPendente.id);
    if (operacaoAdotadaRef.current !== operacaoPendente.id) {
      operacaoAdotadaRef.current = operacaoPendente.id;
      acompanharOperacao();
      const idadeMs =
        Date.now() - new Date(operacaoPendente.createdAt).getTime();
      armarAvisosDemora(Math.max(0, idadeMs));
    }
    if (!promessaSalvarRef.current) {
      promessaSalvarRef.current = new Promise<boolean>((resolve) => {
        resolverSalvarRef.current = resolve;
      });
    }
    // acompanharOperacao/armarAvisosDemora são estáveis o bastante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operacaoPendente, operacaoSalvandoId, esperaEncerrada]);

  const salvar = (): Promise<boolean> => {
    if (promessaSalvarRef.current) return promessaSalvarRef.current;
    // Já há gravação pendente: espera a que está andando em vez de
    // criar outra igual (o clique repetido era parte do defeito).
    if (operacaoPendente && !esperaEncerrada) {
      setOperacaoSalvandoId(operacaoPendente.id);
      const promessa = new Promise<boolean>((resolve) => {
        resolverSalvarRef.current = resolve;
      });
      promessaSalvarRef.current = promessa;
      return promessa;
    }
    if (pendentes.length === 0) return Promise.resolve(true);
    setSalvandoLocal(true);
    setSalvo(false);
    setErroGravacao(null);
    setAvisoIncerto(null);
    setDemorando(false);
    setEsperaEncerrada(false);
    enviadasRef.current = pendentes;
    const promessa = new Promise<boolean>((resolve) => {
      resolverSalvarRef.current = resolve;
    });
    promessaSalvarRef.current = promessa;
    armarAvisosDemora();
    gravar.mutate(pendentes);
    return promessa;
  };

  const descartar = () => {
    setEdicoes({});
    setSalvo(false);
    setErroGravacao(null);
    setAvisoIncerto(null);
  };

  // Expõe o controle para o App confirmar a saída da tela.
  useEffect(() => {
    controleRef.current = {
      temAlteracoesNaoSalvas: () => temNaoSalvas,
      salvar,
      descartar,
    };
    return () => {
      controleRef.current = null;
    };
  });

  // Fechar/recarregar a página com alterações não salvas: o navegador
  // pede confirmação (quando o aparelho permite esse aviso).
  useEffect(() => {
    if (!temNaoSalvas) return;
    const aoSair = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", aoSair);
    return () => window.removeEventListener("beforeunload", aoSair);
  }, [temNaoSalvas]);

  const estaSeparado = (dataISO: string, medicamento: string) => {
    const chave = `${dataISO}|${medicamento.trim().toLowerCase()}`;
    return edicoes[chave]?.separado ?? separadosPlanilha.has(chave);
  };
  const alternarSeparado = (dataISO: string, medicamento: string) => {
    if (salvando) return;
    const chave = `${dataISO}|${medicamento.trim().toLowerCase()}`;
    const novoValor = !estaSeparado(dataISO, medicamento);
    setEdicoes((atual) => ({
      ...atual,
      [chave]: { data: dataISO, medicamento, separado: novoValor },
    }));
    setSalvo(false);
    setErroGravacao(null);
  };
  // Progresso pelas marcações possíveis: medicamento × dia em que ele
  // entra (diário conta em cada dia selecionado; semanal, só no dele).
  const totalPossivel = itens.reduce((soma, i) => soma + i.dias.length, 0);
  const totalFeito = itens.reduce(
    (soma, i) =>
      soma + i.dias.filter((d) => estaSeparado(d.iso, i.med.medicamento)).length,
    0,
  );
  const semanais = itens.filter((i) => i.semanal);
  // Destaque de receita: mesma regra dos Avisos da tela Hoje.
  const destaqueReceita = avisosDeReceita(dados, agora.data).destaque;

  const rotuloDia = (desloc: number, data: Date) => {
    const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "short" })
      .format(data)
      .replace(".", "");
    const diaMes = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }).format(data);
    if (desloc === 0) return { cima: "Hoje", baixo: `${semana} ${diaMes}` };
    if (desloc === 1) return { cima: "Amanhã", baixo: `${semana} ${diaMes}` };
    return { cima: semana, baixo: diaMes };
  };
  // Rótulo curto do checkbox de cada dia, à direita do bloco.
  const rotuloCheckbox = (dia: DiaSeparar) => {
    const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "short" })
      .format(dia.data)
      .replace(".", "");
    const diaMes = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }).format(dia.data);
    if (dia.deslocamento === 0) return { cima: "Hoje", baixo: diaMes };
    if (dia.deslocamento === 1) return { cima: "Amanhã", baixo: diaMes };
    return { cima: semana, baixo: diaMes };
  };
  const nomeDiaLongo = (dia: DiaSeparar) =>
    `${dia.deslocamento === 0 ? "hoje" : dia.deslocamento === 1 ? "amanhã" : DIAS_SEMANA[dia.data.getDay()]}, ${new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" }).format(dia.data)}`;

  return (
    <div className="space-y-4">
      <section
        aria-label="Separar medicamentos"
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold">🧺 Separar medicamentos</h2>
          <BotaoInfo titulo="Separar medicamentos">
            <p>
              Selecione <strong>quantos dias quiser</strong> de uma vez
              (hoje já vem selecionado; “Mostrar mais dias” estende a
              janela sem limite e “Mostrar menos dias” volta para a
              semana atual). A lista é por medicamento —{" "}
              <strong>mais horários primeiro</strong>, e no empate o
              horário mais cedo primeiro — para pegar um medicamento uma
              vez só e já distribuir nas caixinhas de todos os dias
              escolhidos, guardando a cartela depois.
            </p>
            <p>
              À direita de cada medicamento aparece{" "}
              <strong>um checkbox por dia selecionado</strong>: marque o
              dia conforme for colocando nas caixinhas. Medicamento{" "}
              <strong>semanal</strong> só aparece quando o dia da semana
              dele está selecionado, com a tag Semanal, o{" "}
              <strong>bloco destacado em azul-céu</strong> e só o
              checkbox do dia dele. Medicamento marcado como{" "}
              <strong>“Fica com quem toma”</strong> no cadastro não entra
              nesta tela.
            </p>
            <p>
              Marcar todos os dias risca o medicamento, sem sumir da
              lista. Marcar e desmarcar é <strong>edição local</strong>:
              nada vai para a planilha até tocar em{" "}
              <strong>Salvar</strong> (botão fixo no rodapé da tela), que
              grava tudo de uma vez na aba Separações (desmarcar apaga o
              registro) e só mostra <strong>“Salvo”</strong> depois que
              a releitura confirma. Com alterações não salvas, a tela
              avisa — e sair sem salvar pede confirmação.{" "}
              {retencaoSeparacoes.ativa ? (
                <>
                  Só os{" "}
                  <strong>
                    últimos {retencaoSeparacoes.dias}{" "}
                    {retencaoSeparacoes.dias === 1 ? "dia" : "dias"}
                  </strong>{" "}
                  ficam guardados (retenção configurável nas
                  Configurações, na manutenção).
                </>
              ) : (
                <>
                  A retenção das separações está{" "}
                  <strong>desligada</strong> nas Configurações: os
                  registros ficam guardados sem prazo.
                </>
              )}{" "}
              O
              progresso conta as marcações possíveis (medicamento ×
              dia), e a tela <strong>Hoje dos dois lados</strong>{" "}
              mostra até que dia há remédio separado, com aviso quando
              amanhã ainda não está separado.
            </p>
            <p>
              As tags <strong>Controlado</strong> e <strong>SUS</strong>{" "}
              vêm do cadastro; cada tag tem uma cor própria, sem repetir,
              e a mesma cor em todas as telas. Quando o
              medicamento está nos avisos de{" "}
              <strong>receita por vencer</strong> ou{" "}
              <strong>sem receita vigente</strong> (os mesmos Avisos da
              tela Hoje), o bloco inteiro fica com fundo{" "}
              <strong>vermelho fraco</strong> e o aviso escrito embaixo
              do nome.
            </p>
          </BotaoInfo>
        </div>

        <p className="mt-2 text-sm text-[var(--dim)]">
          Toque nos dias para selecionar vários de uma vez — hoje já vem
          selecionado.
        </p>
        <div
          className="mt-3 grid grid-cols-7 gap-1.5"
          role="group"
          aria-label="Dias para separar"
        >
          {dias.map((dia) => {
            const rotulo = rotuloDia(dia.deslocamento, dia.data);
            const selecionado = selecionados.includes(dia.deslocamento);
            return (
              <button
                key={dia.iso}
                type="button"
                aria-pressed={selecionado}
                aria-label={`${selecionado ? "Remover" : "Selecionar"} ${nomeDiaLongo(dia)} para separar`}
                onClick={() => alternarDia(dia.deslocamento)}
                className={`flex min-h-14 flex-col items-center justify-center rounded-xl px-1 py-2 leading-tight ${
                  selecionado
                    ? "bg-[var(--accent)] text-[var(--on-accent)] ring-2 ring-[var(--accent-strong)]"
                    : "bg-[var(--bg)] text-[var(--dim)]"
                }`}
              >
                <span
                  className={`font-extrabold capitalize ${
                    rotulo.cima.length > 4 ? "text-[10px]" : "text-[13px]"
                  }`}
                >
                  {rotulo.cima}
                </span>
                <span className="text-[11px] font-semibold capitalize">
                  {rotulo.baixo}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setQuantidadeDias((n) => n + 7)}
            className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold text-[var(--accent-strong)]"
          >
            + Mostrar mais dias
          </button>
          {quantidadeDias > 7 && (
            <button
              type="button"
              onClick={() => {
                const novaQuantidade = Math.max(7, quantidadeDias - 7);
                setQuantidadeDias(novaQuantidade);
                setSelecionados((atual) =>
                  atual.filter((d) => d < novaQuantidade),
                );
              }}
              className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold text-[var(--dim)]"
            >
              − Mostrar menos dias
            </button>
          )}
          {!(selecionados.length === 1 && selecionados[0] === 0) && (
            <button
              type="button"
              onClick={() => setSelecionados([0])}
              className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold text-[var(--dim)]"
            >
              Voltar para só hoje
            </button>
          )}
        </div>

        <p className="mt-3 text-sm font-semibold" aria-live="polite">
          {diasSelecionados.length === 0
            ? "Nenhum dia selecionado — toque em um dia para separar."
            : itens.length === 0
              ? "Nenhum medicamento para separar nos dias selecionados."
              : `${diasSelecionados.length} dia${diasSelecionados.length === 1 ? "" : "s"} selecionado${diasSelecionados.length === 1 ? "" : "s"} · ${totalFeito} de ${totalPossivel} marcações separadas${
                  totalFeito === totalPossivel ? " — tudo separado ✅" : ""
                }`}
        </p>
        {salvando && (
          <p className="mt-2 text-sm font-semibold text-[var(--dim)]" aria-live="polite">
            {demorando
              ? "⏳ Ainda confirmando na planilha… pode levar um pouco. Não precisa salvar de novo — as marcações já foram enviadas."
              : "⏳ Salvando as marcações na planilha…"}
          </p>
        )}
        {!salvando && avisoIncerto && (
          <p className="mt-2 text-sm font-bold text-[var(--alerta-text)]" aria-live="polite">
            ⚠️ {avisoIncerto}
          </p>
        )}
        {!salvando && temNaoSalvas && !erroGravacao && !avisoIncerto && (
          <p className="mt-2 text-sm font-bold text-[var(--alerta-text)]" aria-live="polite">
            ⚠️ {pendentes.length} alteraç{pendentes.length === 1 ? "ão" : "ões"}{" "}
            não salva{pendentes.length === 1 ? "" : "s"} — toque em Salvar
            para gravar na planilha.
          </p>
        )}
        {!salvando && salvo && !temNaoSalvas && (
          <p className="mt-2 text-sm font-bold text-[var(--ok-text)]" aria-live="polite">
            ✅ Salvo na planilha.
          </p>
        )}
        {erroGravacao && (
          <p className="mt-2 text-sm font-bold text-[var(--alerta-text)]" aria-live="polite">
            ⚠️ {erroGravacao} As marcações continuam aqui na tela; toque em
            Salvar para tentar de novo.
          </p>
        )}
        {totalPossivel > 0 && (
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg)]"
            role="progressbar"
            aria-label="Progresso da separação dos dias selecionados"
            aria-valuemin={0}
            aria-valuemax={totalPossivel}
            aria-valuenow={totalFeito}
          >
            <div
              className="h-full rounded-full bg-[var(--accent-strong)] transition-all"
              style={{
                width: `${Math.round((totalFeito / totalPossivel) * 100)}%`,
              }}
            />
          </div>
        )}
      </section>

      {semanais.length > 0 && (
        <p
          className="rounded-[var(--radius)] bg-[#e0f2fe] p-4 text-sm font-bold text-[#075985] ring-1 ring-[#7dd3fc]"
          aria-live="polite"
        >
          📅{" "}
          {semanais.length === 1
            ? "Medicamento semanal nos dias selecionados: "
            : "Medicamentos semanais nos dias selecionados: "}
          {semanais
            .map(
              (i) =>
                `${i.med.medicamento} (${i.diaSemana !== null ? DIAS_SEMANA[i.diaSemana] : ""} ${i.dias.map((d) => rotuloCheckbox(d).baixo).join(", ")})`,
            )
            .join(" · ")}
        </p>
      )}

      {itens.map((item) => {
        const feitos = item.dias.filter((d) =>
          estaSeparado(d.iso, item.med.medicamento),
        ).length;
        const completo = feitos === item.dias.length && item.dias.length > 0;
        const cp = numeroPt(item.med.cpPorDose);
        const totalCpDia = cp !== null ? cp * item.horarios.length : null;
        const avisoReceita = destaqueReceita.get(
          item.med.medicamento.trim().toLowerCase(),
        );
        return (
          <article
            key={item.chave}
            aria-label={[
              item.med.medicamento,
              item.semanal && item.diaSemana !== null
                ? `semanal, só ${DIAS_SEMANA[item.diaSemana]}`
                : null,
              avisoReceita
                ? avisoReceita.replace("⚠️ ", "").toLowerCase()
                : null,
            ]
              .filter(Boolean)
              .join(", ")}
            className={`rounded-[var(--radius)] p-5 ${
              avisoReceita
                ? `bg-[var(--alerta-bg)] ${item.semanal ? "ring-2 ring-[#38bdf8]" : "ring-1 ring-[var(--alerta-border)]"}`
                : item.semanal
                  ? "bg-[#e0f2fe] ring-1 ring-[#7dd3fc]"
                  : "bg-[var(--surface)]"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    className={`text-base font-extrabold ${
                      completo ? "text-[var(--dim)] line-through" : ""
                    }`}
                  >
                    {nomeComDose(item.med.medicamento, item.med.dose)}
                  </h3>
                  {item.semanal && <SeloFrequencia med={item.med} />}
                  <SeloControlado med={item.med} />
                  <SeloTagSus med={item.med} />
                </div>
                {item.semanal && item.diaSemana !== null && (
                  <p className="mt-1.5 text-sm font-bold text-[#075985]">
                    📅 Semanal — só {DIAS_SEMANA[item.diaSemana]} (
                    {item.dias
                      .map((d) => rotuloCheckbox(d).baixo)
                      .join(", ")}
                    )
                  </p>
                )}
                {avisoReceita && (
                  <p className="mt-1.5 text-sm font-bold text-[var(--alerta-text)]">
                    {avisoReceita}
                  </p>
                )}
                <p
                  className={`mt-1 text-lg font-extrabold tracking-wide ${
                    completo
                      ? "text-[var(--dim)] line-through"
                      : "text-[var(--accent-strong)]"
                  }`}
                >
                  {item.horarios.join(" · ")}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {cp !== null && totalCpDia !== null
                    ? `${formatarNumero(cp)} cp por horário · ${formatarNumero(totalCpDia)} cp ${item.semanal ? "no dia dele" : "por dia"}${
                        item.dias.length > 1
                          ? ` · ${formatarNumero(totalCpDia * item.dias.length)} cp nos ${item.dias.length} dias`
                          : ""
                      }`
                    : descricaoDose(item.med) || "sem cp por dose no cadastro"}
                  {completo
                    ? " · separado ✅"
                    : feitos > 0
                      ? ` · ${feitos} de ${item.dias.length} dias separados`
                      : ""}
                </p>
              </div>
              <div
                className="flex shrink-0 flex-col gap-1.5"
                role="group"
                aria-label={`Dias para separar ${item.med.medicamento}`}
              >
                {item.dias.map((dia) => {
                  const marcado = estaSeparado(dia.iso, item.med.medicamento);
                  const rotulo = rotuloCheckbox(dia);
                  return (
                    <label
                      key={dia.iso}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 leading-tight ${
                        marcado
                          ? "bg-[var(--accent)] text-[var(--on-accent)]"
                          : item.semanal
                            ? "bg-[#bae6fd] text-[#075985] ring-1 ring-[#38bdf8]"
                            : "bg-[var(--bg)] text-[var(--dim)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={marcado}
                        disabled={salvando}
                        onChange={() => alternarSeparado(dia.iso, item.med.medicamento)}
                        aria-label={`Marcar ${item.med.medicamento} como separado ${nomeDiaLongo(dia)}`}
                        className="h-6 w-6 shrink-0 accent-[var(--accent-strong)]"
                      />
                      <span>
                        <span className="block text-xs font-extrabold capitalize">
                          {rotulo.cima}
                        </span>
                        <span className="block text-[10px] font-semibold">
                          {rotulo.baixo}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </article>
        );
      })}

      {/* Salvar fixo (2.3.1): as marcações são edição local até aqui;
          o botão grava tudo de uma vez na aba Separações e só mostra
          "Salvo" depois que a releitura confirma. */}
      <div className="sticky bottom-safe-offset-4 z-10 flex items-center justify-between gap-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 shadow-lg ring-1 ring-[var(--border)]">
        <p className="min-w-0 text-sm font-bold" aria-live="polite">
          {salvando ? (
            <span className="text-[var(--dim)]">
              {demorando
                ? "⏳ Ainda confirmando… não precisa salvar de novo"
                : "⏳ Salvando na planilha…"}
            </span>
          ) : avisoIncerto ? (
            <span className="text-[var(--alerta-text)]">
              ⚠️ Confirmação pendente — confira em Atualizar
            </span>
          ) : temNaoSalvas ? (
            <span className="text-[var(--alerta-text)]">
              ⚠️ {pendentes.length} alteraç{pendentes.length === 1 ? "ão" : "ões"}{" "}
              não salva{pendentes.length === 1 ? "" : "s"}
            </span>
          ) : salvo ? (
            <span className="text-[var(--ok-text)]">✅ Salvo</span>
          ) : (
            <span className="text-[var(--dim)]">Tudo salvo</span>
          )}
        </p>
        <button
          type="button"
          disabled={salvando || !temNaoSalvas}
          onClick={() => void salvar()}
          className="shrink-0 rounded-full bg-[var(--accent-strong)] px-6 py-2.5 font-bold text-[var(--on-strong)] disabled:opacity-40"
        >
          {salvando ? (demorando ? "Confirmando…" : "Salvando…") : "Salvar"}
        </button>
      </div>
    </div>
  );
}

// ---- Infusão de imunobiológico ----
// Não é estoque nem compra: é ciclo (a cada 6 semanas, sessão de 3 horas
// no centro de infusão). Por enquanto é só controle de agenda:
// o cartão recolhido mostra a próxima data; os detalhes (intervalo, local,
// sessão, última) e os controles da agenda ficam expandidos. Sem data
// marcada, mostra a estimativa (última + intervalo) como estimativa.
function parseDataISO(valor: string): Date | null {
  const m = valor.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatarDataISO(valor: string): string {
  const d = parseDataISO(valor);
  return d ? d.toLocaleDateString("pt-BR") : valor;
}

function rotuloDataLonga(valor: string): string {
  const d = parseDataISO(valor);
  if (!d) return valor;
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

function somarDias(data: Date, dias: number): Date {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}

function paraISO(d: Date): string {
  const fmt = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${fmt(d.getMonth() + 1)}-${fmt(d.getDate())}`;
}

function InfusaoCard({
  infusao,
  acompanharOperacao,
}: {
  infusao: Infusao;
  acompanharOperacao: () => void;
}) {
  const queryClient = useQueryClient();
  const agora = agoraSP();
  const config = infusao.config;
  const ultima = infusao.historico[0] ?? null;
  const [expandido, setExpandido] = useState(false);
  const [sucesso, setSucesso] = useState("");
  const [erro, setErro] = useState("");

  // Próxima data (agenda) — por enquanto é só controle de agenda:
  // sem registrar infusão feita nem histórico na tela.
  const [novaProxima, setNovaProxima] = useState("");
  const [novaProximaHora, setNovaProximaHora] = useState("");

  // Cadastro
  const [cadMedicamento, setCadMedicamento] = useState("");
  const [cadDose, setCadDose] = useState("");
  const [cadLocal, setCadLocal] = useState("");
  const [cadDuracao, setCadDuracao] = useState("");
  const [cadIntervalo, setCadIntervalo] = useState("");

  const aoAbrir = () => {
    if (!expandido && config) {
      setNovaProxima(config.proximaData ?? "");
      setNovaProximaHora(config.proximaHora);
      setCadMedicamento(config.medicamento);
      setCadDose(config.dose);
      setCadLocal(config.local);
      setCadDuracao(String(config.duracaoHoras).replace(".", ","));
      setCadIntervalo(String(config.intervaloSemanas));
    }
    setExpandido((v) => !v);
  };

  const atualizarProxima = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: { proximaData: string; proximaHora: string }) =>
      api.atualizarProximaInfusao(args),
    onSuccess: (_r, args) => {
      acompanharOperacao();
      setSucesso(
        `Registrando na planilha a próxima infusão: ${formatarDataISO(args.proximaData)}${args.proximaHora ? ` às ${args.proximaHora}` : ""}. A tela atualiza aqui em instantes.`,
      );
      setErro("");
    },
    onError: () => setErro("Não consegui atualizar a próxima infusão. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  const consultarAgenda = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: () => api.consultarAgendaInfusao({}),
    onSuccess: () => {
      acompanharOperacao();
      setSucesso(
        "Consultando a agenda para achar a próxima infusão… Se não achar, aviso aqui e você informa a data manualmente.",
      );
      setErro("");
    },
    onError: () => setErro("Não consegui iniciar a consulta à agenda. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  const salvarCadastro = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      medicamento: string;
      dose: string;
      local: string;
      duracaoHoras: number;
      intervaloSemanas: number;
    }) => api.salvarCadastroInfusao(args),
    onSuccess: () => {
      acompanharOperacao();
      setSucesso("Registrando o cadastro da infusão na planilha. A tela atualiza aqui em instantes.");
      setErro("");
    },
    onError: () => setErro("Não consegui salvar o cadastro da infusão. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  if (!config) {
    return (
      <section aria-label="Infusão" className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <h2 className="text-lg font-bold">💉 Infusão (imunobiológico)</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Cadastro da infusão ainda não carregado. Toque em Atualizar.
        </p>
      </section>
    );
  }

  const proxima = config.proximaData ? parseDataISO(config.proximaData) : null;
  const estimada =
    !proxima && ultima
      ? somarDias(
          parseDataISO(ultima.data) ?? agora.data,
          config.intervaloSemanas * 7,
        )
      : null;
  const dataReferencia = proxima ?? estimada;
  const diasParaProxima = dataReferencia
    ? diasEntre(agora.data, dataReferencia)
    : null;
  const atrasada = diasParaProxima !== null && diasParaProxima < 0;
  const perto = diasParaProxima !== null && diasParaProxima <= 7;
  // 1.2.3: aviso/cartão de infusão só aparece nos 7 dias anteriores à
  // próxima infusão (sem data marcada ou atrasada continua aparecendo,
  // porque precisa de ação). Fora da janela, some da tela Hoje — a
  // Lista médica continua mostrando a infusão.
  if (diasParaProxima !== null && diasParaProxima > 7) return null;

  const rotuloDias =
    diasParaProxima === null
      ? ""
      : diasParaProxima < 0
        ? `passou há ${-diasParaProxima} ${-diasParaProxima === 1 ? "dia" : "dias"}`
        : diasParaProxima === 0
          ? "é hoje"
          : diasParaProxima === 1
            ? "é amanhã"
            : `em ${diasParaProxima} dias`;

  function enviarProxima(evento: React.FormEvent) {
    evento.preventDefault();
    setSucesso("");
    if (!parseDataISO(novaProxima)) {
      setErro("Informe a data da próxima infusão lançada na agenda.");
      return;
    }
    atualizarProxima.mutate({
      proximaData: novaProxima,
      proximaHora: novaProximaHora,
    });
  }

  function enviarCadastro(evento: React.FormEvent) {
    evento.preventDefault();
    setSucesso("");
    const duracao = numeroPt(cadDuracao);
    const intervalo = numeroPt(cadIntervalo);
    if (!cadMedicamento.trim()) {
      setErro("Informe o medicamento da infusão.");
      return;
    }
    if (duracao === null || duracao <= 0) {
      setErro("Informe a duração da sessão em horas.");
      return;
    }
    if (intervalo === null || intervalo <= 0 || !Number.isInteger(intervalo)) {
      setErro("Informe o intervalo em semanas (ex.: 6).");
      return;
    }
    salvarCadastro.mutate({
      medicamento: cadMedicamento.trim(),
      dose: cadDose.trim(),
      local: cadLocal.trim(),
      duracaoHoras: duracao,
      intervaloSemanas: intervalo,
    });
  }

  const classeInput =
    "mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5";

  return (
    <section
      aria-label="Infusão de imunobiológico"
      className={`rounded-[var(--radius)] bg-[var(--surface)] p-5 ${
        atrasada
          ? "ring-2 ring-[#a33b3b]"
          : perto
            ? "ring-2 ring-[var(--accent)]"
            : ""
      }`}
    >
      <button
        type="button"
        aria-expanded={expandido}
        onClick={aoAbrir}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <span>
          <span className="text-lg font-bold">
            💉 Infusão · {config.medicamento}
            {config.dose ? ` ${config.dose}` : ""}
          </span>
          <span className="mt-1 block">
            {dataReferencia ? (
              <>
                <strong
                  className={atrasada ? "text-[var(--alerta-text)]" : "text-[var(--accent-strong)]"}
                >
                  {proxima ? "Próxima" : "Próxima estimada"}:{" "}
                  {rotuloDataLonga(paraISO(dataReferencia))}
                  {proxima && config.proximaHora ? ` às ${config.proximaHora}` : ""} (
                  {rotuloDias})
                </strong>
                {atrasada && (
                  <span className="block text-sm font-medium text-[var(--alerta-text)]">
                    Já passou da data: consulte a agenda ou atualize a próxima
                    data aqui.
                  </span>
                )}
              </>
            ) : (
              <strong className="text-[var(--alerta-text)]">
                Sem próxima infusão marcada — informar a data da agenda.
              </strong>
            )}
          </span>
        </span>
        <span aria-hidden="true" className="text-xl font-bold text-[var(--accent-strong)]">
          {expandido ? "▾" : "▸"}
        </span>
      </button>

      {sucesso && (
        <p className="mt-2 text-sm font-medium text-[var(--ok-text)]" aria-live="polite">
          {sucesso}
        </p>
      )}
      {erro && (
        <p className="mt-2 text-sm font-medium text-[var(--alerta-text)]" aria-live="polite">
          {erro}
        </p>
      )}

      {expandido && (
        <div className="mt-4 space-y-5">
          <p className="text-sm text-[var(--dim)]">
            A cada {config.intervaloSemanas} semanas
            {config.local ? ` · ${config.local}` : ""} · sessão de{" "}
            {formatarNumero(config.duracaoHoras)}h
            {ultima
              ? ` · última em ${formatarDataISO(ultima.data)}${ultima.hora ? ` às ${ultima.hora}` : ""}`
              : ""}
            {!proxima && estimada
              ? `. A data acima é estimativa (última + ${config.intervaloSemanas} semanas) — confirmar na agenda e atualizar aqui.`
              : ""}
          </p>
          <form onSubmit={enviarProxima} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold">📅 Próxima infusão (agenda)</h3>
              <BotaoInfo titulo="Próxima infusão">
                <p>
                  A próxima data sempre é lançada na agenda. Depois de cada infusão,
                  consulte a agenda daqui ou informe a nova data abaixo.
                </p>
              </BotaoInfo>
            </div>
            <button
              type="button"
              disabled={consultarAgenda.isPending}
              onClick={() => consultarAgenda.mutate()}
              className="w-full rounded-full bg-[var(--bg)] py-3 font-bold disabled:opacity-50"
            >
              {consultarAgenda.isPending
                ? "Consultando a agenda…"
                : "🔎 Consultar agenda e atualizar"}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="infusao-proxima-data" className="text-sm font-semibold">
                  Data da próxima
                </label>
                <input
                  id="infusao-proxima-data"
                  type="date"
                  value={novaProxima}
                  onChange={(e) => setNovaProxima(e.target.value)}
                  className={classeInput}
                />
              </div>
              <div>
                <label htmlFor="infusao-proxima-hora" className="text-sm font-semibold">
                  Horário
                </label>
                <input
                  id="infusao-proxima-hora"
                  type="time"
                  value={novaProximaHora}
                  onChange={(e) => setNovaProximaHora(e.target.value)}
                  className={classeInput}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={atualizarProxima.isPending}
              className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              {atualizarProxima.isPending ? "Salvando…" : "Salvar próxima data"}
            </button>
          </form>

          <form onSubmit={enviarCadastro} className="space-y-3">
            <h3 className="font-bold">⚙️ Cadastro da infusão</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="infusao-cad-medicamento" className="text-sm font-semibold">
                  Medicamento
                </label>
                <input
                  id="infusao-cad-medicamento"
                  {...FIELDS.salvarCadastroInfusao.medicamento}
                  value={cadMedicamento}
                  onChange={(e) => setCadMedicamento(e.target.value)}
                  className={classeInput}
                />
              </div>
              <div>
                <label htmlFor="infusao-cad-dose" className="text-sm font-semibold">
                  Dose
                </label>
                <input
                  id="infusao-cad-dose"
                  {...FIELDS.salvarCadastroInfusao.dose}
                  value={cadDose}
                  onChange={(e) => setCadDose(e.target.value)}
                  placeholder="Ex.: 100 mg/frasco"
                  className={classeInput}
                />
              </div>
            </div>
            <div>
              <label htmlFor="infusao-cad-local" className="text-sm font-semibold">
                Local
              </label>
              <input
                id="infusao-cad-local"
                {...FIELDS.salvarCadastroInfusao.local}
                value={cadLocal}
                onChange={(e) => setCadLocal(e.target.value)}
                className={classeInput}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="infusao-cad-intervalo" className="text-sm font-semibold">
                  Intervalo (semanas)
                </label>
                <input
                  id="infusao-cad-intervalo"
                  inputMode="numeric"
                  value={cadIntervalo}
                  onChange={(e) => setCadIntervalo(e.target.value)}
                  className={classeInput}
                />
              </div>
              <div>
                <label htmlFor="infusao-cad-duracao" className="text-sm font-semibold">
                  Sessão (horas)
                </label>
                <input
                  id="infusao-cad-duracao"
                  inputMode="decimal"
                  value={cadDuracao}
                  onChange={(e) => setCadDuracao(e.target.value)}
                  className={classeInput}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={salvarCadastro.isPending}
              className="w-full rounded-full bg-[var(--bg)] py-3 font-bold disabled:opacity-50"
            >
              {salvarCadastro.isPending ? "Salvando…" : "Salvar cadastro"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function Estoque({
  dados,
  somenteLeitura,
  acompanharOperacao,
}: {
  dados: Snapshot;
  // Quem toma: Estoque somente leitura, sem registrar compra nem
  // corrigir saldo (o servidor também recusa essas ações nesse papel).
  somenteLeitura: boolean;
  acompanharOperacao: () => void;
}) {
  const queryClient = useQueryClient();
  const [expandido, setExpandido] = useState(false);
  const [medicamento, setMedicamento] = useState("");
  const [caixas, setCaixas] = useState("");
  const [cpPorCaixa, setCpPorCaixa] = useState("");
  const [erroForm, setErroForm] = useState("");
  const [sucesso, setSucesso] = useState("");

  // Corrigir saldo: nova contagem física; o saldo passa a ser o valor contado.
  const [corrigirExpandido, setCorrigirExpandido] = useState(false);
  const [medCorrecao, setMedCorrecao] = useState("");
  const [novoSaldo, setNovoSaldo] = useState("");
  const [erroCorrecao, setErroCorrecao] = useState("");
  const [sucessoCorrecao, setSucessoCorrecao] = useState("");

  const dosePorMedicamento = new Map(
    dados.medicacoes.map((m) => [m.medicamento.trim().toLowerCase(), m.dose]),
  );
  const controladoPorMedicamento = new Map(
    dados.medicacoes.map((m) => [
      m.medicamento.trim().toLowerCase(),
      m.controlado.trim().toLowerCase() === "sim",
    ]),
  );
  const cadastroPorMedicamento = new Map(
    dados.medicacoes.map((m) => [m.medicamento.trim().toLowerCase(), m]),
  );
  const itens = [...dados.estoque]
    .map((e) => ({ ...e, dias: numeroPt(e.diasRestantes), saldo: numeroPt(e.saldoCp) }))
    .sort((a, b) => {
      if (a.dias === null && b.dias === null) return a.medicamento.localeCompare(b.medicamento);
      if (a.dias === null) return 1;
      if (b.dias === null) return -1;
      return a.dias - b.dias;
    });

  const qtdCaixas = numeroPt(caixas);
  const qtdCpCaixa = numeroPt(cpPorCaixa);
  const totalCp =
    qtdCaixas !== null && qtdCpCaixa !== null && qtdCaixas > 0 && qtdCpCaixa > 0
      ? qtdCaixas * qtdCpCaixa
      : null;

  const compra = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: { medicamento: string; caixas: number; cpPorCaixa: number }) =>
      api.registrarCompra(args),
    onSuccess: (r, args) => {
      acompanharOperacao();
      setSucesso(
        `Compra de ${formatarNumero(r.totalCp)} cp de ${args.medicamento} (${args.caixas} ${args.caixas === 1 ? "caixa" : "caixas"} de ${formatarNumero(args.cpPorCaixa)} cp) a caminho da planilha. O estoque e os avisos da tela Hoje atualizam aqui em instantes, sem precisar tocar em Atualizar.`,
      );
      setCaixas("");
      setCpPorCaixa("");
      setErroForm("");
    },
    onError: () => setErroForm("Não consegui registrar a compra. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setSucesso("");
    if (!medicamento) {
      setErroForm("Escolha o medicamento comprado.");
      return;
    }
    if (qtdCaixas === null || qtdCaixas <= 0 || !Number.isInteger(qtdCaixas)) {
      setErroForm("Informe a quantidade de caixas compradas.");
      return;
    }
    if (qtdCpCaixa === null || qtdCpCaixa <= 0) {
      setErroForm("Informe quantos comprimidos vêm em cada caixa.");
      return;
    }
    compra.mutate({ medicamento, caixas: qtdCaixas, cpPorCaixa: qtdCpCaixa });
  }

  // Só medicamentos contados em comprimidos (frasco fica "a conferir").
  const corrigiveis = itens
    .filter((item) => item.dias !== null && item.saldo !== null)
    .sort((a, b) => a.medicamento.localeCompare(b.medicamento));
  const itemCorrecao = corrigiveis.find((item) => item.medicamento === medCorrecao);
  const novoSaldoNum = numeroPt(novoSaldo);
  const diferencaCorrecao =
    itemCorrecao && itemCorrecao.saldo !== null && novoSaldoNum !== null && novoSaldoNum >= 0
      ? novoSaldoNum - itemCorrecao.saldo
      : null;

  const correcao = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: { medicamento: string; novoSaldoCp: number }) =>
      api.corrigirSaldo(args),
    onSuccess: (_r, args) => {
      acompanharOperacao();
      setSucessoCorrecao(
        `Saldo de ${args.medicamento} sendo corrigido para ${formatarNumero(args.novoSaldoCp)} cp na planilha. O estoque e os avisos da tela Hoje atualizam aqui em instantes, sem precisar tocar em Atualizar.`,
      );
      setNovoSaldo("");
      setErroCorrecao("");
    },
    onError: () => setErroCorrecao("Não consegui corrigir o saldo. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  function enviarCorrecao(evento: React.FormEvent) {
    evento.preventDefault();
    setSucessoCorrecao("");
    if (!medCorrecao) {
      setErroCorrecao("Escolha o medicamento que você contou.");
      return;
    }
    if (novoSaldoNum === null || novoSaldoNum < 0) {
      setErroCorrecao("Informe quantos comprimidos você contou (pode ser 0).");
      return;
    }
    correcao.mutate({ medicamento: medCorrecao, novoSaldoCp: novoSaldoNum });
  }

  return (
    <div className="space-y-4">
      {!somenteLeitura && (
        <>
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <button
          type="button"
          aria-expanded={expandido}
          onClick={() => setExpandido((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="text-lg font-bold">🛒 Registrar compra</span>
          <span aria-hidden="true" className="text-xl font-bold text-[var(--accent-strong)]">
            {expandido ? "▾" : "▸"}
          </span>
        </button>
        {expandido && (
          <form onSubmit={enviar} className="mt-3 space-y-3">
            <div>
              <label htmlFor="compra-medicamento" className="text-sm font-semibold">
                Medicamento
              </label>
              <select
                id="compra-medicamento"
                value={medicamento}
                onChange={(e) => setMedicamento(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
              >
                <option value="">Escolher…</option>
                {dados.medicacoes
                  .filter((m) => m.status.toLowerCase() === "ativo")
                  .map((m) => (
                    <option key={m.medicamento} value={m.medicamento}>
                      {nomeComDose(m.medicamento, m.dose)}
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <div>
                <label htmlFor="compra-caixas" className="text-sm font-semibold">
                  Caixas
                </label>
                <input
                  id="compra-caixas"
                  inputMode="numeric"
                  value={caixas}
                  onChange={(e) => setCaixas(e.target.value)}
                  placeholder="Ex.: 3"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                />
              </div>
              <div>
                <label htmlFor="compra-cp-caixa" className="text-sm font-semibold">
                  Cp por caixa
                </label>
                <input
                  id="compra-cp-caixa"
                  inputMode="decimal"
                  value={cpPorCaixa}
                  onChange={(e) => setCpPorCaixa(e.target.value)}
                  placeholder="Ex.: 30"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                />
              </div>
              <div className="rounded-xl bg-[var(--bg)] px-3 py-2.5 text-center">
                <p className="text-xs font-semibold text-[var(--dim)]">total</p>
                <p className="text-lg font-extrabold leading-tight" aria-live="polite">
                  {totalCp !== null ? `${formatarNumero(totalCp)} cp` : "— cp"}
                </p>
              </div>
            </div>
            {erroForm && <p className="text-sm font-medium text-[var(--alerta-text)]">{erroForm}</p>}
            {sucesso && <p className="text-sm font-medium text-[var(--ok-text)]">{sucesso}</p>}
            <button
              type="submit"
              disabled={compra.isPending}
              className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              {compra.isPending ? "Registrando…" : "Confirmar compra"}
            </button>
          </form>
        )}
        {!expandido && sucesso && (
          <p className="mt-2 text-sm font-medium text-[var(--ok-text)]">{sucesso}</p>
        )}
      </section>

      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <button
          type="button"
          aria-expanded={corrigirExpandido}
          onClick={() => setCorrigirExpandido((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="text-lg font-bold">✏️ Corrigir saldo (nova contagem)</span>
          <span aria-hidden="true" className="text-xl font-bold text-[var(--accent-strong)]">
            {corrigirExpandido ? "▾" : "▸"}
          </span>
        </button>
        {corrigirExpandido && (
          <form onSubmit={enviarCorrecao} className="mt-3 space-y-3">
            <p className="text-sm text-[var(--dim)]">
              Contou os comprimidos e o saldo da tela está diferente? Informe o valor
              contado que o saldo passa a ser esse. Se contar depois das doses do dia,
              lembre que a baixa das 23h30 ainda desconta o consumo de hoje.
            </p>
            <div>
              <label htmlFor="correcao-medicamento" className="text-sm font-semibold">
                Medicamento
              </label>
              <select
                id="correcao-medicamento"
                value={medCorrecao}
                onChange={(e) => setMedCorrecao(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
              >
                <option value="">Escolher…</option>
                {corrigiveis.map((item) => (
                  <option key={item.medicamento} value={item.medicamento}>
                    {nomeComDose(
                      item.medicamento,
                      dosePorMedicamento.get(item.medicamento.trim().toLowerCase()),
                    )}{" "}
                    — saldo {item.saldo !== null ? formatarNumero(item.saldo) : item.saldoCp} cp
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <div>
                <label htmlFor="correcao-novo-saldo" className="text-sm font-semibold">
                  Quantidade contada (cp)
                </label>
                <input
                  id="correcao-novo-saldo"
                  inputMode="decimal"
                  value={novoSaldo}
                  onChange={(e) => setNovoSaldo(e.target.value)}
                  placeholder="Ex.: 42"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                />
              </div>
              <div className="rounded-xl bg-[var(--bg)] px-3 py-2.5 text-center">
                <p className="text-xs font-semibold text-[var(--dim)]">diferença</p>
                <p className="text-lg font-extrabold leading-tight" aria-live="polite">
                  {diferencaCorrecao !== null
                    ? `${diferencaCorrecao > 0 ? "+" : ""}${formatarNumero(diferencaCorrecao)} cp`
                    : "— cp"}
                </p>
              </div>
            </div>
            {itemCorrecao && itemCorrecao.saldo !== null && novoSaldoNum !== null && novoSaldoNum >= 0 && (
              <p className="text-sm font-medium" aria-live="polite">
                {nomeComDose(
                  itemCorrecao.medicamento,
                  dosePorMedicamento.get(itemCorrecao.medicamento.trim().toLowerCase()),
                )}
                : saldo de {formatarNumero(itemCorrecao.saldo)} cp →{" "}
                {formatarNumero(novoSaldoNum)} cp
              </p>
            )}
            {erroCorrecao && (
              <p className="text-sm font-medium text-[var(--alerta-text)]">{erroCorrecao}</p>
            )}
            {sucessoCorrecao && (
              <p className="text-sm font-medium text-[var(--ok-text)]">{sucessoCorrecao}</p>
            )}
            <button
              type="submit"
              disabled={correcao.isPending}
              className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              {correcao.isPending ? "Corrigindo…" : "Confirmar correção"}
            </button>
          </form>
        )}
        {!corrigirExpandido && sucessoCorrecao && (
          <p className="mt-2 text-sm font-medium text-[var(--ok-text)]">{sucessoCorrecao}</p>
        )}
      </section>

        </>
      )}
      <section aria-label="Estoque por medicamento" className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">O que acaba primeiro</h2>
          {somenteLeitura && (
            <BotaoInfo titulo="Estoque somente leitura">
              <p>
                Somente leitura: registrar compra e corrigir saldo ficam com quem
                cuida.
              </p>
            </BotaoInfo>
          )}
        </div>
        <ul className="mt-2 divide-y divide-[var(--border)]">
          {itens.map((item) => (
            <li key={item.medicamento} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {nomeComDose(
                    item.medicamento,
                    dosePorMedicamento.get(item.medicamento.trim().toLowerCase()),
                  )}
                </p>
                <p className="text-sm text-[var(--dim)]">
                  {item.dias === null
                    ? "a conferir"
                    : `saldo ${item.saldo !== null ? formatarNumero(item.saldo) : item.saldoCp} cp`}
                </p>
              </div>
              <div className="shrink-0 text-right">
                {item.dias !== null && (
                  <p
                    className={`text-xl font-extrabold ${
                      item.dias <= 14 ? "text-[var(--alerta-text)]" : ""
                    }`}
                  >
                    {formatarNumero(item.dias)}{" "}
                    <span className="text-sm font-semibold">{item.dias === 1 ? "dia" : "dias"}</span>
                  </p>
                )}
                <div className="mt-0.5 flex flex-wrap justify-end gap-1">
                  {item.dias !== null && item.dias <= 14 && (
                    <Selo variante="comprar">Comprar</Selo>
                  )}
                  {item.dias === null && (
                    <Selo variante="aConferir">A conferir</Selo>
                  )}
                  {controladoPorMedicamento.get(item.medicamento.trim().toLowerCase()) && (
                    <Selo variante="controlado">Controlado</Selo>
                  )}
                  <SeloSus
                    med={cadastroPorMedicamento.get(
                      item.medicamento.trim().toLowerCase(),
                    )}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

interface ArquivoReceita {
  dataBase64: string;
  mimeType: string;
  nomeArquivo: string;
  previewUrl: string | null;
  // Só para leitura automática (preencher os campos): as páginas do PDF
  // renderizadas como imagem. O arquivo salvo no Drive continua sendo o
  // PDF original.
  paginasLeitura?: { dataBase64: string; mimeType: "image/jpeg" }[];
  leituraFalhou?: boolean;
}

async function imagemParaJpeg(
  fonte: ImageBitmap | HTMLImageElement,
  largura: number,
  altura: number,
): Promise<{ blob: Blob; dataBase64: string }> {
  const escala = Math.min(1, 1600 / Math.max(largura, altura));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(largura * escala));
  canvas.height = Math.max(1, Math.round(altura * escala));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(fonte, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("canvas");
  const { dataBase64 } = await fileToBase64(
    new File([blob], "pagina.jpg", { type: "image/jpeg" }),
  );
  return { blob, dataBase64 };
}

// PDF de receita/requisição (digital ou escaneado): renderiza
// até 4 páginas como imagem no aparelho, com o visualizador de PDF do SDK
// montado fora da tela, para a leitura preencher os campos. Se não der,
// marca leituraFalhou e os campos são preenchidos à mão — o PDF original
// segue anexado do mesmo jeito. O visualizador entra por importação
// dinâmica: o leitor de PDF só inicializa quando um PDF é enviado,
// não na abertura da tela.
async function capturarPaginasPdf(
  arquivo: File,
): Promise<{ blob: Blob; dataBase64: string }[]> {
  const { PdfViewer } = await import("@hatch/space-sdk/pdf");
  const url = URL.createObjectURL(arquivo);
  const recipiente = document.createElement("div");
  recipiente.style.cssText =
    "position:fixed;left:-10000px;top:0;width:900px;visibility:hidden;pointer-events:none;";
  document.body.appendChild(recipiente);
  const raiz = createRoot(recipiente);
  const esperar = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));
  try {
    raiz.render(
      <PdfViewer
        src={url}
        ariaLabel="PDF enviado para leitura"
        labels={{
          loading: "Carregando PDF…",
          loadError: "erro ao abrir o PDF",
          pageError: "erro ao abrir a página",
          previousPage: "Anterior",
          nextPage: "Próxima",
          pageIndicator: (pagina, total) => `página ${pagina} de ${total}`,
          navigationAriaLabel: "Páginas do PDF",
          pageAriaLabel: (pagina, total) => `Página ${pagina} de ${total}`,
        }}
      />,
    );
    const paginas: { blob: Blob; dataBase64: string }[] = [];
    let totalPaginas = 1;
    for (let pagina = 1; pagina <= 4; pagina++) {
      let canvas: HTMLCanvasElement | null = null;
      const limite = Date.now() + 20000;
      while (Date.now() < limite) {
        if (recipiente.querySelector('[role="alert"]')) {
          throw new Error("pdf");
        }
        const indicador = recipiente.textContent?.match(
          /página (\d+) de (\d+)/,
        );
        if (indicador) totalPaginas = Number(indicador[2]);
        const atual = recipiente.querySelector("canvas");
        const paginaMostrada = indicador ? Number(indicador[1]) : 1;
        if (
          atual &&
          atual.width > 10 &&
          atual.getAttribute("aria-busy") === "false" &&
          paginaMostrada === pagina
        ) {
          canvas = atual;
          break;
        }
        await esperar(100);
      }
      if (!canvas) throw new Error("pdf");
      await esperar(150);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9),
      );
      if (!blob) throw new Error("pdf");
      const bitmap = await createImageBitmap(blob);
      paginas.push(await imagemParaJpeg(bitmap, bitmap.width, bitmap.height));
      if (pagina >= totalPaginas) break;
      const proxima = Array.from(recipiente.querySelectorAll("button")).find(
        (b) => b.textContent === "Próxima",
      );
      if (!proxima) break;
      proxima.click();
    }
    if (paginas.length === 0) throw new Error("pdf");
    return paginas;
  } finally {
    raiz.unmount();
    recipiente.remove();
    URL.revokeObjectURL(url);
  }
}

async function prepararPdfParaLeitura(
  arquivo: File,
  base: ArquivoReceita,
): Promise<ArquivoReceita> {
  try {
    const paginas = await capturarPaginasPdf(arquivo);
    const primeira = paginas[0];
    if (!primeira) return { ...base, leituraFalhou: true };
    return {
      ...base,
      previewUrl: URL.createObjectURL(primeira.blob),
      paginasLeitura: paginas.map((pagina) => ({
        dataBase64: pagina.dataBase64,
        mimeType: "image/jpeg" as const,
      })),
    };
  } catch {
    return { ...base, leituraFalhou: true };
  }
}

async function prepararArquivo(
  arquivo: File,
  lerDocumento = false,
): Promise<ArquivoReceita> {
  if (arquivo.type.startsWith("image/")) {
    // Reduz a foto para JPEG (máx. 1600px): lê melhor e sobe mais rápido.
    const bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) throw new Error("canvas");
    const { dataBase64 } = await fileToBase64(
      new File([blob], "receita.jpg", { type: "image/jpeg" }),
    );
    return {
      dataBase64,
      mimeType: "image/jpeg",
      nomeArquivo: arquivo.name.replace(/\.[^.]+$/, "") + ".jpg",
      previewUrl: URL.createObjectURL(blob),
    };
  }
  const { dataBase64, mimeType } = await fileToBase64(arquivo);
  const base: ArquivoReceita = {
    dataBase64,
    mimeType: mimeType || arquivo.type,
    nomeArquivo: arquivo.name,
    previewUrl: null,
  };
  const ehPdf =
    base.mimeType === "application/pdf" ||
    arquivo.name.toLowerCase().endsWith(".pdf");
  if (ehPdf && lerDocumento) {
    return prepararPdfParaLeitura(arquivo, {
      ...base,
      mimeType: "application/pdf",
    });
  }
  return base;
}

// Listagem de receitas (2.6.0): como em Exames, recolhida por padrão
// e agrupada por medicamento — recolhido mostra só o nome do
// medicamento e as tags; tocar expande as receitas dele (emissão,
// médico, arquivo e ações). As encerradas saem do bloco principal e
// ficam num bloco separado, também recolhido, no fim da aba.
type ReceitaListada = Receita & { vence: Date | null; dias: number | null };

interface GrupoReceitas {
  chave: string;
  medicamento: string;
  receitas: ReceitaListada[];
}

function Receitas({
  dados,
  acompanharOperacao,
}: {
  dados: Snapshot;
  acompanharOperacao: () => void;
}) {
  const queryClient = useQueryClient();
  const agora = agoraSP();
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState("");
  const [erro, setErro] = useState("");
  // Grupos de medicamento expandidos na listagem (padrão: todos
  // recolhidos) e o bloco das encerradas (padrão: recolhido).
  const [gruposExpandidos, setGruposExpandidos] = useState<
    ReadonlySet<string>
  >(new Set());
  const [encerradasExpandido, setEncerradasExpandido] = useState(false);

  // Lançar receita: com foto/arquivo ou manualmente (sem foto, só os dados).
  const [expandido, setExpandido] = useState(false);
  const [modo, setModo] = useState<"foto" | "manual">("foto");
  // Tipo da receita: nenhuma opção vem pré-selecionada — quem cuida escolhe
  // impressa (médico prescreve no consultório) ou digital (médico envia pelo Memed ou CRM).
  // No modo foto/arquivo, os botões de enviar arquivo/tirar foto só aparecem
  // depois dessa escolha.
  const [tipoReceita, setTipoReceita] = useState<TipoReceita | null>(null);
  const [arquivo, setArquivo] = useState<ArquivoReceita | null>(null);
  const [lendo, setLendo] = useState(false);
  const [avisoLeitura, setAvisoLeitura] = useState("");
  const [medReceita, setMedReceita] = useState("");
  const [emissao, setEmissao] = useState(""); // aaaa-mm-dd (input date)
  const [validade, setValidade] = useState("27");
  const [medico, setMedico] = useState("");
  const [segundaVia, setSegundaVia] = useState(false);
  const [erroReceita, setErroReceita] = useState("");

  const cadastroPorNome = new Map(
    dados.medicacoes.map((m) => [m.medicamento.trim().toLowerCase(), m]),
  );
  // Placeholder "sem registro" some quando já há receita registrada do
  // mesmo medicamento (que já tem receita cadastrada).
  const itens = dados.receitas
    .filter(
      (r) =>
        receitaRegistrada(r) ||
        r.status.toLowerCase() === "encerrada" ||
        !dados.receitas.some(
          (outra) =>
            outra.medicamento.trim().toLowerCase() ===
              r.medicamento.trim().toLowerCase() &&
            outra.status.toLowerCase() !== "encerrada" &&
            receitaRegistrada(outra),
        ),
    )
    .map((r) => {
      const vence = parseDataBR(r.venceEm);
      return { ...r, vence, dias: vence ? diasEntre(agora.data, vence) : null };
    })
    .sort((a, b) => {
      const encerradaA = a.status.toLowerCase() === "encerrada";
      const encerradaB = b.status.toLowerCase() === "encerrada";
      if (encerradaA !== encerradaB) return encerradaA ? 1 : -1;
      if (a.dias === null && b.dias === null) return a.medicamento.localeCompare(b.medicamento);
      if (a.dias === null) return 1;
      if (b.dias === null) return -1;
      return a.dias - b.dias;
    });

  // Agrupa por medicamento (2.6.0): um bloco recolhido por
  // medicamento, com as receitas dele dentro. Encerradas formam
  // grupos próprios, no bloco separado do fim da aba — o mesmo
  // medicamento pode aparecer nos dois blocos.
  const agrupar = (
    lista: ReceitaListada[],
    prefixo: string,
  ): GrupoReceitas[] => {
    const grupos = new Map<string, GrupoReceitas>();
    for (const r of lista) {
      const chaveNome = r.medicamento.trim().toLowerCase();
      const grupo = grupos.get(chaveNome) ?? {
        chave: `${prefixo}-${chaveNome}`,
        medicamento: r.medicamento,
        receitas: [],
      };
      grupo.receitas.push(r);
      grupos.set(chaveNome, grupo);
    }
    return [...grupos.values()];
  };
  // Receita que representa o grupo no recolhido: a registrada de
  // vencimento mais distante (a mesma regra dos avisos de receita) —
  // é ela que diz se o medicamento está coberto. Sem registrada,
  // vale a primeira do grupo (placeholder "sem registro").
  const receitaRepresentante = (
    grupo: GrupoReceitas,
  ): ReceitaListada | null =>
    grupo.receitas
      .filter((r) => receitaRegistrada(r) && r.dias !== null)
      .sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0))[0] ??
    grupo.receitas[0] ??
    null;
  const gruposAtivos = agrupar(
    itens.filter((r) => r.status.toLowerCase() !== "encerrada"),
    "ativa",
  ).sort((a, b) => {
    const diasA = receitaRepresentante(a)?.dias ?? null;
    const diasB = receitaRepresentante(b)?.dias ?? null;
    if (diasA === null && diasB === null)
      return a.medicamento.localeCompare(b.medicamento, "pt-BR");
    if (diasA === null) return 1;
    if (diasB === null) return -1;
    return diasA - diasB;
  });
  const gruposEncerrados = agrupar(
    itens.filter((r) => r.status.toLowerCase() === "encerrada"),
    "encerrada",
  ).sort((a, b) => a.medicamento.localeCompare(b.medicamento, "pt-BR"));
  const totalEncerradas = gruposEncerrados.reduce(
    (soma, grupo) => soma + grupo.receitas.length,
    0,
  );
  const alternarGrupo = (chave: string) =>
    setGruposExpandidos((anterior) => {
      const proximo = new Set(anterior);
      if (proximo.has(chave)) proximo.delete(chave);
      else proximo.add(chave);
      return proximo;
    });

  const encerrar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: { medicamento: string; dataEmissao: string; medico: string }) =>
      api.encerrarReceita(args),
    onSuccess: (_r, args) => {
      acompanharOperacao();
      setSucesso(`Encerrando a receita de ${args.medicamento} na planilha…`);
      setConfirmando(null);
      setErro("");
    },
    onError: () => setErro("Não consegui encerrar a receita. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  const confirmar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      medicamento: string;
      dataEmissao: string;
      validadeDias: number;
      medico: string;
      segundaVia: boolean;
      tipo: TipoReceita;
      dataBase64?: string;
      mimeType?: string;
      nomeArquivo?: string;
    }) => api.confirmarReceita(args),
    onSuccess: (r, args) => {
      acompanharOperacao();
      setSucesso(
        args.dataBase64
          ? `Receita ${args.tipo} de ${args.medicamento} confirmada: salvando o arquivo na pasta Receitas de ${CONFIG_PUBLICA.nomeQuemToma} no Drive e lançando na planilha (vence em ${r.venceEm})…`
          : `Receita ${args.tipo} de ${args.medicamento} confirmada: lançando na planilha (vence em ${r.venceEm})${args.tipo === "impressa" ? " — levar o papel na hora da compra" : ""}…`,
      );
      setArquivo(null);
      setMedReceita("");
      setEmissao("");
      setValidade("27");
      setMedico("");
      setSegundaVia(false);
      setTipoReceita(null);
      setAvisoLeitura("");
      setErroReceita("");
      setExpandido(false);
    },
    onError: () =>
      setErroReceita("Não consegui lançar a receita. Confira e tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  async function aoEscolherArquivo(arquivoEscolhido: File | undefined) {
    if (!arquivoEscolhido) return;
    setErroReceita("");
    setSucesso("");
    if (arquivoEscolhido.size > 8 * 1024 * 1024) {
      setErroReceita("Arquivo muito grande (máximo 8 MB). Tente uma foto menor.");
      return;
    }
    setLendo(true);
    setAvisoLeitura("Lendo a receita…");
    try {
      const preparado = await prepararArquivo(arquivoEscolhido, true);
      setArquivo(preparado);
      if (preparado.leituraFalhou) {
        setAvisoLeitura(
          "Não consegui ler este PDF automaticamente. O arquivo fica anexado do mesmo jeito — preencha os dados abaixo e confirme.",
        );
        return;
      }
      const leitura = await api.lerReceita({
        dataBase64: preparado.dataBase64,
        mimeType: preparado.mimeType,
        nomeArquivo: preparado.nomeArquivo,
        ...(preparado.paginasLeitura
          ? { paginas: preparado.paginasLeitura }
          : {}),
      });
      if (leitura.medicamento) {
        const cadastrado = dados.medicacoes.find(
          (m) => m.medicamento.toLowerCase() === leitura.medicamento.toLowerCase(),
        );
        aoEscolherMedicamentoReceita(cadastrado?.medicamento ?? "");
      }
      const emissaoLida = parseDataBR(leitura.dataEmissao);
      if (emissaoLida) {
        setEmissao(
          `${emissaoLida.getFullYear()}-${String(emissaoLida.getMonth() + 1).padStart(2, "0")}-${String(emissaoLida.getDate()).padStart(2, "0")}`,
        );
      }
      if (leitura.validadeDias) setValidade(String(leitura.validadeDias));
      if (leitura.medico) setMedico(leitura.medico);
      const medicamentoNaoCadastrado =
        leitura.medicamento &&
        !dados.medicacoes.some(
          (m) =>
            m.medicamento.toLowerCase() === leitura.medicamento.toLowerCase(),
        )
          ? `Li "${leitura.medicamento}", que não bate com o cadastro. Escolha o medicamento abaixo. `
          : "";
      if (leitura.lido && leitura.confianca === "alta" && !leitura.observacao) {
        setAvisoLeitura(
          `${medicamentoNaoCadastrado}Li os dados da receita. Confira abaixo e confirme para salvar.`,
        );
      } else if (leitura.observacao) {
        setAvisoLeitura(
          `${medicamentoNaoCadastrado}Confira com atenção: ${leitura.observacao}`,
        );
      } else if (leitura.lido) {
        setAvisoLeitura(
          `${medicamentoNaoCadastrado}Confira os dados lidos abaixo antes de confirmar.`,
        );
      }
    } catch {
      setErroReceita("Não consegui abrir esse arquivo. Tente outra foto ou arquivo.");
      setAvisoLeitura("");
    } finally {
      setLendo(false);
    }
  }

  const validadeNum = numeroPt(validade);
  const emissaoData = emissao ? new Date(`${emissao}T00:00:00`) : null;
  const venceCalculado =
    emissaoData && validadeNum !== null && validadeNum > 0
      ? new Date(emissaoData.getTime() + validadeNum * 86400000)
      : null;

  function confirmarLancamento(evento: React.FormEvent) {
    evento.preventDefault();
    if (!tipoReceita) {
      setErroReceita("Escolha o tipo da receita: impressa ou digital.");
      return;
    }
    if (modo === "foto" && !arquivo) {
      setErroReceita("Envie o arquivo ou tire uma foto da receita primeiro.");
      return;
    }
    if (!medReceita) {
      setErroReceita("Escolha o medicamento da receita.");
      return;
    }
    if (!emissaoData) {
      setErroReceita("Informe a data de emissão da receita.");
      return;
    }
    if (modo === "manual" && !medico.trim()) {
      setErroReceita("Informe o médico que emitiu a receita.");
      return;
    }
    if (validadeNum === null || validadeNum <= 0 || !Number.isInteger(validadeNum)) {
      setErroReceita("Informe a validade da receita em dias.");
      return;
    }
    const dataEmissao = `${String(emissaoData.getDate()).padStart(2, "0")}/${String(emissaoData.getMonth() + 1).padStart(2, "0")}/${emissaoData.getFullYear()}`;
    confirmar.mutate({
      medicamento: medReceita,
      dataEmissao,
      validadeDias: validadeNum,
      medico: medico.trim(),
      segundaVia,
      tipo: tipoReceita,
      ...(modo === "foto" && arquivo
        ? {
            dataBase64: arquivo.dataBase64,
            mimeType: arquivo.mimeType,
            nomeArquivo: arquivo.nomeArquivo,
          }
        : {}),
    });
  }

  // Medicamento do SUS: validade sugerida pela receita do processo
  // (mensal = 30 dias; semestral = meses do processo × 30). Continua
  // editável antes de confirmar.
  function aoEscolherMedicamentoReceita(nome: string) {
    setMedReceita(nome);
    const med = cadastroPorNome.get(nome.trim().toLowerCase());
    if (ehSus(med)) {
      setValidade(
        receitaSusTipo(med) === "mensal"
          ? "30"
          : String(processoSusMeses(med) * 30),
      );
    }
  }

  const controlados = dados.medicacoes.filter(
    (m) => m.status.toLowerCase() === "ativo" && m.controlado.toLowerCase() === "sim",
  );
  const outrosAtivos = dados.medicacoes.filter(
    (m) => m.status.toLowerCase() === "ativo" && m.controlado.toLowerCase() !== "sim",
  );

  // Tag de situação da receita, com primeira letra maiúscula como
  // todas as tags (2.6.0).
  const seloStatusReceita = (r: ReceitaListada) => {
    const encerrada = r.status.toLowerCase() === "encerrada";
    const med = cadastroPorNome.get(r.medicamento.trim().toLowerCase());
    const venceProcesso =
      ehSus(med) && med && receitaSusTipo(med) === "semestral"
        ? processoSusVence(med, dados.receitas)
        : null;
    const processoVigente =
      venceProcesso !== null &&
      new Date(agora.data.getFullYear(), agora.data.getMonth(), 1).getTime() <
        venceProcesso.getTime();
    return (
      <Selo
        variante={
          encerrada
            ? "receitaEncerrada"
            : processoVigente
              ? "receitaVigente"
              : r.dias === null || r.dias <= 10
                ? "receitaAlerta"
                : "receitaVigente"
        }
      >
        {encerrada
          ? "Encerrada"
          : processoVigente && venceProcesso
            ? `Processo SUS vigente · vence em ${rotuloMesAno(venceProcesso)}`
            : r.dias === null
              ? "Sem registro"
              : r.dias < 0
                ? `Vencida há ${-r.dias}d`
                : r.dias === 0
                  ? "Vence hoje"
                  : `Vence em ${r.dias}d`}
      </Selo>
    );
  };

  const tagsDaReceita = (r: ReceitaListada) => (
    <>
      {seloStatusReceita(r)}
      <SeloSus med={cadastroPorNome.get(r.medicamento.trim().toLowerCase())} />
      <SeloTipoReceita receita={r} />
      {r.segundaVia.trim().toLowerCase() === "sim" && (
        <Selo variante="segundaVia">Segunda via</Selo>
      )}
    </>
  );

  // Tags do grupo recolhido: situação pela receita representante,
  // SUS uma vez, um selo por tipo presente (Impressa/Digital) e
  // Segunda via se alguma receita do grupo for.
  const tagsDoGrupo = (grupo: GrupoReceitas) => {
    const representante = receitaRepresentante(grupo);
    if (!representante) return null;
    const porTipo = [
      ...new Map(
        grupo.receitas
          .filter((r) => receitaRegistrada(r))
          .map((r) => [tipoDaReceita(r), r] as const),
      ).values(),
    ];
    return (
      <>
        {seloStatusReceita(representante)}
        <SeloSus
          med={cadastroPorNome.get(grupo.medicamento.trim().toLowerCase())}
        />
        {porTipo.map((r) => (
          <SeloTipoReceita key={tipoDaReceita(r)} receita={r} />
        ))}
        {grupo.receitas.some(
          (r) => r.segundaVia.trim().toLowerCase() === "sim",
        ) && <Selo variante="segundaVia">Segunda via</Selo>}
      </>
    );
  };

  // Detalhe de uma receita dentro do grupo expandido. Com várias
  // receitas do mesmo medicamento, cada uma ganha fundo próprio e as
  // tags dela; com uma só, as tags já estão no cabeçalho do grupo.
  const detalheReceita = (r: ReceitaListada, indice: number, varias: boolean) => {
    const encerrada = r.status.toLowerCase() === "encerrada";
    const vencida = !encerrada && r.dias !== null && r.dias < 0;
    const linkArquivo = linkArquivoReceita(r);
    // Pode haver várias receitas do mesmo medicamento.
    const idReceita = `${r.medicamento}-${r.dataEmissao}-${r.medico}-${indice}`;
    const med = cadastroPorNome.get(r.medicamento.trim().toLowerCase());
    const venceProcesso =
      ehSus(med) && med ? processoSusVence(med, dados.receitas) : null;
    return (
      <div
        key={idReceita}
        className={varias ? "rounded-xl bg-[var(--bg)] p-3" : ""}
      >
        <p className="text-sm text-[var(--dim)]">
          {r.dataEmissao
            ? `Emitida em ${r.dataEmissao}${r.validadeDias ? ` · validade ${r.validadeDias} dias` : ""}${r.venceEm ? ` · vence em ${r.venceEm}` : ""}`
            : "Sem registro de emissão"}
        </p>
        {r.medico && (
          <p className="text-sm text-[var(--dim)]">Médico: {r.medico}</p>
        )}
        {ehSus(med) && med && (
          <p className="text-sm text-[var(--dim)]">
            🏥 Medicamento SUS · processo de {processoSusMeses(med)} meses ·
            receita {receitaSusTipo(med)}
            {receitaSusTipo(med) === "semestral" && venceProcesso
              ? ` · processo vence em ${rotuloMesAno(venceProcesso)}, levar nova receita em ${rotuloMesAno(somarMeses(venceProcesso, 1))}`
              : receitaSusTipo(med) === "mensal"
                ? " · levar uma receita todo mês"
                : ""}
          </p>
        )}
        {r.status && !encerrada && (
          <p className="text-sm text-[var(--dim)]">
            {primeiraMaiuscula(r.status)}
          </p>
        )}
        {r.observacao && (
          <p className="text-sm text-[var(--dim)]">{r.observacao}</p>
        )}
        {varias && (
          <div className="mt-2 flex flex-wrap gap-1.5">{tagsDaReceita(r)}</div>
        )}
        {linkArquivo && (
          <div className="mt-2 flex flex-wrap gap-2">
            <a
              href={linkArquivo}
              target="_blank"
              rel="noreferrer"
              aria-label={`Visualizar a receita de ${r.medicamento}`}
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
            >
              👁️ Visualizar
            </a>
            <a
              href={linkDownloadDrive(linkArquivo)}
              target="_blank"
              rel="noreferrer"
              aria-label={`Baixar a receita de ${r.medicamento}`}
              className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold"
            >
              ⬇️ Baixar
            </a>
          </div>
        )}
        {vencida &&
          (confirmando === idReceita ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={encerrar.isPending}
                onClick={() =>
                  encerrar.mutate({
                    medicamento: r.medicamento,
                    dataEmissao: r.dataEmissao,
                    medico: r.medico,
                  })
                }
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                {encerrar.isPending ? "Encerrando…" : "Confirmar encerramento"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmando(null)}
                className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-semibold"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmando(idReceita)}
              className="mt-2 rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold"
            >
              Encerrar receita vencida
            </button>
          ))}
      </div>
    );
  };

  // Um medicamento da listagem, recolhido por padrão como em Exames:
  // nome e tags; tocar expande as receitas dele.
  const grupoReceitas = (grupo: GrupoReceitas, encerradoGrupo: boolean) => {
    const expandidoGrupo = gruposExpandidos.has(grupo.chave);
    return (
      <li
        key={grupo.chave}
        className={`py-3 ${encerradoGrupo ? "opacity-60" : ""}`}
      >
        <button
          type="button"
          aria-expanded={expandidoGrupo}
          aria-label={`${expandidoGrupo ? "Recolher" : "Expandir"} receitas de ${grupo.medicamento}`}
          onClick={() => alternarGrupo(grupo.chave)}
          className="flex w-full items-start justify-between gap-2 text-left"
        >
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{grupo.medicamento}</span>
              {grupo.receitas.length > 1 && (
                <Selo variante="contagem">{grupo.receitas.length}</Selo>
              )}
            </span>
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {tagsDoGrupo(grupo)}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="shrink-0 text-xl text-[var(--dim)]"
          >
            {expandidoGrupo ? "▾" : "▸"}
          </span>
        </button>
        {expandidoGrupo && (
          <div
            className={`mt-2 ${grupo.receitas.length > 1 ? "space-y-3" : ""}`}
          >
            {grupo.receitas.map((r, indice) =>
              detalheReceita(r, indice, grupo.receitas.length > 1),
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <button
          type="button"
          aria-expanded={expandido}
          onClick={() => setExpandido((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="text-lg font-bold">🧾 Lançar receita</span>
          <span aria-hidden="true" className="text-xl font-bold text-[var(--accent-strong)]">
            {expandido ? "▾" : "▸"}
          </span>
        </button>
        {expandido && (
          <form onSubmit={confirmarLancamento} className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Como lançar a receita">
              <button
                type="button"
                aria-pressed={modo === "foto"}
                onClick={() => {
                  setModo("foto");
                  setTipoReceita(null);
                }}
                className={`rounded-full py-2.5 font-bold ${
                  modo === "foto"
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--bg)] text-[var(--dim)]"
                }`}
              >
                📷 Com foto/arquivo
              </button>
              <button
                type="button"
                aria-pressed={modo === "manual"}
                onClick={() => {
                  setModo("manual");
                  setTipoReceita(null);
                  setArquivo(null);
                  setAvisoLeitura("");
                  setErroReceita("");
                }}
                className={`rounded-full py-2.5 font-bold ${
                  modo === "manual"
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--bg)] text-[var(--dim)]"
                }`}
              >
                ✍️ Manual (sem foto)
              </button>
            </div>
            <div>
              <p className="text-sm font-semibold">Tipo da receita</p>
              <div
                className="mt-1 grid grid-cols-2 gap-2"
                role="group"
                aria-label="Tipo da receita"
              >
                <button
                  type="button"
                  aria-pressed={tipoReceita === "impressa"}
                  onClick={() => setTipoReceita("impressa")}
                  className={`rounded-full py-2.5 font-bold ${
                    tipoReceita === "impressa"
                      ? "bg-[#fef3c7] text-[#92400e] ring-2 ring-[#92400e]"
                      : "bg-[var(--bg)] text-[var(--dim)]"
                  }`}
                >
                  🖨️ Impressa (papel)
                </button>
                <button
                  type="button"
                  aria-pressed={tipoReceita === "digital"}
                  onClick={() => setTipoReceita("digital")}
                  className={`rounded-full py-2.5 font-bold ${
                    tipoReceita === "digital"
                      ? "bg-[#dbeafe] text-[#1e40af] ring-2 ring-[#1e40af]"
                      : "bg-[var(--bg)] text-[var(--dim)]"
                  }`}
                >
                  📱 Digital (Memed/CRM)
                </button>
              </div>
              <p className="mt-1.5 text-sm text-[var(--dim)]" aria-live="polite">
                {tipoReceita === null
                  ? modo === "foto"
                    ? "Escolha o tipo da receita para liberar o envio do arquivo ou a foto."
                    : "Escolha o tipo da receita para continuar."
                  : tipoReceita === "impressa"
                    ? modo === "foto"
                      ? "Receita que o médico prescreve no consultório: leve o papel na hora da compra. A foto fica como cópia de referência na pasta de receitas do Drive."
                      : "Receita que o médico prescreve no consultório: leve o papel na hora da compra. Fica identificada como impressa na lista."
                    : modo === "foto"
                    ? `Receita digital: o médico envia pelo sistema Memed ou CRM. O arquivo fica salvo na pasta Receitas de ${CONFIG_PUBLICA.nomeQuemToma}, dentro da pasta do projeto no Drive, e dá para visualizar ou baixar aqui na lista.`
                    : "Receita digital: o médico envia pelo sistema Memed ou CRM. Lançada sem arquivo, fica identificada como digital, mas sem nada para baixar. Para guardar o arquivo, use “Com foto/arquivo”."}
              </p>
            </div>
            {modo === "foto" && tipoReceita !== null && (
            <div className="grid grid-cols-2 gap-2">
              <label className="cursor-pointer rounded-full bg-[var(--accent)] py-3 text-center font-bold text-[var(--on-accent)]">
                📎 Enviar arquivo
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  aria-label="Enviar arquivo da receita"
                  onChange={(e) => void aoEscolherArquivo(e.target.files?.[0])}
                />
              </label>
              <label className="cursor-pointer rounded-full bg-[var(--accent)] py-3 text-center font-bold text-[var(--on-accent)]">
                📷 Tirar foto
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  aria-label="Tirar foto da receita"
                  onChange={(e) => void aoEscolherArquivo(e.target.files?.[0])}
                />
              </label>
            </div>
            )}
            {modo === "manual" && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Lançamento manual (sem foto)</p>
                <BotaoInfo titulo="Lançamento manual">
                  <p>
                    Sem foto: escolha o medicamento da lista, informe a data de emissão
                    e o médico.
                  </p>
                  <p>
                    Pode lançar outra receita do mesmo medicamento, de outro médico —
                    cada uma fica registrada separada.
                  </p>
                </BotaoInfo>
              </div>
            )}
            {arquivo?.previewUrl && (
              <img
                src={arquivo.previewUrl}
                alt="Prévia da receita enviada"
                className="max-h-64 w-full rounded-xl object-contain ring-1 ring-[var(--border)]"
              />
            )}
            {arquivo && !arquivo.previewUrl && (
              <p className="text-sm font-medium">📄 {arquivo.nomeArquivo}</p>
            )}
            {avisoLeitura && (
              <p className="rounded-xl bg-[var(--bg)] px-3 py-2 text-sm font-medium" aria-live="polite">
                {lendo ? "⏳ " : "👀 "}
                {avisoLeitura}
              </p>
            )}
            {(modo === "manual" || arquivo) && (
              <>
                <div>
                  <label htmlFor="receita-medicamento" className="text-sm font-semibold">
                    Medicamento
                  </label>
                  <select
                    id="receita-medicamento"
                    value={medReceita}
                    onChange={(e) => aoEscolherMedicamentoReceita(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                  >
                    <option value="">Escolher…</option>
                    {controlados.map((m) => (
                      <option key={m.medicamento} value={m.medicamento}>
                        {m.medicamento}
                      </option>
                    ))}
                    {outrosAtivos.map((m) => (
                      <option key={m.medicamento} value={m.medicamento}>
                        {m.medicamento}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const med = cadastroPorNome.get(
                      medReceita.trim().toLowerCase(),
                    );
                    if (!ehSus(med) || !med) return null;
                    return (
                      <p className="mt-1.5 text-sm text-[var(--dim)]">
                        🏥 {med.medicamento} é Medicamento SUS (retirar no SUS): processo de{" "}
                        {processoSusMeses(med)} meses, receita{" "}
                        {receitaSusTipo(med)}. A validade abaixo já veio
                        ajustada e o vencimento do processo é atualizado ao
                        confirmar.
                      </p>
                    );
                  })()}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="receita-emissao" className="text-sm font-semibold">
                      Data de emissão
                    </label>
                    <input
                      id="receita-emissao"
                      type="date"
                      value={emissao}
                      onChange={(e) => setEmissao(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="receita-validade" className="text-sm font-semibold">
                      Validade (dias)
                    </label>
                    <input
                      id="receita-validade"
                      inputMode="numeric"
                      value={validade}
                      onChange={(e) => setValidade(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                    />
                  </div>
                </div>
                {venceCalculado && (
                  <p className="text-sm text-[var(--dim)]">
                    Vence em{" "}
                    <strong className="text-[var(--text)]">
                      {venceCalculado.toLocaleDateString("pt-BR")}
                    </strong>{" "}
                    (emissão + {validadeNum} dias)
                  </p>
                )}
                <div>
                  <label htmlFor="receita-medico" className="text-sm font-semibold">
                    Médico{modo === "foto" ? " (opcional)" : ""}
                  </label>
                  <input
                    id="receita-medico"
                    {...FIELDS.confirmarReceita.medico}
                    value={medico}
                    onChange={(e) => setMedico(e.target.value)}
                    placeholder="Ex.: Dra. Ana Souza"
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                  />
                </div>
                <label
                  htmlFor="receita-segunda-via"
                  className="flex cursor-pointer items-start gap-3 rounded-xl bg-[var(--bg)] px-3 py-3"
                >
                  <input
                    id="receita-segunda-via"
                    type="checkbox"
                    checked={segundaVia}
                    onChange={(e) => setSegundaVia(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent-strong)]"
                  />
                  <span>
                    <span className="font-semibold">Segunda via</span>
                    <span className="block text-sm text-[var(--dim)]">
                      Já usei esta receita e fiquei com a segunda via — como não está
                      escrito “segunda via”, consigo comprar de novo com ela.
                    </span>
                  </span>
                </label>
                {erroReceita && (
                  <p className="text-sm font-medium text-[var(--alerta-text)]">{erroReceita}</p>
                )}
                <button
                  type="submit"
                  disabled={confirmar.isPending || lendo}
                  className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
                >
                  {confirmar.isPending
                    ? "Salvando…"
                    : modo === "manual"
                      ? "Confirmar lançamento manual"
                      : "Confirmar e salvar receita"}
                </button>
                <p className="text-sm text-[var(--dim)]">
                  {modo === "manual"
                    ? "Ao confirmar, os dados entram na planilha como uma receita nova, sem apagar as outras do mesmo medicamento."
                    : `Ao confirmar, o arquivo vai para a pasta Receitas de ${CONFIG_PUBLICA.nomeQuemToma} no Drive (dentro da pasta do projeto) e os dados entram na planilha.`}
                </p>
              </>
            )}
            {modo === "foto" && !arquivo && erroReceita && (
              <p className="text-sm font-medium text-[var(--alerta-text)]">{erroReceita}</p>
            )}
          </form>
        )}
      </section>

      <CadastroSus dados={dados} acompanharOperacao={acompanharOperacao} />

      <section aria-label="Receitas de controlados" className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">
            Receitas de controlados{" "}
            <Selo variante="contagem">{gruposAtivos.length}</Selo>
          </h2>
          <BotaoInfo titulo="Receitas de controlados">
            <p>
              A lista é por medicamento, recolhida: aparece o nome do
              medicamento e as tags. Toque num medicamento para ver as
              receitas dele — emissão, médico, arquivo e ações.
            </p>
            <p>
              🖨️ <strong>Impressa:</strong> receita que o médico prescreve no
              consultório — levar o papel na hora da compra.
            </p>
            <p>
              📱 <strong>Digital:</strong> o médico envia pelo sistema Memed ou CRM; o
              arquivo fica salvo na pasta Receitas de {CONFIG_PUBLICA.nomeQuemToma},
              dentro da pasta do projeto no Drive — dá para visualizar ou baixar aqui.
            </p>
            <p>
              As receitas encerradas ficam num bloco separado, recolhido,
              no fim desta aba.
            </p>
          </BotaoInfo>
        </div>
        {sucesso && <p className="mt-2 text-sm font-medium text-[var(--ok-text)]">{sucesso}</p>}
        {erro && <p className="mt-2 text-sm font-medium text-[var(--alerta-text)]">{erro}</p>}
        {gruposAtivos.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">
            Nenhuma receita em aberto.
          </p>
        ) : (
          <ul className="mt-1 divide-y divide-[var(--border)]">
            {gruposAtivos.map((grupo) => grupoReceitas(grupo, false))}
          </ul>
        )}
      </section>

      {gruposEncerrados.length > 0 && (
        <section
          aria-label="Receitas encerradas"
          className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
        >
          <button
            type="button"
            aria-expanded={encerradasExpandido}
            aria-label={`${encerradasExpandido ? "Recolher" : "Expandir"} receitas encerradas`}
            onClick={() => setEncerradasExpandido((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <span className="text-lg font-bold">
              Receitas encerradas{" "}
              <Selo variante="contagem">{totalEncerradas}</Selo>
            </span>
            <span
              aria-hidden="true"
              className="shrink-0 text-xl font-bold text-[var(--accent-strong)]"
            >
              {encerradasExpandido ? "▾" : "▸"}
            </span>
          </button>
          {encerradasExpandido && (
            <ul className="mt-1 divide-y divide-[var(--border)]">
              {gruposEncerrados.map((grupo) => grupoReceitas(grupo, true))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

// Cadastro de Medicamentos SUS: processo em meses (padrão 6),
// receita mensal ou semestral e mês em que o processo atual vence.
// Grava nas colunas K-N da aba Medicações da planilha.
function CadastroSus({
  dados,
  acompanharOperacao,
}: {
  dados: Snapshot;
  acompanharOperacao: () => void;
}) {
  const queryClient = useQueryClient();
  const [expandido, setExpandido] = useState(false);
  const [medicamento, setMedicamento] = useState("");
  const [sus, setSus] = useState(false);
  const [processoMeses, setProcessoMeses] = useState("6");
  const [receitaSus, setReceitaSus] = useState<"mensal" | "semestral">(
    "semestral",
  );
  const [processoVence, setProcessoVence] = useState(""); // aaaa-mm
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const ativos = dados.medicacoes.filter(
    (m) => m.status.toLowerCase() === "ativo",
  );
  const doSus = ativos.filter((m) => ehSus(m));

  function aoEscolher(nome: string) {
    setMedicamento(nome);
    setErro("");
    setSucesso("");
    const med = dados.medicacoes.find((m) => m.medicamento === nome);
    setSus(ehSus(med));
    setProcessoMeses(String(processoSusMeses(med)));
    setReceitaSus(receitaSusTipo(med));
    const vence = med ? parseMesAno(med.processoSusVenceEm) : null;
    setProcessoVence(
      vence
        ? `${vence.getFullYear()}-${String(vence.getMonth() + 1).padStart(2, "0")}`
        : "",
    );
  }

  const salvar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      medicamento: string;
      sus: boolean;
      processoMeses: number;
      receitaSus: "mensal" | "semestral";
      processoVenceEm: string;
    }) => api.configurarMedicamentoSus(args),
    onSuccess: (_r, args) => {
      acompanharOperacao();
      setSucesso(
        args.sus
          ? `Cadastro do SUS de ${args.medicamento} a caminho da planilha: processo de ${args.processoMeses} meses, receita ${args.receitaSus}.`
          : `${args.medicamento} marcado como não retirar no SUS na planilha.`,
      );
      setErro("");
    },
    onError: () =>
      setErro("Não consegui salvar o cadastro do SUS. Tente de novo."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setSucesso("");
    if (!medicamento) {
      setErro("Escolha o medicamento.");
      return;
    }
    const meses = numeroPt(processoMeses);
    if (sus && (meses === null || meses <= 0 || !Number.isInteger(meses))) {
      setErro("Informe de quantos meses é o processo (padrão: 6).");
      return;
    }
    const vence = processoVence
      ? `${processoVence.slice(5, 7)}/${processoVence.slice(0, 4)}`
      : "";
    salvar.mutate({
      medicamento,
      sus,
      processoMeses: meses ?? 6,
      receitaSus,
      processoVenceEm: sus ? vence : "",
    });
  }

  return (
    <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={expandido}
          onClick={() => setExpandido((v) => !v)}
          className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
        >
          <span className="text-lg font-bold">🏥 Medicamentos SUS</span>
          <span
            aria-hidden="true"
            className="text-xl font-bold text-[var(--accent-strong)]"
          >
            {expandido ? "▾" : "▸"}
          </span>
        </button>
        {/* O ⓘ fica recolhido junto com a seção: só aparece ao expandir,
            na mesma linha do título — sem linha vazia quando recolhido. */}
        {expandido && (
          <BotaoInfo titulo="Medicamentos SUS">
            <p>
              Para Medicamento SUS (retirar no SUS), informe de quantos meses é o
              processo (padrão 6) e se a receita é mensal — uma receita nova todo mês —
              ou semestral — uma receita vale o processo inteiro.
            </p>
            <p>
              Na receita semestral, o aviso de renovação aparece no mês em que o
              processo vence, para levar a nova receita no mês seguinte.
            </p>
          </BotaoInfo>
        )}
      </div>
      {/* O resumo do processo dos Medicamentos SUS fica recolhido junto
          com o restante das informações, só aparece ao expandir. */}
      {expandido && doSus.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {doSus.map((med) => {
            const vence = processoSusVence(med, dados.receitas);
            return (
              <li key={med.medicamento}>
                <strong>{med.medicamento}</strong> · processo de{" "}
                {processoSusMeses(med)} meses · receita {receitaSusTipo(med)}
                {receitaSusTipo(med) === "semestral" && vence
                  ? ` · processo vence em ${rotuloMesAno(vence)} (nova receita em ${rotuloMesAno(somarMeses(vence, 1))})`
                  : receitaSusTipo(med) === "mensal"
                    ? " · levar uma receita todo mês"
                    : ""}
              </li>
            );
          })}
        </ul>
      )}
      {expandido && (
        <form onSubmit={enviar} className="mt-3 space-y-3">
          <div>
            <label htmlFor="sus-medicamento" className="text-sm font-semibold">
              Medicamento
            </label>
            <select
              id="sus-medicamento"
              value={medicamento}
              onChange={(e) => aoEscolher(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
            >
              <option value="">Escolher…</option>
              {ativos.map((m) => (
                <option key={m.medicamento} value={m.medicamento}>
                  {nomeComDose(m.medicamento, m.dose)}
                  {ehSus(m) ? " · SUS" : ""}
                </option>
              ))}
            </select>
          </div>
          <label
            htmlFor="sus-retirar-no-sus"
            className="flex cursor-pointer items-start gap-3 rounded-xl bg-[var(--bg)] px-3 py-3"
          >
            <input
              id="sus-retirar-no-sus"
              type="checkbox"
              aria-label="Retirar no SUS"
              checked={sus}
              onChange={(e) => setSus(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent-strong)]"
            />
            <span>
              <span className="font-semibold">Retirar no SUS</span>
              <span className="block text-sm text-[var(--dim)]">
                O medicamento é retirado pelo processo do SUS, com receita
                entregue na renovação.
              </span>
            </span>
          </label>
          {sus && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="sus-processo-meses"
                    className="text-sm font-semibold"
                  >
                    Processo (meses)
                  </label>
                  <input
                    id="sus-processo-meses"
                    {...FIELDS.configurarMedicamentoSus.processoMeses}
                    inputMode="numeric"
                    value={processoMeses}
                    onChange={(e) => setProcessoMeses(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sus-processo-vence"
                    className="text-sm font-semibold"
                  >
                    Processo vence em
                  </label>
                  <input
                    id="sus-processo-vence"
                    type="month"
                    value={processoVence}
                    onChange={(e) => setProcessoVence(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                  />
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold">Receita do SUS</p>
                <div
                  className="mt-1 grid grid-cols-2 gap-2"
                  role="group"
                  aria-label="Receita do SUS: mensal ou semestral"
                >
                  <button
                    type="button"
                    aria-pressed={receitaSus === "mensal"}
                    onClick={() => setReceitaSus("mensal")}
                    className={`rounded-full py-2.5 font-bold ${
                      receitaSus === "mensal"
                        ? "bg-[#dcfce7] text-[#166534] ring-2 ring-[#166534]"
                        : "bg-[var(--bg)] text-[var(--dim)]"
                    }`}
                  >
                    Mensal
                  </button>
                  <button
                    type="button"
                    aria-pressed={receitaSus === "semestral"}
                    onClick={() => setReceitaSus("semestral")}
                    className={`rounded-full py-2.5 font-bold ${
                      receitaSus === "semestral"
                        ? "bg-[#dcfce7] text-[#166534] ring-2 ring-[#166534]"
                        : "bg-[var(--bg)] text-[var(--dim)]"
                    }`}
                  >
                    Semestral
                  </button>
                </div>
                <p className="mt-1.5 text-sm text-[var(--dim)]" aria-live="polite">
                  {receitaSus === "mensal"
                    ? "Levar uma receita nova todo mês. O aviso aparece quando a receita do mês vence ou falta."
                    : "Uma receita vale o processo inteiro. O aviso aparece a partir do mês em que o processo vence, para levar a nova receita no mês seguinte."}
                </p>
              </div>
            </>
          )}
          {erro && <p className="text-sm font-medium text-[var(--alerta-text)]">{erro}</p>}
          {sucesso && (
            <p className="text-sm font-medium text-[var(--ok-text)]">{sucesso}</p>
          )}
          <button
            type="submit"
            disabled={salvar.isPending}
            className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            {salvar.isPending ? "Salvando…" : "Salvar cadastro do SUS"}
          </button>
        </form>
      )}
      {!expandido && sucesso && (
        <p className="mt-2 text-sm font-medium text-[var(--ok-text)]">{sucesso}</p>
      )}
    </section>
  );
}

// ---- Exames (requisições, aba Exames da planilha) ----
// Cada cadastro é uma requisição, que pode pedir vários exames. Não é
// agendado — é só chegar e ir — então o controle é status (pendente →
// realizado/cancelado) + vencimento da requisição (solicitação + validade,
// padrão 30 dias). Impressa: médico entrega no consultório, levar o papel
// ao laboratório. Digital: médico envia pelo Memed ou CRM, arquivo na
// pasta de exames do Drive. O resultado geralmente é consultado
// no site do laboratório e salvo em PDF, também nessa pasta.
function listaDeExames(exame: Exame): string[] {
  return exame.exames
    .split("\n")
    .map((linha) => linha.trim())
    .filter(Boolean);
}

function primeiroExame(exame: Exame): string {
  const lista = listaDeExames(exame);
  const primeiro = lista[0] ?? "Exames";
  return lista.length > 1 ? `${primeiro} (+${lista.length - 1})` : primeiro;
}

function vencimentoExame(exame: Exame): Date | null {
  const solicitacao = parseDataISO(exame.dataSolicitacao);
  return solicitacao ? somarDias(solicitacao, exame.validadeDias) : null;
}

function SeloTipoExame({ exame }: { exame: Exame }) {
  return exame.tipo === "impressa" ? (
    <Selo variante="impressa">🖨️ Impressa · levar o papel</Selo>
  ) : (
    <Selo variante="digital">
      📱 Digital{exame.requisicaoLink ? " · arquivo no Drive" : " · sem arquivo"}
    </Selo>
  );
}

const classeInputExame =
  "mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5";

function Exames({
  exames,
  acompanharOperacao,
}: {
  exames: Exame[];
  acompanharOperacao: () => void;
}) {
  const queryClient = useQueryClient();
  const agora = agoraSP();
  const hojeISO = paraISO(agora.data);
  const [sucesso, setSucesso] = useState("");
  const [erro, setErro] = useState("");

  // Cadastrar requisição: tipo sem pré-seleção (como nas receitas); o
  // envio de arquivo/foto só aparece depois de escolher o tipo.
  const [expandido, setExpandido] = useState(false);
  const [tipo, setTipo] = useState<TipoReceita | null>(null);
  const [arquivo, setArquivo] = useState<ArquivoReceita | null>(null);
  const [lendo, setLendo] = useState(false);
  const [avisoLeitura, setAvisoLeitura] = useState("");
  const [medico, setMedico] = useState("");
  const [dataSolicitacao, setDataSolicitacao] = useState(hojeISO);
  const [validade, setValidade] = useState("30");
  const [examesTexto, setExamesTexto] = useState("");
  const [preparo, setPreparo] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erroForm, setErroForm] = useState("");

  const pendentes = exames
    .filter((e) => e.status === "pendente")
    .sort((a, b) => {
      const va = vencimentoExame(a)?.getTime() ?? Infinity;
      const vb = vencimentoExame(b)?.getTime() ?? Infinity;
      return va - vb;
    });
  const realizados = exames
    .filter((e) => e.status === "realizado")
    .sort((a, b) =>
      (b.dataRealizacao ?? b.dataSolicitacao).localeCompare(
        a.dataRealizacao ?? a.dataSolicitacao,
      ),
    );
  const cancelados = exames.filter((e) => e.status === "cancelado");

  const cadastrar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      medico: string;
      dataSolicitacao: string;
      validadeDias: number;
      tipo: TipoReceita;
      exames: string;
      preparo: string;
      observacao: string;
      dataBase64?: string;
      mimeType?: string;
      nomeArquivo?: string;
    }) => api.cadastrarExame(args),
    onSuccess: (r, args) => {
      acompanharOperacao();
      setSucesso(
        `Registrando na planilha a requisição ${args.tipo} de ${args.medico} (vence em ${formatarDataISO(r.venceEm)})${
          args.dataBase64
            ? ` e salvando o arquivo na pasta Exames de ${CONFIG_PUBLICA.nomeQuemToma} no Drive…`
            : "…"
        } A lista atualiza aqui em instantes.`,
      );
      setErro("");
      setTipo(null);
      setArquivo(null);
      setAvisoLeitura("");
      setMedico("");
      setDataSolicitacao(hojeISO);
      setValidade("30");
      setExamesTexto("");
      setPreparo("");
      setObservacao("");
      setErroForm("");
      setExpandido(false);
    },
    onError: (e) =>
      setErroForm(
        e instanceof Error
          ? e.message
          : "Não consegui cadastrar a requisição. Confira e tente de novo.",
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dados"] }),
  });

  async function aoEscolherArquivo(arquivoEscolhido: File | undefined) {
    if (!arquivoEscolhido) return;
    setErroForm("");
    setSucesso("");
    if (arquivoEscolhido.size > 8 * 1024 * 1024) {
      setErroForm("Arquivo muito grande (máximo 8 MB). Tente uma foto menor.");
      return;
    }
    setLendo(true);
    setAvisoLeitura("Lendo a requisição…");
    try {
      const preparado = await prepararArquivo(arquivoEscolhido, true);
      setArquivo(preparado);
      if (preparado.leituraFalhou) {
        setAvisoLeitura(
          "Não consegui ler este PDF automaticamente. O arquivo fica anexado do mesmo jeito — preencha os dados abaixo e confirme.",
        );
        return;
      }
      const leitura = await api.lerRequisicaoExame({
        dataBase64: preparado.dataBase64,
        mimeType: preparado.mimeType,
        nomeArquivo: preparado.nomeArquivo,
        ...(preparado.paginasLeitura
          ? { paginas: preparado.paginasLeitura }
          : {}),
      });
      if (leitura.medico) setMedico(leitura.medico);
      const solicitacaoLida = parseDataBR(leitura.dataSolicitacao);
      if (solicitacaoLida) setDataSolicitacao(paraISO(solicitacaoLida));
      if (leitura.exames.length > 0) setExamesTexto(leitura.exames.join("\n"));
      if (leitura.preparo) setPreparo(leitura.preparo);
      if (leitura.lido && leitura.confianca === "alta" && !leitura.observacao) {
        setAvisoLeitura("Li os dados da requisição. Confira abaixo e confirme para salvar.");
      } else if (leitura.observacao) {
        setAvisoLeitura(`Confira com atenção: ${leitura.observacao}`);
      } else if (leitura.lido) {
        setAvisoLeitura("Confira os dados lidos abaixo antes de confirmar.");
      }
    } catch {
      setErroForm("Não consegui abrir esse arquivo. Tente outra foto ou arquivo.");
      setAvisoLeitura("");
    } finally {
      setLendo(false);
    }
  }

  const validadeNum = numeroPt(validade);
  const solicitacaoData = dataSolicitacao
    ? new Date(`${dataSolicitacao}T00:00:00`)
    : null;
  const venceCalculado =
    solicitacaoData && validadeNum !== null && validadeNum > 0
      ? somarDias(solicitacaoData, validadeNum)
      : null;

  function confirmarCadastro(evento: React.FormEvent) {
    evento.preventDefault();
    if (!tipo) {
      setErroForm("Escolha o tipo da requisição: impressa ou digital.");
      return;
    }
    if (!medico.trim()) {
      setErroForm("Informe o médico que solicitou os exames.");
      return;
    }
    if (!solicitacaoData) {
      setErroForm("Informe a data da solicitação.");
      return;
    }
    if (validadeNum === null || validadeNum <= 0 || !Number.isInteger(validadeNum)) {
      setErroForm("Informe a validade da requisição em dias.");
      return;
    }
    const lista = examesTexto
      .split("\n")
      .map((linha) => linha.trim())
      .filter(Boolean);
    if (lista.length === 0) {
      setErroForm("Informe os exames pedidos, um por linha.");
      return;
    }
    cadastrar.mutate({
      medico: medico.trim(),
      dataSolicitacao,
      validadeDias: validadeNum,
      tipo,
      exames: lista.join("\n"),
      preparo: preparo.trim(),
      observacao: observacao.trim(),
      ...(arquivo
        ? {
            dataBase64: arquivo.dataBase64,
            mimeType: arquivo.mimeType,
            nomeArquivo: arquivo.nomeArquivo,
          }
        : {}),
    });
  }

  const secao = (titulo: string, itens: Exame[], info?: ReactNode) =>
    itens.length > 0 ? (
      <section
        aria-label={titulo}
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">
            {titulo}{" "}
            <Selo variante="contagem">{itens.length}</Selo>
          </h2>
          {info}
        </div>
        <ul className="mt-1 divide-y divide-[var(--border)]">
          {itens.map((exame) => (
            <ExameItem
              key={exame.id}
              exame={exame}
              acompanharOperacao={acompanharOperacao}
            />
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={expandido}
            onClick={() => setExpandido((v) => !v)}
            className="flex flex-1 items-center justify-between gap-3 rounded-full bg-[var(--accent)] px-5 py-3 text-left font-bold text-[var(--on-accent)]"
          >
            <span className="text-lg">➕ Cadastrar exame</span>
            <span aria-hidden="true" className="text-xl">
              {expandido ? "▾" : "▸"}
            </span>
          </button>
          <BotaoInfo titulo="Como funcionam os exames">
            <p>
              Sem agendamento: é só chegar e ir ao laboratório. A requisição vale{" "}
              <strong>30 dias</strong> da solicitação (dá para ajustar).
            </p>
            <p>
              🖨️ <strong>Impressa:</strong> o médico entrega no consultório, levar o
              papel.
            </p>
            <p>
              📱 <strong>Digital:</strong> o médico envia pelo Memed ou CRM; o arquivo
              fica na pasta Exames de {CONFIG_PUBLICA.nomeQuemToma}, dentro da pasta
              do projeto no Drive.
            </p>
          </BotaoInfo>
        </div>
        {expandido && (
          <form onSubmit={confirmarCadastro} className="mt-3 space-y-3">
            <div>
              <p className="text-sm font-semibold">Tipo da requisição</p>
              <div
                className="mt-1 grid grid-cols-2 gap-2"
                role="group"
                aria-label="Tipo da requisição"
              >
                <button
                  type="button"
                  aria-pressed={tipo === "impressa"}
                  onClick={() => setTipo("impressa")}
                  className={`rounded-full py-2.5 font-bold ${
                    tipo === "impressa"
                      ? "bg-[#fef3c7] text-[#92400e] ring-2 ring-[#92400e]"
                      : "bg-[var(--bg)] text-[var(--dim)]"
                  }`}
                >
                  🖨️ Impressa (papel)
                </button>
                <button
                  type="button"
                  aria-pressed={tipo === "digital"}
                  onClick={() => setTipo("digital")}
                  className={`rounded-full py-2.5 font-bold ${
                    tipo === "digital"
                      ? "bg-[#dbeafe] text-[#1e40af] ring-2 ring-[#1e40af]"
                      : "bg-[var(--bg)] text-[var(--dim)]"
                  }`}
                >
                  📱 Digital (Memed/CRM)
                </button>
              </div>
              <p className="mt-1.5 text-sm text-[var(--dim)]" aria-live="polite">
                {tipo === null
                  ? "Escolha o tipo da requisição para continuar. A foto/arquivo é opcional."
                  : tipo === "impressa"
                    ? "Requisição que o médico entrega no consultório: leve o papel ao laboratório. A foto, se enviar, fica como cópia de referência na pasta de exames do Drive."
                    : `Requisição digital: o médico envia pelo sistema Memed ou CRM. Envie o arquivo para ele ficar salvo na pasta Exames de ${CONFIG_PUBLICA.nomeQuemToma} no Drive, com visualizar/baixar aqui.`}
              </p>
            </div>
            {tipo !== null && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="cursor-pointer rounded-full bg-[var(--accent)] py-3 text-center font-bold text-[var(--on-accent)]">
                    📎 Enviar arquivo
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="sr-only"
                      aria-label="Enviar arquivo da requisição de exames"
                      onChange={(e) => void aoEscolherArquivo(e.target.files?.[0])}
                    />
                  </label>
                  <label className="cursor-pointer rounded-full bg-[var(--accent)] py-3 text-center font-bold text-[var(--on-accent)]">
                    📷 Tirar foto
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      aria-label="Tirar foto da requisição de exames"
                      onChange={(e) => void aoEscolherArquivo(e.target.files?.[0])}
                    />
                  </label>
                </div>
                {arquivo?.previewUrl && (
                  <img
                    src={arquivo.previewUrl}
                    alt="Prévia da requisição de exames enviada"
                    className="max-h-64 w-full rounded-xl object-contain ring-1 ring-[var(--border)]"
                  />
                )}
                {arquivo && !arquivo.previewUrl && (
                  <p className="text-sm font-medium">📄 {arquivo.nomeArquivo}</p>
                )}
                {avisoLeitura && (
                  <p
                    className="rounded-xl bg-[var(--bg)] px-3 py-2 text-sm font-medium"
                    aria-live="polite"
                  >
                    {lendo ? "⏳ " : "👀 "}
                    {avisoLeitura}
                  </p>
                )}
                <div>
                  <label htmlFor="exame-medico" className="text-sm font-semibold">
                    Médico solicitante
                  </label>
                  <input
                    id="exame-medico"
                    {...FIELDS.cadastrarExame.medico}
                    value={medico}
                    onChange={(e) => setMedico(e.target.value)}
                    placeholder="Ex.: Dra. Ana Souza"
                    className={classeInputExame}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="exame-data" className="text-sm font-semibold">
                      Data da solicitação
                    </label>
                    <input
                      id="exame-data"
                      type="date"
                      value={dataSolicitacao}
                      onChange={(e) => setDataSolicitacao(e.target.value)}
                      className={classeInputExame}
                    />
                  </div>
                  <div>
                    <label htmlFor="exame-validade" className="text-sm font-semibold">
                      Validade (dias)
                    </label>
                    <input
                      id="exame-validade"
                      inputMode="numeric"
                      value={validade}
                      onChange={(e) => setValidade(e.target.value)}
                      className={classeInputExame}
                    />
                  </div>
                </div>
                {venceCalculado && (
                  <p className="text-sm text-[var(--dim)]">
                    Requisição vence em{" "}
                    <strong className="text-[var(--text)]">
                      {venceCalculado.toLocaleDateString("pt-BR")}
                    </strong>{" "}
                    (solicitação + {validadeNum} dias)
                  </p>
                )}
                <div>
                  <label htmlFor="exame-lista" className="text-sm font-semibold">
                    Exames pedidos (um por linha)
                  </label>
                  <textarea
                    id="exame-lista"
                    {...FIELDS.cadastrarExame.exames}
                    value={examesTexto}
                    onChange={(e) => setExamesTexto(e.target.value)}
                    rows={4}
                    placeholder={"Ex.:\nHemograma completo\nFerritina\nVitamina B12"}
                    className={classeInputExame}
                  />
                </div>
                <div>
                  <label htmlFor="exame-preparo" className="text-sm font-semibold">
                    Preparo (opcional)
                  </label>
                  <input
                    id="exame-preparo"
                    {...FIELDS.cadastrarExame.preparo}
                    value={preparo}
                    onChange={(e) => setPreparo(e.target.value)}
                    placeholder="Ex.: jejum de 8 horas"
                    className={classeInputExame}
                  />
                </div>
                <div>
                  <label htmlFor="exame-observacao" className="text-sm font-semibold">
                    Observação (opcional)
                  </label>
                  <input
                    id="exame-observacao"
                    {...FIELDS.cadastrarExame.observacao}
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Ex.: levar na próxima consulta"
                    className={classeInputExame}
                  />
                </div>
                {erroForm && (
                  <p className="text-sm font-medium text-[var(--alerta-text)]">{erroForm}</p>
                )}
                <button
                  type="submit"
                  disabled={cadastrar.isPending || lendo}
                  className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
                >
                  {cadastrar.isPending ? "Cadastrando…" : "Confirmar cadastro"}
                </button>
                <p className="text-sm text-[var(--dim)]">
                  {arquivo
                    ? `Ao confirmar, o arquivo vai para a pasta Exames de $${CONFIG_PUBLICA.nomeQuemToma} no Drive (dentro da pasta do projeto) e a requisição fica pendente aqui, com aviso antes de vencer.`
                    : "A requisição fica pendente aqui, com aviso antes de vencer. Dá para anexar a foto/arquivo depois, na lista abaixo."}
                </p>
              </>
            )}
            {tipo === null && erroForm && (
              <p className="text-sm font-medium text-[var(--alerta-text)]">{erroForm}</p>
            )}
          </form>
        )}
      </section>

      {sucesso && (
        <p className="rounded-[var(--radius)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--ok-text)]">
          {sucesso}
        </p>
      )}
      {erro && (
        <p className="rounded-[var(--radius)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--alerta-text)]">
          {erro}
        </p>
      )}

      {exames.length === 0 && (
        <section className="rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center">
          <p className="text-lg font-semibold">Nenhum exame cadastrado ainda</p>
          <p className="mt-2 text-sm text-[var(--dim)]">
            Quando um médico solicitar exames, cadastre a requisição aqui: médico, data da
            solicitação e os exames pedidos. O aviso aparece antes de a requisição vencer,
            e o resultado em PDF do site do laboratório pode ser guardado junto.
          </p>
          <button
            type="button"
            onClick={() => setExpandido(true)}
            className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]"
          >
            Cadastrar a primeira requisição
          </button>
        </section>
      )}

      {secao(
        "🧪 Exames pendentes",
        pendentes,
        <BotaoInfo titulo="Exames pendentes">
          <p>
            Sem agendamento: é só chegar e ir ao laboratório, levando a requisição
            impressa ou o arquivo da digital, antes de ela vencer.
          </p>
          <p>
            Depois de fazer, toque em “Realizei” no exame: o resultado em PDF do site
            do laboratório pode ser guardado junto, quando sair.
          </p>
        </BotaoInfo>,
      )}
      {secao("✅ Exames realizados", realizados)}
      {secao("Requisições canceladas", cancelados)}
    </div>
  );
}

function ExameItem({
  exame,
  acompanharOperacao,
}: {
  exame: Exame;
  acompanharOperacao: () => void;
}) {
  const queryClient = useQueryClient();
  const agora = agoraSP();
  const hojeISO = paraISO(agora.data);
  // Recolhido por padrão: só médico e vencimento; tocar expande o
  // resto (exames pedidos, preparo, arquivos e ações).
  const [expandido, setExpandido] = useState(false);
  const [painel, setPainel] = useState<"realizar" | "editar" | null>(null);
  const [confirmando, setConfirmando] = useState<"cancelar" | "excluir" | null>(
    null,
  );
  const [mensagem, setMensagem] = useState("");
  const [erroItem, setErroItem] = useState("");

  // Marcar como realizado
  const [dataRealizacao, setDataRealizacao] = useState(hojeISO);
  const [laboratorio, setLaboratorio] = useState(exame.laboratorio);
  const [arquivoResultado, setArquivoResultado] =
    useState<ArquivoReceita | null>(null);

  // Editar
  const [editMedico, setEditMedico] = useState(exame.medico);
  const [editData, setEditData] = useState(exame.dataSolicitacao);
  const [editValidade, setEditValidade] = useState(String(exame.validadeDias));
  const [editTipo, setEditTipo] = useState<TipoReceita>(exame.tipo);
  const [editExames, setEditExames] = useState(exame.exames);
  const [editPreparo, setEditPreparo] = useState(exame.preparo);
  const [editObservacao, setEditObservacao] = useState(exame.observacao);
  const [editLaboratorio, setEditLaboratorio] = useState(exame.laboratorio);
  const [editDataRealizacao, setEditDataRealizacao] = useState(
    exame.dataRealizacao ?? "",
  );

  const vence = vencimentoExame(exame);
  const dias = vence ? diasEntre(agora.data, vence) : null;
  const lista = listaDeExames(exame);

  const aoConcluir = (texto: string) => {
    acompanharOperacao();
    setMensagem(texto);
    setErroItem("");
    setPainel(null);
    setConfirmando(null);
  };
  const aoFalhar = (e: unknown) =>
    setErroItem(
      e instanceof Error ? e.message : "Não deu certo. Tente de novo.",
    );
  const aoTerminar = () =>
    queryClient.invalidateQueries({ queryKey: ["dados"] });

  const realizar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: async () => {
      if (arquivoResultado) {
        return api.anexarArquivoExame({
          id: exame.id,
          campo: "resultado",
          dataBase64: arquivoResultado.dataBase64,
          mimeType: arquivoResultado.mimeType,
          nomeArquivo: arquivoResultado.nomeArquivo,
          dataRealizacao,
          laboratorio: laboratorio.trim(),
        });
      }
      return api.marcarExameRealizado({
        id: exame.id,
        dataRealizacao,
        laboratorio: laboratorio.trim(),
      });
    },
    onSuccess: () =>
      aoConcluir(
        arquivoResultado
          ? `Registrando na planilha os exames como realizados e salvando o resultado na pasta Exames de ${CONFIG_PUBLICA.nomeQuemToma} no Drive…`
          : "Registrando na planilha os exames como realizados. Quando o resultado sair no site do laboratório, anexe o PDF aqui.",
      ),
    onError: aoFalhar,
    onSettled: aoTerminar,
  });

  const anexar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      campo: "requisicao" | "resultado";
      arquivo: ArquivoReceita;
    }) =>
      api.anexarArquivoExame({
        id: exame.id,
        campo: args.campo,
        dataBase64: args.arquivo.dataBase64,
        mimeType: args.arquivo.mimeType,
        nomeArquivo: args.arquivo.nomeArquivo,
      }),
    onSuccess: (_r, args) =>
      aoConcluir(
        args.campo === "requisicao"
          ? `Salvando a requisição na pasta Exames de ${CONFIG_PUBLICA.nomeQuemToma} no Drive…`
          : `Salvando o resultado na pasta Exames de ${CONFIG_PUBLICA.nomeQuemToma} no Drive…`,
      ),
    onError: aoFalhar,
    onSettled: aoTerminar,
  });

  const salvarEdicao = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (args: {
      medico: string;
      dataSolicitacao: string;
      validadeDias: number;
      tipo: TipoReceita;
      exames: string;
      preparo: string;
      observacao: string;
      laboratorio: string;
      dataRealizacao?: string;
    }) => api.atualizarExame({ id: exame.id, ...args }),
    onSuccess: () =>
      aoConcluir("Registrando as alterações na planilha. A lista atualiza aqui em instantes."),
    onError: aoFalhar,
    onSettled: aoTerminar,
  });

  const alterarStatus = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: (status: "pendente" | "cancelado") =>
      api.alterarStatusExame({ id: exame.id, status }),
    onSuccess: (_r, status) =>
      aoConcluir(
        status === "cancelado"
          ? "Registrando o cancelamento na planilha…"
          : "Registrando na planilha a requisição como pendente de novo…",
      ),
    onError: aoFalhar,
    onSettled: aoTerminar,
  });

  const excluir = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: () => api.excluirExame({ id: exame.id }),
    onSuccess: () =>
      aoConcluir("Excluindo o cadastro da planilha. A lista atualiza aqui em instantes."),
    onError: aoFalhar,
    onSettled: aoTerminar,
  });

  async function escolherArquivo(
    campo: "requisicao" | "resultado",
    arquivoEscolhido: File | undefined,
  ) {
    if (!arquivoEscolhido) return;
    setErroItem("");
    setMensagem("");
    if (arquivoEscolhido.size > 8 * 1024 * 1024) {
      setErroItem("Arquivo muito grande (máximo 8 MB). Tente um arquivo menor.");
      return;
    }
    try {
      const preparado = await prepararArquivo(arquivoEscolhido);
      anexar.mutate({ campo, arquivo: preparado });
    } catch {
      setErroItem("Não consegui abrir esse arquivo. Tente outro.");
    }
  }

  async function escolherResultadoRealizar(
    arquivoEscolhido: File | undefined,
  ) {
    if (!arquivoEscolhido) return;
    setErroItem("");
    if (arquivoEscolhido.size > 8 * 1024 * 1024) {
      setErroItem("Arquivo muito grande (máximo 8 MB). Tente um arquivo menor.");
      return;
    }
    try {
      setArquivoResultado(await prepararArquivo(arquivoEscolhido));
    } catch {
      setErroItem("Não consegui abrir esse arquivo. Tente outro.");
    }
  }

  function abrirEditar() {
    setEditMedico(exame.medico);
    setEditData(exame.dataSolicitacao);
    setEditValidade(String(exame.validadeDias));
    setEditTipo(exame.tipo);
    setEditExames(exame.exames);
    setEditPreparo(exame.preparo);
    setEditObservacao(exame.observacao);
    setEditLaboratorio(exame.laboratorio);
    setEditDataRealizacao(exame.dataRealizacao ?? "");
    setPainel(painel === "editar" ? null : "editar");
    setConfirmando(null);
  }

  function confirmarEdicao(evento: React.FormEvent) {
    evento.preventDefault();
    const validadeNum = numeroPt(editValidade);
    const listaEditada = editExames
      .split("\n")
      .map((linha) => linha.trim())
      .filter(Boolean);
    if (!editMedico.trim()) {
      setErroItem("Informe o médico solicitante.");
      return;
    }
    if (!editData) {
      setErroItem("Informe a data da solicitação.");
      return;
    }
    if (validadeNum === null || validadeNum <= 0 || !Number.isInteger(validadeNum)) {
      setErroItem("Informe a validade da requisição em dias.");
      return;
    }
    if (listaEditada.length === 0) {
      setErroItem("Informe os exames pedidos, um por linha.");
      return;
    }
    salvarEdicao.mutate({
      medico: editMedico.trim(),
      dataSolicitacao: editData,
      validadeDias: validadeNum,
      tipo: editTipo,
      exames: listaEditada.join("\n"),
      preparo: editPreparo.trim(),
      observacao: editObservacao.trim(),
      laboratorio: editLaboratorio.trim(),
      ...(exame.status === "realizado" && editDataRealizacao
        ? { dataRealizacao: editDataRealizacao }
        : {}),
    });
  }

  const badge =
    exame.status === "realizado" ? (
      <Selo variante="exameRealizado">
        Realizado
        {exame.dataRealizacao
          ? ` em ${formatarDataISO(exame.dataRealizacao)}`
          : ""}
      </Selo>
    ) : exame.status === "cancelado" ? (
      <Selo variante="exameCancelado">Cancelada</Selo>
    ) : (
      <Selo
        variante={
          dias === null || dias <= 7 ? "exameAlerta" : "exameVigente"
        }
      >
        {dias === null
          ? "Pendente"
          : dias < 0
            ? `Vencida há ${-dias}d`
            : dias === 0
              ? "Vence hoje"
              : `Vence em ${dias}d`}
      </Selo>
    );

  const botoesArquivo = (
    rotulo: string,
    link: string | null,
    campo: "requisicao" | "resultado",
  ) =>
    link ? (
      <>
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          aria-label={`Visualizar ${rotulo} dos exames de ${exame.medico}`}
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
        >
          👁️ Visualizar
        </a>
        <a
          href={linkDownloadDrive(link)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Baixar ${rotulo} dos exames de ${exame.medico}`}
          className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold"
        >
          ⬇️ Baixar
        </a>
      </>
    ) : (
      <label className="cursor-pointer rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold">
        📎 Anexar {rotulo.toLowerCase()}
        <input
          type="file"
          accept="image/*,application/pdf"
          className="sr-only"
          aria-label={`Anexar ${rotulo.toLowerCase()} dos exames de ${exame.medico}`}
          onChange={(e) => void escolherArquivo(campo, e.target.files?.[0])}
        />
      </label>
    );

  return (
    <li className={`py-3 ${exame.status === "cancelado" ? "opacity-50" : ""}`}>
      <button
        type="button"
        aria-expanded={expandido}
        aria-label={`${expandido ? "Recolher" : "Expandir"} exames de ${exame.medico}`}
        onClick={() => setExpandido((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="min-w-0">
          <span className="block font-semibold">{exame.medico}</span>
          <span className="block text-sm text-[var(--dim)]">
            {exame.status === "realizado"
              ? exame.dataRealizacao
                ? `realizado em ${formatarDataISO(exame.dataRealizacao)}`
                : "realizado"
              : vence
                ? `${dias !== null && dias < 0 ? "venceu" : "vence"} em ${vence.toLocaleDateString("pt-BR")}`
                : "sem vencimento"}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {badge}
          <span aria-hidden="true" className="text-xl text-[var(--dim)]">
            {expandido ? "▾" : "▸"}
          </span>
        </span>
      </button>
      {mensagem && (
        <p className="mt-2 text-sm font-medium text-[var(--ok-text)]">{mensagem}</p>
      )}
      {erroItem && (
        <p className="mt-2 text-sm font-medium text-[var(--alerta-text)]">{erroItem}</p>
      )}
      {expandido && (
        <>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {lista.map((nome, i) => (
          <li key={`${nome}-${i}`}>{nome}</li>
        ))}
      </ul>
      <p className="mt-1 text-sm text-[var(--dim)]">
        solicitado em {formatarDataISO(exame.dataSolicitacao)} · validade{" "}
        {exame.validadeDias} dias
        {exame.status === "pendente" && vence
          ? ` · vence em ${vence.toLocaleDateString("pt-BR")}`
          : ""}
        {exame.laboratorio ? ` · ${exame.laboratorio}` : ""}
      </p>
      {exame.preparo && (
        <p className="mt-2 rounded-xl bg-[#fef3c7] px-3 py-2 text-sm font-medium text-[#92400e]">
          ⚠️ Preparo: {exame.preparo}
        </p>
      )}
      {exame.observacao && (
        <p className="mt-1 text-sm text-[var(--dim)]">{exame.observacao}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <SeloTipoExame exame={exame} />
        {exame.resultadoLink && (
          <Selo variante="resultadoGuardado">Resultado guardado</Selo>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {botoesArquivo("Requisição", exame.requisicaoLink, "requisicao")}
        {(exame.status === "realizado" || exame.resultadoLink) &&
          botoesArquivo("Resultado", exame.resultadoLink, "resultado")}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {exame.status === "pendente" && (
          <button
            type="button"
            aria-expanded={painel === "realizar"}
            onClick={() => {
              setPainel(painel === "realizar" ? null : "realizar");
              setConfirmando(null);
            }}
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
          >
            ✅ Marcar como realizado
          </button>
        )}
        <button
          type="button"
          aria-expanded={painel === "editar"}
          onClick={abrirEditar}
          className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold"
        >
          ✏️ Editar
        </button>
        {exame.status === "pendente" &&
          (confirmando === "cancelar" ? (
            <>
              <button
                type="button"
                disabled={alterarStatus.isPending}
                onClick={() => alterarStatus.mutate("cancelado")}
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                Confirmar cancelamento
              </button>
              <button
                type="button"
                onClick={() => setConfirmando(null)}
                className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-semibold"
              >
                Voltar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmando("cancelar")}
              className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold"
            >
              Cancelar requisição
            </button>
          ))}
        {exame.status === "cancelado" && (
          <button
            type="button"
            disabled={alterarStatus.isPending}
            onClick={() => alterarStatus.mutate("pendente")}
            className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold disabled:opacity-50"
          >
            Reabrir como pendente
          </button>
        )}
      </div>

      {painel === "realizar" && exame.status === "pendente" && (
        <form
          className="mt-3 space-y-3 rounded-xl bg-[var(--bg)] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!dataRealizacao) {
              setErroItem("Informe a data em que os exames foram feitos.");
              return;
            }
            realizar.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor={`exame-realizado-data-${exame.id}`}
                className="text-sm font-semibold"
              >
                Data em que foi feito
              </label>
              <input
                id={`exame-realizado-data-${exame.id}`}
                type="date"
                value={dataRealizacao}
                onChange={(e) => setDataRealizacao(e.target.value)}
                className={classeInputExame}
              />
            </div>
            <div>
              <label
                htmlFor={`exame-laboratorio-${exame.id}`}
                className="text-sm font-semibold"
              >
                Laboratório (opcional)
              </label>
              <input
                id={`exame-laboratorio-${exame.id}`}
                {...FIELDS.marcarExameRealizado.laboratorio}
                value={laboratorio}
                onChange={(e) => setLaboratorio(e.target.value)}
                placeholder="Ex.: nome do laboratório"
                className={classeInputExame}
              />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">
              Resultado em PDF (opcional, do site do laboratório)
            </p>
            <label className="mt-1 inline-block cursor-pointer rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-bold ring-1 ring-[var(--border)]">
              📎 {arquivoResultado ? "Trocar arquivo" : "Anexar resultado"}
              <input
                type="file"
                accept="image/*,application/pdf"
                className="sr-only"
                aria-label={`Anexar resultado dos exames de ${exame.medico}`}
                onChange={(e) =>
                  void escolherResultadoRealizar(e.target.files?.[0])
                }
              />
            </label>
            {arquivoResultado && (
              <p className="mt-1 text-sm font-medium">
                📄 {arquivoResultado.nomeArquivo}
              </p>
            )}
            <p className="mt-1 text-sm text-[var(--dim)]">
              Sem o PDF agora, dá para anexar depois, quando o resultado sair no site
              do laboratório.
            </p>
          </div>
          <button
            type="submit"
            disabled={realizar.isPending}
            className="w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            {realizar.isPending ? "Salvando…" : "Confirmar realização"}
          </button>
        </form>
      )}

      {painel === "editar" && (
        <form
          className="mt-3 space-y-3 rounded-xl bg-[var(--bg)] p-3"
          onSubmit={confirmarEdicao}
        >
          <div>
            <label
              htmlFor={`exame-edit-medico-${exame.id}`}
              className="text-sm font-semibold"
            >
              Médico solicitante
            </label>
            <input
              id={`exame-edit-medico-${exame.id}`}
              {...FIELDS.atualizarExame.medico}
              value={editMedico}
              onChange={(e) => setEditMedico(e.target.value)}
              className={classeInputExame}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor={`exame-edit-data-${exame.id}`}
                className="text-sm font-semibold"
              >
                Data da solicitação
              </label>
              <input
                id={`exame-edit-data-${exame.id}`}
                type="date"
                value={editData}
                onChange={(e) => setEditData(e.target.value)}
                className={classeInputExame}
              />
            </div>
            <div>
              <label
                htmlFor={`exame-edit-validade-${exame.id}`}
                className="text-sm font-semibold"
              >
                Validade (dias)
              </label>
              <input
                id={`exame-edit-validade-${exame.id}`}
                inputMode="numeric"
                value={editValidade}
                onChange={(e) => setEditValidade(e.target.value)}
                className={classeInputExame}
              />
            </div>
          </div>
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label="Tipo da requisição"
          >
            <button
              type="button"
              aria-pressed={editTipo === "impressa"}
              onClick={() => setEditTipo("impressa")}
              className={`rounded-full py-2 font-bold ${
                editTipo === "impressa"
                  ? "bg-[#fef3c7] text-[#92400e] ring-2 ring-[#92400e]"
                  : "bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              🖨️ Impressa
            </button>
            <button
              type="button"
              aria-pressed={editTipo === "digital"}
              onClick={() => setEditTipo("digital")}
              className={`rounded-full py-2 font-bold ${
                editTipo === "digital"
                  ? "bg-[#dbeafe] text-[#1e40af] ring-2 ring-[#1e40af]"
                  : "bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              📱 Digital
            </button>
          </div>
          <div>
            <label
              htmlFor={`exame-edit-lista-${exame.id}`}
              className="text-sm font-semibold"
            >
              Exames pedidos (um por linha)
            </label>
            <textarea
              id={`exame-edit-lista-${exame.id}`}
              {...FIELDS.atualizarExame.exames}
              value={editExames}
              onChange={(e) => setEditExames(e.target.value)}
              rows={4}
              className={classeInputExame}
            />
          </div>
          <div>
            <label
              htmlFor={`exame-edit-preparo-${exame.id}`}
              className="text-sm font-semibold"
            >
              Preparo (opcional)
            </label>
            <input
              id={`exame-edit-preparo-${exame.id}`}
              {...FIELDS.atualizarExame.preparo}
              value={editPreparo}
              onChange={(e) => setEditPreparo(e.target.value)}
              className={classeInputExame}
            />
          </div>
          <div>
            <label
              htmlFor={`exame-edit-observacao-${exame.id}`}
              className="text-sm font-semibold"
            >
              Observação (opcional)
            </label>
            <input
              id={`exame-edit-observacao-${exame.id}`}
              {...FIELDS.atualizarExame.observacao}
              value={editObservacao}
              onChange={(e) => setEditObservacao(e.target.value)}
              className={classeInputExame}
            />
          </div>
          {exame.status === "realizado" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor={`exame-edit-realizado-${exame.id}`}
                  className="text-sm font-semibold"
                >
                  Data em que foi feito
                </label>
                <input
                  id={`exame-edit-realizado-${exame.id}`}
                  type="date"
                  value={editDataRealizacao}
                  onChange={(e) => setEditDataRealizacao(e.target.value)}
                  className={classeInputExame}
                />
              </div>
              <div>
                <label
                  htmlFor={`exame-edit-laboratorio-${exame.id}`}
                  className="text-sm font-semibold"
                >
                  Laboratório
                </label>
                <input
                  id={`exame-edit-laboratorio-${exame.id}`}
                  {...FIELDS.atualizarExame.laboratorio}
                  value={editLaboratorio}
                  onChange={(e) => setEditLaboratorio(e.target.value)}
                  className={classeInputExame}
                />
              </div>
            </div>
          )}
          <button
            type="submit"
            disabled={salvarEdicao.isPending}
            className="w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            {salvarEdicao.isPending ? "Salvando…" : "Salvar alterações"}
          </button>
          {exame.status === "realizado" && (
            <button
              type="button"
              disabled={alterarStatus.isPending}
              onClick={() => alterarStatus.mutate("pendente")}
              className="w-full rounded-full bg-[var(--surface)] py-2.5 font-bold ring-1 ring-[var(--border)] disabled:opacity-50"
            >
              Voltar para pendente
            </button>
          )}
          {confirmando === "excluir" ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={excluir.isPending}
                onClick={() => excluir.mutate()}
                className="rounded-full bg-[#a33b3b] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmando(null)}
                className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
              >
                Voltar
              </button>
              <p className="w-full text-sm text-[var(--dim)]">
                Só o cadastro sai daqui; arquivos já salvos no Drive continuam lá.
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmando("excluir")}
              className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-bold text-[var(--alerta-text)] ring-1 ring-[var(--border)]"
            >
              Excluir cadastro
            </button>
          )}
        </form>
      )}
        </>
      )}
    </li>
  );
}

function linhasInfusaoLista(infusao: Infusao): string[] {
  const config = infusao.config;
  if (!config) return [];
  const ultima = infusao.historico[0] ?? null;
  return [
    `• ${config.medicamento}${config.dose ? ` ${config.dose}` : ""} — infusão a cada ${config.intervaloSemanas} semanas`,
    `  ${config.local ? `${config.local} · ` : ""}sessão de ${formatarNumero(config.duracaoHoras)}h${ultima ? ` · última em ${formatarDataISO(ultima.data)}` : ""}${config.proximaData ? ` · próxima em ${formatarDataISO(config.proximaData)}${config.proximaHora ? ` às ${config.proximaHora}` : ""}` : ""}`,
  ];
}

function textoLista(dados: Snapshot, infusao: Infusao): string {
  const ativos = dados.medicacoes.filter((m) => m.status.toLowerCase() === "ativo");
  const diarios = ativos
    .filter((m) => m.frequencia.toLowerCase().startsWith("di"))
    .sort((a, b) => a.medicamento.localeCompare(b.medicamento, "pt-BR"));
  const semanais = ativos
    .filter((m) => m.frequencia.toLowerCase().startsWith("sem"))
    .sort((a, b) => a.medicamento.localeCompare(b.medicamento, "pt-BR"));
  const linha = (m: Medicacao) =>
    `• ${m.medicamento} — ${m.totalDia || descricaoDose(m)} (${descricaoDose(m)}; ${m.horarios})`;
  const infusaoLinhas = linhasInfusaoLista(infusao);
  return [
    CONFIG_PUBLICA.titulo,
    "",
    "Diários:",
    ...diarios.map(linha),
    "",
    "Semanais:",
    ...semanais.map(linha),
    ...(infusaoLinhas.length > 0
      ? ["", "Infusão (imunobiológico):", ...infusaoLinhas]
      : []),
  ].join("\n");
}

function Lista({ dados, infusao }: { dados: Snapshot; infusao: Infusao }) {
  const [aviso, setAviso] = useState("");
  // Cartão da lista como aparece na tela (título, grupos e infusão, sem os
  // botões): é ele que vira a imagem compartilhada.
  const cartaoRef = useRef<HTMLDivElement>(null);
  const ativos = dados.medicacoes.filter((m) => m.status.toLowerCase() === "ativo");
  const diarios = ativos
    .filter((m) => m.frequencia.toLowerCase().startsWith("di"))
    .sort((a, b) => a.medicamento.localeCompare(b.medicamento, "pt-BR"));
  const semanais = ativos
    .filter((m) => m.frequencia.toLowerCase().startsWith("sem"))
    .sort((a, b) => a.medicamento.localeCompare(b.medicamento, "pt-BR"));
  const texto = textoLista(dados, infusao);

  // A imagem da lista é uma só — Salvar, WhatsApp e E-mail usam o mesmo
  // PNG — e é a captura do cartão exatamente como ele aparece na tela
  // (mesmo layout, cores e textos), sem os botões. Se o aparelho não
  // conseguir capturar, cai para um desenho simples do mesmo conteúdo.
  async function capturarCartao(): Promise<File | null> {
    const no = cartaoRef.current;
    if (!no) return null;
    const largura = no.offsetWidth;
    const altura = no.offsetHeight;
    if (largura === 0 || altura === 0) return null;
    // Desenha o cartão medindo cada elemento e cada texto na posição em
    // que aparece na tela (mesma fonte, tamanho, peso, cor, divisórias e
    // alinhamento). Não usa captura via SVG embutido porque o Safari do
    // iPhone bloqueia esse caminho.
    const escala = 3;
    const margem = 16;
    const canvas = document.createElement("canvas");
    canvas.width = (largura + margem * 2) * escala;
    canvas.height = (altura + margem * 2) * escala;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.scale(escala, escala);
    // Fundo rosa igual ao da tela, em volta do cartão branco.
    ctx.fillStyle = "#fdeef3";
    ctx.fillRect(0, 0, largura + margem * 2, altura + margem * 2);

    const caixa = no.getBoundingClientRect();
    const relX = (x: number) => x - caixa.left + margem;
    const relY = (y: number) => y - caixa.top + margem;
    const estiloCartao = getComputedStyle(no);
    const raio = parseFloat(estiloCartao.borderTopLeftRadius) || 0;
    ctx.beginPath();
    ctx.roundRect(margem, margem, largura, altura, raio);
    ctx.fillStyle = estiloCartao.backgroundColor;
    ctx.fill();

    // Fundos e divisórias dos elementos internos, como estão na tela.
    const elementos = no.querySelectorAll("*");
    elementos.forEach((el) => {
      const estilo = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const fundo = estilo.backgroundColor;
      if (fundo && fundo !== "transparent" && fundo !== "rgba(0, 0, 0, 0)") {
        ctx.fillStyle = fundo;
        ctx.fillRect(relX(r.left), relY(r.top), r.width, r.height);
      }
      const bordas: [number, string, number, number, number, number][] = [
        [parseFloat(estilo.borderTopWidth), estilo.borderTopColor, r.left, r.top, r.width, parseFloat(estilo.borderTopWidth)],
        [parseFloat(estilo.borderBottomWidth), estilo.borderBottomColor, r.left, r.bottom - parseFloat(estilo.borderBottomWidth), r.width, parseFloat(estilo.borderBottomWidth)],
        [parseFloat(estilo.borderLeftWidth), estilo.borderLeftColor, r.left, r.top, parseFloat(estilo.borderLeftWidth), r.height],
        [parseFloat(estilo.borderRightWidth), estilo.borderRightColor, r.right - parseFloat(estilo.borderRightWidth), r.top, parseFloat(estilo.borderRightWidth), r.height],
      ];
      for (const [espessura, cor, x, y, w, h] of bordas) {
        if (espessura >= 0.5 && cor && cor !== "transparent") {
          ctx.fillStyle = cor;
          ctx.fillRect(relX(x), relY(y), w, h);
        }
      }
    });

    // Textos: cada palavra é medida na tela e as da mesma linha são
    // desenhadas juntas, na mesma posição, fonte e cor.
    const walker = document.createTreeWalker(no, NodeFilter.SHOW_TEXT);
    let textoNo: Node | null;
    while ((textoNo = walker.nextNode())) {
      const conteudo = textoNo.textContent ?? "";
      if (!conteudo.trim()) continue;
      const pai = textoNo.parentElement;
      if (!pai) continue;
      const estilo = getComputedStyle(pai);
      ctx.font = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
      ctx.fillStyle = estilo.color;
      ctx.textBaseline = "alphabetic";
      const palavras = [...conteudo.matchAll(/\S+/g)];
      interface Linha { texto: string; x: number; topo: number; alturaLinha: number }
      const linhas: Linha[] = [];
      for (const palavra of palavras) {
        const inicio = palavra.index ?? 0;
        const range = document.createRange();
        range.setStart(textoNo, inicio);
        range.setEnd(textoNo, inicio + palavra[0].length);
        const r = range.getBoundingClientRect();
        if (r.width === 0) continue;
        const ultima = linhas[linhas.length - 1];
        if (ultima && Math.abs(ultima.topo - r.top) < 2) {
          ultima.texto += ` ${palavra[0]}`;
          ultima.alturaLinha = Math.max(ultima.alturaLinha, r.height);
        } else {
          linhas.push({ texto: palavra[0], x: r.left, topo: r.top, alturaLinha: r.height });
        }
      }
      for (const linha of linhas) {
        const medida = ctx.measureText(linha.texto);
        const subida = medida.fontBoundingBoxAscent;
        const descida = medida.fontBoundingBoxDescent;
        const base =
          subida !== undefined && descida !== undefined
            ? relY(linha.topo) + (linha.alturaLinha - (subida + descida)) / 2 + subida
            : relY(linha.topo) + linha.alturaLinha * 0.8;
        ctx.fillText(linha.texto, relX(linha.x), base);
      }
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) return null;
    return new File([blob], "medicacoes.png", { type: "image/png" });
  }

  // Reserva: desenho simples do mesmo conteúdo, só se a captura do cartão
  // não funcionar neste aparelho.
  async function gerarImagemSimples(): Promise<File | null> {
    const linhas = texto.split("\n");
    const escala = 2;
    const largura = 820;
    const alturaLinha = 34;
    const altura = 90 + linhas.length * alturaLinha + 30;
    const canvas = document.createElement("canvas");
    canvas.width = largura * escala;
    canvas.height = altura * escala;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.scale(escala, escala);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, largura, altura);
    ctx.fillStyle = "#fdeef3";
    ctx.fillRect(0, 0, largura, 70);
    ctx.fillStyle = "#3d2c33";
    ctx.font = "bold 30px system-ui, sans-serif";
    ctx.fillText(CONFIG_PUBLICA.titulo, 32, 46);
    ctx.font = "21px system-ui, sans-serif";
    let y = 112;
    for (const linha of linhas.slice(1)) {
      if (
        linha === "Diários:" ||
        linha === "Semanais:" ||
        linha === "Infusão (imunobiológico):"
      ) {
        ctx.font = "bold 23px system-ui, sans-serif";
        ctx.fillStyle = "#c2436f";
      } else {
        ctx.font = "21px system-ui, sans-serif";
        ctx.fillStyle = "#3d2c33";
      }
      ctx.fillText(linha, 32, y, largura - 64);
      y += alturaLinha;
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) return null;
    return new File([blob], "medicacoes.png", { type: "image/png" });
  }

  async function gerarArquivoImagem(): Promise<{
    arquivo: File;
    igualATela: boolean;
  } | null> {
    try {
      const captura = await capturarCartao();
      if (captura) return { arquivo: captura, igualATela: true };
    } catch {
      // cai para o desenho simples abaixo
    }
    const simples = await gerarImagemSimples();
    return simples ? { arquivo: simples, igualATela: false } : null;
  }

  function baixarImagem(arquivo: File) {
    const url = URL.createObjectURL(arquivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = arquivo.name;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Compartilha a imagem pela folha do aparelho (é lá que se escolhe
  // WhatsApp ou E-mail). Devolve false se o aparelho não compartilha
  // arquivo, para o chamador baixar a imagem e abrir o destino.
  async function compartilharArquivo(arquivo: File): Promise<boolean> {
    if (!navigator.canShare?.({ files: [arquivo] })) return false;
    try {
      await navigator.share({ files: [arquivo] });
      return true;
    } catch (erro) {
      // Cancelou na folha: não baixa nem abre nada.
      if (erro instanceof DOMException && erro.name === "AbortError") return true;
      return false;
    }
  }

  async function salvarImagem() {
    const gerada = await gerarArquivoImagem();
    if (!gerada) return;
    if (await compartilharArquivo(gerada.arquivo)) return;
    baixarImagem(gerada.arquivo);
    setAviso(
      gerada.igualATela
        ? "Imagem da lista salva, igual à lista acima."
        : "Imagem da lista salva (versão simples: a captura da tela falhou neste aparelho).",
    );
  }

  async function compartilharImagem(destino: "WhatsApp" | "E-mail") {
    const gerada = await gerarArquivoImagem();
    if (!gerada) return;
    const arquivo = gerada.arquivo;
    setAviso(
      gerada.igualATela
        ? `Escolha ${destino} para enviar a imagem da lista, igual à lista acima.`
        : `Escolha ${destino} para enviar a imagem da lista (versão simples: a captura da tela falhou neste aparelho).`,
    );
    if (await compartilharArquivo(arquivo)) return;
    // Sem compartilhamento de arquivo neste aparelho: baixa a mesma imagem
    // e abre o destino para anexá-la (link de WhatsApp/e-mail não anexa).
    baixarImagem(arquivo);
    if (destino === "WhatsApp") {
      window.open("https://wa.me/", "_blank", "noopener,noreferrer");
      setAviso("Imagem da lista baixada. Anexe-a na conversa do WhatsApp.");
    } else {
      window.location.href = `mailto:?subject=${encodeURIComponent(CONFIG_PUBLICA.titulo)}`;
      setAviso("Imagem da lista baixada. Anexe-a ao e-mail.");
    }
  }

  const grupo = (titulo: string, itens: Medicacao[]) => (
    <div className="mt-4">
      <h3 className="font-bold text-[var(--accent-strong)]">{titulo}</h3>
      <ul className="mt-1 divide-y divide-[var(--border)]">
        {itens.map((m) => (
          <li key={m.medicamento} className="py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{m.medicamento}</span>
              <span className="text-lg font-extrabold">{m.totalDia}</span>
            </div>
            <p className="text-sm text-[var(--dim)]">
              {descricaoDose(m)} · {m.horarios}
              {m.controlado.toLowerCase() === "sim" ? " · controlado" : ""}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section aria-label="Lista de medicações" className="rounded-[var(--radius)] bg-[var(--surface)]">
      <div
        ref={cartaoRef}
        className="rounded-[var(--radius)] bg-[var(--surface)] p-5"
        style={
          {
            // O cartão da Lista não acompanha o tema: é ele que vira a
            // imagem compartilhada (Salvar/WhatsApp/E-mail), e a imagem
            // continua no rosa, fonte e tamanho de sempre.
            "--bg": "#fdeef3",
            "--surface": "#ffffff",
            "--text": "#3d2c33",
            "--dim": "#8a6b76",
            "--border": "#f6d7e0",
            "--accent": "#f9c5d5",
            "--accent-strong": "#c2436f",
            "--on-accent": "#5c1f36",
            "--text-xs": "12px",
            "--text-xs--line-height": "16px",
            "--text-sm": "14px",
            "--text-sm--line-height": "20px",
            "--text-base": "16px",
            "--text-base--line-height": "24px",
            "--text-lg": "18px",
            "--text-lg--line-height": "28px",
            "--text-xl": "20px",
            "--text-xl--line-height": "28px",
            "--text-2xl": "24px",
            "--text-2xl--line-height": "32px",
            color: "#3d2c33",
            fontFamily:
              'ui-rounded, system-ui, -apple-system, "Segoe UI", sans-serif',
            letterSpacing: "normal",
          } as CSSProperties
        }
      >
      <h2 className="text-lg font-bold">Lista para levar ao médico</h2>
      {grupo("Diários", diarios)}
      {grupo("Semanais", semanais)}
      {infusao.config && (
        <div className="mt-4">
          <h3 className="font-bold text-[var(--accent-strong)]">
            Infusão (imunobiológico)
          </h3>
          <ul className="mt-1 divide-y divide-[var(--border)]">
            <li className="py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">
                  {infusao.config.medicamento}
                  {infusao.config.dose ? ` ${infusao.config.dose}` : ""}
                </span>
                <span className="text-lg font-extrabold">
                  a cada {infusao.config.intervaloSemanas} semanas
                </span>
              </div>
              <p className="text-sm text-[var(--dim)]">
                {infusao.config.local ? `${infusao.config.local} · ` : ""}
                sessão de {formatarNumero(infusao.config.duracaoHoras)}h
                {infusao.historico[0]
                  ? ` · última em ${formatarDataISO(infusao.historico[0].data)}`
                  : ""}
                {infusao.config.proximaData
                  ? ` · próxima em ${formatarDataISO(infusao.config.proximaData)}${infusao.config.proximaHora ? ` às ${infusao.config.proximaHora}` : ""}`
                  : ""}
              </p>
            </li>
          </ul>
        </div>
      )}
      </div>
      <div className="px-5 pb-5">
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={salvarImagem}
          className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]"
        >
          💾 Salvar
        </button>
        <button
          type="button"
          onClick={() => void compartilharImagem("WhatsApp")}
          className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]"
        >
          💬 WhatsApp
        </button>
        <button
          type="button"
          onClick={() => void compartilharImagem("E-mail")}
          className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]"
        >
          ✉️ E-mail
        </button>
      </div>
      <div className="mt-2 flex justify-end">
        <BotaoInfo titulo="Enviar a lista">
          <p>
            Salvar, WhatsApp e E-mail enviam a mesma imagem: a lista acima, exatamente
            como aparece na tela.
          </p>
        </BotaoInfo>
      </div>
      {aviso && (
        <p className="mt-1 text-sm font-medium text-[var(--ok-text)]" aria-live="polite">
          {aviso}
        </p>
      )}
      </div>
    </section>
  );
}

type EstadoAtualizacao = ApiResponse<typeof api, "estadoAtualizacaoAssistente">;

function formatarDesde(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

// Botão + estado da atualização do assistente (skill). O estado fica
// guardado no servidor: fechar e reabrir mostra andamento/resultado até
// ser visto. Executor 1.2.1: cada passo registra progresso (etapa); sem
// progresso por 10 min o vigia no servidor retoma sozinho com executor
// novo e, esgotadas as retomadas, marca erro com motivo e saída —
// nunca "em andamento" sem ninguém rodando.
function AtualizacaoAssistente() {
  const queryClient = useQueryClient();
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: ["atualizacao-assistente"],
    queryFn: () => api.estadoAtualizacaoAssistente({}),
    // Sem busca sozinha (foco, reconexão, remontagem, invalidação):
    // só o acompanhamento de uma verificação/atualização em andamento
    // pedida nesta tela consulta de novo, pelo refetchInterval abaixo.
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Consulta enquanto houver andamento, mesmo sem progresso: é essa
    // leitura que aciona o vigia no servidor para retomar ou encerrar
    // a execução — nunca "em andamento" sem ninguém rodando.
    refetchInterval: (q) => {
      const s = q.state.data;
      return s && (s.status === "verificando" || s.status === "em_andamento")
        ? 8000
        : false;
    },
  });
  const estado: EstadoAtualizacao | undefined = consulta.data;
  const aoTerminar = (novo: EstadoAtualizacao) => {
    queryClient.setQueryData(["atualizacao-assistente"], novo);
  };
  const verificar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: () => api.verificarAtualizacaoAssistente({}),
    onSuccess: aoTerminar,
    onError: (e) => setErroLocal(e instanceof Error ? e.message : "Não deu certo."),
  });
  const aplicar = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: () => api.aplicarAtualizacaoAssistente({}),
    onSuccess: aoTerminar,
    onError: (e) => setErroLocal(e instanceof Error ? e.message : "Não deu certo."),
  });
  const visto = useMutation({
    // Sem invalidação automática do SDK: sucesso de mutação não pode
    // marcar as consultas como velhas nem fazer a tela buscar sozinha.
    meta: { skipAutoInvalidate: true },
    mutationFn: () => api.marcarResultadoAtualizacaoVisto({}),
    onSuccess: aoTerminar,
    onError: (e) => setErroLocal(e instanceof Error ? e.message : "Não deu certo."),
  });
  const ocupado = verificar.isPending || aplicar.isPending;
  const mostrarCartao =
    estado !== undefined &&
    estado.status !== "nenhuma" &&
    (!estado.resultadoVisto ||
      estado.status === "verificando" ||
      estado.status === "em_andamento");

  return (
    <div id="atualizacao-assistente" className="mt-3">
      <button
        type="button"
        onClick={() => {
          setErroLocal(null);
          verificar.mutate();
        }}
        disabled={ocupado || estado?.status === "verificando"}
        className="rounded-full bg-[var(--surface)] px-5 py-2.5 font-semibold disabled:opacity-50"
      >
        {verificar.isPending || estado?.status === "verificando"
          ? "Verificando no repositório…"
          : "Verificar atualização do assistente"}
      </button>
      {erroLocal && <p className="mt-2 text-sm text-[var(--alerta-text)]">{erroLocal}</p>}
      {mostrarCartao && estado && (
        <section
          aria-live="polite"
          className="mx-auto mt-3 max-w-md rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left"
        >
          {estado.status === "verificando" && !estado.travada && (
            <p>⏳ Verificando a versão publicada no repositório…</p>
          )}
          {estado.status === "concluida" && (
            <>
              <p className="font-semibold">
                ✅ Você já está na versão mais recente do assistente.
              </p>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Versão instalada: {estado.versaoInstalada} · publicada:{" "}
                {estado.versaoPublicada ?? estado.versaoInstalada}
              </p>
            </>
          )}
          {estado.status === "nova_disponivel" && (
            <>
              <p className="font-semibold">
                Tem versão nova do assistente: {estado.versaoPublicada} (a sua é a{" "}
                {estado.versaoInstalada}).
              </p>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Versão instalada: {estado.versaoInstalada} · publicada:{" "}
                {estado.versaoPublicada}
              </p>
              {estado.resumo && <p className="mt-2 text-sm">O que mudou: {estado.resumo}</p>}
              <p className="mt-2 text-sm text-[var(--dim)]">
                Seus dados, escolhas e rotinas ficam como estão.
              </p>
            </>
          )}

          {(estado.status === "concluida" ||
            estado.status === "nova_disponivel" ||
            estado.status === "erro") &&
            estado.compatibilidade && (
              <p className="mt-2 text-sm text-[var(--dim)]">
                {estado.compativel ? "✅ Compatibilidade aprovada" : "⛔ Incompatível"} —
                skill instalada {estado.versaoInstalada} · skill publicada{" "}
                {estado.versaoPublicada ?? "?"} · esquema da planilha{" "}
                {estado.esquemaPlanilha ?? "não confirmado"} · tela {estado.versaoTela} ·
                papel {estado.papel} · código do fonte {estado.codigoFonte}
                {estado.atualizadoEm
                  ? ` (conferido em ${formatarDesde(estado.atualizadoEm)}, horário de São Paulo)`
                  : ""}
                .
              </p>
            )}
          {estado.status === "em_andamento" && !estado.travada && (
            <p>
              ⏳ Atualização para a versão {estado.versaoPublicada} em andamento desde{" "}
              {formatarDesde(estado.iniciadoEm)} (horário de São Paulo)
              {estado.etapa ? (
                <>
                  {" "}
                  — agora: <strong>{estado.etapa}</strong> (último progresso às{" "}
                  {formatarDesde(estado.atualizadoEm)})
                </>
              ) : null}
              . Pode fechar e reabrir: o andamento e o resultado aparecem aqui, sem tocar
              de novo. Se parar sem progresso, retoma sozinha ou encerra aqui com o motivo.
            </p>
          )}
          {estado.travada && (
            <>
              <p className="font-semibold">
                ⚠️ A atualização
                {estado.versaoPublicada ? ` para a versão ${estado.versaoPublicada}` : ""}{" "}
                está sem progresso desde {formatarDesde(estado.atualizadoEm)} (horário de
                São Paulo){estado.etapa ? ` — parou em: ${estado.etapa}` : ""}.
              </p>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Nada fica “em andamento” sem ninguém rodando: ela retoma sozinha agora; se
                não der, encerra aqui com o motivo e a saída, sem precisar pedir na
                conversa.
              </p>
            </>
          )}
          {estado.status === "erro" && (
            <p>⚠️ {estado.erro ?? "A atualização não deu certo. Nada foi alterado."}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {estado.status === "nova_disponivel" && (
              <button
                type="button"
                onClick={() => aplicar.mutate()}
                disabled={ocupado}
                className="rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                {aplicar.isPending ? "Iniciando…" : "Atualizar agora"}
              </button>
            )}
            {(estado.travada || estado.status === "erro") && (
              <button
                type="button"
                onClick={() => {
                  setErroLocal(null);
                  if (estado.status === "erro" || estado.travada) aplicar.mutate();
                  else verificar.mutate();
                }}
                disabled={ocupado}
                className="rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                Tentar de novo
              </button>
            )}
            {estado.status !== "em_andamento" && estado.status !== "verificando" && (
              <button
                type="button"
                onClick={() => visto.mutate()}
                disabled={visto.isPending}
                className="rounded-full bg-[var(--bg)] px-4 py-2 font-semibold text-[var(--accent-strong)] disabled:opacity-50"
              >
                {estado.status === "nova_disponivel" ? "Agora não" : "Entendi"}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Sobre({
  infusao,
  fechar,
}: {
  dados: Snapshot | null;
  infusao: Infusao;
  exames: Exame[];
  fechar: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sobre este assistente"
      className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg)]"
    >
      <div className="mx-auto w-full max-w-2xl px-4 py-6 pb-safe">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">ℹ️ Sobre este assistente</h2>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar o Sobre"
            className="rounded-full bg-[var(--surface)] px-4 py-2 font-bold"
          >
            Fechar
          </button>
        </div>
        <section className="mt-4 space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-5 leading-relaxed">
          <p>
            {QUEM_CUIDA
              ? `Este é o painel de ${CONFIG_PUBLICA.nomeQuemCuida} (quem cuida) para acompanhar as medicações de ${CONFIG_PUBLICA.nomeQuemToma}: os blocos do dia, o estoque, as receitas de controlados e a lista para levar ao médico.`
              : "Este é o seu painel de medicações: os blocos do dia, o estoque, as receitas de controlados e a lista para levar ao médico. O Estoque aqui é somente leitura — registrar compra e corrigir saldo ficam com quem cuida."}
          </p>
          <p>
            <strong>De onde vêm os dados:</strong> da planilha Google compartilhada
            &ldquo;{CONFIG_PUBLICA.nomePlanilha}&rdquo;, que é a fonte da verdade — inclusive dos
            exames e da infusão, nas abas próprias da planilha. Esta tela mostra um
            retrato dela e relê a planilha ao abrir e algumas vezes ao dia. Registrar uma compra,
            lançar uma receita — com foto/arquivo ou manualmente, informando medicamento,
            emissão, médico, se é segunda via e o tipo — ou encerrar uma receita aqui escreve
            na planilha, sem apagar nada do histórico fora da retenção de registros
            configurada na manutenção das Configurações. Pode haver mais de uma receita do mesmo
            medicamento, de médicos diferentes. Receita <strong>impressa</strong> é a que o
            médico prescreve no consultório e precisa levar o papel na hora da compra; receita{" "}
            <strong>digital</strong> é a que o médico envia pelo sistema Memed ou CRM, com o
            arquivo salvo na pasta Receitas de {CONFIG_PUBLICA.nomeQuemToma},
            dentro da pasta do projeto no Drive, e pode ser visualizada ou baixada na aba
            Receitas. Ao enviar a foto ou o PDF da receita, os dados são lidos e os campos
            vêm preenchidos para conferência antes de confirmar. Na aba Receitas, a
            listagem é por medicamento e recolhida, como em Exames: recolhido aparece o
            nome do medicamento e as tags; tocar expande as receitas dele. As receitas
            encerradas ficam num bloco separado, recolhido, no fim da aba.
          </p>
          <p>
            <strong>Infusão de imunobiológico:</strong>{" "}
            {infusao.config
              ? `o ${infusao.config.medicamento}${infusao.config.dose ? ` (${infusao.config.dose})` : ""} não é estoque nem compra — é ciclo: a cada ${infusao.config.intervaloSemanas} semanas, sessão de ${infusao.config.duracaoHoras} horas${infusao.config.local ? ` no ${infusao.config.local}` : ""}.`
              : "o medicamento da infusão não é estoque nem compra — é ciclo, com intervalo e local cadastrados na planilha."}{" "}
            Por enquanto o controle é só de agenda: o cartão na tela Hoje mostra a próxima
            infusão e, expandido, os detalhes do ciclo e os controles para consultar a
            agenda ou informar a nova data manualmente — a data da próxima sempre é lançada
            na agenda. Sem data confirmada, a tela mostra a estimativa (última + intervalo)
            marcada como estimativa. A infusão também entra na lista para levar ao médico.
          </p>
          <p>
            <strong>Exames:</strong> cada cadastro da aba Exames é uma requisição — médico
            solicitante, data da solicitação e a lista de exames pedidos. Não é agendado:
            é só chegar e ir ao laboratório, então o controle é o vencimento da requisição
            (30 dias da solicitação, ajustável no cadastro) e o status, de pendente para
            realizado. Requisição <strong>impressa</strong> é a que o médico entrega no
            consultório, para levar o papel; <strong>digital</strong> é a que ele envia
            pelo Memed ou CRM. Foto/arquivo da requisição e o resultado em PDF, baixado do
            site do laboratório, ficam salvos na pasta Exames de {CONFIG_PUBLICA.nomeQuemToma}, dentro da
            pasta do projeto no Drive, e podem ser visualizados ou baixados na aba Exames.
            Ao enviar a foto ou o PDF da requisição, médico, data, exames e preparo são
            lidos e os campos vêm preenchidos para conferência antes de confirmar.
            Requisição pendente vencendo em até 10 dias aparece recolhida nos avisos da
            tela Hoje, em &ldquo;Exames para fazer&rdquo;.
          </p>
          <p>
            <strong>Baixa diária:</strong> toda noite o consumo do dia é lançado na planilha
            considerando que todos os medicamentos foram tomados (os semanais só no dia deles;
            medicamento em frasco, marcado &ldquo;a conferir&rdquo;, fica fora da conta de
            comprimidos). Se um dia for
            diferente, o estoque pode ficar um pouco fora do real até a próxima contagem.
          </p>
          <p>
            <strong>Alertas:</strong> os avisos da tela Hoje seguem regra fechada, igual nos
            dois lados, agrupados por tipo com a contagem de cada grupo: receitas para
            resolver (sem registro ou vencida), receita vencendo (10 e 5 dias antes), estoque
            (14, 3 e 0 dias; item &ldquo;a conferir&rdquo; não entra, fica só no Estoque),
            exame pendente vencendo em até 10 dias, infusão nos 7 dias anteriores e processo
            SUS a partir do mês do vencimento. Medicamento SUS (retirar no SUS) tem cadastro próprio (aba Receitas):
            processo em meses (padrão 6) e receita mensal ou semestral. Na mensal, o aviso
            é da receita do mês; na semestral, o aviso de renovação
            aparece a partir do mês em que o processo vence, para levar a nova receita no
            mês seguinte.
          </p>
          <p>
            <strong>Confirmação e notificação:</strong> na tela Hoje, cada bloco com
            confirmação configurada pode ser confirmado como tomado ou não tomado, com
            conferência antes de registrar; o registro vai para a aba Confirmações da
            planilha, com data, bloco, horário da resposta e quem registrou. Nas
            Configurações de quem cuida, cada bloco tem lembrete, confirmação e aviso a
            quem cuida configuráveis, com os tempos de aviso e de retorno do “ainda não”;
            mexer nos interruptores é edição local e o botão “Salvar e aplicar” grava
            todas as alterações de uma vez na planilha, valendo pros dois lados. Se o serviço estiver
            ligado e o bloco tiver aviso a quem cuida, a falta de confirmação gera aviso
            para quem cuida aqui no Muse — sem e-mail. A pausa de quem toma vence a
            configuração: pausado, nenhum lembrete ou aviso sai. No menu
            Medicações, ao lado das Configurações, fica a listagem dos
            medicamentos cadastrados — dose, cp por dose, intervalo, horário
            de início e horários —, o cadastro de medicação nova e a edição
            de cada cadastro, com os horários calculados do intervalo +
            horário de início e mostrados para conferência antes de salvar;
            nome já cadastrado não grava de novo. Desativar é o
            interruptor “Medicamento ativo” dentro do Editar (ligado =
            ativo): desligar e salvar marca o medicamento inativo (sai da
            Hoje, dos lembretes e dos avisos, histórico e estoque
            preservados); inativos ficam recolhidos na listagem, com
            reativar e excluir definitivo — excluir só em inativo, com
            confirmação mostrando o nome, apaga a linha do cadastro. O
            interruptor “Fica com quem toma”, no cadastro e na edição,
            marca o medicamento que fica com quem toma: a tag aparece só
            para quem cuida, na listagem, e ele não entra na tela Separar
            medicamentos (menu ao lado de Medicações e Configurações, só
            de quem cuida), onde quem cuida seleciona quantos dias quiser
            de uma vez — hoje já vem selecionado, sem limite de dias —
            com a lista por medicamento, mais horários primeiro, um
            checkbox por dia selecionado à direita de cada bloco
            (semanais só aparecem quando o dia deles está selecionado,
            com o bloco destacado em azul-céu e só o checkbox desse
            dia). Marcar e desmarcar é edição local: o botão Salvar,
            fixo no rodapé da tela, grava tudo de uma vez na aba
            Separações da planilha (desmarcar apaga o registro; os
            registros ficam guardados pelo prazo da retenção) e só
            mostra “Salvo” depois
            que a releitura confirma; sair da tela com alterações não
            salvas pede confirmação. A tela Hoje dos dois lados mostra até que
            dia há remédio separado completo e avisa, nos dois lados,
            quando amanhã ainda não está separado. Nas duas
            telas, medicamento controlado ganha a tag Controlado,
            medicamento do SUS ganha a tag SUS, e quem
            está nos avisos de receita por vencer ou sem receita vigente
            (os mesmos Avisos da tela Hoje) fica com o bloco inteiro em
            vermelho fraco e o aviso escrito embaixo do nome. Cada tag
            (Diária, Semanal, Controlado, SUS, Fica com quem toma, Ativo,
            Inativo e os demais selos) tem uma cor própria, sem repetir, e
            a mesma cor em todas as telas, com o nome sempre com a
            primeira letra maiúscula.
          </p>
          <p>
            <strong>Retenção de registros:</strong> na manutenção das
            Configurações (só quem cuida), cada tabela que cresce —
            Separações, Confirmações e Movimentos — tem interruptor e
            dias para manter, com edição local e botão “Salvar e
            aplicar retenção”, que grava na planilha e já aplica a
            limpeza. Padrões: Separações 7 dias, Confirmações 90 dias
            e Movimentos 1 dia (só hoje, exclui o dia anterior;
            escolher 7 mantém a última semana). Depois, a limpeza roda
            nas gravações de cada tabela. Nos Movimentos, o saldo de
            cada medicamento é consolidado numa linha de saldo de
            abertura antes de apagar o que passou do prazo, e a
            limpeza só conta como feita com a releitura conferindo os
            saldos iguais — o saldo não muda. Apagar é definitivo.
          </p>
          <p>
            <strong>Backup da planilha:</strong> nas Configurações de
            quem cuida, a seção Backup da planilha copia a planilha
            inteira para a pasta do projeto no Drive, com a data no
            nome. O backup automático vem desligado por padrão;
            ligando, dá para escolher se ele roda Diário, Semanal ou
            Mensal e por quantos dias manter os backups (padrão:
            Semanal, 30 dias), com edição local e botão “Salvar e
            aplicar backup”. O botão “Fazer backup agora” faz a cópia
            manual na hora, mesmo com o automático desligado. Ao
            fazer um backup, os automáticos mais antigos que os dias
            configurados vão para a lixeira do Drive — backup manual
            nunca é apagado nessa limpeza.
          </p>
          <p>
            <strong>Privacidade e limites:</strong> os dados ficam na planilha compartilhada e
            neste painel. O painel registra a confirmação que a pessoa faz, mas não substitui a
            orientação médica: ele só organiza horários, estoque e receitas a partir do que está
            cadastrado. Dose ou horário errados na planilha aparecem errados aqui — a correção é
            sempre no cadastro, com o médico.
          </p>
        </section>

        <p className="pt-6 text-center text-sm text-[var(--dim)]">
          Assistente de Medicações · versão {CONFIG_PUBLICA.versao} · código{" "}
          {CONFIG_PUBLICA.codigoFonte} · {CONFIG_PUBLICA.dataVersao}
          <br />
          idealizado por {CONFIG_PUBLICA.nomeQuemCuida}
        </p>
      </div>
    </div>
  );
}
