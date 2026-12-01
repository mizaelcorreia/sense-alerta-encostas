# Sense: alerta de deslizamento para encostas

[![testes](https://github.com/mizaelcorreia/sense-alerta-encostas/actions/workflows/testes.yml/badge.svg)](https://github.com/mizaelcorreia/sense-alerta-encostas/actions/workflows/testes.yml) ![sem build](https://img.shields.io/badge/build-nenhum-2fd6a3) ![JavaScript puro](https://img.shields.io/badge/JavaScript-puro-f3d23b) ![dados](https://img.shields.io/badge/dados-simulados-8a8f98)

**[▶ Abrir a demonstração](https://mizaelcorreia.github.io/sense-alerta-encostas/demo/)** · [Página do projeto](https://mizaelcorreia.github.io/sense-alerta-encostas/) · [Avaliação](https://mizaelcorreia.github.io/sense-alerta-encostas/avaliacao/)

![Encosta simulada rompendo sobre a rodovia, com o painel já em Alarme](docs/ruptura.gif)

## O problema em 30 segundos

- Em 2010, 8,3 milhões de brasileiros moravam em áreas com risco de enchente ou deslizamento, segundo o levantamento do [IBGE com o Cemaden](https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/21565-em-2010-brasil-tinha-8-3-milhoes-de-pessoas-morando-em-areas-com-risco-de-desastres-naturais.html).
- Em fevereiro de 2022, a chuva em Petrópolis (RJ) deixou mais de 230 mortos, a maioria em deslizamentos, segundo a [Agência Brasil](https://agenciabrasil.ebc.com.br/geral/noticia/2022-03/sobe-para-232-numero-de-mortos-na-tragedia-de-petropolis).
- O alerta comum olha só a chuva da região. Ele não diz qual encosta está se mexendo, então avisa demais ou tarde demais.

**O que o Sense faz diferente:** mede o movimento dentro da encosta, metro a metro, e junta com a chuva e a água no solo para dizer o nível de alerta e o que fazer.

```mermaid
flowchart LR
  A[Sensor no furo] --> B[Gateway na encosta] --> C[Nuvem] --> D[5 níveis de alerta] --> E[Ação: vistoriar, interditar, avisar]
```

Este repositório é a demonstração do painel do Sense, com dados simulados. Projeto da COLI inscrito no Hack Brasil 2026, na trilha Meio ambiente & economia verde (monitoramento ambiental e climático).

![Painel do Sense no cenário de ruptura, com a encosta em 3D](docs/painel.png)

## Resultado em 300 estações simuladas

| Regra | Rupturas avisadas | Antecedência mediana | Avisos falsos por estação |
|---|---|---|---|
| Alerta só de chuva | 19 de 19 | 8,5 dias | 0,48 |
| Sense, nível Alerta ou acima | 19 de 19 | 5,6 dias | 0,13 |
| Sense, nível Alarme | 18 de 19 | 3,8 dias | 0,02 |

Em palavras simples: olhar só a chuva é como um alarme de carro que toca toda vez que passa um caminhão. Ele avisa cedo, mas toca tanto que ninguém mais liga. O Alarme do Sense avisou 18 das 19 rupturas, quase 4 dias antes, e tocou à toa cerca de 21 vezes menos.

Esses números vêm do simulador deste projeto, e não de uma encosta de verdade. O método está em [docs/avaliacao.md](docs/avaliacao.md), e a [página de avaliação](https://mizaelcorreia.github.io/sense-alerta-encostas/avaliacao/) refaz o teste no seu navegador.

## Por que isso acontece

Encosta é o morro inclinado ao lado de uma estrada ou de uma casa. Quando chove muito, a água entra na terra e a deixa pesada e escorregadia. A terra começa a escorregar devagar, lá embaixo, onde ninguém vê. Dias depois aparece uma rachadura. Às vezes, logo depois, o morro desce de uma vez.

Quem olha só a chuva não sabe qual morro está se mexendo. Quem olha só a superfície chega tarde.

## Como o Sense resolve

Fazemos um furo fundo na encosta e colocamos dentro uma fila de sensores, um a cada metro. De hora em hora, o Sense olha três coisas:

1. **Chuva:** quanto choveu nos últimos três dias.
2. **Água:** quanto a água subiu dentro da terra.
3. **Movimento:** quanto a terra andou em cada profundidade, e se está andando mais rápido.

Com isso ele escolhe um de cinco níveis, como um semáforo com mais cores. Cada nível já diz o que fazer:

| Nível | Quando | O que acontece |
|---|---|---|
| Normal | Nenhum sinal acima dos limites | Rotina |
| Observação | Um sinal acima do limite baixo | A equipe de monitoramento acompanha |
| Atenção | Dois sinais juntos ou movimento claro | O engenheiro responsável é avisado e a vistoria é agendada |
| Alerta | Movimento junto com muita água ou muita chuva | Vistoria urgente e sinalização preventiva |
| Alarme | Movimento rápido ou acelerando | Um operador confirma e o responsável decide interditar |

Duas regras de segurança valem sempre:

- **Sem dado não é sinal verde.** Se os sensores param de responder, o painel mostra "Sem dados" e o nível não desce.
- **Subir é rápido, descer é devagar.** Um nível só desce depois de 12 horas de calma.

## O que a demonstração mostra

A demonstração roda 120 dias de uma estação chuvosa simulada em quatro cenários:

- **Estação calma:** o painel fica quase sempre em Normal.
- **Chuva forte, encosta resiste:** o nível sobe até Alerta e volta a Normal.
- **Chuva forte, encosta rompe:** o movimento acelera e o Alarme sai dias antes da ruptura.
- **Chuva forte com falha de sensor:** um nó para de responder e a rede cai. O painel mostra o estado dos dados e não desce o nível.

Em cada momento o painel mostra o nível, o motivo, a ação, os três sinais com seus limites, o perfil de deslocamento ao longo do furo e o registro das mudanças de nível.

O que dá para ver e mexer:

- **Encosta em 3D.** Gira, aproxima e tem três vistas prontas. Mostra o morro, as camadas de terra, a água subindo e a terra andando. Ao abrir, a história da ruptura começa sozinha.
- **Cinco furos com sensores (F1 a F5).** Só o F1 é calculado pelo simulador e é ele que define o nível. Os outros quatro repetem o F1 vezes um fator de posição. Clique num furo para ver a ficha dele.
- **Caminho do dado.** Os furos mandam os dados para uma caixa com painel solar no alto do morro (o gateway), que envia para a nuvem.
- **Estrada viva.** Carros passam. No nível Alarme o semáforo fica vermelho e a pista aparece fechada, como exemplo da decisão que cabe ao responsável.
- **Camadas, ficha técnica, quantitativos e Relatório PDF** de uma página.
- **Perfis.** Engenheiro vê tudo, Operador vê o essencial, Defesa Civil vê o aviso e a área afetada. É demonstração, sem login.
- **Cartão Defesa Civil** (no perfil Defesa Civil). Área afetada, desvio e lista do que fazer em cada nível. Tudo de exemplo.
- **Cartão Operação.** Estimativa grosseira de dias até romper (com faixa de erro), saúde dos sensores, resumo das últimas 12 horas, fila de inspeção e mapa esquemático com seis encostas fictícias, perguntas prontas respondidas por regras (não é um modelo de linguagem), registro de vistoria com foto que fica só na aba, e trilha das últimas ações.

O que é só cenário: a forma do morro, árvores, pedras, carros, datas de instalação, bateria e as mensagens de aviso (nada é enviado). O movimento é ampliado 150 vezes para ficar visível.

## Como executar

Não há instalação nem etapa de build. A única biblioteca externa é o Three.js, já incluído na pasta `vendor`. É preciso só um servidor de arquivos, porque o navegador não carrega módulos JavaScript direto do disco.

```bash
git clone https://github.com/mizaelcorreia/sense-alerta-encostas.git
cd sense-alerta-encostas
python3 -m http.server 8000
```

Abra http://localhost:8000 para a página do projeto e http://localhost:8000/demo/ para o painel. Para abrir direto em um cenário, use `demo/?cenario=ruptura` (opções: `calmo`, `chuva`, `ruptura`, `falha`).

Para rodar os 23 testes (Node 20 ou mais novo):

```bash
npm test
```

Para refazer a avaliação em massa e regravar `docs/avaliacao.json` e `docs/avaliacao.md`:

```bash
node scripts/avaliar.js 300
```

## Como o código está organizado

| Arquivo | O que faz |
|---|---|
| `src/simulador.js` | Gera os dados: chuva, subida da água, movimento da encosta e leitura de cada sensor do furo, com falhas |
| `src/alerta.js` | Lê os sinais e aplica as regras dos cinco níveis. Não depende do navegador |
| `src/avaliacao.js` | Avaliação em massa: episódios de aviso, acertos, antecedência e avisos falsos |
| `src/painel.js` | Desenha o painel com canvas |
| `src/cena3d.js` | A encosta em 3D, com Three.js |
| `src/avaliacao-pagina.js` | A página de avaliação, que roda o teste no navegador |
| `scripts/avaliar.js` | Roda a avaliação pela linha de comando |
| `demo/`, `avaliacao/`, `index.html` | As páginas do painel, da avaliação e do projeto |
| `tests/` | 23 testes das regras, dos cenários e da avaliação |
| `vendor/three/` | Three.js 0.170.0 (licença MIT), copiado da distribuição oficial. Origem em `vendor/three/ORIGEM.md` |

## Documentação

- [Arquitetura](docs/arquitetura.md): o produto completo e o que este repositório implementa.
- [Como os cinco níveis são calculados](docs/niveis.md): sinais, limites, regras e tratamento de dado ausente.
- [O simulador](docs/simulador.md): as equações de chuva, água e movimento.
- [Avaliação em massa](docs/avaliacao.md): método, resultado e limites.
- [Fontes de dados e roteiro de IA](docs/integracoes-e-ia.md): o que já foi testado, integrações planejadas e os oito pontos de IA.
- [Modelo de apoio](docs/modelo.md): a regressão logística, o treino, o teste e os limites.
- [Próximos passos](docs/proximos-passos.md).
- [Como contribuir](CONTRIBUTING.md) e [histórico](CHANGELOG.md).

### O simulador, em poucas linhas

- A chuva de cada hora entra em dois reservatórios em série, que imitam o tempo que a água leva para chegar ao fundo do solo.
- Quando a água passa de um nível crítico, a encosta anda. Quanto mais água, mais rápido.
- No cenário de ruptura, o deslocamento acumulado enfraquece a encosta e o movimento acelera até romper. A ruptura corta a corrente de sensores.
- Cada sensor lê o deslocamento na sua profundidade, com ruído. Acima da faixa de ruptura o solo anda junto, abaixo fica parado.

## Fontes de dados e roteiro de IA

Hoje a demonstração roda só com dados simulados, sem conexão externa. O nível de alerta sai de regras fixas. Há também um modelo de apoio, uma regressão logística treinada em 400 estações simuladas e testada em outras 300 que ela nunca viu: avisou 18 de 19 rupturas com mediana de 5,0 dias de antecedência e 20 avisos falsos, contra 18 de 19, 3,8 dias e 7 avisos falsos do nível Alarme. Ele avisa mais cedo e erra mais, por isso aparece no painel só como segunda opinião ([docs/modelo.md](docs/modelo.md), `node scripts/treinar.js`). O documento [docs/integracoes-e-ia.md](docs/integracoes-e-ia.md) separa o que já foi testado fora deste repositório (Sentinel-1 e Sentinel-2 em taludes reais, com resultado que justifica medir dentro do terreno), as integrações planejadas (Cemaden, ANA, INMET, SGB, NASA GPM, NISAR e processamento de borda no gateway) e um roteiro de IA em oito pontos, em que a IA aconselha e as regras e as pessoas decidem.

## O que é medido, o que é calculado e o que é cenário

| Parte | O que é |
|---|---|
| Chuva, água e movimento do furo F1 | Saída do simulador, com falhas de sensor e de rede |
| Nível de alerta e motivos | Regras fixas em `src/alerta.js` |
| Números da avaliação | Refeitos por `npm run avaliar` |
| Índice do modelo de apoio | Regressão logística treinada por `npm run treinar` |
| Furos F2 a F5 | Leitura do F1 vezes um fator de posição |
| Relevo, árvores, veículos, gateway, nuvem, fichas e avisos | Cenário ilustrativo |

## Atalhos de teclado na demonstração

| Tecla | Ação |
|---|---|
| Espaço | Reproduzir ou pausar |
| Seta para a esquerda ou direita | Voltar ou avançar 6 horas |
| 1, 2 e 3 | Vistas perspectiva, corte e planta |
| T | Passeio de câmera |
| F | Tela cheia da encosta 3D |

## Limites desta demonstração

- Os dados são simulados. Nada aqui descreve uma encosta real.
- O modelo de solo é simples de propósito. Ele serve para mostrar como o painel decide, e não para prever uma encosta.
- Os limites de cada nível são ilustrativos. Em uma instalação real eles são calibrados para cada encosta.
- As regras são fixas e explicáveis. O modelo de apoio não decide o nível.

## Estágio do projeto

O Sense está em fase de protótipo. Este repositório contém só o código escrito durante o Hack Brasil 2026 para a demonstração. Os nomes dos níveis foram inspirados no Plano Preventivo de Defesa Civil do Estado de São Paulo (Decreto Estadual nº 42.565/1997), que usa Observação, Atenção, Alerta e Alerta Máximo. As ações de cada nível no Sense são diferentes das do plano.
