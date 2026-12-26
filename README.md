# Assistente de Medicações — skill para o Muse

Assistente de medicações com planilha Google como fonte da verdade:
lembretes por bloco de horário com confirmação registrada, estoque com
alertas, receitas, exames, medicamento retirado no SUS, infusão de
imunobiológico como controle de agenda, cadastro de medicamentos,
separação nas caixinhas por dia, retenção de registros e backup da
planilha. Instala do zero ou a partir do link de uma planilha
existente já compartilhada.

Versão atual: **2.7.1** · código de conferência da tela: **5b50bd34** ·
esquema da planilha: **v3.1**.

## Quem cuida / quem toma

A instalação pergunta: "Você é quem cuida ou quem toma a medicação?" e
pede os nomes dos dois. É um parâmetro único do mesmo código:

- **Quem cuida** acompanha outra pessoa: menu Medicações com cadastro,
  edição, desativar/reativar e excluir inativo; tela Separar para
  distribuir nas caixinhas por dia; Estoque com registrar compra e
  corrigir saldo; Configurações com notificação, retenção e backup;
  dono das rotinas por padrão.
- **Quem toma** é a dona da tela e dos dados: Estoque somente leitura,
  cadastra receitas e exames, confirma doses, pausa lembretes.
  Registro na tela fica pendente de conferência na conversa.

A linha "Quem cuida: <nome> - Quem toma: <nome>" destaca quem está
usando aquela tela. O Space se chama só "Medicações".

## Temas

No rodapé de todas as telas, ao lado do Sobre, o botão **Temas** abre
o painel de cor (Rosa, Lavanda, Menta, Céu, Areia, Noite escuro),
fonte (Arredondada, Moderna, Elegante, Acessível) e tamanho do texto
(Normal, Grande). Aplica na hora e fica salvo neste aparelho: cada
lado escolhe o seu, sem escrever na planilha. Na instalação — do
zero ou com link — cada lado escolhe o tema na sua própria
instalação, com o padrão do papel pré-selecionado: quem toma, Rosa +
Arredondada + texto Grande; quem cuida, Areia + Arredondada + texto
Normal. Cores de tags e alertas mantêm o significado em qualquer
tema, e a imagem da Lista continua no rosa de sempre.

## Código-fonte único da tela

A tela tem código-fonte de referência em `tela/`. Instalar e atualizar
é copiar esse fonte exatamente, nunca reconstruir a partir de texto —
os dois lados rodam o mesmo programa, mudando só a configuração
(papel, nomes, IDs). O rodapé mostra versão e código de conferência
do fonte; divergência de código entre os lados significa atualização
incompleta. O ID incremental de cada medicamento é chave interna e
nunca é reutilizado; o nome fica travado na edição enquanto as outras
abas referenciarem pelo nome.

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
rotina confere nos horários combinados: sem confirmação registrada, o
Muse de quem cuida avisa no chat dele; com confirmação, silêncio. O
serviço liga e desliga nas Configurações de quem cuida, por bloco,
com tempo de aviso e retorno do "ainda não" configuráveis. O conteúdo
do aviso é escolha de quem toma.

## Separar nas caixinhas

Quem cuida separa os medicamentos por dia: vários dias de uma vez,
hoje pré-selecionado, lista por medicamento do que tem mais horários
para o que tem menos, checkbox por dia, semanal destacado só no dia
dele. Marcações gravam na aba Separações com botão Salvar e
confirmação ao sair sem salvar. Medicamento que fica com quem toma
não entra na separação. A tela Hoje dos dois lados mostra até que dia
há remédio separado e avisa se amanhã faltar.

## Retenção e backup

Nas Configurações de quem cuida: retenção configurável por tabela que
cresce — Separações, Confirmações e Movimentos, cada uma com
interruptor e dias; Movimentos consolida o saldo de abertura antes de
apagar, sem mudar o estoque. Backup da planilha automático opcional
(diário, semanal ou mensal), com dias de guarda e botão de backup
manual; a limpeza apaga só backups automáticos vencidos.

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
- Tags com paleta única em todas as telas, cor própria por tag e nome
  com primeira letra maiúscula.

## Estrutura

- `SKILL.md` — o método
- `tela/` — código-fonte único da tela (Space)
- `references/fluxo-instalacao.md` — o instalador em 12 etapas
- `references/esquema-planilha.md` — o esquema da planilha
- `references/space.md` — a tela, estado atual único
- `references/regras-avisos.md` — regras determinísticas de avisos
- `references/atualizacoes.md` — governança de atualizações
- `scripts/planilha.py` — criar planilha do zero e validar por link
- `CHANGELOG.md` — o que mudou em cada versão
