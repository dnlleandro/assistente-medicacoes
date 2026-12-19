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

## Botão "Verificar atualização do assistente": ação real, nunca enfeite

O botão no Sobre/Manutenção precisa funcionar de verdade ao ser tocado,
sem a pessoa precisar colar mensagem nenhuma:

1. Ao tocar, o assistente busca no repositório da skill a versão
   publicada (`skill.yaml`) e o `CHANGELOG.md`, e compara com a versão
   instalada registrada na tela e na Config.
2. Se estiver igual, responde na própria tela: "Você já está na versão
   mais recente (X.Y.Z)".
3. Se houver versão nova, mostra na tela o resumo do changelog em
   linguagem simples e dois botões: "Atualizar agora" e "Agora não".
4. "Atualizar agora" baixa a versão nova, aplica regra, tela e rotinas
   preservando dados e escolhas, valida a planilha, atualiza a versão
   registrada e relata o que mudou. A versão anterior fica guardada
   para voltar atrás.
5. Se a busca falhar, dizer o que falhou e oferecer tentar de novo;
   nunca fingir que verificou.
6. Colar a mensagem de atualização na conversa é só o caminho reserva,
   para quando o botão não existir ou falhar.

## Correção 1.0.3: botão que só mostra a versão está quebrado

No teste real de 19/12/2026 o botão exibiu a versão instalada e tocar
de novo não fez nada. Isso é defeito, não comportamento aceitável:

- Tocar no botão sempre dispara uma verificação nova, mesmo que já tenha
  verificado antes. Sem cache de verificação entre toques.
- A verificação busca a versão publicada direto no repositório, por
  exemplo o `skill.yaml` bruto da branch principal, sem depender de
  retrato guardado da tela.
- Ao tocar, a tela mostra estado de verificação em andamento e depois o
  resultado: versão nova com resumo e botões, já está na mais recente,
  ou a falha com opção de tentar de novo. Toque sem resposta visível é
  proibido.
- Mostrar só a versão instalada, sem comparar, não conta como
  verificar atualização.

## Correção 1.1.1: pedido de atualização precisa de executor

No teste real de 19/12/2026 o botão registrou "atualização pedida" e
nada aconteceu, nem tocando de novo. Pedido sem executor é defeito:

- Tocar em atualizar executa a atualização na hora, pela ação mediada
  pelo assistente. Registrar um pedido pendente e esperar não basta.
- Se a execução for assíncrona, a tela mostra andamento real e o
  resultado quando terminar, sem a pessoa precisar tocar de novo.
- Tocar de novo com uma atualização em andamento não cria pedido
  duplicado: mostra o andamento da que já está rodando.
- Se a execução não começar, a tela diz isso com clareza e orienta a
  pedir na conversa, em vez de prometer que "quando terminar" mostra.
- A atualização só é considerada feita quando a tela relê e mostra a
  versão nova no rodapé, com as mudanças visíveis.

## Correção 1.1.3: estado da atualização sobrevive a fechar a tela

No teste real de 19/12/2026 a atualização ficou "em andamento" e, ao
fechar e reabrir, a tela voltou ao normal sem mostrar andamento nem
resultado. Correção:

- O estado da atualização (em andamento desde quando, concluída ou
  falhou) é guardado e reaparece ao reabrir a tela, até a pessoa ver o
  resultado.
- Andamento sem progresso por tempo demais é tratado como travado: a
  tela diz que travou, desde quando, e oferece tentar de novo ou pedir
  na conversa. Nunca "em andamento" eterno.
- Horários mostrados na tela são sempre no fuso da pessoa.

## Correção 1.2.1: executor de atualização não pode morrer em silêncio

Falha repetida em 19/12/2026, duas vezes: aprovada pelo botão, a
execução guardou a cópia da versão anterior e parou, sem atualizar a
skill nem reconstruir a tela, marcada "em andamento" sem nenhum agente
ou construção ativa. Na primeira, a reconstrução falhou no executor sem
sessão da conversa ("missing session id"). A correção é no executor:

- Ao aprovar pelo botão, o executor conclui a atualização inteira:
  baixar a versão publicada, comparar diferenças, guardar a anterior,
  atualizar a skill preservando dados e escolhas, validar a planilha
  somente em leitura, reconstruir a tela e só então marcar concluído,
  com a versão nova no rodapé.
- O executor roda com sessão válida da conversa do início ao fim. Antes
  de começar, ele confere a sessão; sem sessão, marca falha na hora,
  com o motivo, em vez de começar e morrer no meio.
- Cada passo registra progresso com horário. "Em andamento" só existe
  com agente ou construção realmente ativa por trás.
- Vigia de andamento: se nenhum passo avançar no prazo combinado, ou
  se ao reabrir a tela não houver agente nem construção ativa para uma
  execução marcada em andamento, ela vira travada de verdade na hora,
  com motivo, desde quando no fuso da pessoa e saída oferecida.
- Falha em qualquer passo marca falha com o motivo e o passo, mantém a
  versão anterior funcionando e oferece tentar de novo. Nunca deixar
  "em andamento" sem ninguém rodando e nunca depender de a pessoa
  pedir na conversa para concluir.
- Depois de corrigir o executor, testar ponta a ponta pelo botão numa
  versão nova e provar: andamento real, conclusão com rodapé na versão
  nova, verificar atualização instalada = publicada e nenhuma execução
  pendente ou travada.

## Atualização 1.2.2: validação de incompatibilidade de versões

Antes de qualquer atualização, e também ao verificar, validar
compatibilidade e parar antes de mexer se algo não combinar:

- A skill declara no `skill.yaml` com qual esquema de planilha ela
  trabalha (mínimo e máximo) e a versão mínima do executor de
  atualização. A planilha declara sua versão de esquema na Config.
- Conferir quatro versões: skill instalada, skill publicada, esquema
  da planilha e tela instalada. Mostrar as quatro no resultado da
  verificação.
- Incompatível não atualiza: se a versão publicada exige esquema maior
  que o da planilha, parar e oferecer a migração de esquema com backup
  primeiro, executada por um lado só. Se a planilha já está num esquema
  maior que a skill suporta, parar e dizer que a skill precisa
  acompanhar antes de qualquer escrita.
- Nunca rebaixar de versão pelo botão. Voltar atrás só pela cópia
  guardada, com a mesma validação.
- Pular versões é permitido, aplicando os changelogs acumulados, desde
  que a compatibilidade passe em cada salto de esquema no caminho.
- Divergência entre os dois lados (cuidador numa versão, pessoa em
  outra) é mostrada como aviso, não erro, enquanto o esquema for o
  mesmo; rotina continua com o dono único registrado.
- O resultado da validação fica registrado com horário: compatível ou
  o motivo exato da incompatibilidade e a saída oferecida.
