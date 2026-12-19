# A tela (Space) — estado atual único

Esta é a especificação vigente inteira. Correções substituem o texto
anterior; nunca acrescentar remendo contraditório no fim.

## Estrutura, de cima para baixo

1. Menus primeiro: barra branca única, cantos pouco arredondados, cinco
   regiões iguais — ☀️ Hoje, 📦 Estoque, 🧾 Receitas, 🧪 Exames,
   📝 Lista — com a região inteira da selecionada pintada de rosa claro
   (#f6c3d4). Uma linha só, sem quebrar.
2. Abaixo dos menus: à esquerda só o ícone de cruz ✝️ do versículo, sem
   texto; à direita o botão Atualizar em rosa claro com o horário da
   última atualização.
3. Logo depois, o bloco de avisos recolhido com contagem, nunca
   escondido.
4. Conteúdo da aba.
5. No fim: "Medicações de <nome>", depois "Assistente de Medicações ·
   versão X.Y.Z · data / idealizado por <cuidador>", botão "Verificar
   atualização do assistente" e Sobre/Manutenção.

Sem girassol em lugar nenhum da tela. Ícone do Space: comprimido 💊,
o mesmo nos dois lados. Fundo rosa bem claro, cartões brancos grandes
arredondados, fonte sem serifa, texto marrom escuro, rosa forte
(#c2185b) só em número principal e data de destaque, nunca preenchendo
botão ou aba. Selos em rosa claro com texto escuro.

## Aba Hoje

- Próximo horário enorme em rosa forte, com a lista de medicamentos do
  bloco só com nomes, sem dose nem mg.
- Sem linha de quantos blocos tem o dia e sem "próximo semanal" no
  cartão principal.
- Medicamentos semanais só aparecem quando há medicamento do dia da
  semana atual, mostrando só os daquele dia.
- Aviso de infusão só aparece nos 7 dias anteriores à próxima infusão;
  fora dessa janela, nenhum cartão ou aviso de infusão na Hoje.
- Blocos que já passaram ou já foram confirmados vão recolhidos para o
  fim, depois dos próximos, separados por linha divisória; tocar abre.
- Confirmação de dose e pausa conforme combinado na instalação.

## Papéis

- Pessoa cuidada: Estoque somente leitura, sem registrar compra e sem
  corrigir saldo. Cadastra receitas e exames, confirma doses, pausa
  lembretes, vê o versículo e compartilha a Lista. Registro na tela
  fica pendente de conferência na conversa; nada é escrito na planilha
  ou no Drive sem ela confirmar.
- Cuidador/espelho: Estoque com registrar compra por caixas vezes
  comprimidos por caixa e corrigir saldo por nova contagem como ajuste
  no histórico.
- Cadastro de medicamento, dose e horário não aparece na tela: é do
  dono da planilha, na aba protegida.

## Receitas e exames

- Botão de cadastrar sempre visível na aba, nos dois lados.
- Cadastro em seção expansível na própria aba, nunca popup.
- Tipo impressa ou digital sem pré-seleção; foto/arquivo só depois de
  escolher o tipo; arquivo no Drive com visualizar e baixar.
- Foto e PDF são lidos e preenchem os campos para conferência antes
  de salvar: na receita, medicamento, emissão, validade e médico; no
  exame, médico, data, lista e preparo. PDF tem as páginas renderizadas
  no aparelho para leitura, e o arquivo guardado é o PDF original, com
  prévia da primeira página. PDF que não abre avisa e mantém o
  preenchimento manual com o arquivo anexado. Aceitar só foto e cair
  no manual sem avisar é defeito.
- Exame: médico, data da solicitação, lista, preparo, validade padrão
  30 dias ajustável, status pendente até realizado/cancelado, resultado
  em PDF anexável.
- Salvar escreve na planilha e só confirma depois de reler.

## Lista

- Salvar, WhatsApp e E-mail usam a mesma imagem gerada, exatamente com
  a apresentação da aba Lista. Nunca texto.

## Dados e atualização

- A tela lê a planilha compartilhada; Atualizar relê e mostra o retrato
  novo, sem atualização automática da tela aberta.
- Atualização do método segue `references/atualizacoes.md`, incluindo
  executor com sessão válida, vigia de travamento, estado persistente
  e validação de incompatibilidade de versões.
- As telas dos dois lados são a mesma tela, na mesma versão da skill;
  divergência é defeito a corrigir na skill, nunca ajuste local solto.
