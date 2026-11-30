# Sense: alerta de deslizamento para encostas

Demonstração do painel do Sense, um sistema que mede a encosta por dentro e avisa antes de ela romper. Projeto da COLI inscrito no Hack Brasil 2026, na trilha Meio ambiente & economia verde (monitoramento ambiental e climático).

- Página do projeto: https://mizaelcorreia.github.io/sense-alerta-encostas/
- Demonstração: https://mizaelcorreia.github.io/sense-alerta-encostas/demo/

## O problema

Chuvas extremas estão mais frequentes, e deslizamentos fecham rodovias e matam pessoas no Brasil em quase toda estação chuvosa. Os alertas comuns olham só a chuva acumulada na região. Eles não dizem qual encosta está se mexendo, então avisam demais ou tarde demais. A vistoria visual também chega atrasada, porque o movimento começa metros abaixo da superfície, dias antes de aparecer uma trinca.

## A solução

O Sense junta três sinais de cada encosta, de hora em hora:

1. **Chuva** acumulada em 72 horas.
2. **Água** no solo, medida por sensores de pressão dentro de um furo.
3. **Movimento**, medido por uma corrente de sensores de inclinação no mesmo furo. Ela mostra quanto o solo se deslocou em cada profundidade.

As regras transformam esses sinais em cinco níveis. Cada nível tem uma ação definida:

| Nível | Quando | O que acontece |
|---|---|---|
| Normal | Nenhum sinal acima dos limites | Rotina |
| Observação | Um sinal acima do limite baixo | A equipe de monitoramento acompanha |
| Atenção | Dois sinais juntos ou movimento claro | O engenheiro responsável é avisado e a vistoria é agendada |
| Alerta | Movimento junto com muita água ou muita chuva | Vistoria urgente e sinalização preventiva |
| Alarme | Movimento rápido ou acelerando | Um operador confirma e o responsável decide interditar |

Duas regras de segurança valem sempre:

- **Dado ausente nunca vira Normal.** Se os sensores param de responder, o painel mostra "Sem dados" e o nível não desce.
- **Descer é mais lento do que subir.** Um nível só desce depois de 12 horas abaixo dele.

## O que a demonstração mostra

A demonstração roda 120 dias de uma estação chuvosa simulada em quatro cenários:

- **Estação calma:** o painel fica quase sempre em Normal.
- **Chuva forte, encosta resiste:** o nível sobe até Alerta e volta a Normal.
- **Chuva forte, encosta rompe:** o movimento acelera e o Alarme sai dias antes da ruptura.
- **Chuva forte com falha de sensor:** um nó para de responder e a rede cai. O painel mostra o estado dos dados e não desce o nível.

Em cada momento o painel mostra o nível, o motivo, a ação, os três sinais com seus limites, o perfil de deslocamento ao longo do furo e o registro das mudanças de nível.

## Como executar

Não há dependências nem etapa de build. É preciso só um servidor de arquivos, porque o navegador não carrega módulos JavaScript direto do disco.

```bash
git clone https://github.com/mizaelcorreia/sense-alerta-encostas.git
cd sense-alerta-encostas
python3 -m http.server 8000
```

Abra http://localhost:8000 para a página do projeto e http://localhost:8000/demo/ para o painel. Para abrir direto em um cenário, use `demo/?cenario=ruptura` (opções: `calmo`, `chuva`, `ruptura`, `falha`).

Para rodar os testes (Node 20 ou mais novo):

```bash
npm test
```

## Como o código está organizado

| Arquivo | O que faz |
|---|---|
| `src/simulador.js` | Gera os dados: chuva, subida da água, movimento da encosta e leitura de cada sensor do furo, com falhas |
| `src/alerta.js` | Lê os sinais e aplica as regras dos cinco níveis. Não depende do navegador |
| `src/painel.js` | Desenha o painel com canvas, sem bibliotecas |
| `demo/index.html` | A página do painel |
| `index.html` | A página de apresentação do projeto |
| `tests/alerta.test.js` | Testes das regras e dos cenários |

### O simulador, em poucas linhas

- A chuva de cada hora entra em dois reservatórios em série, que imitam o tempo que a água leva para chegar ao fundo do solo.
- Quando a água passa de um nível crítico, a encosta anda. Quanto mais água, mais rápido.
- No cenário de ruptura, o deslocamento acumulado enfraquece a encosta e o movimento acelera até romper. A ruptura corta a corrente de sensores.
- Cada sensor lê o deslocamento na sua profundidade, com ruído. Acima da faixa de ruptura o solo anda junto, abaixo fica parado.

## Limites desta demonstração

- Os dados são simulados. Nada aqui descreve uma encosta real.
- O modelo de solo é simples de propósito. Ele serve para mostrar como o painel decide, e não para prever uma encosta.
- Os limites de cada nível são ilustrativos. Em uma instalação real eles são calibrados para cada encosta.
- As regras são fixas e explicáveis. Não há modelo de aprendizado de máquina decidindo o nível.

## Estágio do projeto

O Sense está em fase de protótipo. Este repositório contém só o código escrito durante o Hack Brasil 2026 para a demonstração. Os nomes dos níveis foram inspirados no Plano Preventivo de Defesa Civil do Estado de São Paulo (Decreto Estadual nº 42.565/1997), que usa Observação, Atenção, Alerta e Alerta Máximo. As ações de cada nível no Sense são diferentes das do plano.
