# Modelo de apoio (regressão logística)

> Arquivo gerado por `node scripts/treinar.js`. Não edite à mão.

## O que é

Uma regressão logística pequena, escrita em JavaScript puro em `src/modelo.js`, que dá um índice de risco de 0 a 100 para ruptura nos próximos 10 dias. O índice não é uma probabilidade calibrada, porque o treino dá peso maior às horas perto de ruptura. Ela usa os mesmos sinais das regras, em cinco variáveis: chuva em 72 h, água no solo, velocidade do movimento, aceleração do movimento, movimento junto com água alta.

**O modelo aconselha, as regras decidem.** O nível de alerta do painel continua saindo das regras fixas. O modelo aparece como uma segunda opinião, com o sinal que mais pesou.

## Treino e teste separados por estação

- **Treino:** 400 estações sorteadas (sementes 1001 a 1400), 17 com ruptura, 187152 amostras (uma a cada 6 horas), 680 delas a até 10 dias de uma ruptura.
- **Teste:** as 300 estações da avaliação das regras (sementes 1 a 300), que o modelo nunca viu. 19 têm ruptura.
- **Corte de 95:** escolhido só com as estações de treino.

## Resultado nas estações de teste

| Quem avisa | Rupturas avisadas | Antecedência mediana | Avisos falsos | Avisos falsos por estação |
|---|---|---|---|---|
| Regras (nível Alarme) | 18 de 19 | 3,8 dias | 7 | 0,02 |
| Modelo (índice de 95 ou mais) | 18 de 19 | 5,0 dias | 20 | 0,07 |
| Regras ou modelo | 18 de 19 | 5,0 dias | 23 | 0,08 |

## Como ler

Neste teste o modelo avisa mais cedo do que o nível Alarme, mas com mais avisos falsos. É o motivo de ele ficar como conselho: um índice alto antecipa a vistoria, e a interdição continua dependendo das regras e de uma pessoa.

## Pesos aprendidos

| Sinal | Peso (variável padronizada) |
|---|---|
| chuva em 72 h | 1,08 |
| água no solo | -0,79 |
| velocidade do movimento | 0,81 |
| aceleração do movimento | -0,19 |
| movimento junto com água alta | 0,04 |

## Limites

- Treino e teste vêm do mesmo simulador. O resultado mostra que o método funciona de ponta a ponta, e não que o modelo vale para uma encosta real.
- São poucas rupturas no teste, então uma ruptura a mais ou a menos muda a fração.
- O modelo olha uma hora por vez e não tem a espera para descer que as regras têm, por isso pode abrir mais episódios de aviso.
