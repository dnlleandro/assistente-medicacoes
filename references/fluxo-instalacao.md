# Fluxo de instalação — Assistente de Medicações

Roteiro do assistente de instalação. Um passo por vez, linguagem simples,
verificação ao fim de cada passo. A pessoa pode pausar e retomar; o estado
do que já foi feito fica registrado para não repetir pergunta respondida.

## Passo 0 — Boas-vindas e controle

Explicar em três frases: o que vai ser instalado, que a planilha guarda os
dados, e que ela decide tudo e pode pausar ou desfazer. Nada é enviado a
ninguém sem o sim dela.

## Passo 1 — Quem é a pessoa

Perguntas:
1. Qual é o nome da pessoa que toma as medicações?
2. Você está instalando para você ou para outra pessoa, como cuidador?
3. Se for para outra pessoa: ela sabe e concorda? Os alertas para você
   serão combinados com ela.

O nome entra no título da planilha, do Space e da Config. Relação e
consentimento ficam registrados na memória da conta.

## Passo 2 — Modo de instalação

Pergunta única, com duas opções claras:

- **Começar do zero** — ainda não existe planilha; o assistente cria tudo.
- **Já tenho os dados** — existe uma planilha compartilhada com
  medicamentos, receitas e exames; a pessoa cola o link.

## Passo 3 — Conexões

Na ordem, conferindo o estado de cada uma e só pedindo a que falta:

| Conexão | Para quê | Obrigatória |
|---|---|---|
| Google Planilhas | ler e escrever a planilha fonte da verdade | sim |
| Google Drive | guardar receitas digitais, requisições e resultados | sim |
| Gmail | alertas ao cuidador nas situações autorizadas | opcional |
| Google Agenda | conferir próxima infusão e compromissos | opcional |
| Apple Saúde | passos, peso, pressão, sono e frequência da própria pessoa | opcional, só no aparelho dela |

Cada conexão usa o fluxo oficial de autorização da conta dela. O assistente
nunca pede senha. Ao fim, mostrar o resumo: conectado / pulado, item a item.

## Passo 4A — Do zero: criar a planilha

1. Criar a planilha com o esquema v3.0 (script `planilha.py criar`).
2. Criar no Drive a pasta do projeto e as subpastas de receitas e exames.
3. Cadastrar os medicamentos um a um: nome, dose, comprimidos por dose,
   horários, frequência, controlado ou não, retirado no SUS ou não.
4. Para cada um, saldo inicial pela contagem física informada, lançado
   como movimento de abertura. Sem contagem, marcar "a conferir".
5. Cadastrar receitas vigentes dos controlados: médico, emissão,
   validade, tipo impressa ou digital, segunda via quando houver.
6. Perguntar pelos opcionais: requisições de exames pendentes, infusão de
   imunobiológico, e registrar o que existir.
7. Conferir a Lista completa com a pessoa antes de seguir. Total do dia
   de cada medicamento validado um a um.

## Passo 4B — Com link: validar a planilha existente

1. Pedir o link da planilha compartilhada e validar sem escrever nada
   (script `planilha.py validar`): título, abas, colunas, versão do
   esquema e contagem de linhas por aba.
2. Mostrar o retrato encontrado: quantos medicamentos, receitas, exames
   e movimentos. A pessoa confirma que é a planilha certa.
3. Se faltar aba ou coluna do esquema atual, listar exatamente o que
   falta e oferecer a migração com backup da planilha antes. Nada é
   alterado sem o sim dela.
4. Confirmar acesso de editora. Se estiver só como leitora, parar aqui e
   explicar o ajuste que o dono da planilha precisa fazer no
   compartilhamento, com o e-mail Google dela.
5. Localizar no Drive as pastas de receitas e exames; criar se não
   existirem. Arquivos antigos continuam onde estão.
6. Não fazer escrita de teste na planilha real. A primeira escrita real é
   conferida com ela na hora.

## Passo 5 — Horários e confirmações

- Confirmar os blocos de horário a partir dos medicamentos cadastrados.
- Combinar confirmação uma hora depois dos blocos da manhã e da tarde;
  noite só lembrete, salvo escolha diferente.
- Combinar o que acontece sem confirmação: aviso no chat de quem
  cuida depois de quanto tempo, e o que o aviso pode conter (só o
  aviso, ou também os
  medicamentos do bloco). Decisão da pessoa cuidada.

## Passo 6 — Alertas

- Estoque: marcos em dias restantes (padrão 14, 3 e 0), cancelados
  quando a compra é registrada.
- Receita: dias antes do vencimento (padrão 10 e 5).
- Exame: requisição vencendo (padrão 7 dias antes, validade de 30 dias).
- SUS: renovação do processo na janela combinada por medicamento.
- Infusão: cartão quando estiver perto e conferência da próxima data no
  dia da sessão, quando a Agenda estiver conectada.
- Para cada alerta: quem recebe, por qual canal. Registrar o dono único
  de cada rotina para não duplicar entre a conta dela e a do cuidador.

## Passo 7 — Opcionais

Perguntar um a um, todos desligados por padrão:

- Versículo ou mensagem de conforto, só ao tocar no botão.
- Apple Saúde e incentivo às caminhadas: duas semanas de observação
  silenciosa antes de qualquer meta; meta só dela ou do médico.
- Resumo semanal para o cuidador.
- Registro de dor diária e alongamento em dia sem dor.

## Passo 8 — Tema da tela

Vale nos dois modos (do zero e com link) e para cada lado, na sua
própria instalação: quem cuida escolhe o tema da tela dele e quem
toma escolhe o da tela dela — ninguém escolhe pelo outro, e a
escolha de um lado não muda a do outro.

Apresentar as opções com o padrão do papel já pré-selecionado, para
ela só confirmar ou trocar:

- **Cor**: Rosa, Lavanda, Menta, Céu, Areia ou Noite (escuro).
  Padrão: quem toma, Rosa; quem cuida, Areia.
- **Fonte**: Arredondada, Moderna, Elegante ou Acessível.
  Padrão dos dois lados: Arredondada.
- **Tamanho do texto**: Normal ou Grande.
  Padrão: quem toma, Grande; quem cuida, Normal.

Gravar a escolha em `temaInicial` da configuração da instalação
(`server/src/config-publica.ts` da tela). É a escolha inicial deste
aparelho: depois, a pessoa troca quando quiser no botão Temas do
rodapé da tela, e a troca fica salva no aparelho, sem escrever na
planilha.

## Passo 9 — Space

Criar o Space pela especificação em `space.md`, com o nome da pessoa,
apontando para a planilha validada. Na primeira abertura, conferir
que a tela abriu no tema escolhido no passo 8 (cor, fonte e tamanho
do texto). Mostrar a tela Hoje preenchida e conferir com ela:
blocos do dia, avisos recolhidos, estoque ordenado pelo que acaba
primeiro.

## Passo 10 — Rotinas

Ligar por último, uma a uma, dizendo o que cada uma faz e quando:

- Lembretes por bloco e confirmações combinadas.
- Baixa diária de consumo no horário combinado, com o dono registrado.
- Atualização do retrato do Space.
- Alertas do passo 6.

## Passo 11 — Teste e resumo final

1. Teste reversível: registrar uma compra fictícia pequena e corrigir o
   saldo de volta, ou simular sem escrever quando o modo for com link.
2. Conferir que o estoque recalculou e que o Space mostra o mesmo número.
3. Resumo final em linguagem simples: o que ficou ligado, o que ficou
   desligado, quem recebe o quê, como pausar, como desfazer, qual é a
   primeira entrada real a conferir juntos e qual tema ficou escolhido
   nesta instalação — lembrando que dá para trocar depois no botão
   Temas do rodapé da tela.

## Papel: quem cuida / quem toma (1.3.0)

A instalação pergunta: "Você é quem cuida ou quem toma a medicação?"

- **Quem cuida**: acompanha outra pessoa. Selo discreto de papel na
  tela inicial ("Medicações de <nome> · quem cuida"), Estoque com
  registrar compra e corrigir saldo, dono das rotinas por padrão.
- **Quem toma**: a tela é dela, sem selo. Estoque somente leitura,
  cadastra receitas e exames, confirma doses, pausa lembretes,
  registro na tela pendente de conferência na conversa.

Papel é parâmetro único de configuração do mesmo código-fonte, nunca
duas telas. Fica registrado na Config e aparece na verificação de
atualização. Reinstalar usando planilha existente preserva dados,
escolhas e dono das rotinas; só a tela e o papel são refeitos.

A instalação pede o nome de quem cuida e o nome de quem toma; nenhum
nome é fixo no código. O Space se chama só "Medicações". Acima dos
menus não aparece título. A linha de papéis fica "Quem cuida: <nome>
· Quem toma: <nome>", com destaque em negrito para o papel de quem
está usando aquela tela.
