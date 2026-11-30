import test from "node:test";
import assert from "node:assert/strict";
import { simular, CENARIOS, N_HORAS, perfil } from "../src/simulador.js";
import { classificar, linhaDoTempo, eventos, lerSinais, ESTADOS } from "../src/alerta.js";

const base = { chuva72: 0, agua: 0.5, velocidade: 0.05, velocidadeAntes: 0.05 };
const maiorNivel = (linha) => Math.max(...linha.map((x) => x.nivel ?? 0));

test("sem sinais o nível é Normal", () => {
  assert.equal(classificar(base).nivel, 0);
});

test("um sinal acima do limite baixo vira Observação", () => {
  assert.equal(classificar({ ...base, chuva72: 90 }).nivel, 1);
});

test("dois sinais juntos viram Atenção", () => {
  assert.equal(classificar({ ...base, chuva72: 90, agua: 1.5 }).nivel, 2);
});

test("movimento claro com muita água vira Alerta", () => {
  assert.equal(classificar({ ...base, agua: 2.2, velocidade: 1.5, velocidadeAntes: 1.2 }).nivel, 3);
});

test("movimento rápido vira Alarme mesmo sem chuva", () => {
  assert.equal(classificar({ ...base, velocidade: 7, velocidadeAntes: 6 }).nivel, 4);
});

test("movimento que dobra em 24 h vira Alarme", () => {
  assert.equal(classificar({ ...base, velocidade: 3, velocidadeAntes: 1.4 }).nivel, 4);
});

test("dado ausente nunca vira Normal", () => {
  const r = classificar({ ...base, velocidade: NaN, velocidadeAntes: NaN, agua: NaN });
  assert.equal(r.nivel, null);
});

test("a simulação é repetível com a mesma semente", () => {
  const a = simular("chuva", 3);
  const b = simular("chuva", 3);
  assert.deepEqual(Array.from(a.chuva), Array.from(b.chuva));
  assert.deepEqual(perfil(a, 1500), perfil(b, 1500));
});

test("estação calma não passa de Observação", () => {
  for (const semente of [1, 7, 42]) {
    assert.ok(maiorNivel(linhaDoTempo(simular("calmo", semente))) <= 1);
  }
});

test("chuva forte chega a Alerta, não a Alarme, e volta a Normal", () => {
  const linha = linhaDoTempo(simular("chuva", 7));
  assert.equal(maiorNivel(linha), 3);
  assert.equal(linha[N_HORAS - 1].nivel, 0);
});

test("na ruptura o Alarme sai pelo menos um dia antes", () => {
  for (const semente of [1, 7, 42]) {
    const sim = simular("ruptura", semente);
    const primeiroAlarme = eventos(linhaDoTempo(sim)).find((e) => e.para === 4);
    assert.ok(sim.horaRuptura !== null, "a encosta deveria romper");
    assert.ok(primeiroAlarme, "deveria haver Alarme");
    assert.ok(sim.horaRuptura - primeiroAlarme.t >= 24);
  }
});

test("com a rede fora o estado é Sem dados e o nível não desce", () => {
  const sim = simular("falha", 7);
  const linha = linhaDoTempo(sim);
  const t = 60 * 24;
  assert.equal(lerSinais(sim, t).estado, ESTADOS.semDados);
  assert.ok(linha[t].nivel === null || linha[t].nivel >= linha[59 * 24 - 1].nivel);
  assert.equal(lerSinais(sim, 30 * 24).estado, ESTADOS.parciais);
});

test("todos os cenários rodam até o fim", () => {
  for (const id of Object.keys(CENARIOS)) assert.equal(linhaDoTempo(simular(id)).length, N_HORAS);
});
