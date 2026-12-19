# Assistente de Medicações — skill para o Muse

Assistente de medicações com planilha Google como fonte da verdade:
lembretes por bloco de horário com confirmação, estoque com alertas,
receitas, exames, medicamento retirado no SUS e infusão de
imunobiológico como controle de agenda. Instala do zero ou a partir do
link de uma planilha existente já compartilhada.

## Como instalar

Envie esta mensagem ao seu Muse, trocando os links:

> Instala a skill deste repositório: [link deste repositório]. Depois
> configura o assistente das minhas medicações usando a minha planilha:
> [link da planilha]. Faz um passo de cada vez, me mostra o resultado de
> cada um e não altera nada na planilha sem eu confirmar.

Sem planilha ainda, peça o modo do zero: o instalador pergunta o nome da
pessoa, cria a planilha e cadastra os medicamentos um a um com você.

## O que o instalador faz

1. Pergunta quem é a pessoa cuidada e quem está instalando.
2. Modo do zero ou dados existentes pelo link da planilha, validando sem
   escrever nada.
3. Pede as conexões: Google Planilhas e Drive são obrigatórios; Gmail,
   Agenda e Apple Saúde são opcionais e só entram com o seu sim.
4. Cria a tela (Space) com Hoje, Estoque, Receitas, Exames e Lista.
5. Combina lembretes, confirmações e alertas, com um único dono para
   cada rotina.
6. Liga as rotinas por último e termina com um teste reversível e o
   resumo de como pausar ou desfazer.

## Princípios

- A planilha é a fonte única da verdade; os dados são da pessoa.
- Quem instala decide o que o assistente sabe, quem recebe alertas e o
  que os alertas podem conter.
- O assistente registra, lembra e organiza. Não sugere dose, troca de
  medicamento nem interpreta exame ou sinal de saúde.
- Atualização de método é por versão publicada e aprovada no aparelho
  da pessoa; dado sincroniza pela planilha.

## Estrutura

- `SKILL.md` — o método
- `references/fluxo-instalacao.md` — o instalador em 11 etapas
- `references/esquema-planilha.md` — o esquema v3.0 da planilha
- `references/space.md` — a tela, incluindo a identidade visual
- `references/atualizacoes.md` — governança de atualizações
- `scripts/planilha.py` — criar planilha do zero e validar por link
- `CHANGELOG.md` — o que mudou em cada versão
