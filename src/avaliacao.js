// Avaliação em massa: roda muitas estações sorteadas e mede, para cada regra de
// aviso, quantas rupturas foram avisadas a tempo e quantos avisos foram falsos.
// Compara o Sense com um alerta que olha só a chuva.

import { simularCenario, sortearCenario } from "./simulador.js";
import { linhaDoTempo, LIMITES } from "./alerta.js";

export const ANTECEDENCIA_MINIMA_H = 24; // aviso com menos que isso não conta como a tempo
export const JANELA_H = 10 * 24; // um aviso vale para rupturas nos 10 dias seguintes

export const REGRAS = {
  soChuva: {
    nome: "Só chuva (72 h acima do limite alto)",
    ativo: (ponto) => ponto.sinais.chuva72 >= LIMITES.chuva72_mm.alto,
  },
  alerta: {
    nome: "Sense, nível Alerta ou acima",
    ativo: (ponto) => ponto.nivel !== null && ponto.nivel >= 3,
  },
  alarme: {
    nome: "Sense, nível Alarme",
    ativo: (ponto) => ponto.nivel === 4,
  },
};

// Junta as horas seguidas em que a regra está ativa em episódios de aviso.
export function episodios(linha, ativo, ate = linha.length) {
  const lista = [];
  let inicio = null;
  for (let t = 0; t < ate; t++) {
    const a = ativo(linha[t]);
    if (a && inicio === null) inicio = t;
    if (!a && inicio !== null) { lista.push({ inicio, fim: t }); inicio = null; }
  }
  if (inicio !== null) lista.push({ inicio, fim: ate });
  return lista;
}

// Avalia uma estação para uma regra.
export function avaliarEstacao(linha, horaRuptura, ativo) {
  const ate = horaRuptura ?? linha.length;
  const eps = episodios(linha, ativo, ate);
  let antecedencia = null;
  let falsos = 0;
  for (const e of eps) {
    const acerto = horaRuptura !== null && horaRuptura - e.inicio <= JANELA_H;
    if (!acerto) { falsos++; continue; }
    const a = horaRuptura - e.inicio;
    if (antecedencia === null || a > antecedencia) antecedencia = a;
  }
  const avisada = antecedencia !== null && antecedencia >= ANTECEDENCIA_MINIMA_H;
  return { avisada, antecedencia, falsos, nEpisodios: eps.length };
}

function mediana(v) {
  if (v.length === 0) return null;
  const o = [...v].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

// Acumulador: recebe uma estação por vez e resume quando pedido. Permite rodar
// a avaliação aos poucos no navegador, sem travar a página.
export function criarAvaliacao() {
  const porRegra = Object.fromEntries(
    Object.keys(REGRAS).map((id) => [id, { avisadas: 0, antecedencias: [], falsos: 0 }]),
  );
  let rupturas = 0;
  let nEstacoes = 0;
  return {
    adicionar(semente) {
      const sim = simularCenario(sortearCenario(semente), semente);
      const linha = linhaDoTempo(sim);
      nEstacoes++;
      if (sim.horaRuptura !== null) rupturas++;
      for (const [id, regra] of Object.entries(REGRAS)) {
        const r = avaliarEstacao(linha, sim.horaRuptura, regra.ativo);
        const acc = porRegra[id];
        acc.falsos += r.falsos;
        if (r.avisada) { acc.avisadas++; acc.antecedencias.push(r.antecedencia); }
      }
    },
    resumo() {
      const regras = Object.entries(REGRAS).map(([id, regra]) => {
        const acc = porRegra[id];
        const med = mediana(acc.antecedencias);
        return {
          id,
          nome: regra.nome,
          rupturasAvisadas: acc.avisadas,
          fracaoAvisada: rupturas ? acc.avisadas / rupturas : null,
          antecedenciaMediana_dias: med === null ? null : med / 24,
          avisosFalsos: acc.falsos,
          avisosFalsosPorEstacao: nEstacoes ? acc.falsos / nEstacoes : 0,
        };
      });
      return { nEstacoes, rupturas, antecedenciaMinima_h: ANTECEDENCIA_MINIMA_H, janela_dias: JANELA_H / 24, regras };
    },
  };
}

// Roda n estações sorteadas e resume o resultado por regra.
export function avaliar(nEstacoes = 300, primeiraSemente = 1) {
  const av = criarAvaliacao();
  for (let i = 0; i < nEstacoes; i++) av.adicionar(primeiraSemente + i);
  return { primeiraSemente, ...av.resumo() };
}
