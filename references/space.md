# A tela (Space) — estado atual único

Esta é a especificação vigente inteira. Correções substituem o texto
anterior; nunca acrescentar remendo contraditório no fim.

## Estrutura, de cima para baixo

1. Menus primeiro: barra única na cor dos cartões do tema, cantos pouco
   arredondados, cinco regiões iguais — ☀️ Hoje, 📦 Estoque,
   🧾 Receitas, 🧪 Exames, 📝 Lista — com a região inteira da
   selecionada pintada na cor de destaque do tema. Uma linha só, sem
   quebrar.
2. Abaixo dos menus: à esquerda só o ícone de cruz ✝️ do versículo, sem
   texto; à direita o botão Atualizar na cor de destaque do tema, com
   o horário da última atualização.
3. Logo depois, o bloco de avisos recolhido com contagem, nunca
   escondido.
4. Conteúdo da aba.
5. No fim, o rodapé: botões "Temas" (com três bolinhas de cor) e
   "ℹ️ Sobre este assistente" lado a lado, depois "Assistente de
   Medicações · versão X.Y.Z · código · data / idealizado por
   <cuidador>" e o botão "Verificar atualização do assistente".
   Tocar em Temas abre o painel expansível de temas abaixo do
   rodapé; tocar de novo ou em Fechar recolhe.

Sem girassol em lugar nenhum da tela. Ícone do Space: comprimido 💊,
o mesmo nos dois lados.

## Temas

- Botão Temas no rodapé de todas as telas, ao lado do Sobre. O painel
  oferece Cor (Rosa, Lavanda, Menta, Céu, Areia, Noite escuro), Fonte
  (Arredondada, Moderna, Elegante, Acessível) e Tamanho do texto
  (Normal, Grande), com a nota "A escolha vale neste aparelho e
  aplica na hora." Aplica ao tocar e fica salvo neste aparelho: cada
  lado escolhe o seu, sem escrever na planilha.
- Sem escolha salva no aparelho, vale o tema escolhido na instalação
  (`temaInicial` da configuração); sem ele, o padrão do papel: quem
  toma, Rosa + Arredondada + texto Grande; quem cuida, Areia +
  Arredondada + texto Normal. Na instalação, cada lado escolhe o seu
  tema na sua própria instalação, com o padrão do papel
  pré-selecionado.
- Cartões grandes arredondados na cor de superfície do tema; a cor
  forte do tema marca número principal, data de destaque e botões
  principais. As cores semânticas das tags (Diária, Semanal,
  Controlado, SUS etc.) e o significado dos alertas não mudam com o
  tema, inclusive no Noite. O cartão da Lista e a imagem
  compartilhada continuam no rosa de sempre, fora do tema.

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
- Receitas: listagem agrupada por medicamento, recolhida por padrão
  como em Exames — recolhido mostra o nome do medicamento e as tags
  (situação, SUS, Impressa/Digital, Segunda via); tocar expande as
  receitas dele. Encerradas em bloco separado "Receitas encerradas",
  também recolhido, no fim da aba. Tags com primeira letra maiúscula
  em todas as telas.
- Salvar escreve na planilha e só confirma depois de reler.

## Lista

- Salvar, WhatsApp e E-mail usam a mesma imagem gerada, exatamente com
  a apresentação do cartão da Lista. Nunca texto. O cartão e a imagem
  ficam sempre no rosa, fonte e tamanho padrão, mesmo com outro tema
  escolhido na tela.

## Configurações, retenção de registros e backup da planilha

- Configurações só para quem cuida: notificação de confirmação,
  lembretes/confirmações por bloco e, na manutenção, a seção
  "Retenção de registros" — interruptor e dias para manter de
  Separações (padrão 7), Confirmações (padrão 90) e Movimentos
  (padrão 1, só hoje, exclui o dia anterior; 7 mantém a última
  semana). Edição local com "Salvar e aplicar retenção", que grava
  as chaves na Config e já aplica a limpeza; depois ela roda nas
  gravações de cada tabela. Nos Movimentos, saldo de abertura
  consolidado antes de apagar e saldos conferidos iguais na
  releitura. Quem toma não vê a seção e o servidor recusa.
- Na mesma área, a seção "Backup da planilha" (só quem cuida):
  interruptor do backup automático (padrão desligado), frequência
  Diário, Semanal ou Mensal (padrão Semanal) e dias para manter
  (padrão 30), edição local com "Salvar e aplicar backup" gravando
  as chaves na Config; botão "Fazer backup agora" copia a planilha
  inteira para a pasta do projeto no Drive com a data no nome
  (backup manual), mesmo com o automático desligado. Ao fazer um
  backup, os automáticos mais antigos que os dias configurados vão
  para a lixeira do Drive; manual nunca é apagado nessa limpeza. O
  automático é executado pela rotina de quem cuida chamando
  fazerBackupPlanilha com automatico=true quando vence, e a data
  dele fica na chave "último backup automático". O Sobre não tem
  mais a antiga manutenção de exportar o projeto em JSON.

## Dados e atualização

- A tela lê a planilha compartilhada; Atualizar relê e mostra o retrato
  novo, sem atualização automática da tela aberta.
- Retorno de salvar (2.7.1): gravação mediada pelo agente pode levar
  minutos para a releitura confirmar, e demora nunca é mostrada como
  falha. O botão mostra "Salvando…" na hora; passados ~45s, "Ainda
  confirmando… não precisa salvar de novo", continuando a esperar a
  operação; "Salvo" só com a releitura confirmando. O estado
  "salvando" deriva da operação pendente no servidor, então fechar e
  reabrir a tela no meio da gravação mostra "confirmando" e não deixa
  salvar de novo por cima. Passados 10 minutos sem confirmação, o
  resultado é incerto: a tela diz que a gravação pode já ter
  acontecido, orienta conferir em Atualizar e libera salvar de novo
  (idempotente, sem duplicar nem apagar marcação); se a operação
  concluir depois, a tela mostra "Salvo" sozinha. Só erro da operação
  vira mensagem de erro, mantendo as marcações para tentar de novo.
  Vale para a tela Separar; os demais salvamentos já derivavam o
  estado da operação pendente e não tinham prazo de "falha".
- Atualização do método segue `references/atualizacoes.md`, incluindo
  executor com sessão válida, vigia de travamento, estado persistente
  e validação de incompatibilidade de versões.
- As telas dos dois lados são a mesma tela, na mesma versão da skill;
  divergência é defeito a corrigir na skill, nunca ajuste local solto.
