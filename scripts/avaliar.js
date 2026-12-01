// Roda a avaliação em massa e grava o resultado em docs/avaliacao.json.
// Uso: node scripts/avaliar.js [número de estações]
import { writeFileSync } from "node:fs";
import { avaliar } from "../src/avaliacao.js";

const n = Number(process.argv[2] ?? 300);
const inicio = Date.now();
const r = avaliar(n);
writeFileSync(new URL("../docs/avaliacao.json", import.meta.url), JSON.stringify(r, null, 2) + "\n");

const br = (x, casas = 1) => (x === null ? "n/d" : x.toFixed(casas).replace(".", ","));
const linhas = r.regras.map(
  (g) =>
    `| ${g.nome} | ${g.rupturasAvisadas} de ${r.rupturas} | ${br(g.antecedenciaMediana_dias)} dias | ${g.avisosFalsos} | ${br(g.avisosFalsosPorEstacao, 2)} |`,
);
const md = `# Avaliação em massa

> Arquivo gerado por \`node scripts/avaliar.js ${n}\`. Não edite à mão.

## O que foi medido

O script sorteia ${r.nEstacoes} estações chuvosas de 120 dias. Cada uma tem de zero a duas tempestades e uma encosta mais forte ou mais fraca. Em ${r.rupturas} delas a encosta rompe.

Para cada regra de aviso, o script junta as horas seguidas de aviso em episódios e conta:

- **Rupturas avisadas:** rupturas com um aviso iniciado pelo menos ${r.antecedenciaMinima_h} horas antes, dentro dos ${r.janela_dias} dias anteriores.
- **Antecedência mediana:** tempo entre o início do aviso e a ruptura, nas rupturas avisadas.
- **Avisos falsos:** episódios de aviso sem ruptura nos ${r.janela_dias} dias seguintes.

## Resultado

| Regra | Rupturas avisadas | Antecedência mediana | Avisos falsos | Avisos falsos por estação |
|---|---|---|---|---|
${linhas.join("\n")}

## Como ler

- O alerta só de chuva avisa cedo, mas dispara em toda chuva forte, rompa a encosta ou não. É o cansaço de alarme: depois de muitos avisos falsos, ninguém mais interdita.
- O Alarme do Sense depende do movimento medido dentro da encosta. Ele avisa quase todas as rupturas com dias de antecedência e quase não dispara à toa.
- O nível Alerta fica no meio: mais cedo do que o Alarme, com poucos avisos falsos. Por isso a ação dele é vistoria, e não interdição.

## Limites desta avaliação

- As regras foram ajustadas no mesmo simulador em que são avaliadas. Isto é um teste de coerência, e não uma validação de campo.
- O simulador é simples e as rupturas dele sempre aceleram antes de romper. Rupturas reais podem ser mais bruscas.
- Os números mudam com a semente e com o sorteio das estações. Para repetir: \`node scripts/avaliar.js ${n}\`.
`;
writeFileSync(new URL("../docs/avaliacao.md", import.meta.url), md);

const pct = (x) => (x === null ? "n/d" : `${(100 * x).toFixed(0)}%`);
console.log(`${r.nEstacoes} estações simuladas, ${r.rupturas} rupturas (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
for (const g of r.regras) {
  console.log(
    `${g.nome.padEnd(40)} avisou ${String(g.rupturasAvisadas).padStart(3)} de ${r.rupturas} (${pct(g.fracaoAvisada)})` +
      `  antecedência mediana ${g.antecedenciaMediana_dias === null ? "n/d" : g.antecedenciaMediana_dias.toFixed(1) + " dias"}` +
      `  avisos falsos por estação ${g.avisosFalsosPorEstacao.toFixed(2)}`,
  );
}
