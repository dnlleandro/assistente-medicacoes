# Esquema da planilha — v3.1

A planilha é a fonte única da verdade. Na v3.1, exames, infusão e confirmações também
moram nela (antes viviam só no Space), para o caminho "colar o link"
carregar todos os dados. O script `scripts/planilha.py` cria e valida
este esquema.

## Abas e colunas

- **Medicações** — Medicamento, Dose, Cp por dose, Horários, Frequência,
  Controlado, Status, Consumo cp/dia, Total dia, Observação, SUS,
  Processo SUS (meses), Receita SUS, Processo SUS vence em.
- **Movimentos** — ID, Data/hora, Tipo, Medicamento, Quantidade (cp),
  Autor, Observação. Livro de lançamentos: abertura, compra, consumo,
  ajuste de contagem, encerramento. Corrigir é lançar de novo, nunca
  apagar.
- **Receitas** — Medicamento, Controlado, Data emissão, Validade (dias),
  Vence em, Status, Foto (link Drive), Observação, Médico, Segunda via,
  Tipo (impressa ou digital). Várias receitas do mesmo medicamento
  coexistem, inclusive de médicos diferentes.
- **Exames** — ID, Médico solicitante, Data solicitação, Validade (dias),
  Vence em, Tipo, Exames pedidos, Preparo, Status, Data realização,
  Laboratório, Requisição (link Drive), Resultado (link Drive),
  Observação. Status: pendente, realizado, cancelado. Sem agendamento.
- **Infusões** — Medicamento, Dose, Local, Duração sessão (h), Intervalo
  (semanas), Última infusão, Próxima infusão, Observação. Controle de
  agenda, fora do estoque.
- **Estoque** — Medicamento, Saldo registrado (cp), Consumo cp/dia, Dias
  restantes, Etiqueta. Calculado por fórmula a partir de Medicações e
  Movimentos; ninguém digita aqui.
- **Config** — Chave, Valor. Versão do esquema, nome da pessoa, horários
  de confirmação e de notificação, marcos de alerta, validade padrão de
  requisição, horário da baixa diária e dono das rotinas.
- **Exportações** — Data, Versão, Quem exportou, Resultado da
  conferência, Observação. Registro das conferências antes de atualização.

## Regras do esquema

- Saldo de um medicamento é a soma dos seus movimentos. Dias restantes é
  saldo dividido pelo consumo diário; sem consumo definido, a etiqueta é
  "a conferir".
- IDs de movimento são idempotentes: consumo usa data e medicamento no
  ID, para a baixa diária nunca duplicar.
- Quantidades são números, nunca texto.
- Abas de cadastro e de fórmula podem ser protegidas pelo dono; quem usa
  no dia a dia escreve em Movimentos, Receitas e Exames.
- Escolhas pessoais de privacidade (o que o aviso a quem cuida contém,
  incentivo ligado, resumo semanal) ficam na conta da pessoa, não na
  planilha compartilhada.

## Migração de esquema antigo

Planilha em versão anterior entra pelo validador, que lista abas e colunas
faltando. A migração faz backup, adiciona o que falta sem tocar nos dados
existentes, atualiza a versão na Config e relê tudo para conferir. Só com
o sim da pessoa dona da conta onde a instalação está acontecendo.

## Aba Confirmações (v3.1)

Data, Bloco, Resposta, Horário da resposta, Quem registrou,
Observação, ID. Quem toma confirma na tela e o registro entra aqui
após conferência; a rotina de quem cuida lê esta aba para decidir se
avisa no chat. A Config guarda "notificação de confirmação ativa"
(sim/não), ligada e desligada na área Administração de quem cuida.
