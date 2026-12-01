import test from "node:test";
import assert from "node:assert/strict";
import { prever, treinar, variaveis } from "../src/modelo.js";
import { PESOS, CORTE } from "../src/modelo-pesos.js";

const calmo = { chuva72: 5, agua: 0.1, velocidade: 0.02, velocidadeAntes: 0.02 };
const critico = { chuva72: 190, agua: 2.8, velocidade: 7, velocidadeAntes: 3 };

test("o índice do modelo fica entre 0 e 1 e sobe com os sinais", () => {
  const a = prever(PESOS, calmo), b = prever(PESOS, critico);
  assert.ok(a.p >= 0 && a.p <= 1 && b.p >= 0 && b.p <= 1);
  assert.ok(b.p > a.p);
  assert.ok(a.p < CORTE);
});

test("sem medida de movimento ou de água o modelo não opina", () => {
  assert.equal(variaveis({ ...calmo, velocidade: NaN }), null);
  assert.equal(prever(PESOS, { ...calmo, agua: NaN }), null);
});

test("o treino aprende uma separação simples", () => {
  const X = [], y = [];
  for (let i = 0; i < 200; i++) { const v = i / 200; X.push([v, 1 - v]); y.push(v > 0.5 ? 1 : 0); }
  const p = treinar(X, y, { passos: 300 });
  assert.ok(p.w[0] > 0 && p.w[1] < 0);
});
