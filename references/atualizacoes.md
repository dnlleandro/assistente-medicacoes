# Atualizações: quem faz, como sincroniza, como controla

Desenhado em 19/12/2026, depois da instalação manual no aparelho da
pessoa. Três camadas diferentes, que não devem ser confundidas:

## 1. Dados: sincronizam sozinhos

Medicamentos, saldos, receitas, exames e infusão vivem na planilha
compartilhada. Os dois lados leem a mesma planilha; o botão "Atualizar"
da tela e a atualização periódica do retrato bastam. Nada de copiar
instrução para dado mudar. Cadastro de medicamento e dose é do dono da
planilha (aba protegida); a pessoa cadastra receitas e exames, confirma
doses e pausa lembretes.

## 2. Método (regras, tela, rotinas): versão controlada

- A skill tem número de versão (`version` no skill.yaml) e um
  CHANGELOG em linguagem simples: o que mudou e por quê.
- Quem propõe e prepara a mudança é o cuidador, no Muse dele: pede a
  alteração, o Muse dele atualiza a skill, sobe a versão, escreve o
  changelog e valida antes de publicar.
- Publicação é uma release/tag no repositório da skill. Nada chega ao
  aparelho da pessoa sem ela aprovar: a conta é dela.
- No Space dela, dentro de Sobre/Manutenção, um botão
  "Verificar atualização do assistente" (nome diferente do "Atualizar"
  de dados, para não confundir). Ao tocar, o Muse dela compara a versão
  instalada com a publicada, mostra o changelog em linguagem simples e
  pergunta se pode aplicar.
- Se ela aprovar: o Muse dela baixa a versão nova, aplica só regras,
  tela e rotinas, preserva dados e escolhas dela (opcionais, horários,
  conteúdo de e-mail), roda a validação da planilha e relata o que
  mudou. A versão anterior fica guardada para voltar atrás.
- Antes de atualizar, exportar o estado atual e conferir diferenças
  (governança combinada): divergência de regra é mostrada, dado novo
  legítimo dela é preservado, nada é sobrescrito no escuro.
- A versão instalada de cada lado fica registrada na aba Config da
  planilha (versão do método do cuidador, versão do método da pessoa,
  data da última atualização), para os dois lados saberem se estão
  iguais. Mudança de esquema da planilha é migração à parte: backup
  antes, validador depois, executada por um lado só.

## 3. Antes do repositório: mensagem de atualização

Enquanto a skill não está publicada, atualização é uma mensagem pronta
que o cuidador entrega e a pessoa cola no Muse dela, como a correção
visual de 19/12/2026. Funciona, mas não escala nem controla versão; é
ponte até o repositório.

## Regras que não mudam

- Atualização nunca liga opcional desligado, nunca muda escolha de
  privacidade e nunca envia nada ao cuidador sem autorização dela.
- Correção urgente segue o mesmo caminho, só mais rápido; nunca
  aplicação silenciosa no aparelho dela.
- Se a atualização falhar no meio, voltar à versão guardada e relatar;
  lembretes e baixa diária não podem ficar duplicados nem ausentes.
