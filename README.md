# Assistente de Medicações — skill para o Muse

Assistente de medicações com planilha Google como fonte da verdade:
lembretes por bloco de horário com confirmação registrada, estoque com
alertas, receitas, exames, medicamento retirado no SUS e infusão de
imunobiológico como controle de agenda. Instala do zero ou a partir do
link de uma planilha existente já compartilhada.

Versão atual: **1.4.0** · código de conferência da tela: **9dc39835** ·
esquema da planilha: **v3.1**.

## Quem cuida / quem toma

A instalação pergunta: "Você é quem cuida ou quem toma a medicação?" e
pede os nomes dos dois. É um parâmetro único do mesmo código:

- **Quem cuida** acompanha outra pessoa: Estoque com registrar compra
  e corrigir saldo, área Administração com ligar/desligar o serviço de
  notificação de confirmação, dono das rotinas por padrão.
- **Quem toma** é a dona da tela e dos dados: Estoque somente leitura,
  cadastra receitas e exames, confirma doses, pausa lembretes.
  Registro na tela fica pendente de conferência na conversa.

A linha "Quem cuida: <nome> - Quem toma: <nome>" destaca quem está
usando aquela tela. O Space se chama só "Medicações".

## Código-fonte único da tela

A tela tem código-fonte de referência em `tela/`. Instalar e atualizar
é copiar esse fonte exatamente, nunca reconstruir a partir de texto —
os dois lados rodam o mesmo programa, mudando só a configuração
(papel, nomes, IDs). O rodapé mostra versão e código de conferência
do fonte; divergência de código entre os lados significa atualização
incompleta.

## Como instalar

Envie esta mensagem ao seu Muse, trocando os links e o papel:

> Instala a skill deste repositório: [link deste repositório]. Meu
> papel é quem toma; quem cuida é [nome]. Depois configura o
> assistente das minhas medicações usando a minha planilha: [link da
> planilha]. Faz um passo de cada vez, me mostra o resultado de cada
> um e não altera nada na planilha sem eu confirmar.

Sem planilha ainda, peça o modo do zero: o instalador pergunta os
nomes, cria a planilha e cadastra os medicamentos um a um com você.

## Confirmação e notificação, sem e-mail

Quem toma confirma cada bloco na tela; o registro vai para a aba
Confirmações da planilha compartilhada. Do lado de quem cuida, uma
rotina confere nos horários combinados (padrão 09:30 e 15:30): sem
confirmação registrada, o Muse de quem cuida avisa no chat dele; com
confirmação, silêncio. O serviço liga e desliga na área Administração
de quem cuida. O conteúdo do aviso é escolha de quem toma.

## O que o instalador faz

1. Pergunta o papel — quem cuida ou quem toma — e os nomes dos dois.
2. Modo do zero ou dados existentes pelo link da planilha, validando
   sem escrever nada.
3. Pede as conexões: Google Planilhas e Drive são obrigatórios;
   Agenda e Apple Saúde são opcionais e só entram com o seu sim.
4. Cria a tela copiando o fonte de `tela/`, com Hoje, Estoque,
   Receitas, Exames e Lista.
5. Combina lembretes, confirmações e alertas, com um único dono para
   cada rotina.
6. Liga as rotinas por último e termina com um teste reversível e o
   resumo de como pausar ou desfazer.

## Princípios

- A planilha é a fonte única da verdade; os dados são de quem toma.
- Quem toma decide o que o assistente sabe, quem recebe avisos e o
  que os avisos podem conter.
- O assistente registra, lembra e organiza. Não sugere dose, troca de
  medicamento nem interpreta exame ou sinal de saúde.
- Atualização de método é por versão publicada e aprovada no aparelho
  da pessoa; dado sincroniza pela planilha. Antes de atualizar,
  validação de compatibilidade das quatro versões; executor que falha
  marca falha com motivo, nunca "em andamento" sem ninguém rodando.
- Tela aberta nunca se atualiza sozinha; dado novo só no Atualizar ou
  após registro nela.

## Estrutura

- `SKILL.md` — o método
- `tela/` — código-fonte único da tela (Space)
- `references/fluxo-instalacao.md` — o instalador em 11 etapas
- `references/esquema-planilha.md` — o esquema da planilha
- `references/space.md` — a tela, estado atual único
- `references/regras-avisos.md` — regras determinísticas de avisos
- `references/atualizacoes.md` — governança de atualizações
- `scripts/planilha.py` — criar planilha do zero e validar por link
- `CHANGELOG.md` — o que mudou em cada versão
