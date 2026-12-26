# Código-fonte de referência da tela — skill 2.7.1

Fonte único dos dois lados (opção A): quem cuida e quem toma copiam
estes arquivos exatamente como estão; **só a configuração muda** entre
instalações. Não reescrever a tela a partir de especificação em texto.

## Configuração (únicos arquivos editados na instalação)

- `server/src/config-publica.ts` — papel (`"quem-cuida"` ou
  `"quem-toma"`, escolhido na instalação), título, nomes e
  `temaInicial` (o tema escolhido na instalação desta conta; na
  referência sanitizada, `null`). Versão e código de conferência vêm
  da versão publicada; não editar.
  - Acima dos menus, os dois lados mostram "Quem cuida: <nome> - Quem
    toma: <nome>", com o lado de quem usa a tela em destaque (negrito).
    Título só "Medicações", sem nome de pessoa; os nomes de quem cuida
    e de quem toma são perguntados na instalação.
  - quem cuida: registra compra e corrige saldo no Estoque.
  - quem toma: Estoque somente leitura (tela e servidor).
  - Textos explicativos de seção ficam atrás de ⓘ, com popup ao tocar;
    avisos e alertas nunca ficam escondidos atrás de ⓘ.
  - Tela aberta não se atualiza sozinha: dado novo só entra no toque
    em Atualizar ou depois de um registro feito na própria tela,
    mantendo aba e rolagem; a rotina de segundo plano guarda o
    retrato novo sem tocar na tela aberta. Nem foco, reconexão,
    remontagem, invalidação do servidor (inclusive a do
    finishBackgroundRefresh do SDK, que não é usado ao gravar o
    retrato) ou acompanhamento de registro de fora fazem a tela
    buscar dados sozinha.
  - Exames recolhidos por padrão, mostrando médico e vencimento;
    tocar expande exames pedidos, preparo, arquivos e ações.
  - Confirmação de dose na tela Hoje (tomou/não tomou, com conferência
    antes de registrar) gravada na aba Confirmações da planilha
    (esquema v3.1); é esse registro que a notificação de quem cuida
    confere — aviso no Muse de quem cuida, sem e-mail.
  - Configurações só para quem cuida (quem toma não vê o botão e o
    servidor recusa): liga/desliga a notificação de confirmação
    gravando sim/não na chave "notificação de confirmação ativa" da
    Config, confirmado pela releitura.
  - Lembretes e confirmações configuráveis nas Configurações (1.5.0):
    uma linha por bloco do cadastro com interruptores de lembrete,
    confirmação e avisar quem cuida, gravando sim/não nas chaves
    "bloco HH:MM lembrete", "bloco HH:MM confirmação" e
    "bloco HH:MM avisar quem cuida" da Config, mais os tempos
    "aviso sem confirmação após (minutos)" (padrão 90),
    "retorno do ainda não (minutos)" (padrão 10) e
    "retornos máximos por bloco" (padrão 3). Salvar grava todas as
    chaves de uma vez, confirmado pela releitura. Chave ausente vale
    o padrão: lembrete ligado em todos os blocos; confirmação
    ligada, menos no bloco das 07:00; avisar quem cuida só nos
    blocos das 08:00 e das 14:00. Bloco sem confirmação configurada
    não pede confirmação na tela Hoje. A pausa de quem toma vence a
    configuração: a rotina dela grava sim/não na chave
    "lembretes pausados por quem toma" e as Configurações só mostram
    esse estado. Quem executa o lembrete ("Tomei"/"Ainda não", com
    retorno no tempo configurado até o teto) é a rotina do Muse de
    quem toma; quem avisa a falta de confirmação é a conferência de
    quem cuida, só nos blocos com aviso ligado e com o serviço de
    notificação ligado.
  - Medicações (1.6.0 como tela dentro das Configurações — área
    renomeada de Administração na 1.6.0; menu próprio chamado
    Medicações, ao lado do botão Configurações, na 1.6.1; cadastro
    de medicação nova na 1.7.0; editar, desativar, reativar e
    excluir na 1.8.0; só quem cuida): listagem do cadastro com dose,
    cp por dose, intervalo, horário de início e horários, mais a
    seção expansível "Cadastrar medicação" (nunca popup): nome, dose,
    cp por dose, intervalo em horas, horário de início, frequência
    diária ou semanal com o dia, controlado sim/não sem pré-seleção
    e SUS sim/não. Os horários são calculados de intervalo + início
    dentro do dia e mostrados antes de salvar, para conferência;
    salvar grava a linha na aba Medicações com Status ativo, Consumo
    cp/dia e Total dia calculados, intervalo na coluna O ("Intervalo
    (horas)") e início na coluna P ("Horário de início"), só
    concluindo com a releitura confirmando a linha. Nome já
    cadastrado avisa e não grava. Cadastro antigo sem O/P
    preenchidos deriva intervalo/início dos horários para exibição
    (início = primeiro horário; intervalo = diferença quando
    regular, senão "irregular"; semanal mostra o dia).
  - Editar/desativar/excluir (1.8.0): cada medicamento tem Editar
    (mesmos campos do cadastro, horários recalculados de intervalo +
    início, conferência antes de salvar, grava na mesma linha sem
    tocar Status, observação nem processo SUS; cp por dose em branco
    mantém cp/consumo/total da linha) e Desativar (Status inativo:
    sai da Hoje, dos lembretes e dos avisos, histórico e estoque
    preservados). Inativos ficam recolhidos no fim da listagem, com
    Reativar e Excluir definitivo — excluir só aparece em
    medicamento já inativo, com confirmação explícita mostrando o
    nome, e aí sim apaga a linha da aba Medicações (histórico e
    estoque não são apagados). Tudo só conclui com a releitura
    confirmando. Quem toma não vê o menu Medicações nem essas ações,
    e o servidor recusa.
  - ID incremental como chave (1.9.0): a coluna Q ("ID") da aba
    Medicações guarda um ID único por cadastro, visível na listagem
    (selo ao lado do nome). Editar, desativar, reativar e excluir
    localizam a linha pelo ID, nunca só pelo nome. Cadastro novo pega
    o valor da chave "próximo ID de medicação" da Config, grava na
    linha e incrementa a chave na mesma operação (releitura confere
    linha com o ID e Config incrementada); ID de medicamento excluído
    nunca é reutilizado — excluir não mexe na chave, e sem a chave
    válida lida o cadastro novo não grava. Na edição o campo nome vem
    desativado, com explicação, e o servidor recusa nome diferente do
    cadastro: Estoque, Receitas, Movimentos e Infusões referenciam a
    medicação pelo nome. Para outro nome, desativa-se e cadastra-se
    uma nova, com ID novo. Pré-requisito na planilha: coluna Q "ID"
    preenchida nas linhas existentes e a chave do próximo ID na
    Config (migração feita uma vez, com backup, fora da tela).
  - Separar medicamentos + fica com quem toma (2.0.0, só quem cuida):
    menu "Separar" ao lado de Medicações e Configurações. Um dia por
    vez (hoje pré-selecionado, próximos 7 dias); lista por
    medicamento ordenada por mais horários primeiro e, no empate,
    pelo horário mais cedo primeiro; diários todo dia, semanais só
    no dia da semana deles com a tag "Semanal"; checkbox ao lado
    marca o medicamento como separado naquele dia (riscado, sem
    sumir da lista, progresso do dia, marcações guardadas por data
    no aparelho de quem cuida). Cadastro e edição ganham o
    interruptor "Fica com quem toma", gravando sim/não na coluna R
    ("Fica com quem toma") da aba Medicações: a tag aparece na
    listagem só para quem cuida e o medicamento NÃO entra na tela
    Separar. Tag de frequência com inicial maiúscula ("Diária"/
    "Semanal"; na planilha continua minúsculo). Desativar vira o
    interruptor "Medicamento ativo" dentro do Editar (ligado =
    ativo; desligado e salvar = inativo, gravado junto da edição);
    reativar e excluir definitivo de inativo continuam na listagem.
    Pré-requisito na planilha: coluna R "Fica com quem toma" criada
    (migração feita uma vez, com backup, fora da tela).
  - Tags e destaque de receita (2.1.0/2.1.1): o ID incremental é
    informação interna e não aparece na tela (continua sendo a chave
    do cadastro). Na listagem Medicações e na tela Separar,
    medicamento controlado ganha a tag "Controlado" e medicamento do
    SUS (coluna SUS = sim) ganha a tag "SUS" — as duas vêm do
    cadastro, mesma fonte das demais informações. Quando o
    medicamento está nos avisos de receita por vencer ou sem receita
    vigente (a mesma regra dos Avisos da tela Hoje), o bloco inteiro
    fica com fundo vermelho fraco e o aviso escrito embaixo do nome,
    nas duas telas.
  - Paleta única de tags (2.1.2): cada tag/selo (Diária, Semanal,
    Controlado, SUS, Fica com quem toma, Ativo/Inativo, impressa/
    digital, 2ª via, próximo, comprar, a conferir, status de receita
    e de exame e demais selos) tem cor própria, sem repetir, definida
    num componente compartilhado único — a mesma cor em todas as
    telas (Hoje, Estoque, Receitas, Exames, Medicações e Separar).
  - Separar vários dias de uma vez (2.2.0): a tela Separar deixa de
    ser um dia por vez — selecionam-se quantos dias quiser, sem
    limite (hoje já vem selecionado; "Mostrar mais dias" estende a
    janela de 7 em 7, "Voltar para só hoje" desfaz). À direita de
    cada bloco de medicamento aparece um checkbox por dia
    selecionado em que ele entra, rotulado com o dia (Hoje/Amanhã/
    dia da semana + data): pega-se o medicamento uma vez e já se
    distribui nas caixinhas de todos os dias. Semanal só aparece
    quando o dia da semana dele está selecionado, com a tag
    Semanal, o bloco destacado em azul-céu (a cor da tag), aviso no
    topo da lista e só o checkbox do dia dele. Marcar todos os dias
    risca o medicamento sem sumir da lista; marcações guardadas por
    data + medicamento no aparelho; progresso conta as marcações
    possíveis (medicamento × dia). Ordenação, "fica com quem toma"
    fora da tela e destaque vermelho de receita continuam como
    antes.
  - Separações na planilha (2.3.0): as marcações da tela Separar
    gravam na aba Separações da planilha (Data, Medicamento,
    Separado, Quem separou, Atualizado em) — marcar cria/atualiza o
    registro do dia+medicamento, desmarcar apaga, e cada gravação
    apaga os registros com data anterior a 7 dias atrás (só os
    últimos 7 dias ficam guardados), só concluindo com a releitura
    confirmando. A tela junta as marcações de alguns segundos e
    grava em lote. "Mostrar menos dias" volta a janela para a semana
    atual (padrão). A tela Hoje dos dois lados mostra até que dia há
    remédio separado completo e avisa nos dois lados quando amanhã
    ainda não está separado (com botão para a tela Separar só para
    quem cuida).
  - Separar com botão Salvar (2.3.1): marcar/desmarcar na tela
    Separar vira edição local — nada vai para a planilha até o botão
    "Salvar" (fixo no rodapé da tela) gravar todas as alterações de
    uma vez na aba Separações, e "Salvo" só aparece depois que a
    releitura confirma a gravação. Com alterações não salvas, a tela
    avisa quantas são; sair da tela (trocar de aba/menu) pede
    confirmação com Salvar / Descartar / Continuar aqui, e fechar ou
    recarregar a página também pede confirmação quando o aparelho
    permite esse aviso. Desmarcar de volta ao estado da planilha não
    conta como alteração pendente.
  - Retenção de registros (2.4.0): na manutenção das Configurações
    (só quem cuida; quem toma não vê e o servidor recusa), seção
    "Retenção de registros" com interruptor e dias para manter de
    cada tabela que cresce — Separações (padrão 7 dias),
    Confirmações (padrão 90 dias) e Movimentos (padrão 1 dia: só
    hoje, exclui o dia anterior; escolher 7 mantém a última semana;
    outro valor também pode). Edição local com botão "Salvar e
    aplicar retenção": grava sim/não e os dias nas chaves
    "retenção separações ativa/dias", "retenção confirmações
    ativa/dias" e "retenção movimentos ativa/dias" da Config (a
    leitura tolera grafia um pouco diferente da chave semeada) e já
    aplica a limpeza das tabelas ligadas, só concluindo com a
    releitura confirmando chaves e limites. "Manter N dias" conta
    hoje: sai o registro anterior a hoje-(N-1). Depois, a limpeza
    roda nas gravações que já existem: salvar separações limpa
    Separações, confirmar dose limpa Confirmações e cada gravação em
    Movimentos (compra, correção de saldo, receita encerrada/
    lançada, cadastro SUS) limpa Movimentos. Nos Movimentos, que são
    o livro do estoque (saldo = soma das quantidades), antes de
    apagar o que passou do prazo a soma antiga de cada medicamento
    vira uma linha "saldo de abertura" datada do primeiro dia
    guardado, e a operação só conclui com a releitura conferindo
    nenhum registro anterior ao limite e os saldos iguais aos de
    antes da limpeza (tolerância só para a baixa de consumo; saldo
    acima do esperado reprova). Apagar é definitivo — a cópia de
    segurança é o backup da planilha (2.5.0). A
    rotina da baixa diária, que escreve em Movimentos fora da tela,
    segue a mesma retenção: depois da baixa, consolida e limpa
    igual. Pré-requisito na planilha: as seis chaves de retenção na
    Config (semeadas uma vez, com backup, fora da tela; sem elas,
    valem os padrões acima).
  - Backup da planilha (2.5.0): nas Configurações de quem cuida
    (quem toma não vê e o servidor recusa), seção "Backup da
    planilha" — cópia da planilha inteira na pasta do projeto no
    Drive, com a data no nome ("<nome da planilha> — backup
    automático AAAA-MM-DD HHmm" ou "— backup manual ..."). O backup
    automático vem desligado por padrão; ligando, escolhe-se a
    frequência (Diário, Semanal ou Mensal; padrão Semanal) e por
    quantos dias manter os backups (padrão 30). Edição local com
    botão "Salvar e aplicar backup": grava sim/não, a frequência e
    os dias nas chaves "backup automático ativo", "backup
    frequência" e "backup manter dias" da Config (a leitura tolera
    grafia um pouco diferente da chave semeada), só concluindo com
    a releitura confirmando. O botão "Fazer backup agora" faz a
    cópia manual na hora, mesmo com o automático desligado. Quem
    executa o automático é a rotina de quem cuida, lendo as chaves
    e chamando a ação fazerBackupPlanilha com automatico=true
    quando vence (sem nenhum automático feito ainda, vence ao
    ligar; depois, diário 1 dia, semanal 7 dias e mensal 30 dias
    depois do último — a ação confere de novo e responde
    executado=false sem duplicar se estiver desligado ou sem
    vencer). Concluído um automático, a data/hora vai para a chave
    "último backup automático" e é conferida na releitura; manual
    não mexe na Config. Ao fazer um backup — manual ou automático
    — os backups automáticos mais antigos que os dias configurados
    (contando hoje) vão para a lixeira do Drive; backup manual
    nomeado nunca é apagado nessa limpeza, nem a planilha original
    nem qualquer outro arquivo da pasta. Pré-requisito na planilha:
    as quatro chaves de backup na Config (semeadas uma vez, com
    backup, fora da tela; sem elas, valem os padrões acima). A
    antiga "Manutenção" do Sobre (exportar o projeto em JSON para
    importar em outro lugar) foi removida: cópia de segurança é
    este backup.
  - Receitas recolhidas por medicamento (2.6.0): a listagem da aba
    Receitas segue o padrão de Exames — agrupada por medicamento e
    recolhida por padrão; recolhido mostra só o nome do medicamento
    e as tags (situação pela receita registrada de vencimento mais
    distante, SUS, Impressa/Digital e Segunda via), e tocar expande
    as receitas dele (emissão, validade, médico, processo SUS,
    arquivo com visualizar/baixar e encerrar vencida). Várias
    receitas do mesmo medicamento ficam no mesmo grupo, com a
    contagem ao lado do nome e cada uma com suas tags no detalhe.
    As receitas encerradas saem do bloco principal e ficam num
    bloco separado "Receitas encerradas", também recolhido por
    padrão, no fim da aba, agrupadas por medicamento do mesmo
    jeito. Nome de tag padronizado em todas as telas: primeira
    letra maiúscula (Impressa, Digital, Comprar, A conferir,
    Próximo, Vence em 5d, Encerrada, Realizado, Cancelada etc.),
    inclusive valor vindo da planilha (status, frequência).
  - Temas (2.7.0): botão "Temas" (três bolinhas de cor) no rodapé de
    todas as telas, ao lado de "ℹ️ Sobre este assistente", acima da
    linha de versão/crédito. Tocar abre o painel expansível abaixo
    do rodapé com Cor (Rosa, Lavanda, Menta, Céu, Areia, Noite
    escuro), Fonte (Arredondada, Moderna, Elegante, Acessível) e
    Tamanho do texto (Normal, Grande), a nota "A escolha vale neste
    aparelho e aplica na hora." e botão Fechar. A escolha aplica ao
    tocar e fica salva no aparelho (localStorage, chave versionada,
    valores validados): cada lado tem o seu tema, sem escrever na
    planilha. Sem escolha salva, vale o `temaInicial` da
    configuração — gravado pelo instalador com a escolha feita na
    instalação, em cada lado na sua própria instalação (do zero ou
    com link; ninguém escolhe pelo outro) — e, sem ele (instalação
    antiga atualizada com a configuração preservada), o padrão do
    papel: quem toma, Rosa + Arredondada + texto Grande; quem cuida,
    Areia + Arredondada + texto Normal. As paletas, fontes e a escala
    do texto Grande (sobrescreve as variáveis `--text-*`) moram no
    `client/src/theme.css`, acionadas por `data-tema`/`data-fonte`/
    `data-tamanho` no `<html>`. Cores semânticas das tags não mudam
    com o tema; alerta, aviso e sucesso têm variável por tema para
    manter significado e contraste inclusive no Noite (cartões,
    campos e botões usam as variáveis do tema; botão sobre a cor
    forte usa a variável de texto sobre ela). O cartão da Lista fica
    fixo no rosa, fonte e tamanho padrão: a imagem compartilhada
    (Salvar/WhatsApp/E-mail) não muda com o tema.
- `server/src/config.ts` — IDs da planilha e das pastas do Drive,
  repositório da skill e slug do Space. Preencher os `PREENCHER_*`.
- `space.json` — nome e slug do Space desta instalação.

  - Retorno do Salvar da tela Separar (2.7.1): a gravação é mediada
    pelo agente e a confirmação (releitura) pode demorar minutos;
    demora nunca é mostrada como falha. "Salvando…" na hora, depois
    de ~45s "Ainda confirmando… não precisa salvar de novo"
    continuando a esperar a operação, "Salvo" só com a releitura
    confirmando. O estado deriva da operação pendente no servidor:
    reabrir a tela no meio da gravação mostra "confirmando" e o
    Salvar não cria segunda gravação igual. Passados 10 minutos sem
    confirmação, resultado incerto: a tela diz que a gravação pode
    já ter acontecido, orienta conferir em Atualizar e libera
    salvar de novo (idempotente); conclusão tardia mostra "Salvo"
    sozinha. Só erro da operação é mensagem de erro.

## Código de conferência do fonte: `5b50bd34`

Aparece no rodapé ao lado da versão. É os 8 primeiros hexadecimais do
SHA-256 dos arquivos de código (sem os dois arquivos de configuração,
sem este README e sem o MANIFESTO), cada um precedido do caminho
relativo e de um byte zero, em ordem alfabética. Papel, nomes e IDs
não mudam o código: os dois lados na mesma versão têm de mostrar o
mesmo código; código diferente = fonte divergente.

## Atualização

Baixar a versão publicada, comparar, guardar a anterior, copiar o
fonte novo por cima preservando só a configuração, validar a planilha
somente em leitura e conferir rodapé (versão + código) e papel antes
de concluir. Nunca rebaixar pelo botão.
