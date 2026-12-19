
# Regras de avisos — determinísticas, iguais nos dois lados

Aviso não é interpretação de quem constrói a tela: é regra fechada.
Mesma planilha e mesma data produzem exatamente os mesmos avisos e a
mesma contagem nos dois lados. Divergência de contagem é defeito.

## O que entra em Avisos

1. **Receitas para resolver**: medicamento controlado ou que exige
   receita, sem receita vigente registrada e sem processo SUS vigente
   cobrindo. Medicamento SUS com processo vigente não entra; o aviso
   dele é o do processo, na janela combinada (mês do vencimento).
2. **Receita vencendo**: receita vigente vencendo em até 10 dias, e de
   novo em até 5 dias.
3. **Estoque**: saldo para até 14 dias, até 3 dias e zero, nos marcos.
   Item marcado "a conferir" não entra em Avisos; aparece só no
   Estoque com o selo.
4. **Exame pendente**: só entra quando a requisição vence em até 10
   dias. Fora disso, fica só na aba Exames.
5. **Infusão**: só nos 7 dias anteriores.
6. **Processo SUS**: só a partir do mês do vencimento do processo.

## Apresentação

- Agrupado por tipo, com contagem por grupo, recolhido com a contagem
  total visível. Nunca lista solta de frases.
- Ordem fixa: receitas para resolver, receita vencendo, estoque,
  exame, infusão, processo SUS.
- Texto curto por item: nome e situação, sem frase longa.

## Conferência de conformidade

Antes de marcar qualquer atualização como concluída, a tela passa
nesta conferência com os dados reais do dia e relata o resultado:
contagem de avisos por grupo, próximo bloco e medicamentos dele,
semanal do dia, presença ou ausência de cartão de infusão e versão do
rodapé. Se o outro lado já conferiu no mesmo dia, os números têm de
bater; se não baterem, a atualização não está concluída.
