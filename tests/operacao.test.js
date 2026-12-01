import test from "node:test";
import assert from "node:assert/strict";
import { simular } from "../src/simulador.js";
import { linhaDoTempo, eventos } from "../src/alerta.js";
import { preverRuptura, diagnosticarNos, relatorioDoTurno, criarCarteira, filaDeInspecao } from "../src/operacao.js";

const sim = simular("ruptura", 7);
const linha = linhaDoTempo(sim);

test("a previsão não opina com a encosta parada", () => {
  assert.equal(preverRuptura(linha, 600), null);
});

test("perto da ruptura a previsão dá um prazo curto e uma faixa coerente", () => {
  const p = preverRuptura(linha, sim.horaRuptura - 24);
  assert.ok(p !== null);
  assert.ok(p.minimo <= p.dias && p.dias <= p.maximo);
  assert.ok(p.dias > 0 && p.dias < 10);
});

test("o diagnóstico acha nó sem resposta e nó fora da curva", () => {
  const d = diagnosticarNos([10, 10, NaN, 10, 30, 10, 10], [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(d.semResposta, [3]);
  assert.deepEqual(d.suspeitos, [5]);
});

test("o relatório do turno lista as mudanças de nível do período", () => {
  const r = relatorioDoTurno(linha, eventos(linha), sim.horaRuptura - 1, 72);
  assert.ok(r.mudancas.length >= 1);
  assert.ok(r.velMax > 1);
});

test("a fila de inspeção põe o nível mais alto primeiro", () => {
  const fila = filaDeInspecao(criarCarteira([11, 23, 38]), 1500);
  assert.equal(fila.length, 3);
  for (let i = 1; i < fila.length; i++) if (!fila[i - 1].rompeu && !fila[i].rompeu) assert.ok((fila[i - 1].nivel ?? 0.5) >= (fila[i].nivel ?? 0.5));
});
