# Código-fonte de referência da tela — skill 1.4.0

Fonte único dos dois lados (opção A): quem cuida e quem toma copiam
estes arquivos exatamente como estão; **só a configuração muda** entre
instalações. Não reescrever a tela a partir de especificação em texto.

## Configuração (únicos arquivos editados na instalação)

- `server/src/config-publica.ts` — papel (`"quem-cuida"` ou
  `"quem-toma"`, escolhido na instalação), título e nomes. Versão e
  código de conferência vêm da versão publicada; não editar.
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
  - Administração só para quem cuida (quem toma não vê o botão e o
    servidor recusa): liga/desliga a notificação de confirmação
    gravando sim/não na chave "notificação de confirmação ativa" da
    Config, confirmado pela releitura.
- `server/src/config.ts` — IDs da planilha e das pastas do Drive,
  repositório da skill e slug do Space. Preencher os `PREENCHER_*`.
- `space.json` — nome e slug do Space desta instalação.

## Código de conferência do fonte: `9dc39835`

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
