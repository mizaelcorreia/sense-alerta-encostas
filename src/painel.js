// Painel do demonstrador: lê a simulação, aplica as regras e desenha tudo.
import { simular, CENARIOS, N_HORAS, FURO, perfil } from "./simulador.js";
import { linhaDoTempo, eventos, NIVEIS, SEM_NIVEL, LIMITES, ESTADOS } from "./alerta.js";
import { prever } from "./modelo.js";
import { PESOS, CORTE } from "./modelo-pesos.js";
import { iniciarOperacao, desenharOperacao } from "./operacao-ui.js?v=11";

const $ = (id) => document.getElementById(id);
const el = {
  cenario: $("cenario"), tocar: $("tocar"), tempo: $("tempo"), relogio: $("relogio"),
  descricao: $("descricao"), cor: $("cor"), nome: $("nome"), dados: $("dados"),
  acao: $("acao"), motivos: $("motivos"), sinais: $("sinais"), furo: $("furo"),
  faixa: $("faixa"), sChuva: $("s-chuva"), sAgua: $("s-agua"), sMov: $("s-mov"),
  eventos: $("eventos"), series: $("series"), legenda: $("legenda"),
};

let sim, linha, lista, serie, t = 0, tocando = false, ultimoQuadro = 0, cena = null;
let passo = 2, pararEm = null; // a abertura automática anda mais devagar e para depois da ruptura
let furoAtivo = { nome: "F1", fator: 1 };

const nivelDe = (id) => (id === null ? SEM_NIVEL : NIVEIS[id]);
const css = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
const rotuloTempo = (h) => `Dia ${Math.floor(h / 24) + 1}, ${String(h % 24).padStart(2, "0")} h`;
const num = (x, casas = 1) => (Number.isNaN(x) ? "sem dado" : x.toFixed(casas).replace(".", ","));

function carregar() {
  sim = simular(el.cenario.value, 7);
  linha = linhaDoTempo(sim);
  lista = eventos(linha);
  serie = {
    chuva: linha.map((x) => x.sinais.chuva72),
    agua: linha.map((x) => x.sinais.agua),
    mov: linha.map((x) => x.sinais.velocidade),
  };
  el.descricao.textContent = sim.cenario.descricao;
  // Começa um pouco antes da primeira mudança de nível, para a história aparecer logo.
  t = lista.length ? Math.max(0, lista[0].t - 36) : 24 * 30;
  el.tempo.value = t;
  desenhar();
}

function preparar(canvas, altura) {
  const dpr = window.devicePixelRatio || 1;
  const largura = canvas.clientWidth;
  canvas.width = Math.round(largura * dpr);
  canvas.height = Math.round(altura * dpr);
  canvas.style.height = `${altura}px`;
  const c = canvas.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, largura, altura);
  c.font = "11px system-ui, sans-serif";
  return { c, largura, altura };
}

const MARGEM_ESQ = 40;

function desenharSerie(canvas, valores, limites, maximoMinimo) {
  const { c, largura, altura } = preparar(canvas, 92);
  const maximo = Math.max(maximoMinimo, ...valores.filter((v) => !Number.isNaN(v))) * 1.08;
  const x = (h) => MARGEM_ESQ + (h / (N_HORAS - 1)) * (largura - MARGEM_ESQ - 4);
  const y = (v) => altura - 6 - (Math.max(v, 0) / maximo) * (altura - 14);

  c.strokeStyle = css("--grade");
  c.fillStyle = css("--suave");
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(MARGEM_ESQ, y(0)); c.lineTo(largura - 4, y(0)); c.stroke();
  c.textAlign = "right"; c.textBaseline = "middle";
  c.fillText("0", MARGEM_ESQ - 6, y(0));

  // Limites, em linha tracejada
  c.setLineDash([4, 4]);
  for (const lim of limites) {
    c.strokeStyle = lim.cor;
    c.beginPath(); c.moveTo(MARGEM_ESQ, y(lim.valor)); c.lineTo(largura - 4, y(lim.valor)); c.stroke();
    if (y(0) - y(lim.valor) > 11) c.fillText(String(lim.valor).replace(".", ","), MARGEM_ESQ - 6, y(lim.valor));
  }
  c.setLineDash([]);

  // A parte já vivida em cor forte, o futuro bem claro
  for (const [inicio, fim, alfa] of [[0, t, 1], [t, N_HORAS - 1, 0.25]]) {
    c.globalAlpha = alfa;
    c.strokeStyle = css("--linha");
    c.lineWidth = 1.6;
    c.beginPath();
    let solto = true;
    for (let h = inicio; h <= fim; h++) {
      if (Number.isNaN(valores[h])) { solto = true; continue; }
      if (solto) c.moveTo(x(h), y(valores[h])); else c.lineTo(x(h), y(valores[h]));
      solto = false;
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  if (sim.horaRuptura !== null) {
    // Momento da ruptura no cenário
    c.strokeStyle = NIVEIS[3].cor; c.fillStyle = NIVEIS[3].cor; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x(sim.horaRuptura), 2); c.lineTo(x(sim.horaRuptura), altura - 2); c.stroke();
    c.textAlign = "left"; c.textBaseline = "top";
    c.fillText("ruptura", x(sim.horaRuptura) + 5, 2);
  }
  c.strokeStyle = css("--texto");
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(x(t), 2); c.lineTo(x(t), altura - 2); c.stroke();
}

function desenharFaixa() {
  const { c, largura, altura } = preparar(el.faixa, 18);
  const w = (largura - MARGEM_ESQ - 4) / N_HORAS;
  for (let h = 0; h < N_HORAS; h++) {
    c.fillStyle = nivelDe(linha[h].nivel).cor;
    c.globalAlpha = h <= t ? 1 : 0.3;
    c.fillRect(MARGEM_ESQ + h * w, 0, Math.ceil(w) + 0.5, altura);
  }
  c.globalAlpha = 1;
}

// Ficha técnica do furo ou do gateway escolhido. Datas e bateria são fictícias.
let fichaAtiva = { nome: "F1", fator: 1 };
const FICHAS = { F1: ["12/08/2026", 96], F2: ["13/08/2026", 94], F3: ["13/08/2026", 91], F4: ["14/08/2026", 97], F5: ["14/08/2026", 93] };
function desenharFicha() {
  if (!sim || !$("ficha")) return;
  const s = linha[t].sinais, rompeu = sim.horaRuptura !== null && t > sim.horaRuptura;
  const ultimo = rompeu || s.nValidos === 0 ? "sem dado agora" : rotuloTempo(t);
  let itens;
  if (fichaAtiva.gateway) {
    $("titulo-ficha").textContent = "Ficha técnica · Gateway";
    itens = [["Identificação", "GW-01"], ["Função", "recebe os 5 furos e envia para a nuvem"], ["Energia", "painel solar e bateria (87%, fictício)"],
      ["Instalação", "11/08/2026 (data fictícia)"], ["Furos ligados", "F1 a F5"], ["Último envio", ultimo]];
  } else {
    const [data, bateria] = FICHAS[fichaAtiva.nome] ?? FICHAS.F1;
    const topo = perfil(sim, t).find((v) => !Number.isNaN(v));
    $("titulo-ficha").textContent = `Ficha técnica · Furo ${fichaAtiva.nome}`;
    itens = [["Identificação", `${fichaAtiva.nome} · furo instrumentado`], ["Profundidade", `${FURO.comprimento_m} m`], ["Nós de medida", `${sim.nos.length}, um a cada metro`],
      ["Instalação", `${data} (data fictícia)`], ["Bateria", `${bateria}% (fictício)`], ["Fator de posição", num(fichaAtiva.fator, 2)],
      ["Deslocamento no topo", topo === undefined ? "sem dado" : `${num(topo * fichaAtiva.fator)} mm`], ["Último dado", ultimo]];
  }
  $("ficha").innerHTML = itens.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
}

function desenharFuro() {
  const { c, largura, altura } = preparar(el.furo, 300);
  const p = perfil(sim, t).map((v) => v * furoAtivo.fator);
  const validos = p.filter((v) => !Number.isNaN(v));
  const maximo = Math.max(5, ...validos) * 1.15;
  const esq = 44, dir = largura - 12, topo = 22, base = altura - 10;
  const x = (mm) => esq + (Math.max(mm, 0) / maximo) * (dir - esq);
  const y = (z) => topo + (z / FURO.comprimento_m) * (base - topo);

  c.fillStyle = css("--suave"); c.strokeStyle = css("--grade"); c.lineWidth = 1;
  c.textAlign = "right"; c.textBaseline = "middle";
  for (let z = 0; z <= FURO.comprimento_m; z += 5) {
    c.beginPath(); c.moveTo(esq, y(z)); c.lineTo(dir, y(z)); c.stroke();
    c.fillText(`${z} m`, esq - 6, y(z));
  }
  c.textAlign = "left"; c.textBaseline = "alphabetic";
  c.fillText("deslocamento (mm)", esq, 12);
  c.textAlign = "right";
  c.fillText(`${num(maximo, 0)} mm`, dir, 12);

  // Faixa de ruptura do cenário
  c.fillStyle = NIVEIS[3].cor; c.globalAlpha = 0.14;
  c.fillRect(esq, y(FURO.zonaRuptura_m - 0.5), dir - esq, y(1) - y(0));
  c.globalAlpha = 1;

  // Eixo do furo e perfil medido
  c.strokeStyle = css("--suave"); c.setLineDash([3, 3]);
  c.beginPath(); c.moveTo(esq, topo); c.lineTo(esq, base); c.stroke();
  c.setLineDash([]);
  c.strokeStyle = css("--linha"); c.lineWidth = 2; c.beginPath();
  let solto = true;
  sim.nos.forEach((z, i) => {
    if (Number.isNaN(p[i])) return;
    if (solto) c.moveTo(x(p[i]), y(z)); else c.lineTo(x(p[i]), y(z));
    solto = false;
  });
  c.stroke();
  sim.nos.forEach((z, i) => {
    const fora = Number.isNaN(p[i]);
    c.beginPath();
    c.arc(fora ? esq : x(p[i]), y(z), 3.5, 0, Math.PI * 2);
    c.fillStyle = fora ? SEM_NIVEL.cor : css("--linha");
    if (fora) { c.strokeStyle = SEM_NIVEL.cor; c.lineWidth = 1.5; c.stroke(); } else c.fill();
  });
}

function medidor(rotulo, valor, unidade, limites, maximo, casas) {
  const pct = (v) => `${Math.min(100, (Math.max(v, 0) / maximo) * 100)}%`;
  const marcas = limites.map((l) => `<s style="left:${pct(l)}"></s>`).join("");
  const texto = Number.isNaN(valor) ? "sem dado" : `${num(valor, casas)} ${unidade}`;
  return `<div class="sinal"><div class="rotulo"><span>${rotulo}</span><b>${texto}</b></div>
    <div class="barra"><i style="width:${Number.isNaN(valor) ? "0%" : pct(valor)}"></i>${marcas}</div></div>`;
}

function desenhar() {
  const agora = linha[t];
  const nivel = nivelDe(agora.nivel);
  const s = agora.sinais;
  el.relogio.textContent = rotuloTempo(t);
  el.cor.style.background = nivel.cor;
  el.nome.textContent = nivel.nome;
  el.dados.textContent = `Dados: ${s.estado} (${s.nValidos} de ${s.nNos} nós respondendo)`;
  el.acao.textContent = nivel.acao;
  el.motivos.textContent = agora.motivos.length ? `Por quê: ${agora.motivos.join("; ")}.` : "";
  if (sim.horaRuptura !== null && t > sim.horaRuptura) {
    el.motivos.textContent = "A encosta rompeu e cortou a corrente de sensores. O nível fica no último valor medido.";
  }
  // Aviso simulado: quem seria avisado quando o nível chegou a Alerta ou Alarme.
  const ultimoAviso = lista.filter((e) => e.t <= t && e.para !== null && e.para >= 3).pop();
  const avisoEl = $("aviso");
  avisoEl.hidden = !(ultimoAviso && agora.nivel !== null && agora.nivel >= 3);
  if (!avisoEl.hidden) {
    const alarme = agora.nivel >= 4;
    avisoEl.textContent = `✉ Mensagem simulada em ${rotuloTempo(ultimoAviso.t)}: ${alarme ? "responsável pela interdição e Defesa Civil avisados do Alarme" : "engenheiro responsável e equipe de vistoria avisados do Alerta"}. Nada é enviado de verdade nesta demonstração.`;
  }
  $("area-afetada").textContent = agora.nivel !== null && agora.nivel >= 3
    ? "Área afetada (ilustrativa): rodovia ao pé da encosta, nos dois sentidos, e a faixa de 50 m abaixo do corte."
    : "Área afetada (ilustrativa): nenhuma restrição no momento.";
  $("cabecalho-laudo").textContent = `Cenário: ${sim.cenario.nome}. Momento: ${rotuloTempo(t)}. Dados simulados, laudo ilustrativo.`;
  desenharFicha();
  // Segunda opinião do modelo estatístico. Ele aconselha, o nível acima vem das regras.
  const ia = sim.horaRuptura !== null && t > sim.horaRuptura ? null : prever(PESOS, s);
  $("ia").textContent = ia === null
    ? "Modelo de apoio (IA): sem dado para avaliar."
    : `Modelo de apoio (IA): índice de risco ${Math.round(ia.p * 100)} de 100${ia.p >= CORTE ? ", acima do corte" : ""}. Pesou mais: ${ia.principal.nome}. O modelo aconselha, o nível vem das regras.`;
  const L = LIMITES;
  el.sinais.innerHTML =
    medidor("Chuva em 72 h", s.chuva72, "mm", [L.chuva72_mm.baixo, L.chuva72_mm.alto], 260, 0) +
    medidor("Água acima do nível seco", s.agua, "m", [L.agua_m.baixo, L.agua_m.alto], 3.5, 2) +
    medidor("Movimento", s.velocidade, "mm por dia", [L.velocidade_mm_dia.observacao, L.velocidade_mm_dia.atencao, L.velocidade_mm_dia.alarme], 10, 2);

  cena?.atualizar({
    perfil: perfil(sim, t),
    aguaM: s.agua,
    chuvaMmH: sim.chuva[t],
    velocidade: s.velocidade,
    corNivel: nivel.cor,
    nivel: agora.nivel,
    rompeu: sim.horaRuptura !== null && t > sim.horaRuptura,
  });
  const topo = perfil(sim, t).find((v) => !Number.isNaN(v));
  $("hud-cor").style.background = nivel.cor;
  $("hud-nome").textContent = nivel.nome;
  $("hud-tempo").textContent = rotuloTempo(t);
  $("hud-desloc").textContent = topo === undefined ? "sem dado" : `${num(Math.max(0, topo), 1)} mm`;
  $("hud-vel").textContent = Number.isNaN(s.velocidade) ? "sem dado" : `${num(Math.max(0, s.velocidade), 2)} mm/dia`;
  $("hud-agua").textContent = Number.isNaN(s.agua) ? "sem dado" : `${num(s.agua, 2)} m`;
  $("hud-chuva").textContent = `${num(s.chuva72, 0)} mm`;
  desenharFuro();
  desenharFaixa();
  const am = NIVEIS[1].cor, la = NIVEIS[2].cor, rx = NIVEIS[4].cor;
  desenharSerie(el.sChuva, serie.chuva, [{ valor: L.chuva72_mm.baixo, cor: am }, { valor: L.chuva72_mm.alto, cor: la }], 180);
  desenharSerie(el.sAgua, serie.agua, [{ valor: L.agua_m.baixo, cor: am }, { valor: L.agua_m.alto, cor: la }], 2.4);
  desenharSerie(el.sMov, serie.mov, [{ valor: L.velocidade_mm_dia.atencao, cor: la }, { valor: L.velocidade_mm_dia.alarme, cor: rx }], 7);

  try { desenharOperacao({ sim, linha, lista, t, perfil: perfil(sim, t), nivel, rotulo: rotuloTempo(t) }); } catch { /* o cartão de operação nunca derruba o painel */ }
  const passados = lista.filter((e) => e.t <= t).reverse();
  el.eventos.innerHTML = passados.length
    ? passados.map((e) => {
        const n = nivelDe(e.para);
        return `<li><span>${rotuloTempo(e.t).replace(", ", " · ")}</span><b style="background:${n.cor}">${n.nome}</b><span>${e.motivos.join("; ") || "sinais voltaram ao normal"}</span></li>`;
      }).join("")
    : `<li class="vazio">Nenhuma mudança de nível até agora.</li>`;
}

function quadro(agoraMs) {
  if (!tocando) return;
  if (agoraMs - ultimoQuadro > 40) {
    ultimoQuadro = agoraMs;
    t = Math.min(N_HORAS - 1, t + passo);
    el.tempo.value = t;
    desenhar();
    if (t >= N_HORAS - 1 || (pararEm !== null && t >= pararEm)) alternar(false);
  }
  requestAnimationFrame(quadro);
}

function alternar(ligar = !tocando) {
  tocando = ligar;
  if (!ligar) { passo = 2; pararEm = null; }
  el.tocar.textContent = tocando ? "Pausar" : "Reproduzir";
  if (tocando) {
    if (t >= N_HORAS - 1) t = 0;
    requestAnimationFrame(quadro);
  }
}

function tempoDoPonteiro(ev) {
  const r = el.sChuva.getBoundingClientRect();
  const f = (ev.clientX - r.left - MARGEM_ESQ) / (r.width - MARGEM_ESQ - 4);
  return Math.round(Math.min(1, Math.max(0, f)) * (N_HORAS - 1));
}

for (const [id, c] of Object.entries(CENARIOS)) el.cenario.add(new Option(c.nome, id));
el.cenario.value = new URLSearchParams(location.search).get("cenario") in CENARIOS
  ? new URLSearchParams(location.search).get("cenario") : "ruptura";
el.tempo.max = N_HORAS - 1;
el.legenda.innerHTML = [...NIVEIS, SEM_NIVEL].map((n) => `<span style="--c:${n.cor}">${n.nome}</span>`).join("");
el.cenario.addEventListener("change", () => { alternar(false); carregar(); });
el.tocar.addEventListener("click", () => alternar());
$("relatorio").addEventListener("click", () => { alternar(false); window.print(); });
el.tempo.addEventListener("input", () => { if (pararEm !== null) alternar(false); t = Number(el.tempo.value); desenhar(); });
let arrastando = false;
el.series.addEventListener("pointerdown", (ev) => { arrastando = true; t = tempoDoPonteiro(ev); el.tempo.value = t; desenhar(); });
window.addEventListener("pointermove", (ev) => { if (arrastando) { t = tempoDoPonteiro(ev); el.tempo.value = t; desenhar(); } });
window.addEventListener("pointerup", () => { arrastando = false; });
window.addEventListener("resize", desenhar);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", desenhar);
carregar();

// A cena 3D é carregada à parte. Se o navegador não tiver WebGL, o painel segue sem ela.
import("./cena3d.js?v=10")
  .then(({ criarCena, EXAGERO, RAMPA }) => {
    cena = criarCena($("cena3d"), {
      nos: sim.nos, zonaRuptura: FURO.zonaRuptura_m,
      aoEscolherFuro: (f) => {
        fichaAtiva = f;
        desenharFicha();
        if (f.gateway) return;
        furoAtivo = f;
        $("titulo-furo").textContent = `Furo ${f.nome} · deslocamento por profundidade`;
        $("nota-furo").textContent = f.nome === "F1"
          ? "F1 é o furo do simulador e é ele que define o nível. Clique em outro furo na encosta 3D para ver o perfil."
          : `${f.nome}: leitura derivada do F1 por um fator de posição de ${num(f.fator, 2)} (1 no meio do escorregamento, 0 fora dele).`;
        desenharFuro();
      },
    });
    for (const c of document.querySelectorAll("[data-camada]")) c.addEventListener("change", () => cena.alternarCamada(c.dataset.camada, c.checked));
    const q = cena.quantitativos;
    $("quantitativos").innerHTML = [
      ["Furos instrumentados", `${q.furos}`], ["Metros de furo", `${q.metrosDeFuro} m`], ["Nós de medida", `${q.nos}`],
      ["Cabo até o gateway", `${q.cabo_m} m`], ["Gateway", `${q.gateways}`], ["Pluviômetro", `${q.pluviometros}`],
      ["Piezômetro", `${q.piezometros}`], ["Prismas de topografia", `${q.prismas}`], ["Semáforos", `${q.semaforos}`],
    ].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
    desenharFicha();
    $("exagero").textContent = EXAGERO;
    $("rampa").style.background = `linear-gradient(90deg, ${RAMPA.join(", ")})`;
    for (const b of document.querySelectorAll("[data-vista]")) b.addEventListener("click", () => cena.irPara(b.dataset.vista));
    document.querySelector("[data-tour]")?.addEventListener("click", () => cena.tour());
    desenhar();
    $("carregando")?.remove();
    document.querySelector("[data-cheia]")?.addEventListener("click", telaCheia);
    // Abertura: sem cenário escolhido no endereço, a história da ruptura começa sozinha. "Pausar" interrompe.
    const poucoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!poucoMovimento && !new URLSearchParams(location.search).has("cenario") && sim.horaRuptura !== null) {
      t = Math.max(0, sim.horaRuptura - 330);
      passo = 1; pararEm = sim.horaRuptura + 30;
      alternar(true);
    }
  })
  .catch(() => { $("cartao3d").hidden = true; });

// Perfil de acesso (demonstração, sem login): cada papel vê o que precisa para decidir.
const PERFIS = {
  engenheiro: "Perfil Engenheiro geotécnico: vê tudo, incluindo perfil dos furos, ficha técnica e modelo de apoio.",
  operador: "Perfil Operador da concessionária: vê o nível, a ação, os sinais e o registro. Demonstração, sem login.",
  defesa: "Perfil Defesa Civil: vê o nível, o aviso, a área afetada e o registro. Demonstração, sem login.",
};
function aplicarPerfil() {
  const p = $("perfil").value;
  document.body.dataset.perfil = p;
  $("nota-perfil").textContent = PERFIS[p];
  desenhar();
}
$("perfil").addEventListener("change", aplicarPerfil);
aplicarPerfil();
try { iniciarOperacao(); } catch { /* idem */ }

// Tela cheia da encosta 3D.
function telaCheia() {
  const alvo = $("cena3d");
  if (document.fullscreenElement) document.exitFullscreen?.();
  else alvo.requestFullscreen?.().catch(() => {});
}

// Link do cenário atual.
$("compartilhar").addEventListener("click", async () => {
  const b = $("compartilhar");
  const link = `${location.origin}${location.pathname}?cenario=${el.cenario.value}`;
  try { await navigator.clipboard.writeText(link); b.textContent = "Link copiado"; }
  catch { b.textContent = "Copie da barra de endereço"; history.replaceState(null, "", link); }
  setTimeout(() => { b.textContent = "Compartilhar"; }, 2200);
});

// Atalhos de teclado.
document.addEventListener("keydown", (ev) => {
  const alvo = ev.target;
  if (ev.ctrlKey || ev.metaKey || ev.altKey || alvo.tagName === "SELECT" || alvo.tagName === "TEXTAREA" || (alvo.tagName === "INPUT" && alvo.type !== "range" && alvo.type !== "checkbox")) return;
  const tecla = ev.key.toLowerCase();
  if (tecla === " ") { if (alvo.tagName === "BUTTON") return; ev.preventDefault(); alternar(); }
  else if (tecla === "arrowleft" || tecla === "arrowright") {
    if (alvo.tagName === "INPUT") return;
    ev.preventDefault(); alternar(false);
    t = Math.min(N_HORAS - 1, Math.max(0, t + (tecla === "arrowright" ? 6 : -6))); el.tempo.value = t; desenhar();
  }
  else if (tecla === "1") cena?.irPara("perspectiva");
  else if (tecla === "2") cena?.irPara("corte");
  else if (tecla === "3") cena?.irPara("planta");
  else if (tecla === "t") cena?.tour();
  else if (tecla === "f") telaCheia();
});

// Indicador de quadros por segundo da página.
let quadrosContados = 0, ultimoSegundo = performance.now();
(function contar(agora) {
  quadrosContados++;
  if (agora - ultimoSegundo >= 1000) {
    const alvo = $("fps");
    if (alvo) alvo.textContent = `${Math.round((quadrosContados * 1000) / (agora - ultimoSegundo))} quadros por segundo.`;
    quadrosContados = 0; ultimoSegundo = agora;
  }
  requestAnimationFrame(contar);
})(performance.now());
