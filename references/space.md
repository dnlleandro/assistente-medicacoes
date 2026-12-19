# Especificação do Space

Tela de consulta e registro rápido, foto-primeiro no sentido de
essencial-primeiro: o importante visível, o detalhe recolhido, aviso nunca
escondido. Nome da pessoa no título. Confirmação de dose acontece na
conversa, não exige abrir o Space.

## Abas

- **Hoje** — blocos de horário do dia com os medicamentos de cada bloco;
  avisos recolhidos com contagem (receitas para resolver, exames para
  fazer, estoque comprando); cartão de infusão recolhido quando houver,
  mostrando só medicamento e próxima data.
- **Estoque** — todos os medicamentos ordenados pelo que acaba primeiro,
  dose junto ao nome, selo de controlado, etiqueta comprar ou a conferir.
  Registrar compra por caixas vezes comprimidos por caixa e corrigir saldo
  por nova contagem, com prévia da diferença antes de confirmar.
- **Receitas** — receitas por vencimento, selo impressa (levar na compra)
  ou digital (visualizar e baixar o arquivo), médico e segunda via.
  Lançar por foto, arquivo ou manual; tipo sem pré-seleção e botões de
  envio só depois de escolher o tipo. Medicamento sem receita registrada
  mostra só "sem registro", sem selo de tipo. Seção de medicamentos
  retirados no SUS com processo e janela de renovação.
- **Exames** — requisições pendentes por vencimento, mesmo padrão de tipo
  das receitas, foto da requisição lida e conferida antes de salvar,
  marcar realizado com data e laboratório, anexar o PDF do resultado.
- **Lista** — todos os medicamentos e posologia com total do dia, para
  mostrar ao médico. Compartilhar como imagem por salvar, WhatsApp e
  e-mail, sempre a mesma imagem. Infusão entra na lista.

## Comportamentos

- A tela aberta não se atualiza sozinha por baixo da pessoa: dados novos
  entram ao tocar em Atualizar ou depois de registrar algo.
- Registrar compra ou receita só conta como concluído quando a releitura
  da planilha confirma o novo estado.
- Textos informativos atrás de ícone de informação; avisos sempre
  visíveis. Menus secundários recolhidos por padrão.
- Botão de versículo fixo e rotulado em todas as abas, somente se a
  pessoa ligou o opcional; o texto só aparece ao tocar.
- Rodapé Sobre com versão, data e crédito de quem idealizou, quando a
  instalação vier de um cuidador.

## Identidade visual (obrigatória)

Sem esta seção a tela nasce com outra cara a cada instalação, como
aconteceu no teste manual de 19/12/2026. Reproduzir fielmente:

- Fundo rosa bem claro em toda a tela; cartões brancos grandes, cantos
  bem arredondados, sombra suave.
- Título no topo à esquerda: girassol e "Medicações de <nome>" em fonte
  sem serifa, negrito, marrom escuro, duas linhas se precisar.
- Botão "📖 Versículo" em pílula branca fixo no topo à direita, em todas
  as abas, quando o opcional estiver ligado.
- Linha "atualizado às HH:MM" com botão "Atualizar" em pílula rosa.
- Abas no topo, em pílulas grandes lado a lado com emoji e rótulo:
  ☀️ Hoje, 📦 Estoque, 🧾 Receitas, 🧪 Exames, 📝 Lista. A aba ativa é
  rosa; as outras, brancas. Nunca barra de abas embaixo.
- Cartão do próximo horário: data por extenso, "Próximo horário", a hora
  enorme em rosa forte, os medicamentos do bloco em texto corrido, a
  linha dos blocos do dia e o próximo semanal.
- Cartão de infusão recolhido: seringa, medicamento e dose, próxima data
  em rosa forte; detalhes só ao expandir.
- Avisos recolhidos com contagem, nunca escondidos.
- Tipografia sem serifa em tudo; rosa forte só para destaques e números
  principais; texto principal marrom escuro, secundário marrom acinzentado.

## Papéis na tela: pessoa cuidada x cuidador

A tela é a mesma nos dois lados, mas as ações dependem de quem instala,
definido na instalação e nunca inferido:

- **Pessoa cuidada** (a dona das medicações): Estoque é somente leitura.
  Sem botão de registrar compra, sem corrigir saldo e sem texto sobre
  pendência de conferência. Ela cadastra receitas e exames, confirma as
  doses, pausa lembretes, vê o versículo e compartilha a Lista.
- **Cuidador/espelho**: Estoque com registrar compra por caixas vezes
  comprimidos por caixa e corrigir saldo por nova contagem, como ajuste
  no histórico.
- Cadastro de medicamento, dose e horário não aparece para nenhum dos
  dois na tela: é do dono da planilha, na aba protegida.

## Lista: compartilhar é imagem, nunca texto

Salvar, WhatsApp e E-mail da aba Lista usam a mesma imagem gerada da
lista, pela folha de compartilhamento do aparelho. Nunca enviar a lista
como texto, nem como mensagem de WhatsApp digitada. Se o aparelho não
compartilhar o arquivo direto, baixar a imagem e orientar a anexar.

## Medidas e cores exatas das abas e botões

- As cinco abas ficam em uma única linha, sem quebrar para a segunda
  linha em nenhuma largura de celular: cinco pílulas compactas de mesma
  largura, emoji pequeno e rótulo curto, cabendo lado a lado.
- Aba ativa e botão Atualizar em rosa claro (#f6c3d4), texto marrom
  escuro; abas inativas brancas. Nunca vermelho nem rosa forte
  preenchendo botão ou aba: rosa forte (#c2185b) só em número principal
  e data de destaque.
- Selos como "a conferir" e "comprar" em rosa claro com texto escuro,
  nunca fundo vermelho com texto branco.

## Atualização 1.1.0: topo limpo, versículo em cruz, exame visível

- A imagem compartilhada da Lista (Salvar, WhatsApp e E-mail) é
  exatamente a mesma apresentação da aba Lista na tela: mesmo título,
  mesmas seções, mesmos medicamentos, doses e horários, na mesma ordem
  e com a mesma cara. Nada de formato diferente para compartilhar.
- A aba Exames mostra sempre, para a pessoa cuidada e para o cuidador, o
  botão de cadastrar exame/requisição, visível sem precisar procurar.
  Ela cadastra exames; botão ausente é defeito.
- Versículo é só o ícone de cruz ✝️, sem texto ao lado.
- O título com girassol sai do topo, porque o nome já aparece na barra
  do aplicativo. Ele fica no fim da tela, logo antes do texto
  "Assistente de medicações" do rodapé.
- Os botões de menu (Hoje, Estoque, Receitas, Exames, Lista) são os
  primeiros elementos da tela. Abaixo deles, uma linha com o ícone de
  cruz do versículo à esquerda e o botão Atualizar à direita.

## Atualização 1.1.2: cadastro de exame igual nos dois lados

No teste real de 19/12/2026 o cadastro de exame da pessoa abriu em
popup e sem opção de enviar arquivo, diferente da tela do cuidador.
As duas telas são a mesma; divergência é defeito:

- Cadastrar exame abre seção expansível na própria aba Exames, nunca
  popup nem modal.
- Campos: médico solicitante, data da solicitação, lista de exames,
  preparo, validade em dias com padrão 30 ajustável.
- Tipo impressa ou digital, sem pré-seleção; os botões de foto/arquivo
  só aparecem depois de escolher o tipo.
- Enviar arquivo sempre disponível: foto ou arquivo da requisição,
  lido e conferido pela pessoa antes de salvar, guardado na pasta de
  exames do Drive, com visualizar e baixar depois.
- Salvar escreve na aba Exames da planilha e só confirma depois de
  reler; status começa pendente.
- O mesmo padrão vale para cadastrar receita: seção expansível na aba,
  nunca popup, com foto/arquivo e conferência antes de salvar.

## Atualização 1.2.0: ícone, sem girassol, menus em barra, Hoje enxuta

- O ícone do Space é um comprimido 💊, o mesmo nos dois lados.
- Girassol não aparece mais na tela: nem título, nem rodapé, nem imagem
  da Lista. A pessoa já usa girassol como avatar; repetir cansa.
- Menus em barra branca única, cantos pouco arredondados: as cinco
  opções dividem a barra em regiões iguais e a região inteira da opção
  selecionada fica pintada de rosa claro. Nada de pílulas soltas muito
  arredondadas.
- Na aba Hoje, a lista de medicamentos de cada bloco mostra só os
  nomes, sem dose nem mg, igual nos dois lados.
- Sem a linha de quantos blocos tem o dia e sem "próximo semanal" no
  cartão principal; o semanal aparece depois dos avisos.
- Blocos que já passaram do horário, ou que a pessoa já confirmou,
  vão recolhidos para o fim da lista, depois dos próximos, separados
  por uma linha. Exemplo: 20:00 próximo e sua lista, 21:00 e sua
  lista, linha divisória, 07:00, 08:00 e 14:00 recolhidos.
- As telas dos dois lados são a mesma tela; divergência é defeito.
