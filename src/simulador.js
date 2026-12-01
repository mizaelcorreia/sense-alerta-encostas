// Simulador de uma encosta instrumentada. Tudo aqui é dado sintético:
// serve para demonstrar o painel, não para prever uma encosta real.
//
// Modelo, de hora em hora:
//   chuva -> dois reservatórios em série -> subida do nível d'água no solo
//   nível d'água acima de um valor crítico -> a encosta anda devagar
//   (opcional) dano acumulado -> o movimento acelera até a ruptura
// Uma corrente de nós dentro de um furo mede o deslocamento em cada profundidade.

export const HORAS_POR_DIA = 24;
export const DIAS = 120;
export const N_HORAS = DIAS * HORAS_POR_DIA;

export const FURO = {
  comprimento_m: 20,
  espacamento_m: 1,
  zonaRuptura_m: 9, // profundidade da faixa onde a encosta escorrega
  espessuraFaixa_m: 0.5,
};

export const CENARIOS = {
  calmo: {
    nome: "Estação calma",
    descricao: "Chove pouco. O painel fica quase sempre no verde.",
    tempestades: [],
    ruptura: false,
    falhas: [],
  },
  chuva: {
    nome: "Chuva forte, encosta resiste",
    descricao: "Cinco dias de chuva forte. A água sobe, a terra anda um pouco e para.",
    tempestades: [{ inicioDia: 52, duracaoDias: 5, mmPorDia: 62 }],
    ruptura: false,
    falhas: [],
  },
  ruptura: {
    nome: "Chuva forte, encosta rompe",
    descricao: "A mesma chuva num morro mais fraco. A terra anda cada vez mais rápido, até cair.",
    tempestades: [{ inicioDia: 52, duracaoDias: 6, mmPorDia: 70 }],
    ruptura: true,
    falhas: [],
  },
  falha: {
    nome: "Chuva forte com falha de sensor",
    descricao: "Um sensor para de responder e a rede cai logo depois da chuva. Sem dado não é sinal verde.",
    tempestades: [{ inicioDia: 52, duracaoDias: 5, mmPorDia: 62 }],
    ruptura: false,
    falhas: [
      { tipo: "no", indice: 4, inicioDia: 20, fimDia: DIAS },
      { tipo: "rede", inicioDia: 59, fimDia: 62 },
    ],
  },
};

// Gerador de números aleatórios com semente, para a simulação ser repetível.
export function criarSorteio(semente) {
  let a = semente >>> 0;
  return function sorteio() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(sorteio) {
  // Box-Muller
  const u = Math.max(sorteio(), 1e-12);
  const v = sorteio();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function profundidadesDosNos() {
  const nos = [];
  for (let z = FURO.espacamento_m / 2; z < FURO.comprimento_m; z += FURO.espacamento_m) nos.push(z);
  return nos;
}

function gerarChuva(cenario, sorteio) {
  const chuva = new Float32Array(N_HORAS);
  // Chuvas comuns: em cada dia, chance de pancada de algumas horas.
  for (let d = 0; d < DIAS; d++) {
    if (sorteio() < 0.3) {
      const total = -Math.log(1 - sorteio()) * 9; // mm no dia, média de 9
      const duracao = 2 + Math.floor(sorteio() * 5);
      const inicio = d * 24 + Math.floor(sorteio() * (24 - duracao));
      for (let h = 0; h < duracao; h++) chuva[inicio + h] += total / duracao;
    }
  }
  // Tempestades do cenário: chuva forte por vários dias seguidos.
  for (const t of cenario.tempestades) {
    for (let d = t.inicioDia; d < t.inicioDia + t.duracaoDias && d < DIAS; d++) {
      const total = t.mmPorDia * (0.7 + 0.6 * sorteio());
      for (let h = 0; h < 24; h++) {
        const peso = 0.5 + sorteio();
        chuva[d * 24 + h] += (total / 24) * peso;
      }
    }
  }
  return chuva;
}

export function simular(cenarioId = "chuva", semente = 7) {
  const cenario = CENARIOS[cenarioId];
  if (!cenario) throw new Error(`Cenário desconhecido: ${cenarioId}`);
  return simularCenario(cenario, semente, cenarioId);
}

// Sorteia uma encosta e uma estação para a avaliação em massa: de zero a duas
// tempestades e uma encosta mais forte ou mais fraca. Toda encosta pode romper,
// mas só rompe se andar o bastante.
export function sortearCenario(semente) {
  const r = criarSorteio(semente * 7919 + 13);
  const nTempestades = r() < 0.35 ? 0 : r() < 0.75 ? 1 : 2;
  const tempestades = [];
  for (let i = 0; i < nTempestades; i++) {
    tempestades.push({
      inicioDia: 15 + Math.floor(r() * 85),
      duracaoDias: 2 + Math.floor(r() * 6),
      mmPorDia: 30 + r() * 60,
    });
  }
  return {
    nome: `Estação sorteada ${semente}`,
    descricao: "Cenário sorteado para a avaliação.",
    tempestades,
    ruptura: true,
    aguaCritica_m: 1.3 + r() * 1.5,
    deslocAteRomper_mm: 30 + r() * 40,
    falhas: [],
  };
}

export function simularCenario(cenario, semente = 7, cenarioId = "sorteado") {
  const sorteio = criarSorteio(semente);
  const nos = profundidadesDosNos();
  const chuva = gerarChuva(cenario, sorteio);

  const agua = new Float32Array(N_HORAS); // subida do nível d'água, em metros
  const deslocReal = new Float32Array(N_HORAS); // deslocamento real acima da faixa, em mm
  const medidas = new Float32Array(N_HORAS * nos.length).fill(NaN); // mm, por hora e por nó
  const aguaMedida = new Float32Array(N_HORAS).fill(NaN);

  const INFILTRA = 0.5; // parte da chuva que entra no solo
  const TAU_RASO_H = 36;
  const TAU_FUNDO_H = 240;
  const POROSIDADE = 0.05;
  const AGUA_CRITICA_M = cenario.aguaCritica_m ?? (cenario.ruptura ? 1.4 : 1.5);
  const DESLOC_ATE_ROMPER_MM = cenario.deslocAteRomper_mm ?? 45;

  let raso = 12;
  let fundo = 30;
  let u = 0;
  let uDesdeInicio = 0;
  let horaRuptura = null;

  for (let t = 0; t < N_HORAS; t++) {
    raso += chuva[t] * INFILTRA - raso / TAU_RASO_H;
    fundo += raso / TAU_RASO_H - fundo / TAU_FUNDO_H;
    const h = fundo / (1000 * POROSIDADE);
    agua[t] = h;

    let v = 0.02 + 1.8 * Math.pow(Math.max(0, h - AGUA_CRITICA_M), 1.5); // mm por dia
    if (cenario.ruptura && horaRuptura === null) {
      const dano = Math.min(uDesdeInicio / DESLOC_ATE_ROMPER_MM, 0.985);
      v = v / (1 - dano);
      if (dano >= 0.985) horaRuptura = t;
    }
    if (horaRuptura !== null) v = 0;
    u += v / 24;
    if (h > AGUA_CRITICA_M) uDesdeInicio += v / 24;
    deslocReal[t] = u;

    const dia = t / 24;
    const redeFora = cenario.falhas.some((f) => f.tipo === "rede" && dia >= f.inicioDia && dia < f.fimDia);
    const correnteCortada = horaRuptura !== null && t > horaRuptura;
    if (redeFora || correnteCortada) continue;

    aguaMedida[t] = h + 0.02 * normal(sorteio);
    for (let i = 0; i < nos.length; i++) {
      const noFora = cenario.falhas.some(
        (f) => f.tipo === "no" && f.indice === i && dia >= f.inicioDia && dia < f.fimDia,
      );
      if (noFora) continue;
      // Acima da faixa de ruptura o solo anda junto; abaixo fica parado.
      const fracao = 1 / (1 + Math.exp((nos[i] - FURO.zonaRuptura_m) / (FURO.espessuraFaixa_m / 4)));
      medidas[t * nos.length + i] = u * fracao + 0.04 * normal(sorteio);
    }
  }

  return { cenarioId, cenario, semente, nos, chuva, agua, aguaMedida, deslocReal, medidas, horaRuptura };
}

// Perfil medido numa hora: um valor por nó (NaN onde não há dado).
export function perfil(sim, t) {
  const n = sim.nos.length;
  return Array.from(sim.medidas.subarray(t * n, t * n + n));
}
