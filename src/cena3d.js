// Encosta esquemática em 3D, em corte, sincronizada com o painel.
// É uma ilustração: a forma da encosta é inventada e o deslocamento é exagerado.
import * as THREE from "../vendor/three/three.module.min.js";
import { OrbitControls } from "../vendor/three/OrbitControls.js";

export const EXAGERO = 150; // vezes que o deslocamento é ampliado no desenho

const X0 = -32, X1 = 32, FUNDO = -9, LARGURA = 24; // metros
const X_FURO = -4;
const X_TOPO = -13, X_PE = 15; // onde a superfície de ruptura encontra o terreno
const TANGENTE = new THREE.Vector3(0.81, -0.59, 0); // direção de descida da encosta

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const terreno = (x) => 3.5 + 22.5 * (1 - suave(-16, 18, x));
const ruptura = (x) => terreno(x) - 10.3 * Math.pow(Math.sin((Math.PI * (x - X_TOPO)) / (X_PE - X_TOPO)), 0.8);
// Parte da massa que anda: 1 no meio do escorregamento, 0 fora dele.
function dentro(x, z) {
  if (x <= X_TOPO || x >= X_PE) return 0;
  const meio = (X_TOPO + X_PE) / 2, raio = (X_PE - X_TOPO) / 2;
  const lz = 15 * Math.sqrt(1 - ((x - meio) / raio) ** 2);
  const d = Math.abs(z) / Math.max(lz, 1e-6);
  return d >= 1 ? 0 : 1 - suave(0.75, 1, d);
}

// Faixa vertical no plano do corte, entre duas curvas.
function faixa(xa, xb, cima, baixo, z, n = 70) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const x = xa + ((xb - xa) * i) / n;
    pos.push(x, cima(x), z, x, baixo(x), z);
    if (i < n) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function criarCena(container, { nos, zonaRuptura }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
  camera.position.set(20, 26, 60);
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.target.set(0, 9, -4);
  controles.enableDamping = true;
  controles.maxPolarAngle = Math.PI * 0.52;
  controles.minDistance = 25;
  controles.maxDistance = 120;

  cena.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1.5));
  const sol = new THREE.DirectionalLight(0xffffff, 1.6);
  sol.position.set(20, 50, 40);
  cena.add(sol);

  // Superfície do terreno, do corte para trás.
  const NX = 96, NZ = 28;
  const gTerreno = new THREE.PlaneGeometry(1, 1, NX, NZ);
  const pT = gTerreno.attributes.position;
  const base = new Float32Array(pT.count * 3);
  const peso = new Float32Array(pT.count);
  const cores = new Float32Array(pT.count * 3);
  for (let i = 0; i < pT.count; i++) {
    const x = X0 + (X1 - X0) * (pT.getX(i) + 0.5);
    const z = -LARGURA * (0.5 - pT.getY(i));
    const ondas = 0.5 * Math.sin(x * 0.45 + z * 0.3) * Math.sin(z * 0.37) * suave(0, 5, -z) * suave(19, 14, x);
    base.set([x, terreno(x) + ondas, z], i * 3);
    peso[i] = dentro(x, z);
  }
  gTerreno.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  const mTerreno = new THREE.Mesh(gTerreno, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  cena.add(mTerreno);

  // Estrada no pé da encosta.
  const estrada = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, LARGURA), new THREE.MeshLambertMaterial({ color: 0x4a4f55 }));
  estrada.position.set(25, terreno(25) + 0.1, -LARGURA / 2);
  cena.add(estrada);
  const faixaEstrada = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.32, LARGURA), new THREE.MeshBasicMaterial({ color: 0xe8d44d }));
  faixaEstrada.position.copy(estrada.position);
  cena.add(faixaEstrada);

  // Corte: solo, rocha, água, massa que escorrega e superfície de ruptura.
  const fundo = () => FUNDO;
  cena.add(new THREE.Mesh(faixa(X0, X1, terreno, (x) => Math.max(FUNDO, terreno(x) - 14), 0), new THREE.MeshBasicMaterial({ color: 0xb08a5e, side: THREE.DoubleSide })));
  cena.add(new THREE.Mesh(faixa(X0, X1, (x) => Math.max(FUNDO, terreno(x) - 14), fundo, 0), new THREE.MeshBasicMaterial({ color: 0x8b8f94, side: THREE.DoubleSide })));
  const mMassa = new THREE.MeshBasicMaterial({ color: 0xc9a06c, side: THREE.DoubleSide });
  const massa = new THREE.Mesh(faixa(X_TOPO, X_PE, terreno, ruptura, 0.06), mMassa);
  cena.add(massa);
  const mAgua = new THREE.MeshBasicMaterial({ color: 0x2f80c9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  let agua = new THREE.Mesh(new THREE.BufferGeometry(), mAgua);
  cena.add(agua);
  const ptsRuptura = [];
  for (let i = 0; i <= 60; i++) { const x = X_TOPO + ((X_PE - X_TOPO) * i) / 60; ptsRuptura.push(new THREE.Vector3(x, ruptura(x), 0.18)); }
  cena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsRuptura), new THREE.LineBasicMaterial({ color: 0xd9342b })));

  // Furo e nós.
  const topoFuro = terreno(X_FURO);
  // No desenho a faixa de ruptura do cenário fica na profundidade da curva vermelha.
  const escala = (topoFuro - ruptura(X_FURO)) / zonaRuptura;
  cena.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(X_FURO, topoFuro + 1.2, 0.2), new THREE.Vector3(X_FURO, topoFuro - nos[nos.length - 1] * escala - 0.5, 0.2)]),
    new THREE.LineBasicMaterial({ color: 0x222222 }),
  ));
  const gNo = new THREE.SphereGeometry(0.42, 16, 12);
  const bolas = nos.map(() => { const m = new THREE.Mesh(gNo, new THREE.MeshBasicMaterial({ color: 0x1f5f8b })); cena.add(m); return m; });
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), new THREE.MeshLambertMaterial({ color: 0x0f6b4f }));
  cena.add(caixa);

  // Chuva.
  const N_GOTAS = 700;
  const gotas = new Float32Array(N_GOTAS * 3);
  for (let i = 0; i < N_GOTAS; i++) gotas.set([X0 + Math.random() * (X1 - X0), 5 + Math.random() * 45, -LARGURA * Math.random()], i * 3);
  const gChuva = new THREE.BufferGeometry();
  gChuva.setAttribute("position", new THREE.BufferAttribute(gotas, 3));
  const mChuva = new THREE.PointsMaterial({ color: 0x4f9bd9, size: 0.35, transparent: true, opacity: 0.8 });
  const chuva = new THREE.Points(gChuva, mChuva);
  chuva.visible = false;
  cena.add(chuva);

  const corFria = new THREE.Color(0x1f5f8b), corQuente = new THREE.Color(0xd9342b), corFora = new THREE.Color(0x8a8f98);
  const verde = new THREE.Color(0x5f9d57), verdeEscuro = new THREE.Color(0x3f7d47), tinta = new THREE.Color();
  let ultimaAgua = 0.5;

  function atualizar({ perfil, aguaM, chuvaMmH, corNivel, nivel, rompeu }) {
    const validos = perfil.filter((v) => !Number.isNaN(v));
    const uTopo = validos.length ? Math.max(0, validos[0]) : 0;
    const U = rompeu ? 9 : (uTopo * EXAGERO) / 1000; // metros no desenho
    const desloc = TANGENTE.clone().multiplyScalar(U);

    // Terreno: os vértices da massa andam junto e ganham a cor do nível.
    tinta.set(corNivel);
    const forca = nivel !== null && nivel >= 2 ? 0.55 : 0;
    for (let i = 0; i < pT.count; i++) {
      const w = peso[i];
      pT.setXYZ(i, base[i * 3] + desloc.x * w, base[i * 3 + 1] + desloc.y * w, base[i * 3 + 2]);
      const c = (Math.sin(base[i * 3] * 1.7 + base[i * 3 + 2] * 2.3) > 0.3 ? verdeEscuro : verde).clone().lerp(tinta, forca * w);
      cores.set([c.r, c.g, c.b], i * 3);
    }
    pT.needsUpdate = true;
    gTerreno.attributes.color.needsUpdate = true;
    gTerreno.computeVertexNormals();
    massa.position.set(desloc.x, desloc.y, 0);
    mMassa.color.set(0xc9a06c).lerp(tinta, forca * 0.6);

    // Água: sobe com a leitura do sensor de pressão.
    if (!Number.isNaN(aguaM)) ultimaAgua = aguaM;
    const profundidade = Math.max(2.5, 11 - ultimaAgua * 2.4);
    agua.geometry.dispose();
    agua.geometry = faixa(X0, X1, (x) => Math.max(FUNDO, Math.min(terreno(x) - 0.3, terreno(x) - profundidade * (0.35 + 0.65 * suave(18, -10, x)))), fundo, 0.12);

    // Nós: posição e cor pelo deslocamento medido.
    const maximo = Math.max(5, ...validos);
    nos.forEach((z, i) => {
      const v = perfil[i];
      const fora = Number.isNaN(v);
      const d = fora ? 0 : (Math.max(0, v) * EXAGERO) / 1000;
      const acima = z < zonaRuptura;
      const dd = rompeu && acima ? 9 : d;
      bolas[i].position.set(X_FURO + TANGENTE.x * dd, topoFuro - z * escala + TANGENTE.y * dd, 0.5);
      bolas[i].material.color.copy(fora ? corFora : corFria.clone().lerp(corQuente, Math.min(1, Math.max(0, v) / maximo)));
      bolas[i].scale.setScalar(fora ? 0.6 : 1);
    });
    caixa.position.set(X_FURO + desloc.x, topoFuro + 0.9 + desloc.y, 0.2);

    chuva.visible = chuvaMmH > 0.05;
    gChuva.setDrawRange(0, Math.min(N_GOTAS, Math.round(chuvaMmH * 160)));
  }

  function ajustar() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(container);
  ajustar();

  (function quadro() {
    if (chuva.visible) {
      for (let i = 0; i < N_GOTAS; i++) {
        gotas[i * 3 + 1] -= 1.1;
        if (gotas[i * 3 + 1] < terreno(gotas[i * 3])) gotas[i * 3 + 1] = 40 + Math.random() * 10;
      }
      gChuva.attributes.position.needsUpdate = true;
    }
    controles.update();
    renderer.render(cena, camera);
    requestAnimationFrame(quadro);
  })();

  return { atualizar };
}
