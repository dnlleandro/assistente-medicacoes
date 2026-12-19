# Código-fonte de referência da tela — skill 1.3.0

Fonte único dos dois lados (opção A): quem cuida e quem toma copiam
estes arquivos exatamente como estão; **só a configuração muda** entre
instalações. Não reescrever a tela a partir de especificação em texto.

## Configuração (únicos arquivos editados na instalação)

- `server/src/config-publica.ts` — papel (`"quem-cuida"` ou
  `"quem-toma"`, escolhido na instalação), título e nomes. Versão e
  código de conferência vêm da versão publicada; não editar.
  - quem cuida: selo discreto "· quem cuida" na tela inicial, registra
    compra e corrige saldo no Estoque.
  - quem toma: sem selo, Estoque somente leitura (tela e servidor).
- `server/src/config.ts` — IDs da planilha e das pastas do Drive,
  repositório da skill e slug do Space. Preencher os `PREENCHER_*`.
- `space.json` — nome e slug do Space desta instalação.

## Código de conferência do fonte: `785ea9f3`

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
