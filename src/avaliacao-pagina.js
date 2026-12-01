// Página de avaliação: mostra o resultado gravado e permite rodar de novo no navegador.
import { criarAvaliacao } from "./avaliacao.js";

const $ = (id) => document.getElementById(id);
const br = (x, casas = 1) => (x === null ? "n/d" : x.toFixed(casas).replace(".", ","));
const CORES = { soChuva: "#8a8f98", alerta: "#d9342b", alarme: "#7a2cbf" };
const ROTULOS = { soChuva: "Só chuva", alerta: "Sense · Alerta", alarme: "Sense · Alarme" };
let gravado = null;

function barras(alvo, regras, valor, texto) {
  const maximo = Math.max(...regras.map((r) => valor(r) ?? 0), 1e-9);
  alvo.innerHTML = regras
    .map((r) => {
      const v = valor(r) ?? 0;
      return `<div class="sinal"><div class="rotulo"><span>${ROTULOS[r.id]}</span><b>${texto(r)}</b></div>
        <div class="barra alta"><i style="width:${(100 * v) / maximo}%;background:${CORES[r.id]}"></i></div></div>`;
    })
    .join("");
}

function mostrar(r, origem) {
  const porId = Object.fromEntries(r.regras.map((g) => [g.id, g]));
  const { alarme, soChuva } = porId;
  const vezes = alarme.avisosFalsos > 0 ? Math.round(soChuva.avisosFalsos / alarme.avisosFalsos) : null;
  $("resumo").textContent = `${origem}: ${r.nEstacoes} estações chuvosas de 120 dias, ${r.rupturas} com ruptura da encosta.`;
  $("numeros").innerHTML = [
    [`${alarme.rupturasAvisadas} de ${r.rupturas}`, "rupturas avisadas pelo Alarme com pelo menos 24 h"],
    [`${br(alarme.antecedenciaMediana_dias)} dias`, "de antecedência mediana do Alarme"],
    [vezes === null ? "0" : `${vezes}× menos`, vezes === null ? "avisos falsos do Alarme nesta rodada" : "avisos falsos do que o alerta só de chuva"],
  ].map(([n, t]) => `<div class="cartao numero"><b>${n}</b><span>${t}</span></div>`).join("");
  barras($("g-avisadas"), r.regras, (g) => g.fracaoAvisada, (g) => `${g.rupturasAvisadas} de ${r.rupturas}`);
  barras($("g-falsos"), r.regras, (g) => g.avisosFalsosPorEstacao, (g) => br(g.avisosFalsosPorEstacao, 2));
  barras($("g-antecedencia"), r.regras, (g) => g.antecedenciaMediana_dias, (g) => br(g.antecedenciaMediana_dias));
}

function rodar() {
  const total = 100;
  const primeira = 1000 + Math.floor(Math.random() * 100000);
  const av = criarAvaliacao();
  let feitas = 0;
  $("rodar").disabled = true;
  (function lote() {
    const fim = Math.min(total, feitas + 4);
    for (; feitas < fim; feitas++) av.adicionar(primeira + feitas);
    $("progresso").textContent = `${feitas} de ${total}`;
    mostrar(av.resumo(), "Rodada no seu navegador");
    if (feitas < total) setTimeout(lote, 0);
    else $("rodar").disabled = false;
  })();
}

$("rodar").addEventListener("click", rodar);
$("voltar").addEventListener("click", () => { if (gravado) { $("progresso").textContent = ""; mostrar(gravado, "Resultado gravado"); } });

fetch("../docs/avaliacao.json")
  .then((r) => r.json())
  .then((r) => { gravado = r; mostrar(r, "Resultado gravado"); })
  .catch(() => { $("resumo").textContent = "Não foi possível ler o resultado gravado. Use o botão para rodar agora."; });

// Comparação das regras com o modelo de apoio, gravada por scripts/treinar.js.
fetch("../docs/modelo.json")
  .then((r) => r.json())
  .then((m) => {
    $("modelo-resumo").textContent = `Treino em ${m.treino.n} estações (${m.treino.rupturas} com ruptura). Teste em ${m.teste.n} estações que o modelo nunca viu (${m.teste.rupturas} com ruptura).`;
    $("modelo-tabela").innerHTML = "<tr><th>Quem avisa</th><th>Rupturas avisadas</th><th>Antecedência mediana</th><th>Avisos falsos</th></tr>"
      + m.linhas.map((l) => `<tr><td>${l.nome}</td><td>${l.avisadas} de ${l.rupturas}</td><td>${br(l.antecedenciaMediana_dias)} dias</td><td>${l.falsos}</td></tr>`).join("");
  })
  .catch(() => { $("modelo-resumo").textContent = "Comparação com o modelo indisponível."; });
