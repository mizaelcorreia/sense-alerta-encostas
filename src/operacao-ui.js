// Cartão "Operação" do painel. Tudo calculado no navegador, com os mesmos dados simulados.
import { NIVEIS } from "./alerta.js";
import { preverRuptura, diagnosticarNos, relatorioDoTurno, criarCarteira, filaDeInspecao } from "./operacao.js";

const $ = (id) => document.getElementById(id);
const n = (x, c = 1) => (x === undefined || Number.isNaN(x) ? "sem dado" : x.toFixed(c).replace(".", ","));
const BATERIAS = { F1: 96, F2: 94, F3: 91, F4: 97, F5: 93 };
let carteira = null, estado = null;
const trilha = [];

export function auditar(texto) {
  trilha.unshift(`${new Date().toLocaleTimeString("pt-BR")} · ${texto}`);
  if (trilha.length > 8) trilha.pop();
  if ($("op-auditoria")) $("op-auditoria").innerHTML = trilha.map((x) => `<li>${x}</li>`).join("");
}

function responder(q) {
  const e = estado;
  if (!e) return "";
  const s = e.agora.sinais;
  if (q === "porque") return e.rompeu ? "A encosta rompeu e os sensores pararam de responder." : e.agora.motivos.length ? `Nível ${e.nivel.nome} porque: ${e.agora.motivos.join("; ")}.` : `Nível ${e.nivel.nome}: nenhum sinal passou dos limites.`;
  if (q === "fazer") return e.nivel.acao;
  if (q === "dados") return `${s.nValidos} de ${s.nNos} nós respondem agora. Estado dos dados: ${s.estado}. Dado ausente nunca vira Normal.`;
  const p = e.previsao;
  return p ? `Estimativa grosseira: cerca de ${n(p.dias)} dias (entre ${n(p.minimo)} e ${n(p.maximo)}). Pode errar por dias e não substitui a vistoria.` : "Sem aceleração clara agora, então não há estimativa.";
}

export function iniciarOperacao() {
  if (!$("cartao-operacao")) return;
  document.querySelectorAll("[data-pergunta]").forEach((b) => b.addEventListener("click", () => {
    $("op-resposta").textContent = responder(b.dataset.pergunta);
    auditar(`Pergunta: ${b.textContent}`);
  }));
  $("op-registrar").addEventListener("click", () => {
    const texto = $("op-vistoria").value.trim();
    if (!texto) return;
    const li = document.createElement("li");
    li.textContent = `${estado ? estado.rotulo : ""}: ${texto}`;
    const foto = $("op-foto").files[0];
    if (foto) { const img = document.createElement("img"); img.src = URL.createObjectURL(foto); img.alt = "Foto da vistoria"; li.append(img); }
    $("op-vistorias").prepend(li);
    $("op-vistoria").value = ""; $("op-foto").value = "";
    auditar("Vistoria registrada");
  });
  for (const [id, nome] of [["cenario", "Cenário trocado"], ["perfil", "Perfil trocado"]]) $(id)?.addEventListener("change", (ev) => auditar(`${nome}: ${ev.target.selectedOptions[0].textContent}`));
  $("tocar")?.addEventListener("click", () => auditar("Reproduzir ou pausar"));
  auditar("Painel aberto");
  setTimeout(() => { try { carteira = criarCarteira([43, 17, 35, 39, 49, 11]); } catch { carteira = null; } }, 1500);
}

let ultimoT = -1;
export function desenharOperacao({ sim, linha, lista, t, perfil, nivel, rotulo }) {
  if (!$("cartao-operacao") || t === ultimoT) return;
  ultimoT = t;
  const agora = linha[t], rompeu = sim.horaRuptura !== null && t > sim.horaRuptura;
  const previsao = rompeu ? null : preverRuptura(linha, t);
  estado = { agora, nivel, rompeu, previsao, rotulo };

  $("op-previsao").textContent = rompeu ? "A encosta já rompeu neste cenário."
    : previsao ? `Se a aceleração continuar: cerca de ${n(previsao.dias)} dias, com faixa de ${n(previsao.minimo)} a ${n(previsao.maximo)} dias.`
    : "Sem aceleração clara. Nenhuma estimativa agora.";

  const d = diagnosticarNos(Array.from(perfil), sim.nos);
  const ok = d.total - d.semResposta.length;
  const menor = Object.entries(BATERIAS).sort((a, b) => a[1] - b[1])[0];
  $("op-sensores").innerHTML = `<li>${ok} de ${d.total} nós do F1 respondendo${d.semResposta.length && !rompeu ? ` (sem resposta em ${d.semResposta.map((z) => n(z) + " m").join(", ")})` : ""}.</li>`
    + `<li>${d.suspeitos.length ? `Leitura fora do padrão dos vizinhos em ${d.suspeitos.map((z) => n(z) + " m").join(", ")}: conferir.` : "Nenhuma leitura fora do padrão dos vizinhos."}</li>`
    + `<li>Manutenção (fictícia): bateria mais baixa no ${menor[0]}, ${menor[1]}%. Trocar primeiro na próxima visita.</li>`;

  const r = relatorioDoTurno(linha, lista, t, 12);
  $("op-turno").innerHTML = `<li>Mudanças de nível: ${r.mudancas.length || "nenhuma"}.</li><li>Maior chuva em 72 h: ${n(r.chuvaMax, 0)} mm.</li>`
    + `<li>Maior água: ${n(r.aguaMax, 2)} m. Maior movimento: ${n(r.velMax, 2)} mm por dia.</li>${r.horasSemMovimento ? `<li>${r.horasSemMovimento} h sem medida de movimento.</li>` : ""}`;

  if (carteira) {
    const fila = [{ nome: "Esta encosta", nivel: agora.nivel, velocidade: agora.sinais.velocidade, rompeu }, ...filaDeInspecao(carteira, t)]
      .sort((a, b) => (b.rompeu - a.rompeu) || ((b.nivel ?? 0.5) - (a.nivel ?? 0.5)) || ((b.velocidade || 0) - (a.velocidade || 0)));
    $("op-fila").innerHTML = fila.map((e) => {
      const nv = e.nivel === null ? { nome: "Sem dados", cor: "#8a8f98" } : NIVEIS[e.nivel];
      return `<li><b style="background:${nv.cor}">${e.rompeu ? "Rompeu" : nv.nome}</b> ${e.nome} <span>${e.rompeu ? "" : n(Math.max(0, e.velocidade), 2) + " mm por dia"}</span></li>`;
    }).join("");
  }
}
