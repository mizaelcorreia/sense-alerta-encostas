// Encosta esquemática em 3D, sincronizada com o painel.
// É uma ilustração: o relevo é gerado por ruído e o movimento é ampliado no desenho.
// O mapa de calor e as cores dos sensores usam o deslocamento medido, sem ampliação.
import * as THREE from "../vendor/three/three.module.min.js";
import { OrbitControls } from "../vendor/three/OrbitControls.js";

export const EXAGERO = 150; // vezes que o movimento é ampliado no desenho
export const ESCALA_MM = 30; // topo da escala de cores, em milímetros
export const RAMPA = ["#1b3a8a", "#19b5c8", "#4fd06b", "#f3d23b", "#e5352b"];

const X0 = -60, X1 = 60, Z0 = -70, BASE = -16; // metros
const NX = 220, NZ = 130;
const X_FURO = -4;
// Furos extras, fora do corte. O F1 é o furo do simulador. Os outros repetem a leitura do F1
// multiplicada por um fator de posição (1 no meio do escorregamento, 0 fora dele).
const FUROS_EXTRAS = [["F2", 4, -10], ["F3", -12, -14], ["F4", 16, -16], ["F5", -20, -50]];
const XA = -22, XB = 26; // início e fim da superfície de ruptura no eixo
const RAIO_Z = 26; // meia largura do escorregamento

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Ruído de valor com várias oitavas, para o relevo.
function acaso(ix, iz) { const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453; return s - Math.floor(s); }
function ruido(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = acaso(ix, iz), b = acaso(ix + 1, iz), c = acaso(ix, iz + 1), d = acaso(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function relevo(x, z) {
  let soma = 0, amp = 1, freq = 0.035;
  for (let o = 0; o < 5; o++) { soma += amp * (ruido(x * freq + 11.3, z * freq + 4.7) - 0.5); amp *= 0.5; freq *= 2.05; }
  return soma;
}

// Perfil médio: platô, encosta, corte da rodovia e vale.
function perfil(x) {
  const encosta = 8 + 37 * (1 - suave(-34, 31, x));
  const vale = 5 * suave(45, 58, x);
  return encosta - vale;
}
const naEstrada = (x) => suave(29, 32, x) * (1 - suave(44, 47, x));
function terreno(x, z) {
  const livre = 1 - naEstrada(x);
  const ravina = -2.2 * Math.pow(Math.max(0, Math.sin(z * 0.11 + 1.3 + 0.6 * relevo(x * 0.5, z))), 6) * suave(-30, -5, x) * suave(31, 12, x);
  return perfil(x + 5 * relevo(z * 0.6 + 40, 7) * livre) + (5.5 * relevo(x, z) + ravina) * livre;
}
const noEixo = (x) => terreno(x, 0);
const ruptura = (x) => noEixo(x) - 9.6 * Math.pow(Math.sin((Math.PI * (x - XA)) / (XB - XA)), 0.8);

// Quanto um ponto do terreno acompanha o escorregamento: 1 no meio, 0 fora.
function peso(x, z) {
  if (x <= XA || x >= XB) return 0;
  const meio = (XA + XB) / 2, a = (XB - XA) / 2;
  const r = Math.sqrt(((x - meio) / a) ** 2 + (z / RAIO_Z) ** 2);
  return 1 - suave(0.55, 1, r);
}

function corDaRampa(v, alvo = new THREE.Color()) {
  const t = Math.min(1, Math.max(0, v)) * (RAMPA.length - 1);
  const i = Math.min(RAMPA.length - 2, Math.floor(t));
  return alvo.set(RAMPA[i]).lerp(new THREE.Color(RAMPA[i + 1]), t - i);
}

// Faixa vertical em um plano, entre duas curvas.
function faixa(n, ponto, cima, baixo) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    pos.push(...ponto(s, cima(s)), ...ponto(s, baixo(s)));
    if (i < n) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
const liso = (cor, extra = {}) => new THREE.MeshBasicMaterial({ color: cor, side: THREE.DoubleSide, ...extra });
function linha(pontos, cor, tracejada = false) {
  const g = new THREE.BufferGeometry().setFromPoints(pontos);
  const m = tracejada ? new THREE.LineDashedMaterial({ color: cor, dashSize: 1.4, gapSize: 0.9 }) : new THREE.LineBasicMaterial({ color: cor });
  const l = new THREE.Line(g, m);
  if (tracejada) l.computeLineDistances();
  return l;
}

const SOMBREADOR_V = `
  attribute float calor; attribute float sombra;
  varying float vAlt; varying float vCalor; varying vec3 vN; varying vec3 vPos; varying float vSombra;
  void main() {
    vAlt = position.y; vCalor = calor; vPos = position; vSombra = sombra;
    vN = normal.y < 0.0 ? -normal : normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const SOMBREADOR_F = `
  uniform vec3 uLuz; uniform vec3 uRampa[5]; uniform float uChuva;
  varying float vAlt; varying float vCalor; varying vec3 vN; varying vec3 vPos; varying float vSombra;
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
  vec3 rampa(float v) {
    float t = clamp(v, 0.0, 1.0) * 4.0; int i = int(min(floor(t), 3.0));
    return mix(uRampa[i], uRampa[i + 1], t - float(i));
  }
  float curva(float passo, float largura) {
    float a = vAlt / passo;
    return 1.0 - smoothstep(0.0, largura, abs(fract(a - 0.5) - 0.5) / fwidth(a));
  }
  void main() {
    vec3 n = normalize(vN);
    float luz = 0.34 + 0.86 * max(dot(n, normalize(uLuz)), 0.0) * vSombra;
    float inclinacao = 1.0 - n.y;
    // Textura procedural: grama com manchas e terra exposta onde o terreno é mais íngreme.
    float g = fbm(vPos.xz * 0.32);
    float fino = n2(vPos.xz * 3.1);
    vec3 grama = mix(vec3(0.15, 0.27, 0.11), vec3(0.36, 0.46, 0.19), g) * (0.84 + 0.32 * fino);
    grama = mix(grama, grama * vec3(1.12, 1.08, 0.92), smoothstep(10.0, 46.0, vAlt));
    vec3 terra = mix(vec3(0.38, 0.26, 0.17), vec3(0.60, 0.45, 0.30), fbm(vPos.xz * 0.9 + 7.0)) * (0.88 + 0.24 * fino);
    vec3 cor = mix(grama, terra, smoothstep(0.20, 0.46, inclinacao + 0.30 * (g - 0.5)));
    // Sol baixo e quente, com preenchimento frio do céu. Com chuva, a luz fica cinza.
    float sol = max(dot(n, normalize(uLuz)), 0.0) * vSombra;
    vec3 luzCor = vec3(0.30, 0.36, 0.44) + vec3(1.04, 0.90, 0.70) * sol * 0.95;
    cor *= mix(luzCor, vec3(luz), 0.75 * uChuva);
    // Curva de tom do tipo ACES, só no terreno, para as cores do mapa de calor não mudarem.
    cor *= 1.22;
    cor = clamp((cor * (2.51 * cor + 0.03)) / (cor * (2.43 * cor + 0.59) + 0.14), 0.0, 1.0);
    cor = mix(cor, vec3(0.62, 0.72, 0.70), 0.16 * curva(2.0, 1.0));
    cor = mix(cor, vec3(0.88, 0.95, 0.92), 0.42 * curva(10.0, 1.3));
    float a = smoothstep(0.015, 0.10, vCalor);
    cor = mix(cor, rampa(vCalor) * (0.55 + 0.45 * luz), 0.88 * a);
    cor = mix(cor, cor * vec3(0.66, 0.76, 0.92), 0.40 * uChuva);
    float neblina = smoothstep(130.0, 330.0, length(vPos - cameraPosition)) * (0.55 + 0.35 * uChuva);
    cor = mix(cor, vec3(0.17, 0.25, 0.29), neblina);
    gl_FragColor = vec4(cor, 1.0);
  }`;

export function criarCena(container, { nos, zonaRuptura, aoEscolherFuro }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  const cena = new THREE.Scene();
  // Camadas: tudo o que foi criado desde a última chamada entra na camada dada.
  const CAMADAS_CENA = { base: 0, geologia: 1, instrumentacao: 2, drenagem: 3, rodovia: 4, agua: 5, vegetacao: 6 };
  const marcar = (nome) => { for (const o of cena.children) if (o.userData.camada === undefined) o.userData.camada = nome; };
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 900);
  const VISTAS = {
    perspectiva: { pos: [78, 72, 150], alvo: [0, 10, -22] },
    corte: { pos: [0, 18, 185], alvo: [0, 13, 0] },
    planta: { pos: [0, 230, -34], alvo: [0, 10, -35] },
  };
  camera.position.set(...VISTAS.perspectiva.pos);
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.target.set(...VISTAS.perspectiva.alvo);
  controles.enableDamping = true;
  controles.dampingFactor = 0.07;
  controles.maxPolarAngle = Math.PI * 0.53;
  controles.minDistance = 40;
  controles.maxDistance = 380;
  controles.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controles.autoRotateSpeed = 0.35;
  controles.addEventListener("start", () => { controles.autoRotate = false; animacao = null; });

  // Terreno: malha densa com sombreador próprio (luz, curvas de nível e mapa de calor).
  const nV = (NX + 1) * (NZ + 1);
  const base = new Float32Array(nV * 3), pos = new Float32Array(nV * 3), pesos = new Float32Array(nV), calor = new Float32Array(nV);
  const tangente = new Float32Array(nV * 2);
  const idx = [];
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const x = X0 + ((X1 - X0) * i) / NX, z = Z0 + (-Z0 * j) / NZ;
      base.set([x, terreno(x, z), z], k * 3);
      pesos[k] = peso(x, z);
      const dydx = (terreno(x + 0.5, z) - terreno(x - 0.5, z));
      const comp = Math.hypot(1, dydx);
      tangente.set([1 / comp, dydx / comp], k * 2);
      if (i < NX && j < NZ) idx.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
    }
  }
  pos.set(base);
  const gTerreno = new THREE.BufferGeometry();
  gTerreno.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  gTerreno.setAttribute("calor", new THREE.BufferAttribute(calor, 1));
  // Sombra suave pré-calculada: marcha do ponto em direção ao sol sobre o relevo.
  const SOL = new THREE.Vector3(-0.45, 0.75, 0.5).normalize();
  const sombra = new Float32Array(nV);
  for (let k = 0; k < nV; k++) {
    const bx = base[k * 3], by = base[k * 3 + 1], bz = base[k * 3 + 2];
    let s = 1;
    for (let t = 2; t < 42 && s > 0.02; t += 3.2) {
      const px = bx + SOL.x * t, pz = bz + SOL.z * t;
      if (px < X0 || px > X1 || pz < Z0 || pz > 0) break;
      s = Math.min(s, (5 * (by + SOL.y * t - terreno(px, pz) + 0.6)) / t);
    }
    sombra[k] = 0.42 + 0.58 * Math.max(0, Math.min(1, s));
  }
  gTerreno.setAttribute("sombra", new THREE.BufferAttribute(sombra, 1));
  gTerreno.setIndex(idx);
  gTerreno.computeVertexNormals();
  const mTerreno = new THREE.ShaderMaterial({
    vertexShader: SOMBREADOR_V,
    fragmentShader: SOMBREADOR_F,
    side: THREE.DoubleSide,
    uniforms: {
      uLuz: { value: new THREE.Vector3(-0.45, 0.75, 0.5) },
      uRampa: { value: RAMPA.map((c) => new THREE.Color(c)) },
      uChuva: { value: 0 },
    },
  });
  cena.add(new THREE.Mesh(gTerreno, mTerreno));

  // Céu: cúpula com horizonte enevoado e brilho do sol.
  const mCeu = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uSol: { value: SOL }, uChuva: { value: 0 }, uTempo: { value: 0 }, uRaio: { value: 0 } },
    vertexShader: "varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uSol; uniform float uChuva; uniform float uTempo; uniform float uRaio; varying vec3 vD;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vD);
        vec3 zenite = vec3(0.03, 0.08, 0.14), horizonte = vec3(0.24, 0.35, 0.40), chao = vec3(0.03, 0.05, 0.06);
        vec3 cor = d.y > 0.0 ? mix(horizonte, zenite, pow(d.y, 0.42)) : mix(horizonte, chao, smoothstep(0.0, -0.45, d.y));
        cor += vec3(0.42, 0.34, 0.20) * pow(max(dot(d, uSol), 0.0), 18.0) * (1.0 - uChuva);
        cor = mix(cor, vec3(0.13, 0.17, 0.20), 0.65 * uChuva * smoothstep(-0.05, 0.3, d.y));
        vec2 uv = d.xz / (abs(d.y) + 0.22) * 1.3 + vec2(uTempo * 0.006, 0.0);
        float nuvem = smoothstep(0.50 - 0.18 * uChuva, 0.80, fbm(uv)) * smoothstep(0.02, 0.22, d.y);
        cor = mix(cor, mix(vec3(0.42, 0.50, 0.55), vec3(0.20, 0.24, 0.28), uChuva), nuvem * (0.40 + 0.45 * uChuva));
        cor += vec3(0.55, 0.60, 0.72) * uRaio * smoothstep(-0.1, 0.5, d.y);
        gl_FragColor = vec4(cor, 1.0);
      }`,
  });
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(640, 32, 16), mCeu);
  ceu.renderOrder = -1;
  cena.add(ceu);

  marcar("base");
  // Rodovia no corte ao pé da encosta.
  const yEstrada = perfil(38) + 0.12;
  const pista = new THREE.Mesh(new THREE.PlaneGeometry(9, -Z0), liso(0x2b3035));
  pista.rotation.x = -Math.PI / 2; pista.position.set(38, yEstrada, Z0 / 2);
  cena.add(pista);
  for (const dx of [-4.1, 4.1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.22, -Z0), liso(0xd8dde0)); b.rotation.x = -Math.PI / 2; b.position.set(38 + dx, yEstrada + 0.03, Z0 / 2); cena.add(b); }
  for (let z = Z0 + 3; z < -2; z += 7) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 3), liso(0xe8c84a)); t.rotation.x = -Math.PI / 2; t.position.set(38, yEstrada + 0.03, z); cena.add(t); }

  // Veículos na rodovia, nos dois sentidos. Em Alarme a pista aparece interditada (ilustração).
  const CORES_VEICULO = [0xd9dde2, 0xb23a32, 0x2f5fa8, 0x3c4046, 0xe0b23a, 0x8a9aa6];
  const veiculos = [];
  for (let i = 0; i < 9; i++) {
    const caminhao = i % 4 === 3, sentido = i % 2 === 0 ? 1 : -1;
    const g = new THREE.Group();
    if (caminhao) {
      const bau = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.6, 6.4), liso(0xe9edf0)); bau.position.set(0, 2.0, -1.0);
      const cabine = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 1.9), liso(CORES_VEICULO[i % 6])); cabine.position.set(0, 1.6, 3.3);
      g.add(bau, cabine);
    } else {
      const corpo2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4.2), liso(CORES_VEICULO[i % 6])); corpo2.position.y = 0.75;
      const teto = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 2.2), liso(0x1c2227)); teto.position.set(0, 1.45, -0.2);
      g.add(corpo2, teto);
    }
    const farois = new THREE.Mesh(new THREE.BoxGeometry(caminhao ? 2.0 : 1.5, 0.22, 0.12), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
    farois.position.set(0, caminhao ? 0.95 : 0.8, caminhao ? 4.28 : 2.12);
    g.add(farois);
    g.rotation.y = sentido > 0 ? 0 : Math.PI;
    g.userData = { sentido, vel: (caminhao ? 0.20 : 0.30) + 0.05 * ((i * 7) % 5) / 4, z: Z0 + ((i * 37) % 64) + 3 };
    g.position.set(38 - 2.05 * sentido, yEstrada + 0.05, g.userData.z);
    cena.add(g); veiculos.push(g);
  }
  const barreiras = [Z0 + 4, -4].map((z) => {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.35), liso(k % 2 ? 0xf2f2f2 : 0xd8322a)); m.position.set(-3.5 + 1.4 * k, 0.9, 0); g.add(m); }
    g.position.set(38, yEstrada, z); g.visible = false;
    cena.add(g); return g;
  });
  let interditada = false;

  marcar("rodovia");
  // Corte geológico na frente (plano z = 0), com camadas por profundidade.
  const noCorte = (s, y) => [X0 + (X1 - X0) * s, y, 0];
  const xs = (s) => X0 + (X1 - X0) * s;
  const camada = (prof) => (s) => Math.max(BASE, noEixo(xs(s)) - prof);
  const CAMADAS = [[0, 4, 0x8a6a48], [4, 14, 0xa58a5c], [14, 25, 0x6f6a62], [25, 999, 0x4a4d52]];
  for (const [de, ate, cor] of CAMADAS) {
    cena.add(new THREE.Mesh(faixa(160, noCorte, camada(de), ate > 900 ? () => BASE : camada(ate)), liso(cor)));
    if (de > 0) cena.add(linha(Array.from({ length: 161 }, (_, i) => new THREE.Vector3(...noCorte(i / 160, camada(de)(i / 160) ), ).setZ(0.05)), 0x2a2622));
  }
  cena.add(linha(Array.from({ length: 161 }, (_, i) => new THREE.Vector3(xs(i / 160), noEixo(xs(i / 160)), 0.06)), 0xe6efe9));
  marcar("geologia");
  // Laterais e fundo do bloco.
  for (const x of [X0, X1]) {
    cena.add(new THREE.Mesh(faixa(60, (s, y) => [x, y, Z0 * (1 - s)], (s) => terreno(x, Z0 * (1 - s)), () => BASE), liso(0x3a3d41)));
  }
  cena.add(new THREE.Mesh(faixa(100, (s, y) => [xs(s), y, Z0], (s) => terreno(xs(s), Z0), () => BASE), liso(0x33363a)));

  marcar("base");
  // Massa que escorrega, vista no corte, e superfície de ruptura.
  const noEscorregamento = (s, y) => [XA + (XB - XA) * s, y, 0.1];
  const xe = (s) => XA + (XB - XA) * s;
  const mMassa = liso(0xc2a070, { transparent: true, opacity: 0.55 });
  const massa = new THREE.Mesh(faixa(80, noEscorregamento, (s) => noEixo(xe(s)), (s) => ruptura(xe(s))), mMassa);
  cena.add(massa);
  cena.add(linha(Array.from({ length: 81 }, (_, i) => new THREE.Vector3(xe(i / 80), ruptura(xe(i / 80)), 0.22)), 0xff5a4a, true));

  marcar("geologia");
  // Água no solo: preenchimento translúcido e linha do nível.
  const mAgua = liso(0x2f8fe0, { transparent: true, opacity: 0.24, depthWrite: false });
  const agua = new THREE.Mesh(new THREE.BufferGeometry(), mAgua);
  cena.add(agua);
  let linhaAgua = null;

  marcar("agua");
  // Furo, nós e caixa de comunicação.
  const topoFuro = noEixo(X_FURO);
  const escala = (topoFuro - ruptura(X_FURO)) / zonaRuptura;
  const fimFuro = topoFuro - nos[nos.length - 1] * escala - 0.6;
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, topoFuro - fimFuro, 10), liso(0xf2f6f7));
  tubo.position.set(X_FURO, (topoFuro + fimFuro) / 2, 0.45);
  cena.add(tubo);
  const gNo = new THREE.SphereGeometry(0.8, 18, 12);
  const bolas = nos.map(() => { const m = new THREE.Mesh(gNo, new THREE.MeshBasicMaterial()); cena.add(m); return m; });
  const caixa = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.6), liso(0x14b88a)); corpo.position.y = 0.65;
  const mastro = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6), liso(0xdfe7ea)); mastro.position.y = 2.6;
  caixa.add(corpo, mastro);
  cena.add(caixa);

  // Furos extras: cabeça na superfície e um marcador com a cor do deslocamento.
  const extras = FUROS_EXTRAS.map(([nome, x, z]) => {
    const g = new THREE.Group();
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), liso(0x14b88a)); c2.position.y = 0.55;
    const m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 6), liso(0xdfe7ea)); m2.position.y = 2.6;
    const farol = new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 12), new THREE.MeshBasicMaterial()); farol.position.y = 5.2;
    g.add(c2, m2, farol);
    cena.add(g);
    return { nome, x, z, y: terreno(x, z), w: peso(x, z), g, farol };
  });
  const furos = [{ nome: "F1", w: 1 }, ...extras];
  let escolhido = 0;

  // Gateway no alto da encosta e caminho dos dados: furos, gateway, nuvem (ilustração).
  const GW = new THREE.Vector3(-16, terreno(-16, -62), -62);
  const gateway = new THREE.Group();
  const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 10, 8), liso(0xdfe7ea)); poste.position.y = 5;
  const quadroGw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 1.4), liso(0x14b88a)); quadroGw.position.y = 4.2;
  const painelSolar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 2.4), liso(0x1d3b66)); painelSolar.position.set(0, 8.2, 0.6); painelSolar.rotation.x = 0.5;
  const antena = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), liso(0xffffff)); antena.position.y = 11.4;
  gateway.add(poste, quadroGw, painelSolar, antena);
  gateway.position.copy(GW);
  cena.add(gateway);
  const topoGw = GW.clone().add(new THREE.Vector3(0, 12.6, 0));
  const NUVEM = GW.clone().add(new THREE.Vector3(36, 10, 0));
  const enlaces = [new THREE.Vector3(X_FURO, topoFuro + 1, 0.2), ...extras.map((f) => new THREE.Vector3(f.x, f.y + 3, f.z))].map((de) => {
    const meio = de.clone().lerp(topoGw, 0.5); meio.y += 9;
    return new THREE.QuadraticBezierCurve3(de, meio, topoGw);
  });
  enlaces.push(new THREE.LineCurve3(topoGw, NUVEM));
  const mEnlace = new THREE.LineBasicMaterial({ color: 0x6fe8c8, transparent: true, opacity: 0.28 });
  const gPulso = new THREE.SphereGeometry(0.5, 10, 8);
  const pulsos = [];
  enlaces.forEach((curva, i) => {
    cena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curva.getPoints(32)), mEnlace));
    const ultimo = i === enlaces.length - 1;
    for (let k = 0; k < (ultimo ? 4 : 2); k++) {
      const m = new THREE.Mesh(gPulso, new THREE.MeshBasicMaterial({ color: ultimo ? 0xffffff : 0x8ff5da }));
      m.userData = { curva, fase: (k / (ultimo ? 4 : 2) + i * 0.17) % 1, vel: ultimo ? 0.012 : 0.008 };
      cena.add(m); pulsos.push(m);
    }
  });
  let transmitindo = true;

  // Pluviômetro perto do gateway e semáforos na rodovia.
  const PLUV = new THREE.Vector3(-2, terreno(-2, -64), -64);
  const pluv = new THREE.Group();
  const pe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), liso(0xcfd8dc)); pe.position.y = 1.6;
  const copo = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.7, 2.0, 14), liso(0xf2f6f7)); copo.position.y = 4.1;
  pluv.add(pe, copo); pluv.position.copy(PLUV); cena.add(pluv);
  marcar("instrumentacao");
  const luzes = [[33, -8], [43, Z0 + 8]].map(([x, z]) => {
    const g = new THREE.Group();
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5, 6), liso(0x9aa5ab)); haste.position.y = 2.5;
    const caixaLuz = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.9), liso(0x15191c)); caixaLuz.position.y = 5.6;
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), new THREE.MeshBasicMaterial({ color: 0x35d06a })); luz.position.y = 5.6;
    g.add(haste, caixaLuz, luz); g.position.set(x, yEstrada, z); cena.add(g);
    return luz;
  });

  marcar("rodovia");
  // Vegetação, pedras e obras de apoio (ilustração).
  const ocupado = (x, z) => naEstrada(x) > 0.01 || (x > 27 && x < 49) || peso(x, z) > 0.04
    || Math.hypot(x - GW.x, z - GW.z) < 6 || Math.hypot(x - PLUV.x, z - PLUV.z) < 5
    || extras.some((f) => Math.hypot(x - f.x, z - f.z) < 5);
  const semente = (i, k) => acaso(i * 3.17 + k * 19.3, i * 1.37 + k * 7.7);
  const locais = [];
  for (let i = 0; i < 420 && locais.length < 170; i++) {
    const x = X0 + 3 + semente(i, 1) * (X1 - X0 - 6), z = Z0 + 3 + semente(i, 2) * (-Z0 - 8);
    if (ocupado(x, z) || relevo(x * 1.7 + 30, z * 1.7) < -0.12) continue;
    locais.push([x, z, semente(i, 3), semente(i, 4)]);
  }
  const mudo = new THREE.Object3D(), tinta = new THREE.Color();
  const nArv = Math.round(locais.length * 0.62);
  const copas = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshBasicMaterial(), nArv);
  const copas2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshBasicMaterial(), nArv);
  const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1, 5), new THREE.MeshBasicMaterial({ color: 0x4a3524 }), nArv);
  const arbustos = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), locais.length - nArv);
  locais.forEach(([x, z, a, b], i) => {
    const y = terreno(x, z);
    if (i < nArv) {
      const h = 4.2 + 3.4 * a, r = 1.5 + 0.9 * b;
      mudo.position.set(x, y + 1.1, z); mudo.scale.set(1, 2.4, 1); mudo.rotation.set(0, 0, 0); mudo.updateMatrix(); troncos.setMatrixAt(i, mudo.matrix);
      mudo.position.set(x, y + 1.8 + h / 2, z); mudo.scale.set(r, h, r); mudo.rotation.y = a * 6; mudo.updateMatrix(); copas.setMatrixAt(i, mudo.matrix);
      copas.setColorAt(i, tinta.setRGB(0.10 + 0.07 * b, 0.26 + 0.12 * a, 0.10 + 0.04 * b));
      mudo.position.set(x, y + 1.8 + h * 0.78, z); mudo.scale.set(r * 0.68, h * 0.62, r * 0.68); mudo.updateMatrix(); copas2.setMatrixAt(i, mudo.matrix);
      copas2.setColorAt(i, tinta.setRGB(0.15 + 0.08 * b, 0.34 + 0.13 * a, 0.13 + 0.05 * b));
    } else {
      const r = 0.7 + 0.8 * a;
      mudo.position.set(x, y + r * 0.5, z); mudo.scale.set(r * 1.3, r * 0.8, r * 1.2); mudo.rotation.y = b * 6; mudo.updateMatrix(); arbustos.setMatrixAt(i - nArv, mudo.matrix);
      arbustos.setColorAt(i - nArv, tinta.setRGB(0.16 + 0.08 * b, 0.30 + 0.10 * a, 0.12));
    }
  });
  cena.add(copas, copas2, troncos, arbustos);
  const PEDRAS = [[22, -30], [25, -44], [20, -52], [-36, -12], [-40, -34], [8, -40], [12, -58], [52, -20], [54, -46], [-52, -56], [26, -8], [50, -62]];
  const pedras = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), PEDRAS.length);
  PEDRAS.forEach(([x, z], i) => {
    const a = semente(i, 5), r = 0.9 + 1.5 * a;
    mudo.position.set(x, terreno(x, z) + r * 0.25, z); mudo.scale.set(r * 1.3, r * 0.8, r); mudo.rotation.set(a * 3, a * 5, 0); mudo.updateMatrix(); pedras.setMatrixAt(i, mudo.matrix);
    pedras.setColorAt(i, tinta.setRGB(0.40 + 0.12 * a, 0.40 + 0.10 * a, 0.38 + 0.10 * a));
  });
  mudo.rotation.set(0, 0, 0);
  cena.add(pedras);

  marcar("vegetacao");
  // Pé do corte: muro de contenção, canaleta, defensas e placa de aviso.
  const caixaEm = (lx, ly, lz, cor, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), liso(cor)); m.position.set(x, y, z); cena.add(m); return m; };
  caixaEm(0.5, 1.7, -Z0 - 1, 0xb5b3a8, 31.6, yEstrada + 0.85, Z0 / 2);
  caixaEm(0.9, 0.06, -Z0 - 1, 0x7f8a8f, 32.6, yEstrada + 0.04, Z0 / 2);
  marcar("drenagem");
  for (const x of [33.25, 42.75]) {
    caixaEm(0.12, 0.34, -Z0 - 2, 0xc9d0d4, x, yEstrada + 0.72, Z0 / 2);
    for (let z = Z0 + 3; z < -1; z += 4) caixaEm(0.14, 0.75, 0.14, 0x8f989d, x, yEstrada + 0.38, z);
  }
  caixaEm(0.12, 3.2, 0.12, 0x9aa5ab, 43.6, yEstrada + 1.6, -14);
  const placa = caixaEm(0.1, 1.5, 1.5, 0xf2c230, 43.6, yEstrada + 3.4, -14); placa.rotation.x = Math.PI / 4;

  marcar("rodovia");
  // Poças na pista quando chove.
  const pocas = [[36, -12, 1.6], [40.4, -27, 2.1], [35.6, -41, 1.3], [39.6, -55, 1.9], [37.6, -63, 1.2]].map(([x, z, r]) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), liso(0x6fb4ea, { transparent: true, opacity: 0.38, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.scale.set(1, 1.7, 1); m.position.set(x, yEstrada + 0.07, z); m.visible = false; cena.add(m); return m;
  });

  marcar("agua");
  // Viatura de inspeção, que aparece a partir do nível Alerta.
  const viatura = new THREE.Group();
  const vCorpo = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 4.4), liso(0xf4f6f7)); vCorpo.position.y = 0.9;
  const vFaixa = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.3, 4.44), liso(0xe08a1a)); vFaixa.position.y = 0.8;
  const vTeto = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 2.4), liso(0x20272c)); vTeto.position.set(0, 1.75, -0.2);
  const giroflex = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 0.4), new THREE.MeshBasicMaterial({ color: 0xffb020 })); giroflex.position.set(0, 2.25, -0.2);
  viatura.add(vCorpo, vFaixa, vTeto, giroflex);
  viatura.position.set(44.2, yEstrada + 0.05, -24); viatura.visible = false;
  cena.add(viatura);

  marcar("rodovia");
  // Trincas na crista do escorregamento, que abrem com o movimento.
  const mTrinca = new THREE.LineBasicMaterial({ color: 0x120c08, transparent: true, opacity: 0 });
  const trincas = new THREE.Group();
  const meioX = (XA + XB) / 2, semiX = (XB - XA) / 2;
  for (const [raio, a0, a1, fase] of [[0.80, 184, 246, 0], [0.815, 184, 246, 0], [0.70, 190, 232, 2], [0.715, 190, 232, 2], [0.88, 200, 228, 5]]) {
    const pts = [];
    for (let a = a0; a <= a1; a += 2) {
      const r = raio + 0.03 * Math.sin(a * 0.45 + fase), rad = (a * Math.PI) / 180;
      const x = meioX + semiX * r * Math.cos(rad), z = RAIO_Z * r * Math.sin(rad);
      pts.push(new THREE.Vector3(x, terreno(x, z) + 0.28, z));
    }
    trincas.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mTrinca));
  }
  cena.add(trincas);

  marcar("geologia");
  // Prismas de topografia sobre a massa e piezômetro no corte.
  const prismas = [[-10, -6], [-2, -16], [8, -6], [10, -20], [18, -8], [0, -24]].map(([x, z]) => {
    const g = new THREE.Group();
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5), liso(0xe6eaec)); haste.position.y = 0.8;
    const alvo = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), liso(0xff7a1a)); alvo.position.y = 1.9;
    g.add(haste, alvo); g.userData = { x, y: terreno(x, z), z, w: peso(x, z) }; cena.add(g); return g;
  });
  const X_PIEZ = 22;
  const piez = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 9, 8), liso(0x3aa0ff));
  piez.position.set(X_PIEZ, noEixo(X_PIEZ) - 3.6, 0.5); cena.add(piez);
  const tampaPiez = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 1.0), liso(0x1f6fd0)); tampaPiez.position.set(X_PIEZ, noEixo(X_PIEZ) + 1.1, 0.5); cena.add(tampaPiez);

  // Gateway: luz de atividade e câmera.
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3dff8f })); led.position.y = 13.1; gateway.add(led);
  const camCorpo = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 1.5), liso(0xf2f6f7)); camCorpo.position.set(0.9, 9.4, 0.7); camCorpo.rotation.y = -0.6; gateway.add(camCorpo);
  const camLente = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.3), liso(0x111417)); camLente.position.set(1.35, 9.4, 1.35); camLente.rotation.y = -0.6; gateway.add(camLente);
  let relogio = 0, raio = 0, chuvaForte = false;

  marcar("instrumentacao");
  // Vetores de movimento sobre a massa.
  const setas = [];
  for (const [fx, fz] of [[0.2, -4], [0.2, -15], [0.4, -3], [0.4, -12], [0.4, -20], [0.6, -4], [0.6, -13], [0.6, -21], [0.8, -5], [0.8, -13]]) {
    const x = XA + (XB - XA) * fx, z = fz;
    if (peso(x, z) < 0.3) continue;
    const d = terreno(x + 0.5, z) - terreno(x - 0.5, z);
    const dir = new THREE.Vector3(1, d, 0).normalize();
    const s = new THREE.ArrowHelper(dir, new THREE.Vector3(x, terreno(x, z) + 0.8, z), 1, 0xffffff, 1.6, 0.9);
    s.userData = { x, z, dir, w: peso(x, z) };
    s.visible = false;
    cena.add(s); setas.push(s);
  }

  marcar("geologia");
  // Grade de referência e chuva.
  const grade = new THREE.GridHelper(400, 40, 0x2c4a52, 0x1b2c33);
  grade.position.y = BASE - 0.1;
  cena.add(grade);
  const N_GOTAS = 900;
  const gotas = new Float32Array(N_GOTAS * 6);
  for (let i = 0; i < N_GOTAS; i++) {
    const x = X0 + Math.random() * (X1 - X0), y = 5 + Math.random() * 70, z = Z0 * Math.random();
    gotas.set([x, y, z, x + 0.5, y - 2.6, z], i * 6);
  }
  const gChuva = new THREE.BufferGeometry();
  gChuva.setAttribute("position", new THREE.BufferAttribute(gotas, 3));
  const chuva = new THREE.LineSegments(gChuva, new THREE.LineBasicMaterial({ color: 0xa9d4ff, transparent: true, opacity: 0.42 }));
  chuva.visible = false;
  cena.add(chuva);

  marcar("base");
  for (const o of cena.children) o.traverse((f) => f.layers.set(CAMADAS_CENA[o.userData.camada] ?? 0));
  for (const n of Object.values(CAMADAS_CENA)) camera.layers.enable(n);
  const CAMADA_DO_ROTULO = { "Superfície de ruptura": "geologia", Rodovia: "rodovia", Solo: "geologia", "Saprólito": "geologia", "Rocha alterada": "geologia", "Rocha sã": "geologia", "Nível d'água": "agua" };
  const ligadas = Object.fromEntries(Object.keys(CAMADAS_CENA).map((k) => [k, true]));
  function alternarCamada(nome, ligar) {
    if (!(nome in CAMADAS_CENA) || nome === "base") return;
    ligadas[nome] = ligar;
    if (ligar) camera.layers.enable(CAMADAS_CENA[nome]); else camera.layers.disable(CAMADAS_CENA[nome]);
  }

  // Rótulos em HTML presos a pontos da cena.
  const rotulos = [
    ["F1", new THREE.Vector3(X_FURO, topoFuro + 5, 0.4)],
    ["Superfície de ruptura", new THREE.Vector3(14, ruptura(14) - 1.2, 0.3)],
    ["Rodovia", new THREE.Vector3(44, yEstrada + 7, -30)],
    ["Solo", new THREE.Vector3(-50, noEixo(-50) - 2, 0.3)],
    ["Saprólito", new THREE.Vector3(-50, noEixo(-50) - 9, 0.3)],
    ["Rocha alterada", new THREE.Vector3(-50, noEixo(-50) - 19.5, 0.3)],
    ["Rocha sã", new THREE.Vector3(-50, noEixo(-50) - 32, 0.3)],
    ["Piezômetro", new THREE.Vector3(X_PIEZ + 5, noEixo(X_PIEZ) + 3.2, 0.5)],
    ["Pluviômetro", new THREE.Vector3(PLUV.x + 4, PLUV.y + 8.5, PLUV.z)],
    ["Gateway · painel solar", new THREE.Vector3(GW.x - 6, GW.y + 16.5, GW.z)],
    ["☁ Nuvem · processamento", NUVEM.clone().add(new THREE.Vector3(0, 2.5, 0))],
    ["Nível d'água", new THREE.Vector3(-36, 0, 0.3)],
  ].map(([texto, ponto]) => {
    const e = document.createElement("div");
    e.className = "rotulo3d"; e.textContent = texto;
    container.appendChild(e);
    return { e, ponto, texto, camada: CAMADA_DO_ROTULO[texto] ?? "instrumentacao" };
  });
  const rotuloAgua = rotulos[rotulos.length - 1];
  // Rótulos dos furos: mostram a leitura e podem ser clicados.
  const rotulosFuro = [rotulos[0], ...extras.map((f) => {
    const e = document.createElement("div");
    e.className = "rotulo3d";
    container.appendChild(e);
    const r = { e, ponto: new THREE.Vector3(f.x, f.y + 8, f.z), texto: f.nome, camada: "instrumentacao" };
    rotulos.push(r);
    return r;
  })];
  function escolher(i) {
    escolhido = i;
    rotulosFuro.forEach((r, k) => r.e.classList.toggle("ativo", k === i));
    aoEscolherFuro?.({ nome: furos[i].nome, fator: furos[i].w });
  }
  rotulosFuro.forEach((r, i) => {
    r.e.classList.add("furo");
    r.e.title = "Ver o perfil deste furo";
    r.e.addEventListener("click", () => escolher(i));
  });
  rotulosFuro[0].e.classList.add("ativo");
  const rotuloGw = rotulos.find((r) => r.texto.startsWith("Gateway"));
  rotuloGw.e.classList.add("furo");
  rotuloGw.e.title = "Ver a ficha do gateway";
  rotuloGw.e.addEventListener("click", () => {
    rotulosFuro.forEach((r) => r.e.classList.remove("ativo"));
    aoEscolherFuro?.({ nome: "Gateway", fator: furos[escolhido].w, gateway: true });
  });
  const quantitativos = {
    furos: furos.length, metrosDeFuro: furos.length * Math.ceil(nos[nos.length - 1]), nos: furos.length * nos.length,
    cabo_m: Math.round(enlaces.slice(0, furos.length).reduce((a, c) => a + c.getLength(), 0)),
    prismas: prismas.length, pluviometros: 1, piezometros: 1, gateways: 1, semaforos: luzes.length,
  };

  let sujo = false, ultimaAgua = 0.5, animacao = null;
  const v3 = new THREE.Vector3();

  // Na ruptura, a massa desce animada até o fim do curso, em vez de pular.
  const U_RUPTURA = 11;
  let ultimo = null, Uanim = 0;
  function atualizar(dados) {
    ultimo = dados;
    const validos = dados.perfil.filter((v) => !Number.isNaN(v));
    if (!dados.rompeu) Uanim = validos.length ? (Math.max(0, validos[0]) * EXAGERO) / 1000 : Uanim;
    desenhar(dados, Uanim);
  }
  function desenhar({ perfil: lido, aguaM, chuvaMmH, velocidade, corNivel, nivel, rompeu }, U) {
    const validos = lido.filter((v) => !Number.isNaN(v));
    const mm = validos.length ? Math.max(0, validos[0]) : 0;
    const quente = rompeu ? 1 : mm / ESCALA_MM;

    for (let k = 0; k < nV; k++) {
      const w = pesos[k];
      if (w === 0) { calor[k] = 0; continue; }
      pos[k * 3] = base[k * 3] + tangente[k * 2] * U * w;
      pos[k * 3 + 1] = base[k * 3 + 1] + tangente[k * 2 + 1] * U * w;
      calor[k] = quente * w;
    }
    gTerreno.attributes.position.needsUpdate = true;
    gTerreno.attributes.calor.needsUpdate = true;
    sujo = true;

    const tx = 0.82 * U, ty = -0.57 * U;
    massa.position.set(tx, ty, 0);
    mMassa.color.set(0xc2a070).lerp(new THREE.Color(corNivel), nivel !== null && nivel >= 2 ? 0.6 : 0);

    // Água
    if (!Number.isNaN(aguaM)) ultimaAgua = aguaM;
    const prof = Math.max(2.5, 11 - ultimaAgua * 2.4);
    const yAgua = (s) => { const x = xs(s); return Math.max(BASE, noEixo(x) - Math.max(0.6, prof * (0.3 + 0.7 * suave(34, -12, x)))); };
    agua.geometry.dispose();
    agua.geometry = faixa(160, (s, y) => [xs(s), y, 0.16], yAgua, () => BASE);
    if (linhaAgua) { cena.remove(linhaAgua); linhaAgua.geometry.dispose(); }
    linhaAgua = linha(Array.from({ length: 161 }, (_, i) => new THREE.Vector3(xs(i / 160), yAgua(i / 160), 0.2)), 0x66c2ff);
    linhaAgua.layers.set(CAMADAS_CENA.agua);
    cena.add(linhaAgua);
    rotuloAgua.ponto.set(-36, yAgua((-36 - X0) / (X1 - X0)) + 1.6, 0.3);

    // Sensores
    nos.forEach((z, i) => {
      const v = lido[i], fora = Number.isNaN(v);
      const acima = z < zonaRuptura;
      const d = rompeu && acima ? U : fora ? 0 : (Math.max(0, v) * EXAGERO) / 1000;
      bolas[i].position.set(X_FURO + 0.82 * d, topoFuro - z * escala - 0.57 * d, 0.6);
      if (fora) bolas[i].material.color.set(0x6b7280); else corDaRampa(Math.max(0, v) / ESCALA_MM, bolas[i].material.color);
      bolas[i].scale.setScalar(fora ? 0.6 : 1);
    });
    caixa.position.set(X_FURO + tx, topoFuro + ty, 0.2);
    rotulos[0].ponto.set(X_FURO + tx, topoFuro + ty + 5.2, 0.4);
    const semDado = validos.length === 0;
    transmitindo = !semDado;
    const leitura = (w) => (semDado ? "sem dado" : `${(mm * w).toFixed(1).replace(".", ",")} mm`);
    rotulosFuro[0].e.textContent = `F1 · ${leitura(1)}`;
    extras.forEach((f, i) => {
      f.g.position.set(f.x + 0.82 * U * f.w, f.y - 0.57 * U * f.w, f.z);
      if (semDado) f.farol.material.color.set(0x6b7280); else corDaRampa((mm * f.w) / ESCALA_MM, f.farol.material.color);
      rotulosFuro[i + 1].ponto.set(f.x + 0.82 * U * f.w, f.y - 0.57 * U * f.w + 8, f.z);
      rotulosFuro[i + 1].e.textContent = `${f.nome} · ${leitura(f.w)}`;
    });

    // Vetores: comprimento pela velocidade medida.
    const vel = Number.isNaN(velocidade) ? 0 : Math.max(0, velocidade);
    for (const s of setas) {
      const { x, z, dir, w } = s.userData;
      s.visible = !rompeu && vel * w > 0.25;
      if (!s.visible) continue;
      const comp = Math.min(12, 2 + 1.6 * vel * w);
      s.position.set(x + 0.82 * U * w, terreno(x, z) - 0.57 * U * w + 0.9, z);
      s.setDirection(dir);
      s.setLength(comp, Math.min(2.2, comp * 0.35), Math.min(1.2, comp * 0.2));
      s.setColor(corDaRampa(quente * w + 0.15));
    }

    for (const g of prismas) { const d = g.userData; g.position.set(d.x + 0.82 * U * d.w, d.y - 0.57 * U * d.w, d.z); }
    mTrinca.opacity = rompeu ? 0.95 : Math.min(0.95, Math.max(0, (mm - 1.5) / 8));
    trincas.position.set(0.82 * U * 0.3, -0.57 * U * 0.3, 0);
    viatura.visible = rompeu || (nivel !== null && nivel >= 3);
    for (const p of pocas) p.visible = chuvaMmH > 0.8;
    chuvaForte = chuvaMmH > 2.5;
    interditada = rompeu || (nivel !== null && nivel >= 4);
    for (const b of barreiras) b.visible = interditada;
    for (const l of luzes) { l.material.color.set(interditada ? 0xff3b30 : 0x35d06a); l.scale.setScalar(interditada ? 1.35 : 1); }
    rotulos[2].e.textContent = interditada ? "Rodovia · interdição simulada" : viatura.visible ? "Rodovia · viatura de inspeção" : "Rodovia";

    chuva.visible = chuvaMmH > 0.05;
    gChuva.setDrawRange(0, 2 * Math.min(N_GOTAS, Math.round(chuvaMmH * 220)));
    mTerreno.uniforms.uChuva.value = Math.min(1, chuvaMmH / 3);
    mCeu.uniforms.uChuva.value = Math.min(1, chuvaMmH / 3);
  }

  function irPara(nome) {
    const v = VISTAS[nome];
    if (!v) return;
    controles.autoRotate = false;
    animacao = { de: camera.position.clone(), para: new THREE.Vector3(...v.pos), alvoDe: controles.target.clone(), alvoPara: new THREE.Vector3(...v.alvo), t: 0 };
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
    if (sujo) { gTerreno.computeVertexNormals(); sujo = false; }
    if (animacao) {
      animacao.t = Math.min(1, animacao.t + 0.025);
      const e = animacao.t * animacao.t * (3 - 2 * animacao.t);
      camera.position.lerpVectors(animacao.de, animacao.para, e);
      controles.target.lerpVectors(animacao.alvoDe, animacao.alvoPara, e);
      if (animacao.t >= 1) animacao = null;
    }
    if (chuva.visible) {
      for (let i = 0; i < N_GOTAS; i++) {
        let y = gotas[i * 6 + 1] - 1.9;
        if (y < 4) y = 60 + Math.random() * 20;
        gotas[i * 6 + 1] = y; gotas[i * 6 + 4] = y - 2.6;
      }
      gChuva.attributes.position.needsUpdate = true;
    }
    relogio += 1;
    if (ultimo && ultimo.rompeu && Uanim < U_RUPTURA - 0.01) { Uanim = Math.min(U_RUPTURA, Uanim + 0.11); desenhar(ultimo, Uanim); }
    mCeu.uniforms.uTempo.value = relogio;
    if (chuvaForte && raio < 0.05 && Math.random() < 0.006) raio = 1;
    raio *= 0.86;
    mCeu.uniforms.uRaio.value = raio;
    led.visible = transmitindo && relogio % 40 < 22;
    giroflex.material.color.set(relogio % 24 < 12 ? 0xffb020 : 0xff3b30);
    for (const m of pulsos) {
      m.visible = transmitindo;
      if (!transmitindo) continue;
      const d = m.userData;
      d.fase = (d.fase + d.vel) % 1;
      d.curva.getPoint(d.fase, m.position);
    }
    for (const v of veiculos) {
      const d = v.userData;
      d.z += d.sentido * d.vel;
      const fora = d.z > -6 || d.z < Z0 + 6;
      if (fora) {
        if (interditada) v.visible = false;
        else { v.visible = true; d.z = d.sentido > 0 ? Z0 + 6 : -6; }
      }
      v.position.z = d.z;
    }
    controles.update();
    renderer.render(cena, camera);
    const w = container.clientWidth, h = container.clientHeight;
    for (const r of rotulos) {
      v3.copy(r.ponto).project(camera);
      const visivel = ligadas[r.camada] && v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
      r.e.style.display = visivel ? "" : "none";
      if (visivel) r.e.style.transform = `translate(-50%, -50%) translate(${((v3.x + 1) / 2) * w}px, ${((1 - v3.y) / 2) * h}px)`;
    }
    requestAnimationFrame(quadro);
  })();

  // Passeio de câmera pelas três vistas.
  function tour() {
    ["corte", "planta", "perspectiva"].forEach((nome, i) => setTimeout(() => irPara(nome), i * 3400));
    setTimeout(() => { controles.autoRotate = true; }, 3 * 3400 + 1800);
  }

  return { atualizar, irPara, tour, alternarCamada, quantitativos };
}
