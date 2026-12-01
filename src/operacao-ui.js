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
  return $("op-previsao").textContent + " É uma conta grosseira e não substitui a visita ao local.";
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

let ultimoT = -1, nivelDC = -2;
const CHECK = [
  ["Manter contatos de emergência em dia"], ["Manter contatos de emergência em dia"],
  ["Conferir quem mora ou passa ao pé da encosta", "Combinar com o engenheiro a data da visita"],
  ["Avisar a equipe de plantão", "Conferir o desvio e os pontos de apoio", "Avisar moradores da área marcada para ficarem atentos"],
  ["Fechar a pista junto com o responsável pela rodovia", "Retirar pessoas da área marcada", "Liberar o desvio e sinalizar", "Só reabrir depois da vistoria do engenheiro"],
];
export function desenharOperacao({ sim, linha, lista, t, perfil, nivel, rotulo }) {
  if (!$("cartao-operacao") || t === ultimoT) return;
  ultimoT = t;
  const agora = linha[t], rompeu = sim.horaRuptura !== null && t > sim.horaRuptura;
  const previsao = rompeu ? null : preverRuptura(linha, t);
  estado = { agora, nivel, rompeu, previsao, rotulo };

  const lo = previsao ? Math.max(0.5, previsao.minimo / 2) : 0;
  $("op-previsao").textContent = rompeu ? "O morro já caiu neste cenário."
    : previsao ? `Se a terra continuar acelerando, pode cair em ${n(lo)} a ${n(Math.max(previsao.maximo, previsao.dias + 2))} dias. É questão de dias, não de semanas.`
    : "A terra não está acelerando. Sem estimativa agora.";
  if (agora.nivel !== nivelDC) {
    nivelDC = agora.nivel;
    const k = agora.nivel === null ? 0 : agora.nivel;
    $("dc-situacao").textContent = k >= 4 ? "Alarme: pista fechada no desenho abaixo. Trânsito pelo desvio." : k === 3 ? "Alerta: área marcada em observação. Deixar o desvio pronto." : "Sem restrição agora. A área marcada é a que seria afetada.";
    $("dc-area").setAttribute("opacity", k >= 4 ? "0.7" : k === 3 ? "0.4" : "0.12");
    $("dc-checklist").innerHTML = (CHECK[Math.min(4, Math.max(0, k))]).map((x) => `<li><label><input type="checkbox"> ${x}</label></li>`).join("");
  }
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
    const ordem = ["Encosta A", "Encosta B", "Encosta C", "Esta encosta", "Encosta D", "Encosta E", "Encosta F"];
    $("op-mapa").innerHTML = `<svg viewBox="0 0 320 54" role="img" aria-label="Trecho de estrada inventado com as sete encostas" style="width:100%;max-width:420px"><path d="M8 30 C80 10 240 50 312 26" stroke="#8a8f98" stroke-width="5" fill="none"/>${ordem.map((nome, i) => {
      const e = fila.find((f) => f.nome === nome), cor = e.rompeu ? NIVEIS[4].cor : e.nivel === null ? "#8a8f98" : NIVEIS[e.nivel].cor;
      const x = 24 + i * 45, y = 28 + Math.sin(i * 1.1) * 7;
      return `<circle cx="${x}" cy="${y}" r="${nome === "Esta encosta" ? 9 : 7}" fill="${cor}" stroke="#fff" stroke-width="${nome === "Esta encosta" ? 2 : 0.5}"/><text x="${x}" y="${y + 20}" text-anchor="middle" font-size="9" fill="currentColor">${nome === "Esta encosta" ? "esta" : nome.slice(-1)}</text>`;
    }).join("")}</svg>`;
    $("op-fila").innerHTML = fila.map((e) => {
      const nv = e.nivel === null ? { nome: "Sem dados", cor: "#8a8f98" } : NIVEIS[e.nivel];
      return `<li><b style="background:${nv.cor}">${e.rompeu ? "Rompeu" : nv.nome}</b> ${e.nome} <span>${e.rompeu ? "" : n(Math.max(0, e.velocidade), 2) + " mm por dia"}</span></li>`;
    }).join("");
  }
}
