# O simulador

O código está em `src/simulador.js`. Ele gera 120 dias de dados, de hora em hora, para uma encosta com um furo de 20 m e um sensor por metro. É um modelo simples de propósito: serve para exercitar as regras e o painel, e não para prever uma encosta real.

## Chuva

- Em cada dia há 30% de chance de uma pancada de 2 a 6 horas, com total sorteado (média de 9 mm).
- Cada cenário pode somar tempestades: vários dias seguidos de chuva forte, com início, duração e intensidade definidos.

## Água no solo

A chuva passa por dois reservatórios em série. O primeiro imita a camada rasa e o segundo a camada funda:

```
raso  = raso  + 0,5 × chuva − raso / 36 h
fundo = fundo + raso / 36 h − fundo / 240 h
água  = fundo / (1000 × 0,05)        em metros
```

Metade da chuva infiltra. Os tempos de 36 e 240 horas fazem a água subir com atraso e baixar devagar, como em um solo real. A divisão pela porosidade (0,05) transforma milímetros de água em metros de subida.

## Movimento

Abaixo de um nível crítico de água a encosta quase não anda (0,02 mm por dia). Acima dele, a velocidade cresce:

```
velocidade = 0,02 + 1,8 × (água − água crítica)^1,5      em mm por dia
```

Nos cenários em que a encosta pode romper, o deslocamento acumulado enfraquece a encosta:

```
dano       = deslocamento acumulado / deslocamento até romper
velocidade = velocidade / (1 − dano)
```

Quando o dano chega perto de 1, a velocidade dispara. É a aceleração que antecede muitas rupturas e que o nível Alarme procura. Na ruptura, a corrente de sensores é cortada e os dados param.

## O que cada sensor lê

A encosta escorrega em uma faixa fina, a 9 m de profundidade. Acima dela o solo anda junto, abaixo fica parado:

```
leitura do nó = deslocamento × fração(profundidade) + ruído
```

A fração vai de 1 (acima da faixa) a 0 (abaixo) em cerca de meio metro. O ruído tem desvio de 0,04 mm por leitura. A água é lida com ruído de 2 cm.

## Falhas

Cada cenário pode ter falhas com dia de início e de fim:

- **nó:** um sensor para de responder;
- **rede:** nenhum dado chega.

## Repetível

O sorteio usa um gerador com semente (`criarSorteio`). A mesma semente gera sempre os mesmos dados, o que permite testar as regras com resultados fixos.
