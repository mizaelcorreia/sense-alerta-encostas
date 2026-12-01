// Regras de alerta do demonstrador.
// Três sinais (chuva, água e movimento) viram um de cinco níveis.
// O estado dos dados é separado do nível: dado ausente nunca vira Normal.
// Os limites abaixo são ilustrativos, calibrados só para os dados simulados.

import { perfil } from "./simulador.js";

export const NIVEIS = [
  { id: 0, nome: "Normal", cor: "#2e9e5b", acao: "Tudo calmo. Segue a rotina." },
  { id: 1, nome: "Observação", cor: "#d4b106", acao: "Um sinal subiu um pouco. A equipe fica de olho." },
  { id: 2, nome: "Atenção", cor: "#ef8a17", acao: "Dois sinais subiram juntos, ou a terra começou a andar. O engenheiro é avisado e marca uma visita." },
  { id: 3, nome: "Alerta", cor: "#d9342b", acao: "A terra está andando e tem muita água ou muita chuva. Visita urgente e placas de aviso na pista." },
  { id: 4, nome: "Alarme", cor: "#7a2cbf", acao: "A terra anda rápido ou cada vez mais rápido. O operador confere e o responsável decide fechar a pista." },
];

export const SEM_NIVEL = { id: null, nome: "Sem dados", cor: "#8a8f98", acao: "Os sensores não responderam. Isso não é sinal verde: alguém precisa ir conferir." };

export const LIMITES = {
  chuva72_mm: { baixo: 80, alto: 160 },
  agua_m: { baixo: 1.4, alto: 2.0 },
  velocidade_mm_dia: { observacao: 0.4, atencao: 1.2, alarme: 6 },
  aceleracao: { velocidadeMinima: 2.5, razao: 2 }, // velocidade dobrou em 24 h
  horasParaDescer: 12, // um nível só desce depois deste tempo abaixo dele
};

export const ESTADOS = { ok: "OK", parciais: "Parciais", semDados: "Sem dados" };

const br = (x, casas) => x.toFixed(casas).replace(".", ",");

function mediana(valores) {
  const v = valores.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  if (v.length === 0) return NaN;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Deslocamento no topo do furo: mediana dos três nós válidos mais rasos.
export function deslocamentoNoTopo(sim, t) {
  const validos = perfil(sim, t).filter((x) => !Number.isNaN(x));
  if (validos.length === 0) return NaN;
  return mediana(validos.slice(0, 3));
}

export function velocidade(sim, t) {
  if (t < 24) return NaN;
  const agora = deslocamentoNoTopo(sim, t);
  const antes = deslocamentoNoTopo(sim, t - 24);
  return agora - antes; // mm em 24 h = mm por dia
}

export function lerSinais(sim, t) {
  let chuva72 = 0;
  for (let i = Math.max(0, t - 71); i <= t; i++) chuva72 += sim.chuva[i];

  const p = perfil(sim, t);
  const nValidos = p.filter((x) => !Number.isNaN(x)).length;
  const estado = nValidos === 0 ? ESTADOS.semDados : nValidos < p.length ? ESTADOS.parciais : ESTADOS.ok;

  const v = velocidade(sim, t);
  const vAntes = t >= 48 ? velocidade(sim, t - 24) : NaN;
  const agua = sim.aguaMedida[t];
  return { chuva72, agua, velocidade: v, velocidadeAntes: vAntes, estado, nValidos, nNos: p.length };
}

// Recebe os sinais de uma hora e devolve o nível e os motivos.
export function classificar(s) {
  const L = LIMITES;
  const motivos = [];
  const temMovimento = !Number.isNaN(s.velocidade);
  const temAgua = !Number.isNaN(s.agua);
  const v = temMovimento ? s.velocidade : 0;
  const agua = temAgua ? s.agua : 0;

  const chuvaBaixa = s.chuva72 >= L.chuva72_mm.baixo;
  const chuvaAlta = s.chuva72 >= L.chuva72_mm.alto;
  const aguaBaixa = agua >= L.agua_m.baixo;
  const aguaAlta = agua >= L.agua_m.alto;
  const movBaixo = v >= L.velocidade_mm_dia.observacao;
  const movAtencao = v >= L.velocidade_mm_dia.atencao;
  const acelerando =
    v >= L.aceleracao.velocidadeMinima &&
    !Number.isNaN(s.velocidadeAntes) &&
    s.velocidadeAntes > 0 &&
    v >= L.aceleracao.razao * s.velocidadeAntes;

  if (chuvaBaixa) motivos.push(`chuva de ${br(s.chuva72, 0)} mm em 72 h`);
  if (aguaBaixa) motivos.push(`água ${br(agua, 1)} m acima do nível seco`);
  if (movBaixo) motivos.push(`movimento de ${br(v, 1)} mm por dia`);
  if (acelerando) motivos.push("movimento dobrou em 24 h");

  let nivel = 0;
  const nSinais = [chuvaBaixa, aguaBaixa, movBaixo].filter(Boolean).length;
  if (nSinais >= 1) nivel = 1;
  if (nSinais >= 2 || movAtencao) nivel = 2;
  if (movAtencao && (aguaAlta || chuvaAlta)) nivel = 3;
  if (v >= L.velocidade_mm_dia.alarme || acelerando) nivel = 4;

  // Sem medida de movimento não dá para dizer que está Normal.
  if (!temMovimento && nivel === 0) return { nivel: null, motivos: ["sem medida de movimento"] };
  if (!temMovimento) motivos.push("sem medida de movimento");
  return { nivel, motivos };
}

// Nível hora a hora da simulação inteira, com espera para descer de nível.
export function linhaDoTempo(sim) {
  const n = sim.chuva.length;
  const linha = new Array(n);
  let atual = 0;
  let horasAbaixo = 0;
  for (let t = 0; t < n; t++) {
    const sinais = lerSinais(sim, t);
    const { nivel: bruto, motivos } = t < 24 ? { nivel: 0, motivos: [] } : classificar(sinais);
    let nivel;
    if (t >= 24 && Number.isNaN(sinais.velocidade)) {
      // Sem medida de movimento o nível não desce. Se estava Normal, fica sem nível.
      atual = Math.max(atual, bruto ?? 0);
      horasAbaixo = 0;
      nivel = atual === 0 ? null : atual;
    } else {
      if (bruto >= atual) {
        atual = bruto;
        horasAbaixo = 0;
      } else if (++horasAbaixo >= LIMITES.horasParaDescer) {
        atual = bruto;
        horasAbaixo = 0;
      }
      nivel = atual;
    }
    linha[t] = { nivel, motivos, sinais };
  }
  return linha;
}

// Lista das mudanças de nível, para o registro de eventos.
export function eventos(linha) {
  const lista = [];
  let anterior = 0;
  for (let t = 0; t < linha.length; t++) {
    if (linha[t].nivel !== anterior) {
      lista.push({ t, de: anterior, para: linha[t].nivel, motivos: linha[t].motivos });
      anterior = linha[t].nivel;
    }
  }
  return lista;
}
