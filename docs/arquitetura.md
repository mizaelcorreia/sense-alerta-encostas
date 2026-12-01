# Arquitetura

Este documento separa o que existe neste repositório do que é o desenho do produto completo.

## O produto completo

```mermaid
flowchart LR
  subgraph Encosta
    S[Corrente de sensores no furo<br>inclinação e pressão da água]
    P[Pluviômetro]
  end
  G[Gateway na boca do furo<br>coleta e envia as leituras]
  subgraph Nuvem
    I[Ingestão<br>valida e guarda as leituras]
    R[Motor de regras<br>sinais e nível por encosta]
    A[Avisos<br>quem é chamado em cada nível]
  end
  D[Painel<br>nível, motivo e ação]
  O[Operador e engenheiro responsável]

  S --> G
  P --> G
  G --> I --> R --> D
  R --> A --> O
  D --> O
```

1. **Encosta.** Uma corrente de sensores desce em um furo. Cada nó mede a inclinação do seu trecho, e alguns medem a pressão da água. Um pluviômetro mede a chuva.
2. **Gateway.** Fica na boca do furo, dispara as leituras e envia os dados.
3. **Nuvem.** Guarda as leituras, calcula os três sinais (chuva em 72 h, água e movimento) e aplica as regras dos cinco níveis.
4. **Painel e avisos.** Mostram o nível, o motivo e a ação. Cada nível chama pessoas diferentes.

## O que este repositório implementa

```mermaid
flowchart LR
  SIM[src/simulador.js<br>no lugar da encosta e do gateway]
  REG[src/alerta.js<br>motor de regras]
  PAI[src/painel.js<br>painel]
  AVA[src/avaliacao.js<br>avaliação em massa]
  SIM --> REG --> PAI
  SIM --> AVA
  REG --> AVA
```

| Parte do produto | Neste repositório |
|---|---|
| Sensores, gateway e chuva | Simulados por `src/simulador.js` |
| Motor de regras | `src/alerta.js`, o mesmo código que rodaria na nuvem |
| Painel | `src/painel.js`, `src/cena3d.js` e `demo/index.html` |
| Avaliação das regras | `src/avaliacao.js` e `scripts/avaliar.js` |
| Ingestão, banco de dados e envio de avisos | Não implementados |

## Decisões de projeto

- **O motor de regras não depende do navegador.** `src/alerta.js` recebe números e devolve um nível. O mesmo arquivo roda no painel, nos testes e na avaliação em massa.
- **O contrato entre os dados e as regras é pequeno.** As regras leem só a chuva de cada hora, a água medida e o deslocamento por nó. Trocar o simulador por leituras reais não muda as regras.
- **Regras explicáveis antes de aprendizado de máquina.** Quem decide interditar uma rodovia precisa saber o motivo. Cada nível vem com a lista de sinais que o causaram.
- **Sem instalação e sem build.** O projeto abre em qualquer servidor de arquivos. A única biblioteca externa é o Three.js, usado só na cena 3D e incluído na pasta `vendor`. Se o navegador não tiver WebGL, o painel funciona sem a cena.
- **Estado dos dados separado do nível.** Uma falha de sensor nunca aparece como encosta segura.
