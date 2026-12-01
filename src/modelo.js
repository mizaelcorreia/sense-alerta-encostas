// Modelo estatístico de apoio: regressão logística que dá um índice de risco de ruptura
// nos próximos 10 dias a partir dos mesmos sinais usados pelas regras.
// O modelo aconselha. O nível de alerta continua saindo das regras de alerta.js.

export const NOMES = ["chuva em 72 h", "água no solo", "velocidade do movimento", "aceleração do movimento", "movimento junto com água alta"];

// Transforma os sinais de uma hora em variáveis. Devolve null se faltar medida.
export function variaveis(s) {
  if (Number.isNaN(s.agua) || Number.isNaN(s.velocidade)) return null;
  const antes = Number.isNaN(s.velocidadeAntes) ? s.velocidade : s.velocidadeAntes;
  return [
    s.chuva72 / 100,
    s.agua,
    Math.log1p(Math.max(0, s.velocidade)),
    Math.log1p(Math.max(0, s.velocidade - antes)),
    Math.log1p(Math.max(0, s.velocidade)) * Math.max(0, s.agua),
  ];
}

const sigmoide = (z) => 1 / (1 + Math.exp(-z));

// Chance estimada e quanto cada sinal pesou (em unidades do expoente).
export function prever(pesos, s) {
  const x = variaveis(s);
  if (x === null) return null;
  const partes = x.map((v, i) => (pesos.w[i] * (v - pesos.media[i])) / pesos.desvio[i]);
  const p = sigmoide(pesos.b + partes.reduce((a, c) => a + c, 0));
  const ordem = partes.map((v, i) => ({ nome: NOMES[i], peso: v })).sort((a, b) => b.peso - a.peso);
  return { p, partes, principal: ordem[0] };
}

// Treina por descida do gradiente, com peso maior para a classe rara.
export function treinar(X, y, { passos = 1500, taxa = 1.0, l2 = 1e-4 } = {}) {
  const n = X.length, d = X[0].length;
  const media = new Array(d).fill(0), desvio = new Array(d).fill(0);
  for (const x of X) for (let j = 0; j < d; j++) media[j] += x[j] / n;
  for (const x of X) for (let j = 0; j < d; j++) desvio[j] += (x[j] - media[j]) ** 2 / n;
  for (let j = 0; j < d; j++) desvio[j] = Math.sqrt(desvio[j]) || 1;
  const Z = X.map((x) => x.map((v, j) => (v - media[j]) / desvio[j]));
  const positivos = y.reduce((a, c) => a + c, 0);
  const pesoPos = positivos ? Math.sqrt((n - positivos) / positivos) : 1; // classe rara pesa mais, sem exagero
  const w = new Array(d).fill(0);
  let b = 0;
  for (let it = 0; it < passos; it++) {
    const g = new Array(d).fill(0);
    let gb = 0, soma = 0;
    for (let i = 0; i < n; i++) {
      let z = b;
      for (let j = 0; j < d; j++) z += w[j] * Z[i][j];
      const k = y[i] ? pesoPos : 1;
      const e = (sigmoide(z) - y[i]) * k;
      soma += k;
      gb += e;
      for (let j = 0; j < d; j++) g[j] += e * Z[i][j];
    }
    b -= (taxa * gb) / soma;
    for (let j = 0; j < d; j++) w[j] -= taxa * (g[j] / soma + l2 * w[j]);
  }
  return { w, b, media, desvio };
}
