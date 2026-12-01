# Como os cinco níveis são calculados

O código está em `src/alerta.js`. Os limites abaixo são ilustrativos e valem só para os dados simulados.

## 1. Os três sinais

| Sinal | Como é calculado | Limite baixo | Limite alto |
|---|---|---|---|
| Chuva | Soma da chuva das últimas 72 horas | 80 mm | 160 mm |
| Água | Subida do nível d'água acima do nível seco, pelo sensor de pressão | 1,4 m | 2,0 m |
| Movimento | Deslocamento no topo do furo agora menos o de 24 horas atrás | 0,4 mm por dia | 1,2 mm por dia |

O deslocamento no topo é a mediana dos três nós válidos mais rasos. A mediana evita que um nó com ruído ou defeito dispare um aviso sozinho.

O movimento tem mais dois limites: 6 mm por dia (rápido) e aceleração, que é a velocidade dobrar em 24 horas estando acima de 2,5 mm por dia.

## 2. Dos sinais ao nível

As regras são aplicadas em ordem. A última que valer define o nível.

| Nível | Regra |
|---|---|
| Normal | Nenhum sinal acima do limite baixo |
| Observação | Um sinal acima do limite baixo |
| Atenção | Dois sinais acima do limite baixo, ou movimento acima de 1,2 mm por dia |
| Alerta | Movimento acima de 1,2 mm por dia junto com água ou chuva acima do limite alto |
| Alarme | Movimento acima de 6 mm por dia, ou movimento acelerando |

O Alarme depende só do movimento. Chuva forte sozinha nunca passa de Observação, e chuva com água alta não passa de Atenção. Essa é a diferença para um alerta que olha só a chuva.

```mermaid
stateDiagram-v2
  direction LR
  Normal --> Observação: um sinal
  Observação --> Atenção: dois sinais ou movimento claro
  Atenção --> Alerta: movimento com muita água ou chuva
  Alerta --> Alarme: movimento rápido ou acelerando
  Alarme --> Alerta: 12 h abaixo
  Alerta --> Atenção: 12 h abaixo
  Atenção --> Observação: 12 h abaixo
  Observação --> Normal: 12 h abaixo
```

O nível pode subir mais de um degrau de uma vez. O diagrama mostra o caminho mais comum.

## 3. Subir é imediato, descer espera

O nível sobe na mesma hora em que a regra vale. Para descer, os sinais precisam ficar 12 horas seguidas abaixo do nível atual. Isso evita que o painel fique piscando entre dois níveis quando um sinal oscila perto do limite.

## 4. Dado ausente nunca vira Normal

O estado dos dados é calculado à parte do nível:

| Estado | Quando |
|---|---|
| OK | Todos os nós responderam |
| Parciais | Parte dos nós respondeu |
| Sem dados | Nenhum nó respondeu |

Sem medida de movimento:

- se o nível era Normal, o painel mostra "Sem dados" no lugar do nível;
- se o nível era maior, ele fica travado e não desce;
- a chuva ainda pode fazer o nível subir.

Depois que os dados voltam, o movimento precisa de 24 horas de leituras para ser calculado de novo.

## 5. Cada nível explica o motivo

`classificar()` devolve o nível e a lista de motivos, como "chuva de 197 mm em 72 h" e "movimento dobrou em 24 h". O painel mostra essa lista ao lado do nível e no registro de mudanças.
