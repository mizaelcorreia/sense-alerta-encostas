# Sense: alerta de deslizamento para encostas

[![testes](https://github.com/mizaelcorreia/sense-alerta-encostas/actions/workflows/testes.yml/badge.svg)](https://github.com/mizaelcorreia/sense-alerta-encostas/actions/workflows/testes.yml) ![sem build](https://img.shields.io/badge/build-nenhum-2fd6a3) ![JavaScript puro](https://img.shields.io/badge/JavaScript-puro-f3d23b) ![dados](https://img.shields.io/badge/dados-simulados-8a8f98)

Demonstração do painel do Sense, um sistema que mede a encosta por dentro e avisa antes de ela romper. Projeto da COLI inscrito no Hack Brasil 2026, na trilha Meio ambiente & economia verde (monitoramento ambiental e climático).

- Página do projeto: https://mizaelcorreia.github.io/sense-alerta-encostas/
- Demonstração: https://mizaelcorreia.github.io/sense-alerta-encostas/demo/
- Avaliação: https://mizaelcorreia.github.io/sense-alerta-encostas/avaliacao/

![Painel do Sense no cenário de ruptura, com a encosta em 3D](docs/painel.png)

## Resultado em 300 estações simuladas

| Regra | Rupturas avisadas | Antecedência mediana | Avisos falsos por estação |
|---|---|---|---|
| Alerta só de chuva | 19 de 19 | 8,5 dias | 0,48 |
| Sense, nível Alerta ou acima | 19 de 19 | 5,6 dias | 0,13 |
| Sense, nível Alarme | 18 de 19 | 3,8 dias | 0,02 |

O alerta só de chuva avisa cedo, mas dispara em toda chuva forte. O Alarme do Sense avisa quase todas as rupturas com dias de antecedência e dá cerca de 21 vezes menos avisos falsos. Os números vêm do simulador deste projeto, e não de uma encosta real. O método e os limites estão em [docs/avaliacao.md](docs/avaliacao.md), e a [página de avaliação](https://mizaelcorreia.github.io/sense-alerta-encostas/avaliacao/) roda o teste de novo no navegador.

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

A encosta em 3D gira, aproxima e tem três vistas prontas (perspectiva, corte e planta). Ela mostra o relevo com curvas de nível, o corte com as camadas do terreno, a água subindo no solo, a massa de terra andando sobre a superfície de ruptura e um mapa de calor do deslocamento medido pelos sensores do furo, tudo sincronizado com o dia escolhido. A encosta tem cinco furos instrumentados (F1 a F5). O F1 é o furo do simulador e define o nível. Os outros quatro repetem a leitura do F1 multiplicada por um fator de posição (1 no meio do escorregamento, 0 fora dele), e um clique no rótulo mostra o perfil do furo escolhido. Com chuva, o céu fecha e a chuva aparece na cena. Ao abrir a demonstração sem escolher cenário, a história da ruptura começa sozinha e para logo depois de a encosta romper. Na ruptura, a massa desce animada. A cena também tem árvores, pedras, trincas que abrem na crista, prismas, piezômetro, muro e canaleta no pé do corte, defensas, poças quando chove, nuvens, relâmpagos na chuva forte, viatura de inspeção a partir do nível Alerta e um passeio de câmera no botão Tour. Tudo isso é cenário ilustrativo. O painel também tem camadas que ligam e desligam (geologia, instrumentação, drenagem, rodovia, água e vegetação), ficha técnica ao clicar num furo ou no gateway, quantitativos da instrumentação, um aviso simulado de mensagem nos níveis Alerta e Alarme (nada é enviado) e o botão Relatório PDF, que gera um laudo de uma página pela impressão do navegador. Datas de instalação e bateria das fichas são fictícias. Um seletor de perfil mostra a ideia de controle de acesso por papel: o Engenheiro geotécnico vê tudo, o Operador da concessionária vê nível, ação e sinais, e a Defesa Civil vê nível, aviso e área afetada. É demonstração, sem login. No fluxo previsto, o Alerta avisa o engenheiro e a vistoria, e o Alarme avisa o responsável pela interdição e a Defesa Civil, depois de um operador confirmar. Os furos mandam os dados para um gateway com painel solar no alto da encosta, que envia para a nuvem, e há um pluviômetro ao lado. Carros e caminhões passam na rodovia e, no nível Alarme, o semáforo fica vermelho e a pista aparece interditada, como ilustração da decisão que cabe ao responsável. A forma é ilustrativa, o relevo é gerado por ruído e o deslocamento é ampliado 150 vezes para ficar visível.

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
