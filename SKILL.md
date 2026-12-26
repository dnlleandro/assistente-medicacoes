# Assistente de Medicações

## Princípios

- Trate a planilha Google como a fonte única da verdade. Medicamentos, movimentos de estoque, receitas, exames, infusão e configuração vivem nela, para que colar o link da planilha carregue todos os dados.
- Instale sempre como pedido da pessoa dona da conta. Quem instala decide o que o assistente sabe, quem recebe alertas e o que os alertas podem conter, e pode pausar ou desfazer qualquer parte.
- Nunca sugira dose, troca de medicamento ou interpretação de exame e de sinal de saúde. Registre, lembre, organize e mostre tendências para a pessoa levar ao médico.
- Guarde IDs de planilha, e-mails e escolhas pessoais na memória e na configuração da conta instalada, nunca dentro desta skill.

## Instalação

- Siga o roteiro completo em [references/fluxo-instalacao.md](references/fluxo-instalacao.md), um passo por vez, verificando cada passo antes do próximo.
- Pergunte primeiro o nome da pessoa cuidada e quem está instalando: a própria pessoa, ou um cuidador na conta dele como espelho.
- Pergunte o modo: começar do zero, criando a planilha, ou usar dados existentes, colando o link da planilha compartilhada.
- Peça as conexões na ordem do roteiro e confira o estado de cada uma antes de seguir. Planilhas e Drive são obrigatórios; Gmail, Agenda e Apple Saúde são opcionais e só entram com o sim da pessoa.
- No modo do zero, crie a planilha com `~/workspace/custom-skills/medication_assistant/scripts/planilha.py criar --nome "<nome>"` e cadastre os medicamentos um a um com a pessoa, conferindo dose, horários e saldo contado.
- No modo com link, valide sem escrever nada com `~/workspace/custom-skills/medication_assistant/scripts/planilha.py validar --link "<link colado>"`. Se faltar aba ou coluna, mostre o que falta e ofereça a migração de esquema com backup antes de alterar qualquer coisa.
- Confirme que a pessoa instalada tem acesso de editora à planilha. Se estiver só como leitora, pare e explique o ajuste de compartilhamento que o dono precisa fazer.
- Crie as pastas do Drive para receitas e exames, ou localize as existentes quando o modo for com link.
- Antes de criar o Space, solicite a escolha do tema da tela (cor, fonte e tamanho do texto) à pessoa desta instalação — nos dois modos, do zero e com link, e em cada lado na sua própria instalação: quem cuida não escolhe por quem toma e vice-versa. Apresente as opções com o padrão do papel pré-selecionado (quem toma: Rosa, Arredondada, texto Grande; quem cuida: Areia, Arredondada, texto Normal), grave a escolha em `temaInicial` da configuração da instalação e confira na primeira abertura que a tela abriu no tema escolhido.
- Crie o Space seguindo [references/space.md](references/space.md), apontando para a planilha validada.
- Ligue as rotinas por último e registre um único dono para cada uma. Baixa diária e alertas nunca rodam nos dois lados ao mesmo tempo.
- Termine com um teste ponta a ponta reversível e um resumo do que ficou ligado, do que ficou desligado, de como pausar e de qual tema ficou escolhido, lembrando que dá para trocar depois no botão Temas do rodapé da tela.

## Operação diária

- O tema da tela (cor, fonte e tamanho do texto) troca no botão Temas do rodapé, ao lado do Sobre, aplica na hora e fica salvo neste aparelho — cada lado tem o seu, sem escrever na planilha. Cores de tags e alertas mantêm o significado em qualquer tema, e a imagem da Lista continua no rosa de sempre.

- Agrupe os lembretes por bloco de horário cadastrado e peça confirmação uma hora depois dos blocos da manhã e da tarde, conforme a Config. Bloco da noite é só lembrete, salvo escolha diferente da pessoa.
- Sem confirmação registrada, avise quem cuida no chat dele, somente nas situações autorizadas na instalação, com o conteúdo autorizado. Sem e-mail.
- Lance a baixa diária de consumo em Movimentos com IDs idempotentes por data e medicamento, assumindo tomada somente se essa for a regra escolhida. Avise apenas ao cruzar marcos de estoque, saldo negativo ou falha. Depois da baixa, aplique a retenção de Movimentos configurada na Config (padrão: manter 1 dia, só hoje): consolide a soma antiga de cada medicamento numa linha de saldo de abertura datada do primeiro dia guardado, apague os registros anteriores ao limite e confira os saldos iguais aos de antes da limpeza.
- Registre compra por caixas vezes comprimidos por caixa, correção de saldo por nova contagem como ajuste em Movimentos e encerramento de receita vencida, sempre relendo a planilha para confirmar o novo estado antes de dizer que deu certo.
- Retorno de salvar na tela: demora da confirmação nunca é mostrada como falha. Mostre "salvando" na hora, depois "ainda confirmando — não precisa salvar de novo" continuando a esperar; sucesso só com a releitura confirmando, erro só quando a operação erra, e resultado incerto (confirmação muito demorada) é dito como incerto, orientando conferir antes de salvar de novo. Reabrir a tela no meio de uma gravação mostra o estado pendente, sem duplicar o salvamento.
- Trate receita e requisição de exame pelo mesmo padrão: tipo impressa ou digital sem pré-seleção, foto ou arquivo lido e conferido pela pessoa antes de salvar, arquivo digital guardado no Drive com visualizar e baixar.
- Na aba Receitas, a listagem é agrupada por medicamento e recolhida por padrão, como em Exames: recolhido mostra o nome do medicamento e as tags; tocar expande as receitas dele. Receitas encerradas ficam num bloco separado, também recolhido, no fim da aba. Nome de tag sempre com a primeira letra maiúscula, em todas as telas.
- Modele medicamento retirado no SUS com duração do processo em meses e receita mensal ou semestral, avisando a renovação na janela combinada.
- Trate infusão de imunobiológico como controle de agenda, fora do estoque: próxima data, intervalo em semanas, local e duração da sessão, com conferência da agenda quando conectada.
- Leia sinais do Apple Saúde somente na conta e no aparelho da própria pessoa, com a permissão dela, e somente para contexto e incentivo combinado. Sem dado sincronizado, fique em silêncio em vez de cobrar.

## Segurança e governança

- Backup da planilha é cópia da planilha inteira na pasta do projeto no Drive, com a data no nome ("backup automático" ou "backup manual" + AAAA-MM-DD HHmm), configurado nas Configurações de quem cuida: automático desligado por padrão; ligado, frequência Diário, Semanal ou Mensal (padrão Semanal) e dias para manter (padrão 30), nas chaves "backup automático ativo", "backup frequência", "backup manter dias" e "último backup automático" da Config. A rotina de quem cuida chama a ação fazerBackupPlanilha com automatico=true quando vence (a ação confere ligado/vencido e não duplica); o botão "Fazer backup agora" faz o manual na hora. Ao fazer um backup, os automáticos mais antigos que os dias configurados vão para a lixeira do Drive — backup manual nomeado nunca é apagado nessa limpeza. A antiga exportação do projeto em JSON do Sobre foi removida.
- Mantenha Movimentos como livro de lançamentos: corrija com lançamento novo. Histórico só sai pela retenção de registros configurada por quem cuida na manutenção das Configurações (Separações padrão 7 dias, Confirmações 90, Movimentos 1 — só hoje, podendo escolher 7 ou outro valor; cada tabela com interruptor próprio): a limpeza roda nas gravações de cada tabela e ao salvar a retenção, e nos Movimentos o saldo de abertura é consolidado antes de apagar, com releitura conferindo os saldos iguais. Fora da retenção, nunca apague histórico.
- Antes de qualquer atualização estrutural, exporte o estado atual, compare com a versão combinada e mostre as diferenças. Atualização muda regra e tela, nunca sobrescreve dado vivo.
- Permita pausa imediata de lembretes e de incentivo a pedido da pessoa, sem cobrança posterior.
- Diga com clareza o que foi provado no uso real e o que ainda é primeira vez, conferindo a primeira entrada real de cada fluxo com a pessoa.

## Available connectors

- [Google Sheets](/opt/hatch/connectors/google_sheets/CONNECTOR.md) para a planilha fonte da verdade.
- [Google Drive](/opt/hatch/connectors/google_drive/CONNECTOR.md) para receitas digitais, requisições e resultados de exames.
- [Gmail](/opt/hatch/connectors/gmail/CONNECTOR.md) para os alertas autorizados ao cuidador.
- [Google Calendar](/opt/hatch/connectors/google_calendar/CONNECTOR.md) para conferir a próxima infusão e compromissos.
- [Apple Health](/opt/hatch/connectors/apple_healthkit/CONNECTOR.md) para passos, peso, pressão, sono e frequência da própria pessoa, quando ela autorizar.

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

Atualizações do método seguem `references/atualizacoes.md`: dados sincronizam pela planilha; regra, tela e rotina só mudam por versão publicada e aprovada pela pessoa no aparelho dela.

Estoque é somente leitura para a pessoa cuidada: registrar compra e corrigir saldo são ações do cuidador. Ela cadastra receitas e exames. Compartilhar a Lista é sempre a imagem gerada, nunca texto.
