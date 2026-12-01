// Ferramentas de operação calculadas a partir dos mesmos dados do painel.
// Tudo aqui usa dados simulados. Nada é enviado nem gravado fora do navegador.

import { simularCenario, sortearCenario } from "./simulador.js";
import { linhaDoTempo } from "./alerta.js";

// Previsão do tempo até a ruptura pelo método do inverso da velocidade:
// quando o movimento acelera, 1/velocidade cai quase em linha reta e cruza o zero perto da ruptura.
// Ajusta a reta em três janelas e devolve a mediana e a faixa entre a menor e a maior estimativa.
export function preverRuptura(linha, t, { minimo = 1.2, janelas = [24, 48, 72] } = {}) {
  const v = linha[t]?.sinais.velocidade;
  if (v === undefined || Number.isNaN(v) || v < minimo) return null;
  const estimativas = [];
  for (const j of janelas) {
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let k = Math.max(24, t - j); k <= t; k += 2) {
      const vk = linha[k].sinais.velocidade;
      if (Number.isNaN(vk) || vk <= 0.05) continue;
      const x = k - t, y = 1 / vk;
      n++; sx += x; sy += y; sxx += x * x; sxy += x * y;
    }
    if (n < 6) continue;
    const den = n * sxx - sx * sx;
    if (den === 0) continue;
    const a = (n * sxy - sx * sy) / den, b = (sy - a * sx) / n;
    if (a >= 0 || b <= 0) continue; // não está acelerando
    estimativas.push(-b / a / 24); // dias a partir de agora
  }
  if (estimativas.length === 0) return null;
  estimativas.sort((p, q) => p - q);
  return { dias: estimativas[Math.floor(estimativas.length / 2)], minimo: estimativas[0], maximo: estimativas[estimativas.length - 1], n: estimativas.length };
}

// Diagnóstico simples dos nós de um furo: sem resposta, ou leitura muito diferente dos dois vizinhos.
export function diagnosticarNos(perfil, profundidades) {
  const semResposta = [], suspeitos = [];
  perfil.forEach((v, i) => {
    if (Number.isNaN(v)) { semResposta.push(profundidades[i]); return; }
    const a = perfil[i - 1], b = perfil[i + 1];
    if (a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b)) return;
    const esperado = (a + b) / 2;
    if (Math.abs(v - esperado) > 3 + 0.5 * Math.abs(a - b)) suspeitos.push(profundidades[i]);
  });
  return { total: perfil.length, semResposta, suspeitos };
}

// Resumo das últimas horas, para a troca de turno.
export function relatorioDoTurno(linha, eventos, t, horas = 12) {
  const de = Math.max(0, t - horas);
  let chuvaMax = 0, aguaMax = NaN, velMax = NaN, semDado = 0;
  for (let k = de; k <= t; k++) {
    const s = linha[k].sinais;
    chuvaMax = Math.max(chuvaMax, s.chuva72);
    if (!Number.isNaN(s.agua)) aguaMax = Number.isNaN(aguaMax) ? s.agua : Math.max(aguaMax, s.agua);
    if (!Number.isNaN(s.velocidade)) velMax = Number.isNaN(velMax) ? s.velocidade : Math.max(velMax, s.velocidade);
    else semDado++;
  }
  const mudancas = eventos.filter((e) => e.t > de && e.t <= t);
  return { horas, de, mudancas, chuvaMax, aguaMax, velMax, horasSemMovimento: semDado };
}

// Carteira de encostas fictícias, sorteadas pelo mesmo simulador, para a fila de inspeção.
export function criarCarteira(sementes = [11, 23, 38, 52, 67, 85]) {
  return sementes.map((semente, i) => {
    const sim = simularCenario(sortearCenario(semente), semente);
    return { nome: `Encosta ${"ABCDEFGH"[i]}`, semente, linha: linhaDoTempo(sim), horaRuptura: sim.horaRuptura };
  });
}

// Ordena a carteira para a vistoria: nível mais alto primeiro, depois maior velocidade.
export function filaDeInspecao(carteira, t) {
  return carteira
    .map((e) => {
      const rompeu = e.horaRuptura !== null && t > e.horaRuptura;
      const p = e.linha[Math.min(t, e.linha.length - 1)];
      return { nome: e.nome, nivel: p.nivel, velocidade: p.sinais.velocidade, agua: p.sinais.agua, rompeu };
    })
    .sort((a, b) => (b.rompeu - a.rompeu) || ((b.nivel ?? 0.5) - (a.nivel ?? 0.5)) || ((b.velocidade || 0) - (a.velocidade || 0)));
}
