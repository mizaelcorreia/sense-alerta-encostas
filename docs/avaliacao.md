# Avaliação em massa

> Arquivo gerado por `node scripts/avaliar.js 300`. Não edite à mão.

## O que foi medido

O script sorteia 300 estações chuvosas de 120 dias. Cada uma tem de zero a duas tempestades e uma encosta mais forte ou mais fraca. Em 19 delas a encosta rompe.

Para cada regra de aviso, o script junta as horas seguidas de aviso em episódios e conta:

- **Rupturas avisadas:** rupturas com um aviso iniciado pelo menos 24 horas antes, dentro dos 10 dias anteriores.
- **Antecedência mediana:** tempo entre o início do aviso e a ruptura, nas rupturas avisadas.
- **Avisos falsos:** episódios de aviso sem ruptura nos 10 dias seguintes.

## Resultado

| Regra | Rupturas avisadas | Antecedência mediana | Avisos falsos | Avisos falsos por estação |
|---|---|---|---|---|
| Só chuva (72 h acima do limite alto) | 19 de 19 | 8,5 dias | 145 | 0,48 |
| Sense, nível Alerta ou acima | 19 de 19 | 5,6 dias | 40 | 0,13 |
| Sense, nível Alarme | 18 de 19 | 3,8 dias | 7 | 0,02 |

## Como ler

- O alerta só de chuva avisa cedo, mas dispara em toda chuva forte, rompa a encosta ou não. É o cansaço de alarme: depois de muitos avisos falsos, ninguém mais interdita.
- O Alarme do Sense depende do movimento medido dentro da encosta. Ele avisa quase todas as rupturas com dias de antecedência e quase não dispara à toa.
- O nível Alerta fica no meio: mais cedo do que o Alarme, com poucos avisos falsos. Por isso a ação dele é vistoria, e não interdição.

## Limites desta avaliação

- As regras foram ajustadas no mesmo simulador em que são avaliadas. Isto é um teste de coerência, e não uma validação de campo.
- O simulador é simples e as rupturas dele sempre aceleram antes de romper. Rupturas reais podem ser mais bruscas.
- Os números mudam com a semente e com o sorteio das estações. Para repetir: `node scripts/avaliar.js 300`.
