// Treina o modelo de apoio em estações de treino e avalia em estações de teste
// que ele nunca viu. Grava src/modelo-pesos.js, docs/modelo.json e docs/modelo.md.
// Uso: node scripts/treinar.js
import { writeFileSync } from "node:fs";
import { simularCenario, sortearCenario } from "../src/simulador.js";
import { linhaDoTempo } from "../src/alerta.js";
import { avaliarEstacao, JANELA_H, ANTECEDENCIA_MINIMA_H } from "../src/avaliacao.js";
import { variaveis, treinar, prever, NOMES } from "../src/modelo.js";

const TREINO = { primeira: 1001, n: 400 };
const TESTE = { primeira: 1, n: 300 }; // as mesmas 300 estações da avaliação das regras
const PASSO_H = 6; // uma amostra a cada 6 horas no treino

function estacao(semente) {
  const sim = simularCenario(sortearCenario(semente), semente);
  return { linha: linhaDoTempo(sim), horaRuptura: sim.horaRuptura };
}

// Treino
const X = [], y = [];
const treino = [];
let rupturasTreino = 0;
for (let i = 0; i < TREINO.n; i++) {
  const e = estacao(TREINO.primeira + i);
  treino.push(e);
  if (e.horaRuptura !== null) rupturasTreino++;
  const ate = e.horaRuptura ?? e.linha.length;
  for (let t = 24; t < ate; t += PASSO_H) {
    const x = variaveis(e.linha[t].sinais);
    if (x === null) continue;
    X.push(x);
    y.push(e.horaRuptura !== null && e.horaRuptura - t <= JANELA_H ? 1 : 0);
  }
}
const pesos = treinar(X, y);

function medir(lista, ativo) {
  let avisadas = 0, falsos = 0, rupturas = 0;
  const ant = [];
  for (const e of lista) {
    if (e.horaRuptura !== null) rupturas++;
    const r = avaliarEstacao(e.linha, e.horaRuptura, ativo);
    falsos += r.falsos;
    if (r.avisada) { avisadas++; ant.push(r.antecedencia); }
  }
  ant.sort((a, b) => a - b);
  const m = ant.length ? (ant.length % 2 ? ant[(ant.length - 1) / 2] : (ant[ant.length / 2 - 1] + ant[ant.length / 2]) / 2) : null;
  return { rupturas, avisadas, falsos, falsosPorEstacao: falsos / lista.length, antecedenciaMediana_dias: m === null ? null : m / 24 };
}
const doModelo = (corte) => (ponto) => { const r = prever(pesos, ponto.sinais); return r !== null && r.p >= corte; };
const alarme = (ponto) => ponto.nivel === 4;

// O corte é escolhido só no treino: o menor que não passa dos avisos falsos do Alarme no treino.
const alvoFalsos = Math.max(medir(treino, alarme).falsos, 1);
let corte = 0.98;
for (let c = 0.98; c >= 0.05; c -= 0.03) {
  if (medir(treino, doModelo(c)).falsos <= alvoFalsos * 2) corte = c; else break;
}
corte = Math.round(corte * 100) / 100;
console.error("treino: alarme", JSON.stringify(medir(treino, alarme)), "modelo", JSON.stringify(medir(treino, doModelo(corte))));

// Teste
const teste = [];
for (let i = 0; i < TESTE.n; i++) teste.push(estacao(TESTE.primeira + i));
const linhas = [
  { id: "alarme", nome: "Regras (nível Alarme)", ...medir(teste, alarme) },
  { id: "modelo", nome: `Modelo (índice de ${Math.round(corte * 100)} ou mais)`, ...medir(teste, doModelo(corte)) },
  { id: "juntos", nome: "Regras ou modelo", ...medir(teste, (p) => alarme(p) || doModelo(corte)(p)) },
];
const resultado = {
  treino: { ...TREINO, rupturas: rupturasTreino, amostras: X.length, positivas: y.reduce((a, c) => a + c, 0) },
  teste: { ...TESTE, rupturas: linhas[0].rupturas },
  corte, janela_dias: JANELA_H / 24, antecedenciaMinima_h: ANTECEDENCIA_MINIMA_H,
  pesos: NOMES.map((nome, i) => ({ nome, peso: pesos.w[i] })),
  linhas,
};
writeFileSync(new URL("../docs/modelo.json", import.meta.url), JSON.stringify(resultado, null, 2) + "\n");
const arred = (v) => Math.round(v * 1e4) / 1e4;
writeFileSync(new URL("../src/modelo-pesos.js", import.meta.url),
  `// Gerado por node scripts/treinar.js. Não edite à mão.\nexport const PESOS = ${JSON.stringify({ w: pesos.w.map(arred), b: arred(pesos.b), media: pesos.media.map(arred), desvio: pesos.desvio.map(arred) })};\nexport const CORTE = ${corte};\n`);

const br = (x, c = 1) => (x === null ? "n/d" : x.toFixed(c).replace(".", ","));
const md = `# Modelo de apoio (regressão logística)

> Arquivo gerado por \`node scripts/treinar.js\`. Não edite à mão.

## O que é

Uma regressão logística pequena, escrita em JavaScript puro em \`src/modelo.js\`, que dá um índice de risco de 0 a 100 para ruptura nos próximos ${resultado.janela_dias} dias. O índice não é uma probabilidade calibrada, porque o treino dá peso maior às horas perto de ruptura. Ela usa os mesmos sinais das regras, em cinco variáveis: ${NOMES.join(", ")}.

**O modelo aconselha, as regras decidem.** O nível de alerta do painel continua saindo das regras fixas. O modelo aparece como uma segunda opinião, com o sinal que mais pesou.

## Treino e teste separados por estação

- **Treino:** ${TREINO.n} estações sorteadas (sementes ${TREINO.primeira} a ${TREINO.primeira + TREINO.n - 1}), ${rupturasTreino} com ruptura, ${X.length} amostras (uma a cada ${PASSO_H} horas), ${resultado.treino.positivas} delas a até ${resultado.janela_dias} dias de uma ruptura.
- **Teste:** as ${TESTE.n} estações da avaliação das regras (sementes ${TESTE.primeira} a ${TESTE.n}), que o modelo nunca viu. ${resultado.teste.rupturas} têm ruptura.
- **Corte de ${Math.round(corte * 100)}:** escolhido só com as estações de treino.

## Resultado nas estações de teste

| Quem avisa | Rupturas avisadas | Antecedência mediana | Avisos falsos | Avisos falsos por estação |
|---|---|---|---|---|
${linhas.map((l) => `| ${l.nome} | ${l.avisadas} de ${l.rupturas} | ${br(l.antecedenciaMediana_dias)} dias | ${l.falsos} | ${br(l.falsosPorEstacao, 2)} |`).join("\n")}

## Como ler

Neste teste o modelo avisa mais cedo do que o nível Alarme, mas com mais avisos falsos. É o motivo de ele ficar como conselho: um índice alto antecipa a vistoria, e a interdição continua dependendo das regras e de uma pessoa.

## Pesos aprendidos

| Sinal | Peso (variável padronizada) |
|---|---|
${resultado.pesos.map((p) => `| ${p.nome} | ${br(p.peso, 2)} |`).join("\n")}

## Limites

- Treino e teste vêm do mesmo simulador. O resultado mostra que o método funciona de ponta a ponta, e não que o modelo vale para uma encosta real.
- São poucas rupturas no teste, então uma ruptura a mais ou a menos muda a fração.
- O modelo olha uma hora por vez e não tem a espera para descer que as regras têm, por isso pode abrir mais episódios de aviso.
`;
writeFileSync(new URL("../docs/modelo.md", import.meta.url), md);
console.log(JSON.stringify(resultado, null, 1));
