# Changelog

## 2.7.1 — 26/12/2026

- **Retorno do Salvar da tela Separar corrigido**: quando a
  confirmação da gravação demorava, a tela dizia que não tinha
  salvo mesmo tendo gravado, e salvar de novo só aumentava a
  espera. Agora demora não é tratada como falha: a tela mostra
  "Salvando…" na hora, depois de um tempo muda para "Ainda
  confirmando… não precisa salvar de novo" e continua esperando;
  "Salvo" só aparece com a releitura confirmando, como antes.
- Fechar e reabrir a tela no meio de uma gravação mostra o estado
  certo ("confirmando"), sem deixar salvar de novo por cima.
- Se a confirmação passar de 10 minutos, a tela avisa que a
  gravação pode já ter acontecido, orienta conferir em Atualizar
  e libera salvar de novo sem duplicar nada. Erro de verdade
  continua aparecendo como erro, com as marcações mantidas.
  Código: 5b50bd34.

## 2.7.0 — 20/12/2026

- **Temas na tela**: botão Temas no rodapé, ao lado do Sobre, para
  escolher a cor (Rosa, Lavanda, Menta, Céu, Areia ou Noite), a fonte
  (Arredondada, Moderna, Elegante ou Acessível) e o tamanho do texto
  (Normal ou Grande). Aplica na hora e fica salvo neste aparelho —
  cada um escolhe o seu, sem mexer na planilha.
- Quem toma começa no Rosa com texto Grande; quem cuida começa no
  Areia com texto Normal. Na instalação, cada um escolhe o seu tema,
  já com o padrão do papel pré-selecionado.
- As cores das etiquetas e dos alertas continuam as mesmas em
  qualquer tema, e a imagem da Lista continua no rosa de sempre.
  Código: f8a73f78.

## 2.6.0 — 20/12/2026

- Receitas recolhidas por medicamento, encerradas em bloco separado,
  tags capitalizadas. Código: ca19757b.

## 2.5.0 — 20/12/2026

- Backup da planilha configurável nas Configurações; manutenção
  antiga removida do Sobre. Código: 5ef0caba.

## 2.4.0 — 20/12/2026

- Retenção de registros configurável: Separações, Confirmações e
  Movimentos com consolidação de saldo. Código: 20e9bbf3.

## 2.3.1 — 20/12/2026

- Separar com botão Salvar e confirmação ao sair sem salvar.
  Código: ca288a73.

## 2.3.0 — 20/12/2026

- Separações gravadas na planilha, últimos 7 dias; Hoje mostra até
  que dia há remédio separado e avisa se amanhã faltar.
  Código: f33acb10.

## 2.2.0 — 20/12/2026

- Separar vários dias de uma vez, checkbox por dia em cada
  medicamento, semanal destacado só no dia dele. Código: 526d069a.

## 2.1.2 — 20/12/2026

- Paleta única de tags em todas as telas, cor própria por tag.
  Código: f2323302.

## 2.1.1 — 20/12/2026

- Tag SUS na listagem e no Separar; dose não confirmada não cola no
  nome. Código: bda912ee.

## 2.1.0 — 20/12/2026

- ID fora da interface, tag Controlado, bloco vermelho fraco para
  receita por vencer ou sem receita vigente. Código: 008b6e3b.

## 2.0.0 — 20/12/2026

- Tela "Separar medicamentos" para quem cuida, toggle "Fica com quem
  toma" no cadastro, tag Diária/Semanal, ativo como toggle na edição.
  Código: 64904788.

## 1.9.0 — 20/12/2026

- ID incremental como chave do cadastro, nunca reutilizado; nome
  desativado na edição. Código: e6db96ce.

## 1.8.0 — 20/12/2026

- Editar e desativar medicação; excluir definitivo só em inativo,
  com reativar. Código: 5b60e24a.

## 1.7.0 — 20/12/2026

- Cadastrar medicação na tela Medicações, só quem cuida: intervalo +
  horário de início calculam os horários. Código: e655f33a.

## 1.6.1 — 20/12/2026

- Listagem de medicamentos vira menu próprio "Medicações", ao lado de
  Configurações, só para quem cuida. Código: 06fe20ab.

## 1.6.0 — 20/12/2026

- Administração vira Configurações. Nova tela somente leitura
  "Medicamentos cadastrados" para quem cuida: dose, cp por dose,
  intervalo, horário de início e horários. Código: aad5ee5f.

## 1.5.1 — 19/12/2026

- Administração: interruptores são edição local com botão
  "Salvar e aplicar" gravando tudo de uma vez. Código: 8492b18f.

## 1.5.0 — 19/12/2026

- Lembretes e confirmações configuráveis por bloco na Administração
  de quem cuida: lembrete, confirmação e avisar quem cuida, tempos de
  aviso e de retorno do "ainda não". Código: bc5709b9.

## 1.4.0 — 19/12/2026

- Confirmação de dose registrada na aba Confirmações da planilha
  (esquema v3.1); notificação de falta de confirmação no chat de
  quem cuida, sem e-mail.
- Área Administração só para quem cuida, com ligar/desligar o
  serviço. Código de conferência: 9dc39835.

## 1.3.6 — 19/12/2026

- Refresh corrigido na causa: gravar o retrato não avisa mais as
  telas abertas; tela só troca no Atualizar ou em registro nela.
- Exames recolhidos por padrão com médico e vencimento.
  Código de conferência: c657c9a6.

## 1.3.5 — 19/12/2026

- ⓘ de Medicamentos SUS recolhido junto da seção, sem linha vazia.
  Código de conferência: ba29e696.

## 1.3.4 — 19/12/2026

- Textos explicativos atrás de ⓘ com popup ao tocar, incluindo
  "Sem agendamento: é só chegar e ir ao laboratório" em Exames.
  Avisos e alertas sempre visíveis. Código: d9a1af32.

## 1.3.3 — 19/12/2026

- Exames: selos "Digital · arquivo no Drive" e "Impressa · levar o
  papel", botões só "Visualizar" e "Baixar"; título grande fora da
  base da página. Código de conferência: 1a89b3f8.

## 1.3.2 — 19/12/2026

- Tela aberta nunca se atualiza sozinha: dado novo só no Atualizar
  ou após registro nela; aba e rolagem restauradas ao reabrir.
  Código de conferência do fonte: 7b1eb5f1.

## 1.3.1 — 19/12/2026

- Space chamado só "Medicações"; instalação pede os nomes de quem
  cuida e de quem toma, nenhum nome fixo no código.
- Linha "Quem cuida: <nome> - Quem toma: <nome>" com destaque para
  quem usa a tela. Código de conferência do fonte: 5b895ee9.

## 1.3.0 — 19/12/2026

- Código-fonte único da tela publicado em `tela/`: instalar e
  atualizar é copiar o fonte da versão, não reconstruir de texto.
  Rodapé mostra versão e código de conferência do fonte.
- Papel na instalação: quem cuida ou quem toma, parâmetro único do
  mesmo código; selo de papel só na tela de quem cuida.

## 1.2.6 — 19/12/2026

- Planilha e pastas criadas sem girassol no nome.

## 1.2.5 — 19/12/2026

- PDF de receita ou exame é lido e preenche os campos para
  conferência, igual à foto; o arquivo guardado é o PDF original.

## 1.2.4 — 19/12/2026

- Regras de avisos determinísticas e iguais nos dois lados, com
  conferência de conformidade antes de concluir atualização: mesma
  planilha e mesma data, mesmos avisos e mesma contagem.

## 1.2.3 — 19/12/2026

- Aviso de infusão só nos 7 dias anteriores; semanais só no dia da
  semana do medicamento; avisos logo abaixo da cruz e do Atualizar.
- Especificação da tela consolidada num estado atual único, sem
  instruções contraditórias acumuladas.

## 1.2.2 — 19/12/2026

- Validação de incompatibilidade antes de atualizar: skill instalada,
  publicada, esquema da planilha e tela conferidos; incompatível para
  antes de mexer, com motivo e saída. Sem rebaixar pelo botão.

## 1.2.1 — 19/12/2026

- Correção do executor de atualização: sessão válida conferida antes
  de começar, progresso por passo, vigia que marca travado de verdade
  e falha com motivo. Nunca "em andamento" sem ninguém rodando.

## 1.2.0 — 19/12/2026

- Ícone de comprimido nos dois lados e girassol fora da tela.
- Menus em barra branca única, região selecionada pintada.
- Hoje só com nomes dos medicamentos, sem contagem de blocos nem
  próximo semanal no cartão; blocos passados ou confirmados recolhidos
  no fim da lista.

## 1.1.3 — 19/12/2026

- Estado da atualização sobrevive a fechar e reabrir a tela;
  andamento travado é reconhecido e comunicado, com saída oferecida.

## 1.1.2 — 19/12/2026

- Cadastro de exame igual nos dois lados: seção expansível na aba,
  nunca popup, com envio de foto/arquivo da requisição e conferência
  antes de salvar. Mesmo padrão para receita.

## 1.1.1 — 19/12/2026

- Correção: atualizar executa na hora, com andamento e resultado na
  tela; pedido pendente sem executor e toque duplicado são defeito.

## 1.1.0 — 19/12/2026

- Imagem da Lista compartilhada igual à apresentação da aba Lista.
- Botão de cadastrar exame sempre visível na aba Exames.
- Versículo só com ícone de cruz, sem texto.
- Título sai do topo e vai para o fim, antes do rodapé; menus são os
  primeiros, com cruz à esquerda e Atualizar à direita abaixo deles.

## 1.0.3 — 19/12/2026

- Correção do botão de atualização: tocar sempre verifica de novo no
  repositório, mostra andamento e resultado; botão que só exibe a
  versão instalada é defeito.

## 1.0.2 — 19/12/2026

- Botão "Verificar atualização do assistente" funciona de verdade:
  compara com a versão publicada, mostra o que mudou e atualiza com a
  confirmação da pessoa, sem precisar colar mensagem.

## 1.0.1 — 19/12/2026

- Estoque da pessoa cuidada é somente leitura: sem registrar compra e
  sem corrigir saldo; ela cadastra receitas e exames.
- Lista compartilhada por WhatsApp e e-mail é a mesma imagem do Salvar,
  nunca texto.
- Abas em uma única linha, rosa claro na ativa e no Atualizar; rosa
  forte só em destaque, nunca preenchendo botão.

## 1.0.0 — 19/12/2026

- Primeira versão instalável: instalador em 11 etapas, modo do zero e
  modo com link de planilha existente.
- Esquema de planilha v3.0: medicamentos, movimentos, receitas com tipo
  impressa/digital, exames, infusões, estoque por fórmula e config.
- Tela com Hoje, Estoque, Receitas, Exames e Lista, com identidade
  visual definida.
- Governança de atualizações: dados sincronizam pela planilha; método
  só muda por versão publicada e aprovada pela pessoa.
