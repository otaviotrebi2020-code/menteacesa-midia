// Mente Acesa na Estrada — o Mente Acesa dirige e a live ajuda a desviar.
// Presentes: Rosa = vira pra direita · Rosa branca = vira pra esquerda · GG = acelera
//            outros presentes = escudo (+1 vida) · 100 curtidas = +1 vida.
// Eventos (do conector): live({type:"comment"|"gift"|"like"|"join"|"follow"|"share"|"status", user, text, coins, count, gift, img}).
// Feito pra rodar a noite toda sozinho: o Mente Acesa desvia sozinho às vezes, e quando acabam as vidas a viagem recomeça.
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  if (location.hash === "#live") document.documentElement.classList.add("live");

  // ---------------------------------------------------------------- regras
  const PISTAS = [-3, 0, 3];
  const VEL_BASE = 14, VEL_TURBO = 26, T_TURBO = 3.2; // unidades por segundo (1 unidade = 3 m)
  const M_POR_U = 3, PAIS = 520, CIDADE = 300, CICLO = PAIS + CIDADE; // trechos de estrada e cidade (em unidades)
  const LONGE = -175, PERTO = 9; // onde as coisas nascem e somem
  const AUTO = 0.62; // chance de o Mente Acesa desviar sozinho (sem ajuda da live)
  const CIDADES = ["São Paulo", "Campinas", "Ribeirão Preto", "Uberaba", "Uberlândia", "Goiânia", "Brasília", "Belo Horizonte", "Vitória", "Rio de Janeiro",
    "Juiz de Fora", "Curitiba", "Joinville", "Florianópolis", "Porto Alegre", "Londrina", "Cuiabá", "Campo Grande", "Salvador", "Aracaju", "Maceió", "Recife",
    "João Pessoa", "Natal", "Fortaleza", "Teresina", "São Luís", "Belém", "Manaus", "Palmas"];

  // ---------------------------------------------------------------- 3D
  const jan = $("jan"), canvas = $("c3d"), stage = $("stage");
  const CW = 498, CH = 372;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = false; // sem sombras: deixa leve pro PC rodar junto com o LIVE Studio
  let escala = 1;
  const fit = () => {
    escala = Math.min(innerWidth / 540, innerHeight / 960);
    stage.style.transform = `scale(${escala})`;
    renderer.setPixelRatio(Math.max(1, Math.min(2, (devicePixelRatio || 1) * escala)));
    renderer.setSize(CW, CH, false);
  };
  addEventListener("resize", fit); fit();

  const scene = new THREE.Scene();
  const CEU = new THREE.Color("#8fd3ff");
  scene.background = CEU.clone();
  scene.fog = new THREE.Fog(CEU.clone(), 70, 172);
  const cam = new THREE.PerspectiveCamera(56, CW / CH, 0.1, 400);
  cam.position.set(0, 4.1, 8.6);
  scene.add(new THREE.HemisphereLight("#ffffff", "#5a7a4a", 0.75));
  const sol = new THREE.DirectionalLight("#fff3d6", 0.75); sol.position.set(-6, 12, 8); scene.add(sol);

  const M = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra || {}));
  const BOX = new THREE.BoxGeometry(1, 1, 1), CIL = new THREE.CylinderGeometry(1, 1, 1, 14), ESF = new THREE.SphereGeometry(1, 18, 14), CONE = new THREE.ConeGeometry(1, 1, 10);
  const malha = (g, m, sx, sy, sz, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o; };
  const tex = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };

  // céu: sol e nuvens fixos lá no fundo
  const fundo = new THREE.Group(); scene.add(fundo);
  fundo.add(malha(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: "#fff6c2", fog: false }), 9, 9, 1, 48, 46, -300));
  const nuvemM = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false, transparent: true, opacity: 0.92 });
  const nuvens = [];
  for (let i = 0; i < 6; i++) {
    const n = new THREE.Group();
    [[0, 0, 5], [4, -1, 3.6], [-4, -1, 3.8], [1.5, 2, 3.4]].forEach(([x, y, r]) => n.add(malha(ESF, nuvemM, r * 1.3, r, 1, x, y, 0)));
    n.position.set(rnd(-130, 130), rnd(28, 62), -290); n.userData.v = rnd(0.6, 1.6); fundo.add(n); nuvens.push(n);
  }
  // morros ao longe
  const morroM = new THREE.MeshBasicMaterial({ color: "#8fd39a", fog: false });
  for (let i = 0; i < 9; i++) fundo.add(malha(ESF, morroM, rnd(30, 60), rnd(12, 26), 20, -200 + i * 50 + rnd(-10, 10), -4, -240));

  // ---------------------------------------------------------------- curva e morro falsos (a pista "dobra" lá na frente)
  let curva = 0, curvaAlvo = 0, morro = 0, morroAlvo = 0;
  const dx = (z) => curva * z * z, dy = (z) => morro * z * z;
  const coloca = (o) => { const z = o.position.z; o.position.x = o.userData.bx + dx(z); o.position.y = (o.userData.by || 0) + dy(z); o.rotation.y = (o.userData.ry || 0) - Math.atan(2 * curva * z); };

  // ---------------------------------------------------------------- pista (pedaços que se repetem)
  const SEG = 6, NSEG = Math.ceil((PERTO - LONGE) / SEG) + 1;
  const asfaltoM = M("#4a4f5c"), faixaM = M("#ffffff"), bordaM = M("#ffd21f"), gramaM = M("#7ccf5e"), gramaM2 = M("#6cc152"), calcadaM = M("#bdbdc7"), chaoCidM = M("#9aa0ab");
  const segs = [];
  for (let i = 0; i < NSEG; i++) {
    const s = new THREE.Group();
    s.add(malha(BOX, gramaM, 140, 0.2, SEG + 0.05, 0, -0.16, 0)); // chão (troca de cor na cidade)
    s.add(malha(BOX, asfaltoM, 10, 0.2, SEG + 0.05, 0, -0.08, 0));
    s.add(malha(BOX, bordaM, 0.18, 0.21, SEG + 0.05, -4.85, -0.07, 0));
    s.add(malha(BOX, bordaM, 0.18, 0.21, SEG + 0.05, 4.85, -0.07, 0));
    s.add(malha(BOX, faixaM, 0.16, 0.22, SEG * 0.45, -1.5, -0.07, 0));
    s.add(malha(BOX, faixaM, 0.16, 0.22, SEG * 0.45, 1.5, -0.07, 0));
    const cal = new THREE.Group(); cal.add(malha(BOX, calcadaM, 3, 0.3, SEG + 0.05, -6.5, -0.05, 0)); cal.add(malha(BOX, calcadaM, 3, 0.3, SEG + 0.05, 6.5, -0.05, 0)); s.add(cal);
    s.userData = { bx: 0, cal, chao: s.children[0], par: i % 2 };
    s.position.z = PERTO - i * SEG; scene.add(s); segs.push(s);
  }

  // ---------------------------------------------------------------- texturas
  const janelasT = tex(64, 128, (g, w, h) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 6; y += 14) for (let x = 6; x < w - 6; x += 14) { g.fillStyle = Math.random() < 0.3 ? "#ffe9a8" : "#a9c9e8"; g.fillRect(x, y, 8, 9); }
  });
  const vacaT = tex(64, 32, (g, w, h) => { g.fillStyle = "#fafafa"; g.fillRect(0, 0, w, h); g.fillStyle = "#222"; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(4, 9), rnd(3, 6), rnd(0, 3), 0, 7); g.fill(); } });
  const listraT = tex(64, 16, (g, w, h) => { for (let x = -16; x < w + 16; x += 16) { g.fillStyle = "#ff4d2e"; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 8, h); g.lineTo(x + 16, 0); g.lineTo(x + 8, 0); g.fill(); } g.globalCompositeOperation = "destination-over"; g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); });
  const placaT = (txt, sub) => tex(512, 160, (g, w, h) => {
    g.fillStyle = "#1f7a3a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "800 30px 'Baloo 2', sans-serif"; g.fillText(sub, w / 2, 56);
    let fs = 62; g.font = `800 ${fs}px 'Baloo 2', sans-serif`; while (g.measureText(txt).width > w - 60 && fs > 30) { fs -= 4; g.font = `800 ${fs}px 'Baloo 2', sans-serif`; }
    g.fillText(txt, w / 2, 124);
  });

  // ---------------------------------------------------------------- cenário (árvores, prédios, postes…)
  const COR_PREDIO = ["#ff8a65", "#4fc3f7", "#ffd54f", "#81c784", "#ba68c8", "#f06292", "#90a4ae", "#ffb74d"];
  const predioMs = COR_PREDIO.map((c) => M(c, { map: janelasT }));
  const troncoM = M("#8d5a3b"), folhaM = [M("#3aa856"), M("#2e9448"), M("#58c26b")], posteM = M("#5c6370"), luzM = new THREE.MeshBasicMaterial({ color: "#fff3b0" }), cercaM = M("#c89b6d"), arbustoM = M("#47b35a"), telhaM = M("#c0504d"), casaM = [M("#fff1d6"), M("#ffe0b2"), M("#d7f0ff")];
  const fazArvore = () => { const g = new THREE.Group(), r = rnd(1.4, 2.3), f = pick(folhaM); g.add(malha(CIL, troncoM, 0.25, 1.8, 0.25, 0, 0.9, 0)); if (Math.random() < 0.5) g.add(malha(CONE, f, r, r * 2.4, r, 0, 1.6 + r * 1.2, 0)); else g.add(malha(ESF, f, r, r * 1.1, r, 0, 2 + r * 0.8, 0)); return g; };
  const fazPredio = () => { const g = new THREE.Group(), w = rnd(4, 7), h = rnd(7, 22), d = rnd(4, 7); g.add(malha(BOX, pick(predioMs), w, h, d, 0, h / 2, 0)); g.add(malha(BOX, M("#3a3f4b"), w + 0.3, 0.4, d + 0.3, 0, h, 0)); return g; };
  const fazCasa = () => { const g = new THREE.Group(), w = rnd(3.5, 5); g.add(malha(BOX, pick(casaM), w, 2.6, 3.5, 0, 1.3, 0)); const t = malha(CONE, telhaM, w * 0.78, 1.6, 2.6, 0, 3.4, 0); t.rotation.y = Math.PI / 4; g.add(t); return g; };
  const fazPoste = (lado) => { const g = new THREE.Group(); g.add(malha(CIL, posteM, 0.09, 5, 0.09, 0, 2.5, 0)); g.add(malha(BOX, posteM, 1.4, 0.12, 0.12, -lado * 0.7, 5, 0)); g.add(malha(BOX, luzM, 0.5, 0.12, 0.3, -lado * 1.3, 4.92, 0)); return g; };
  const fazCerca = () => { const g = new THREE.Group(); g.add(malha(BOX, cercaM, 0.15, 1, 0.15, 0, 0.5, -2)); g.add(malha(BOX, cercaM, 0.15, 1, 0.15, 0, 0.5, 2)); g.add(malha(BOX, cercaM, 0.1, 0.12, 4.2, 0, 0.75, 0)); g.add(malha(BOX, cercaM, 0.1, 0.12, 4.2, 0, 0.4, 0)); return g; };
  const fazArbusto = () => malha(ESF, arbustoM, rnd(0.7, 1.2), rnd(0.5, 0.8), rnd(0.7, 1.2), 0, 0.3, 0);

  const cenario = [];
  const poe = (o, x, z, ry = 0) => { o.userData.bx = x; o.userData.ry = ry; o.position.z = z; coloca(o); scene.add(o); cenario.push(o); return o; };
  const zona = (u) => { const r = ((u % CICLO) + CICLO) % CICLO; return r >= PAIS ? "cidade" : "estrada"; }; // u = distância na estrada
  const cidadeNo = (u) => Math.floor(u / CICLO) + 1; // índice da cidade em que se entra em u

  // ---------------------------------------------------------------- carrinho do Mente Acesa
  const carro = new THREE.Group(); scene.add(carro);
  const lataria = M("#ffd21f"), escuroM = M("#262a36"), vidroM = M("#9fd8ff", { transparent: true, opacity: 0.75 }), pneuM = M("#1c1d22"), farolM = new THREE.MeshBasicMaterial({ color: "#ff3b3b" }), cromoM = M("#dfe3ea");
  const corpo = new THREE.Group(); carro.add(corpo);
  corpo.add(malha(BOX, lataria, 2.2, 0.7, 3.6, 0, 0.75, 0));
  corpo.add(malha(BOX, lataria, 2.0, 0.35, 1.3, 0, 1.25, 1.0));
  corpo.add(malha(BOX, vidroM, 1.9, 0.55, 0.08, 0, 1.45, -0.55));
  corpo.add(malha(BOX, escuroM, 2.24, 0.22, 0.25, 0, 0.45, 1.8));
  corpo.add(malha(BOX, farolM, 0.38, 0.16, 0.05, -0.75, 0.88, 1.81));
  corpo.add(malha(BOX, farolM, 0.38, 0.16, 0.05, 0.75, 0.88, 1.81));
  corpo.add(malha(BOX, cromoM, 0.9, 0.18, 0.05, 0, 0.66, 1.82));
  corpo.add(malha(BOX, escuroM, 1.7, 0.45, 1.0, 0, 1.05, 0.15)); // banco
  // motorista: a lâmpada do Mente Acesa
  const moto = new THREE.Group(); moto.position.set(0, 1.45, 0.1); corpo.add(moto);
  moto.add(malha(ESF, new THREE.MeshLambertMaterial({ color: "#ffe45c", emissive: "#6b5200" }), 0.62, 0.68, 0.62, 0, 0.62, 0));
  moto.add(malha(CIL, M("#8f98a8"), 0.32, 0.36, 0.32, 0, 0.0, 0));
  moto.add(malha(CIL, M("#6c7486"), 0.34, 0.08, 0.34, 0, 0.1, 0));
  moto.add(malha(CIL, M("#6c7486"), 0.34, 0.08, 0.34, 0, -0.06, 0));
  const volante = malha(new THREE.TorusGeometry(0.32, 0.05, 8, 20), escuroM, 1, 1, 1, 0, 0.1, -0.45); volante.rotation.x = -0.9; moto.add(volante);
  const rodas = [];
  [[-1.1, 1.2], [1.1, 1.2], [-1.1, -1.25], [1.1, -1.25]].forEach(([x, z]) => { const r = malha(CIL, pneuM, 0.45, 0.4, 0.45, x, 0.45, z); r.rotation.z = Math.PI / 2; carro.add(r); rodas.push(r); });
  // chama do turbo e escudo
  const chamaM = new THREE.MeshBasicMaterial({ color: "#ff9a1f", transparent: true, opacity: 0.9 });
  const chamas = [-0.55, 0.55].map((x) => { const c = malha(CONE, chamaM, 0.18, 0.8, 0.18, x, 0.6, 2.25); c.rotation.x = Math.PI / 2; c.visible = false; carro.add(c); return c; });
  const escudo = malha(ESF, new THREE.MeshBasicMaterial({ color: "#5fd4ff", transparent: true, opacity: 0.22, depthWrite: false }), 2.1, 1.6, 2.8, 0, 1.1, 0); escudo.visible = false; carro.add(escudo);
  // estrelinhas da batida
  const estrelaM = new THREE.MeshBasicMaterial({ color: "#ffe14d" });
  const estrelas = Array.from({ length: 5 }, () => { const e = malha(new THREE.OctahedronGeometry(0.22), estrelaM, 1, 1, 1); e.visible = false; scene.add(e); return e; });

  // ---------------------------------------------------------------- obstáculos
  const CORES_CARRO = ["#e53935", "#1e88e5", "#43a047", "#8e24aa", "#fb8c00", "#00897b", "#f5f5f5", "#3949ab"];
  const fazCarro = () => {
    const g = new THREE.Group(), m = M(pick(CORES_CARRO));
    g.add(malha(BOX, m, 2.1, 0.75, 3.8, 0, 0.75, 0)); g.add(malha(BOX, m, 1.8, 0.65, 2.0, 0, 1.45, 0.2)); g.add(malha(BOX, vidroM, 1.82, 0.5, 0.06, 0, 1.45, 1.21));
    g.add(malha(BOX, farolM, 0.4, 0.16, 0.05, -0.7, 0.85, 1.91)); g.add(malha(BOX, farolM, 0.4, 0.16, 0.05, 0.7, 0.85, 1.91));
    [[-1, 1.2], [1, 1.2], [-1, -1.2], [1, -1.2]].forEach(([x, z]) => { const r = malha(CIL, pneuM, 0.42, 0.35, 0.42, x, 0.42, z); r.rotation.z = Math.PI / 2; g.add(r); });
    g.userData.anda = rnd(4, 7); g.userData.tipo = "carro"; return g;
  };
  const fazCaminhao = () => {
    const g = new THREE.Group(), m = M(pick(["#eceff1", "#ffcc80", "#b3e5fc"]));
    g.add(malha(BOX, m, 2.4, 2.6, 5.2, 0, 1.75, -0.6)); g.add(malha(BOX, M("#d32f2f"), 2.3, 1.6, 1.6, 0, 1.2, -4.0));
    g.add(malha(BOX, farolM, 0.4, 0.2, 0.05, -0.85, 0.8, 2.01)); g.add(malha(BOX, farolM, 0.4, 0.2, 0.05, 0.85, 0.8, 2.01));
    [[-1.1, 1.2], [1.1, 1.2], [-1.1, -2], [1.1, -2], [-1.1, -4], [1.1, -4]].forEach(([x, z]) => { const r = malha(CIL, pneuM, 0.48, 0.4, 0.48, x, 0.48, z); r.rotation.z = Math.PI / 2; g.add(r); });
    g.userData.anda = rnd(3, 5); g.userData.tipo = "caminhao"; return g;
  };
  const coneM = M("#ff6d00"), brancoM = M("#ffffff");
  const fazCones = () => { const g = new THREE.Group(); [-0.9, 0, 0.9].forEach((x, i) => { g.add(malha(CONE, coneM, 0.38, 1.1, 0.38, x, 0.55, i % 2 ? 0.6 : 0)); g.add(malha(CIL, brancoM, 0.25, 0.14, 0.25, x, 0.62, i % 2 ? 0.6 : 0)); }); g.userData.anda = 0; g.userData.tipo = "cones"; return g; };
  const fazBarreira = () => { const g = new THREE.Group(); g.add(malha(BOX, M("#ffffff", { map: listraT }), 2.6, 0.55, 0.25, 0, 1.0, 0)); g.add(malha(BOX, posteM, 0.12, 1.1, 0.12, -1.1, 0.55, 0)); g.add(malha(BOX, posteM, 0.12, 1.1, 0.12, 1.1, 0.55, 0)); g.add(malha(ESF, M("#ffb300", { emissive: "#7a4a00" }), 0.14, 0.14, 0.14, 0, 1.4, 0)); g.userData.anda = 0; g.userData.tipo = "barreira"; return g; };
  const vacaM = M("#ffffff", { map: vacaT }), rosaM = M("#f4a6b5");
  const fazVaca = () => {
    const g = new THREE.Group(), c = new THREE.Group(); g.add(c); c.rotation.y = Math.PI / 2;
    c.add(malha(BOX, vacaM, 1.0, 0.9, 1.8, 0, 1.25, 0)); c.add(malha(BOX, vacaM, 0.6, 0.6, 0.6, 0, 1.6, 1.1)); c.add(malha(BOX, rosaM, 0.5, 0.3, 0.2, 0, 1.45, 1.42));
    [[-0.35, 0.65], [0.35, 0.65], [-0.35, -0.65], [0.35, -0.65]].forEach(([x, z]) => c.add(malha(BOX, vacaM, 0.2, 0.8, 0.2, x, 0.4, z)));
    g.userData.anda = 0; g.userData.tipo = "vaca"; return g;
  };
  const obst = [];
  // aviso ⚠ em cima do obstáculo que está na pista do carrinho
  const avisoT = tex(64, 64, (g) => { g.fillStyle = "#ffcc00"; g.beginPath(); g.moveTo(32, 4); g.lineTo(62, 58); g.lineTo(2, 58); g.closePath(); g.fill(); g.fillStyle = "#222"; g.font = "800 40px sans-serif"; g.textAlign = "center"; g.fillText("!", 32, 54); });
  const avisoS = new THREE.Sprite(new THREE.SpriteMaterial({ map: avisoT, depthTest: false })); avisoS.scale.set(1.6, 1.6, 1); avisoS.visible = false; scene.add(avisoS);

  // ---------------------------------------------------------------- estado
  let dist = 0, vel = 0, turbo = 0, invul = 0, escudoT = 0, vidas = 3, recorde = 0, batendo = 0, tObst = 3, tCen = 0, cidadeAtual = 0, fimT = 0, viajando = false;
  let pista = 1, carX = 0, viraT = 0, ultAjuda = "", ultAjudaT = 0;
  try { recorde = +localStorage.getItem("menteacesa_estrada_recorde") || 0; } catch (_) {}
  const ajudas = new Map(), curt = new Map();
  let curtVida = 0;

  // ---------------------------------------------------------------- interface
  const N = window.Narrador;
  const voz = (k, p = 2) => N && N.diz(k, p);
  const vez = {};
  const pode = (k, s) => { const t = performance.now(); if (t - (vez[k] || -1e9) < s * 1000) return false; vez[k] = t; return true; };
  let falaT = 0;
  const fala = (txt, ms = 2600) => { const b = $("bal"); b.textContent = txt; b.classList.add("on"); clearTimeout(falaT); falaT = setTimeout(() => b.classList.remove("on"), ms); };
  const fila = []; let tAtivo = false;
  const toast = (html, img = "") => { fila.push([html, img]); if (fila.length > 4) fila.splice(0, fila.length - 4); if (!tAtivo) proxToast(); };
  const proxToast = () => {
    const it = fila.shift(); if (!it) { tAtivo = false; return; } tAtivo = true;
    const t = $("toast"); $("toastT").innerHTML = it[0]; $("toastI").src = it[1] || ""; t.classList.add("on");
    setTimeout(() => { t.classList.remove("on"); setTimeout(proxToast, 350); }, 2300);
  };
  const banner = (small, strong, sub = "") => { $("banner").innerHTML = `<div><small>${small}</small><strong>${strong}</strong>${sub ? `<small>${sub}</small>` : ""}</div>`; $("banner").classList.add("on"); };
  const km = (u) => (u * M_POR_U / 1000).toFixed(1).replace(".", ",");
  const top3 = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const k = (p) => (p >= 1000 ? (p / 1000).toFixed(1).replace(".0", "") + "k" : p);
  const desenhaRanking = () => {
    const a = top3(ajudas), c = top3(curt);
    $("rkA").innerHTML = "<i>🏆</i>" + (a.length ? a.map(([u, p]) => `<span>${esc(u)} <b>${k(p)}</b></span>`).join("") : `<span class="vz">Mande presentes pra ajudar a dirigir!</span>`);
    $("rkC").innerHTML = "<i>❤️</i>" + (c.length ? c.map(([u, p]) => `<span>${esc(u)} <b>${k(p)}</b></span>`).join("") : `<span class="vz">Curta a live e entre aqui!</span>`);
  };
  let rkT = 0;
  const rankingDepois = () => { if (!rkT) rkT = setTimeout(() => { rkT = 0; desenhaRanking(); }, 600); };
  const desenhaVidas = () => { $("cor").textContent = "❤️".repeat(vidas) + "🖤".repeat(Math.max(0, 3 - vidas)); $("cb").style.width = `${Math.min(100, curtVida)}%`; };

  // ---------------------------------------------------------------- ações
  const vira = (lado, quem) => {
    if (batendo > 0.6 || !viajando) return false;
    const nova = Math.max(0, Math.min(2, pista + lado));
    if (nova === pista) { fala(lado > 0 ? "Já tô na direita! 😅" : "Já tô na esquerda! 😅", 1600); return false; }
    pista = nova; viraT = 0.35 * lado; Som.vira();
    if (quem) { ultAjuda = quem; ultAjudaT = performance.now(); }
    return true;
  };
  const acelera = (seg = T_TURBO) => { if (!viajando) return; turbo = Math.min(12, turbo + seg); Som.turbo(); };
  const liga = (seg) => { escudoT = Math.max(escudoT, seg); $("esc").classList.add("on"); };
  const ganhaVida = () => { if (vidas < 3) { vidas++; desenhaVidas(); return true; } return false; };

  const novaViagem = () => {
    obst.forEach((o) => scene.remove(o)); obst.length = 0;
    portais.clear(); dist = 0; vel = 0; turbo = 0; invul = 2; vidas = 3; batendo = 0; tObst = 4; pista = 1; cidadeAtual = 0; viajando = true;
    $("banner").classList.remove("on"); desenhaVidas(); atualizaPlaca();
    voz(pick(["partida1", "partida2"]), 3); fala("Bora! Me ajuda a dirigir! 🚗", 3000); Som.buzina();
  };
  const fimViagem = () => {
    viajando = false; fimT = 7;
    const novo = dist > recorde && dist > 50;
    if (novo) { recorde = dist; try { localStorage.setItem("menteacesa_estrada_recorde", String(Math.round(recorde))); } catch (_) {} }
    banner("Fim da viagem!", `${km(dist)} km`, novo ? "🏆 Novo recorde!" : `Recorde: ${km(recorde)} km`);
    Som.fim(novo); voz(novo ? "recorde" : "fim1", 3);
  };
  const bate = (o) => {
    if (escudoT > 0) { // escudo: o obstáculo voa longe e nada acontece
      o.userData.voa = 1; Som.batida(); fala("Escudo! 🛡️", 1500); return;
    }
    batendo = 1.3; invul = 2.6; vidas--; desenhaVidas(); o.userData.voa = 1; Som.batida();
    estrelas.forEach((e, i) => { e.visible = true; e.userData.a = (i / estrelas.length) * Math.PI * 2; });
    if (vidas <= 0) { fala("Ai ai… 😵", 2500); fimViagem(); }
    else { fala(pick(["Ai! Bati! 😵", "Ops! 💥", "Ai, ai! 😵‍💫"]), 2200); voz(pick(["bateu1", "bateu2"]), 3); }
  };

  // ---------------------------------------------------------------- nascimento de coisas
  const pistaLivre = (l, z0, z1) => !obst.some((o) => o.userData.l === l && o.position.z > z0 && o.position.z < z1);
  const nasceObst = () => {
    const u = dist - LONGE, z = zona(u);
    const tipos = z === "cidade" ? [fazCarro, fazCarro, fazBarreira, fazCaminhao] : [fazCarro, fazCaminhao, fazCones, fazVaca, fazBarreira];
    const nivel = Math.min(1, dist / 1600);
    const quantos = Math.random() < 0.15 + nivel * 0.35 ? 2 : 1;
    const ls = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, quantos);
    // nunca fecha as 3 pistas e sempre deixa um caminho com folga
    ls.forEach((l) => {
      if (!pistaLivre(l, LONGE - 4, LONGE + 22)) return;
      const o = pick(tipos)(); o.userData.l = l; o.userData.bx = PISTAS[l]; o.userData.ry = 0; o.position.z = LONGE; o.userData.dec = null; coloca(o); scene.add(o); obst.push(o);
    });
    tObst = rnd(4.2, 6.2) - nivel * 1.8;
  };
  const nasceCenario = (z) => {
    const u = dist - z, zn = zona(u);
    if (zn === "cidade") {
      [-1, 1].forEach((lado) => { if (Math.random() < 0.85) poe(fazPredio(), lado * rnd(11, 16), z + rnd(-1, 1)); });
      if (Math.random() < 0.5) poe(fazPoste(-1), -8.2, z); if (Math.random() < 0.5) poe(fazPoste(1), 8.2, z);
    } else {
      [-1, 1].forEach((lado) => {
        const r = Math.random();
        if (r < 0.45) poe(fazArvore(), lado * rnd(8, 22), z + rnd(-2, 2));
        else if (r < 0.6) poe(fazCasa(), lado * rnd(12, 20), z, lado > 0 ? -0.4 : 0.4);
        else if (r < 0.75) poe(fazArbusto(), lado * rnd(6.5, 10), z);
        else if (r < 0.88) poe(fazCerca(), lado * 7, z);
        if (Math.random() < 0.35) poe(fazArvore(), lado * rnd(24, 40), z + rnd(-3, 3));
      });
    }
  };
  // placa de entrada da cidade (pórtico verde em cima da pista)
  const fazPortico = (nome) => {
    const g = new THREE.Group();
    g.add(malha(BOX, posteM, 0.3, 7, 0.3, -5.6, 3.5, 0)); g.add(malha(BOX, posteM, 0.3, 7, 0.3, 5.6, 3.5, 0)); g.add(malha(BOX, posteM, 11.6, 0.3, 0.3, 0, 6.6, 0));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.4), new THREE.MeshBasicMaterial({ map: placaT(nome, "BEM-VINDO A") })); p.position.set(0, 7.6, 0.2); g.add(p);
    return g;
  };
  const portais = new Set();
  const nascePortico = () => {
    const uLonge = dist - LONGE, idx = cidadeNo(uLonge - PAIS); // cidade cuja entrada já está no horizonte
    const uEntrada = idx * CICLO - CICLO + PAIS;
    if (idx >= 1 && !portais.has(idx) && uEntrada <= uLonge && uEntrada > dist) {
      portais.add(idx);
      const o = poe(fazPortico(CIDADES[idx % CIDADES.length]), 0, -(uEntrada - dist)); o.userData.portal = idx;
    }
  };
  const atualizaPlaca = () => {
    const idx = Math.floor((dist + CICLO - PAIS) / CICLO); // última cidade em que entramos
    const prox = idx + 1, uProx = prox * CICLO - CICLO + PAIS;
    $("saindo").textContent = zona(dist) === "cidade" ? `Passando por ${CIDADES[idx % CIDADES.length]}` : `Saindo de ${CIDADES[idx % CIDADES.length]}`;
    $("pc").textContent = CIDADES[prox % CIDADES.length]; $("pd").textContent = km(uProx - dist);
    if (idx !== cidadeAtual) { cidadeAtual = idx; if (idx > 0 && viajando) { Som.cidade(); voz(pick(["cidade1", "cidade2"]), 2); toast(`🏙️ Chegamos em <b>${esc(CIDADES[idx % CIDADES.length])}</b>!`); } }
  };
  // cenário inicial
  for (let z = PERTO; z > LONGE; z -= 6) nasceCenario(z);

  // ---------------------------------------------------------------- eventos da live
  const catDe = (c) => (c >= 1000 ? 3 : c >= 500 ? 2 : c >= 100 ? 1 : 0);
  const tipoPresente = (nome, coins) => {
    const n = norm(nome);
    if (/branc|white/.test(n)) return "E";
    if (/(^| )gg( |$)/.test(n)) return "A";
    if (/rosa|rose/.test(n)) return "D";
    if (!n && coins <= 1) return "D";
    return "X";
  };
  const live = (e) => {
    if (!e) return;
    if (e.type === "gifts") return;
    if (e.type === "status") { $("lv").classList.toggle("ok", !!e.ok); $("lv").querySelector("span").textContent = e.ok ? "lendo a live" : String(e.msg || "sem live"); if (e.ok) toast("Lendo a live! Bora dirigir 🚗"); return; }
    if (!e.user) return;
    const user = String(e.user).slice(0, 22);
    if (e.type === "comment") {
      const c = norm(e.text);
      if (/como (joga|jogar|funciona|faz)|regra|explica/.test(c)) { if (pode("regra", 30)) voz("comojoga", 2); }
      else if (/^(oi+|ola|eae|e ai|salve|boa noite|bom dia|boa tarde)\b/.test(c) && pode("oi", 20)) voz("entrou", 1);
    } else if (e.type === "like") {
      const n = e.count || 1;
      curt.set(user, (curt.get(user) || 0) + n); rankingDepois();
      curtVida += n;
      if (curtVida >= 100) { curtVida -= 100; if (ganhaVida()) { toast(`❤️ 100 curtidas: <b>+1 vida!</b>`); Som.moeda(); } }
      if (curtVida > 100) curtVida = 100;
      desenhaVidas();
      if (pode("curtVoz", 60) && Math.random() < 0.5) voz("curtidas", 1);
    } else if (e.type === "join") {
      if (pode("entra", 15)) voz("entrou", 1);
    } else if (e.type === "follow") {
      if (pode("segue", 8)) voz("segue", 3); toast(`<b>${esc(user)}</b> começou a seguir! 💛`);
    } else if (e.type === "share") {
      if (pode("share", 10)) voz("compart", 2);
    } else if (e.type === "gift") {
      const qtd = Math.max(1, Math.min(20, e.count || 1)), coins = Math.max(1, e.coins || 1), tp = tipoPresente(e.gift, coins);
      ajudas.set(user, (ajudas.get(user) || 0) + qtd * coins); rankingDepois();
      const img = e.img || (tp === "D" ? "presentes/rosa.png" : "");
      if (tp === "D" || tp === "E") {
        const lado = tp === "D" ? 1 : -1; let virou = false;
        for (let i = 0; i < qtd; i++) virou = vira(lado, user) || virou;
        if (virou) { fala(`${user}: ${lado > 0 ? "direita ➡️" : "⬅️ esquerda"}`, 1800); if (pode("viraVoz", 3)) voz(pick(lado > 0 ? ["direita1", "direita2"] : ["esquerda1", "esquerda2"]), 2); }
        toast(`<b>${esc(user)}</b> ${lado > 0 ? "virou pra direita ➡️" : "virou pra esquerda ⬅️"}`, img);
      } else if (tp === "A") {
        acelera(T_TURBO * qtd); fala(`${user}: acelera! 🚀`, 1800); if (pode("aceVoz", 4)) voz(pick(["acelera1", "acelera2"]), 2);
        toast(`<b>${esc(user)}</b> acelerou! 🚀`, img);
      } else {
        const cat = catDe(coins * qtd);
        liga(8 + cat * 6); ganhaVida(); acelera(2); Som.presente(cat); if (cat >= 2) Som.fogos();
        fala(`Valeu, ${user}! 🤩`, 2500); voz("escudo", 3);
        toast(`<b>${esc(user)}</b> mandou ${esc(e.gift || "um presente")} · escudo + vida!`, img);
      }
    }
  };
  window.live = live;

  // liga no conector; se ele cair ou reiniciar, tenta de novo sozinho a cada 3 s
  let jaAvisou = false;
  const conecta = () => {
    try {
      const ws = new WebSocket("ws://localhost:8787");
      ws.onopen = () => { document.documentElement.classList.add("live"); if (!jaAvisou) toast("Conectado no jogo!"); jaAvisou = true; };
      ws.onmessage = (m) => { try { live(JSON.parse(m.data)); } catch (_) {} };
      ws.onerror = () => {};
      ws.onclose = () => { $("lv").classList.remove("ok"); $("lv").querySelector("span").textContent = "conector fechado"; setTimeout(conecta, 3000); };
    } catch (_) {}
  };
  conecta();

  // ---------------------------------------------------------------- botões de teste
  const NOMES = ["ana", "rui", "bia", "léo", "duda", "caio", "mel", "téo", "lu", "gabi"];
  $("tg").onclick = () => $("test").classList.toggle("min");
  document.querySelectorAll("#test [data-g]").forEach((b) => (b.onclick = () => {
    const g = b.dataset.g;
    live({ type: "gift", user: pick(NOMES), gift: g === "d" ? "Rose" : g === "e" ? "White Rose" : g === "a" ? "GG" : "Galaxy", coins: g === "x" ? 1000 : 1, count: 1 });
  }));
  document.querySelectorAll("#test [data-l]").forEach((b) => (b.onclick = () => live({ type: "like", user: pick(NOMES), count: 25 })));
  document.querySelectorAll("#test [data-c]").forEach((b) => (b.onclick = () => live({ type: "comment", user: pick(NOMES), text: b.dataset.c })));
  document.querySelectorAll("#test [data-j]").forEach((b) => (b.onclick = () => live({ type: "join", user: pick(NOMES) })));
  addEventListener("keydown", (e) => { if (e.key === "ArrowRight") live({ type: "gift", user: "teclado", gift: "Rose", coins: 1 }); if (e.key === "ArrowLeft") live({ type: "gift", user: "teclado", gift: "White Rose", coins: 1 }); if (e.key === "ArrowUp") live({ type: "gift", user: "teclado", gift: "GG", coins: 1 }); });

  // ---------------------------------------------------------------- laço principal (30 quadros por segundo: leve)
  let last = performance.now(), ultimo = 0, tPlaca = 0, tCutuca = 20, tCurva = 0, tempo = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - ultimo < 32) return; ultimo = now;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; tempo += dt;

    // velocidade
    if (fimT > 0) { fimT -= dt; if (fimT <= 0) novaViagem(); }
    const alvo = !viajando ? 0 : batendo > 0 ? 2 : turbo > 0 ? VEL_TURBO : VEL_BASE + Math.min(6, dist / 400);
    vel += (alvo - vel) * Math.min(1, dt * (batendo > 0 ? 6 : 1.6));
    if (turbo > 0) turbo -= dt;
    if (invul > 0) invul -= dt;
    if (escudoT > 0) { escudoT -= dt; if (escudoT <= 0) $("esc").classList.remove("on"); }
    const passo = vel * dt; dist += passo;
    Som.motor && Som.motor(Math.min(1, vel / VEL_TURBO));

    // curvas e morrinhos mudando devagar
    tCurva -= dt; if (tCurva <= 0) { tCurva = rnd(5, 10); curvaAlvo = Math.random() < 0.25 ? 0 : rnd(-0.0022, 0.0022); morroAlvo = rnd(-0.0005, 0.0009); }
    curva += (curvaAlvo - curva) * dt * 0.35; morro += (morroAlvo - morro) * dt * 0.3;

    // pista
    segs.forEach((s) => {
      s.position.z += passo;
      if (s.position.z > PERTO + SEG / 2) s.position.z -= NSEG * SEG;
      const u = dist - s.position.z, cid = zona(u) === "cidade";
      s.userData.chao.material = cid ? chaoCidM : s.userData.par ? gramaM : gramaM2; s.userData.cal.visible = cid;
      coloca(s);
    });
    // cenário
    tCen -= passo; while (tCen <= 0) { tCen += 6; nasceCenario(LONGE); }
    for (let i = cenario.length - 1; i >= 0; i--) {
      const o = cenario[i]; o.position.z += passo; coloca(o);
      if (o.position.z > PERTO + 6) { scene.remove(o); cenario.splice(i, 1); }
    }
    nascePortico();
    nuvens.forEach((n) => { n.position.x += n.userData.v * dt; if (n.position.x > 150) n.position.x = -150; });
    fundo.position.x = -curva * 4000; fundo.position.y = -morro * 3000;

    // obstáculos
    if (viajando) { tObst -= dt; if (tObst <= 0) nasceObst(); }
    let perigo = null;
    for (let i = obst.length - 1; i >= 0; i--) {
      const o = obst[i], ud = o.userData;
      if (ud.voa) { ud.voa += dt; o.position.y += dt * 9; o.rotation.x += dt * 8; o.rotation.z += dt * 5; o.position.z += passo; if (ud.voa > 1.6) { scene.remove(o); obst.splice(i, 1); } continue; }
      o.position.z += passo - (ud.anda || 0) * dt * (vel > 1 ? 1 : 0);
      coloca(o);
      const naPista = ud.l === pista;
      // o Mente Acesa decide sozinho se desvia (às vezes não dá tempo — aí a live precisa ajudar!)
      if (naPista && viajando && o.position.z > -24 && o.position.z < -6 && ud.dec === null) {
        ud.dec = Math.random() < AUTO;
        if (ud.dec) {
          const opc = [pista - 1, pista + 1].filter((l) => l >= 0 && l <= 2 && pistaLivre(l, -30, 6));
          if (opc.length) { const l = pick(opc); setTimeout(() => { if (viajando && batendo <= 0) { vira(l - pista); fala(pick(["Opa! Desviei! 😎", "Essa eu vi! 😎", "Ufa! 😅"]), 1600); } }, rnd(200, 700)); }
        }
      }
      if (naPista && o.position.z > -80 && o.position.z < -2 && !ud.voa) { if (!perigo || o.position.z > perigo.position.z) perigo = o; }
      // ameaça marcada: se passou sem bater, comemora
      if (naPista && o.position.z > -40) ud.ameaca = true;
      if (Math.abs(o.position.z) < (ud.tipo === "caminhao" ? 3.4 : 2.2) && Math.abs(carX - PISTAS[ud.l]) < 1.9 && invul <= 0 && viajando) bate(o);
      if (o.position.z > 3 && ud.ameaca && !ud.contou && !ud.voa) {
        ud.contou = true;
        if (ud.l !== pista && batendo <= 0 && viajando) { Som.desvio(); if (ultAjuda && now - ultAjudaT < 9000) { fala(`Valeu, ${ultAjuda}! Salvou! 🙌`, 2200); voz(pick(["ufa1", "ufa2"]), 2); ultAjuda = ""; } }
      }
      if (o.position.z > PERTO + 4) { scene.remove(o); obst.splice(i, 1); }
    }
    // aviso de perigo
    $("aviso").classList.toggle("on", !!perigo && viajando && escudoT <= 0);
    if (perigo) { avisoS.visible = true; avisoS.position.set(perigo.position.x, perigo.position.y + (perigo.userData.tipo === "caminhao" ? 4.2 : 2.8) + Math.sin(tempo * 8) * 0.15, perigo.position.z); if (perigo.position.z > -60 && pode("perigoVoz", 10)) voz(pick(["perigo1", "perigo2"]), 2); }
    else avisoS.visible = false;

    // carrinho
    const xAlvo = PISTAS[pista];
    carX += (xAlvo - carX) * Math.min(1, dt * 7);
    viraT *= Math.pow(0.02, dt);
    carro.position.x = carX;
    corpo.rotation.y = -(xAlvo - carX) * 0.12; corpo.rotation.z = (xAlvo - carX) * 0.05;
    corpo.position.y = Math.sin(tempo * 18) * 0.02 * (vel / VEL_BASE);
    moto.rotation.z = Math.sin(tempo * 3) * 0.08 - (xAlvo - carX) * 0.1;
    rodas.forEach((r) => (r.rotation.x -= vel * dt * 2));
    chamas.forEach((c) => { c.visible = turbo > 0; c.scale.set(0.18, 0.55 + Math.random() * 0.45, 0.18); });
    escudo.visible = escudoT > 0; escudo.material.opacity = 0.16 + Math.sin(tempo * 6) * 0.06;
    if (batendo > 0) {
      batendo -= dt; carro.rotation.y = Math.sin(batendo * 14) * 0.35 * batendo; carro.position.y = Math.abs(Math.sin(batendo * 7)) * 0.5 * batendo;
      estrelas.forEach((e) => { e.userData.a += dt * 5; e.position.set(carX + Math.cos(e.userData.a) * 1.1, 3.2 + Math.sin(e.userData.a * 2) * 0.15, Math.sin(e.userData.a) * 1.1); e.rotation.y += dt * 6; });
      if (batendo <= 0) { carro.rotation.y = 0; carro.position.y = 0; estrelas.forEach((e) => (e.visible = false)); }
    }
    carro.visible = !(invul > 0 && batendo <= 0 && Math.floor(tempo * 10) % 2 === 0);

    // câmera segue o carrinho e inclina nas curvas
    cam.position.x += (carX * 0.55 - cam.position.x) * Math.min(1, dt * 3);
    cam.position.y = 4.1 + (turbo > 0 ? -0.15 : 0);
    cam.fov += ((turbo > 0 ? 64 : 56) - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix();
    cam.lookAt(carX * 0.4 + dx(-30) * 0.6, 1 + dy(-30) * 0.6, -30);
    cam.rotation.z += -curva * 40;

    // placa e textos
    tPlaca -= dt; if (tPlaca <= 0) { tPlaca = 0.25; atualizaPlaca(); $("km").innerHTML = `🚗 <b>${km(dist)}</b> km`; }
    // live parada? o Mente Acesa lembra como ajudar
    tCutuca -= dt; if (tCutuca <= 0) { tCutuca = rnd(35, 55); if (viajando && !(N && N.ocupado())) { const i = Math.floor(Math.random() * 3); voz(["cutuca1", "cutuca2", "cutuca3"][i], 1); fala(["Rosa = direita ➡️", "Rosa branca = esquerda ⬅️", "GG = acelera 🚀"][i], 3200); } }

    renderer.render(scene, cam);
  };

  desenhaRanking(); desenhaVidas(); novaViagem(); requestAnimationFrame(frame);
})();
