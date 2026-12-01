# Como contribuir

Este repositório é uma demonstração. Sugestões e correções são bem-vindas.

## Rodar e testar

```bash
npm start        # servidor de arquivos em http://localhost:8000
npm test         # testes automáticos das regras, da avaliação e do modelo
npm run avaliar  # refaz docs/avaliacao.json e docs/avaliacao.md
npm run treinar  # treina o modelo de apoio e refaz docs/modelo.md
```

Não há instalação nem etapa de build. É preciso só o Node 20 ou mais novo para os testes e os scripts.

## Regras da casa

- **Dado ausente nunca vira Normal.** Qualquer mudança nas regras precisa manter isso, e há teste para conferir.
- **O que é ilustração fica escrito como ilustração.** Cenário 3D, fichas, avisos e furos derivados levam o aviso na tela e no README.
- **Número só com origem.** Todo número de resultado sai de um script do repositório e pode ser refeito.
- **A IA aconselha, as regras decidem.** O modelo de apoio não muda o nível de alerta.
- Sem dados reais de clientes, sem nomes de locais e sem limites calibrados em campo.
- Texto em português simples.

## Antes de abrir um pull request

1. Rode `npm test`.
2. Abra `demo/` no navegador e confira o console sem erros.
3. Se mudou as regras ou o simulador, rode `npm run avaliar` e `npm run treinar` e inclua os arquivos gerados.
