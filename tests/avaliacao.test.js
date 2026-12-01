import test from "node:test";
import assert from "node:assert/strict";
import { sortearCenario, simularCenario } from "../src/simulador.js";
import { classificar, linhaDoTempo, LIMITES } from "../src/alerta.js";
import { episodios, avaliarEstacao, avaliar, JANELA_H } from "../src/avaliacao.js";

const ponto = (ativo) => ({ nivel: ativo ? 4 : 0, sinais: { chuva72: 0 } });
const linhaDe = (bits) => bits.split("").map((b) => ponto(b === "1"));
const ativo = (p) => p.nivel === 4;

test("episódios juntam horas seguidas de aviso", () => {
  assert.deepEqual(episodios(linhaDe("0110011100"), ativo), [{ inicio: 1, fim: 3 }, { inicio: 5, fim: 8 }]);
  assert.deepEqual(episodios(linhaDe("0011"), ativo), [{ inicio: 2, fim: 4 }]);
  assert.deepEqual(episodios(linhaDe("0000"), ativo), []);
});

test("aviso sem ruptura conta como falso", () => {
  const r = avaliarEstacao(linhaDe("0110011100"), null, ativo);
  assert.equal(r.falsos, 2);
  assert.equal(r.avisada, false);
});

test("aviso com mais de 24 h antes da ruptura conta como acerto", () => {
  const linha = linhaDe("0".repeat(10) + "1".repeat(40) + "0".repeat(10));
  const r = avaliarEstacao(linha, 50, ativo);
  assert.equal(r.avisada, true);
  assert.equal(r.antecedencia, 40);
  assert.equal(r.falsos, 0);
});

test("aviso em cima da hora não conta como a tempo", () => {
  const linha = linhaDe("0".repeat(45) + "1".repeat(5));
  assert.equal(avaliarEstacao(linha, 50, ativo).avisada, false);
});

test("aviso muito antigo conta como falso", () => {
  const linha = linhaDe("1" + "0".repeat(JANELA_H + 20));
  const r = avaliarEstacao(linha, JANELA_H + 20, ativo);
  assert.equal(r.falsos, 1);
  assert.equal(r.avisada, false);
});

test("o sorteio de cenários é repetível e fica dentro das faixas", () => {
  for (let s = 1; s <= 50; s++) {
    const a = sortearCenario(s);
    assert.deepEqual(a, sortearCenario(s));
    assert.ok(a.tempestades.length <= 2);
    assert.ok(a.aguaCritica_m >= 1.3 && a.aguaCritica_m <= 2.8);
  }
});

test("chuva e água sozinhas, sem movimento, não passam de Atenção", () => {
  assert.equal(classificar({ chuva72: 400, agua: 5, velocidade: 0.1, velocidadeAntes: 0.1 }).nivel, 2);
});

test("mais movimento nunca baixa o nível", () => {
  for (const chuva72 of [0, 100, 200]) {
    for (const agua of [0.5, 1.6, 2.5]) {
      let anterior = 0;
      for (let v = 0; v <= 12; v += 0.1) {
        const { nivel } = classificar({ chuva72, agua, velocidade: v, velocidadeAntes: v });
        assert.ok(nivel >= anterior, `nível caiu com v=${v}`);
        anterior = nivel;
      }
    }
  }
});

test("o nível não desce antes do tempo de espera", () => {
  const linha = linhaDoTempo(simularCenario(sortearCenario(3), 3));
  let ultimaQueda = -Infinity;
  for (let t = 1; t < linha.length; t++) {
    const a = linha[t - 1].nivel, b = linha[t].nivel;
    if (a === null || b === null) continue;
    if (b < a) {
      assert.ok(t - ultimaQueda >= LIMITES.horasParaDescer, `duas quedas em menos de ${LIMITES.horasParaDescer} h`);
      ultimaQueda = t;
    }
  }
});

test("na avaliação o Alarme do Sense dá menos avisos falsos do que o alerta só de chuva", () => {
  const r = avaliar(80, 100);
  const porId = Object.fromEntries(r.regras.map((g) => [g.id, g]));
  assert.ok(r.rupturas >= 1);
  assert.ok(porId.alarme.avisosFalsos < porId.soChuva.avisosFalsos);
  assert.ok(porId.alerta.avisosFalsos <= porId.soChuva.avisosFalsos);
  assert.ok(porId.alerta.fracaoAvisada >= 0.8);
});
