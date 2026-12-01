# Fontes de dados e roteiro de IA

Este documento separa três coisas, para ninguém confundir plano com produto: o que este repositório faz hoje, o que já foi testado fora dele e o que está planejado.

## O que este repositório faz hoje

Tudo o que roda aqui usa dados gerados pelo simulador do próprio projeto. Não há conexão com nenhuma fonte externa. O nível de alerta sai de regras fixas e explicáveis, descritas em [niveis.md](niveis.md). Há um modelo de apoio, uma regressão logística treinada e testada em estações simuladas separadas, descrito em [modelo.md](modelo.md). Ele aparece no painel como segunda opinião e não muda o nível.

## Já testado fora deste repositório

Em um estudo separado, com dados abertos de satélite sobre taludes reais de rodovia, foram processados:

- **Sentinel-2 (programa Copernicus, imagem óptica):** série de 2017 a 2026, com 243 datas sem nuvem.
- **Sentinel-1 (programa Copernicus, radar de banda C):** pares de 12 dias na estação seca.

O resultado foi negativo, e é ele que justifica o produto: nenhum dos dois enxergou o movimento lento desses taludes. A imagem óptica só perceberia um deslocamento de 2 a 3 metros, ou seja, depois da ruptura. O radar ficou com ruído de cerca de 2,4 mm por par, bem acima do movimento esperado em 12 dias sob vegetação. Além disso, toda estação chuvosa teve de 35 a 85 dias seguidos sem imagem limpa. O satélite serve como histórico da encosta e como triagem de trechos. O aviso de dias antes precisa de medida dentro do terreno.

O código e os dados desse estudo não estão neste repositório.

## Integrações planejadas

Nenhuma destas está implementada. A ordem é a de prioridade.

| Fonte | O que entrega | Uso no Sense |
|---|---|---|
| Cemaden | Pluviômetros automáticos em áreas de risco | Chuva medida perto da encosta quando não há pluviômetro próprio |
| ANA (Hidroweb) | Séries históricas de chuva e de nível de rios | Histórico longo para calibrar os limites de chuva de cada local |
| INMET | Estações meteorológicas automáticas, dado horário | Segunda fonte de chuva e conferência do pluviômetro local |
| SGB, antigo CPRM | Cartas de suscetibilidade a deslizamento e setorização de risco | Escolher quais encostas instrumentar primeiro |
| NASA GPM (IMERG) | Chuva estimada por satélite, sem depender de estação | Cobrir locais sem pluviômetro e preencher falhas |
| Previsão numérica de chuva | Chuva prevista para os próximos dias | Antecipar a subida da água no solo |
| NISAR (NASA e ISRO) | Radar de banda L, que atravessa melhor a vegetação | Repetir o teste de satélite com chance maior de ver movimento |
| Computador de borda no gateway (por exemplo NVIDIA Jetson) | Processamento local, sem depender da rede | Rodar a detecção de sensor com defeito e os modelos mesmo sem internet |

## Roteiro de IA em oito pontos

Princípio: a IA aconselha, as regras e as pessoas decidem. O nível de alerta continua saindo de regras que qualquer operador consegue conferir. Só o ponto 1 tem uma primeira versão no código. Os outros estão planejados.

1. **Modelo contra regras (primeira versão feita).** Uma regressão logística já é treinada e comparada com as regras nas mesmas estações de teste ([modelo.md](modelo.md)). Ela avisa mais cedo, com mais avisos falsos, então fica como conselho. O próximo passo é um modelo que ganhe em antecedência sem aumentar os avisos falsos.
2. **Previsão de dias até a ruptura.** Estimar o prazo a partir da aceleração do movimento, com faixa de incerteza.
3. **Detector de sensor com defeito.** Separar sensor travado, com deriva ou com ruído de movimento real da encosta.
4. **Explicação do alerta.** Dizer em uma frase quais sinais pesaram e o que mudou desde o nível anterior.
5. **Assistente em linguagem natural.** Responder perguntas do operador sobre o histórico da encosta, sempre citando o dado de origem.
6. **Relatório do turno.** Resumo automático do que mudou nas últimas horas, pronto para a troca de equipe.
7. **Priorização da inspeção.** Ordenar as encostas que merecem vistoria primeiro, juntando nível, tendência e qualidade do dado.
8. **Previsão de 72 horas.** Projetar a água no solo e o nível provável com a previsão de chuva.

A avaliação em massa deste repositório ([avaliacao.md](avaliacao.md)) é a régua para os pontos 1, 2 e 8: qualquer modelo novo precisa bater as regras nos mesmos números.
