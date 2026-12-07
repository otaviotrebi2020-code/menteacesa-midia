// Quiz Mente Acesa para live: perguntas + cidade 3D que acende + moradores (quem manda presente)
// com cargos: 1º em presentes = Prefeito, 2º = Dono do Bairro, 3º = Dono do Banco.
// Eventos: live({type:"comment"|"gift"|"like", user, text, coins, count, gift}).
// No computador da live, o conector (conector.mjs) manda esses eventos por ws://localhost:8787.
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const T_Q = 30, T_R = 7; // a live do TikTok chega uns 5–10 s atrasada pra quem assiste
  const CARGOS = [
    { nome: "Prefeito", cor: "#ffd21f", txt: "#201700", hat: "coroa" },
    { nome: "Dono do Bairro", cor: "#c48bff", txt: "#1a0b33", hat: "cartola" },
    { nome: "Dono do Banco", cor: "#2fd27a", txt: "#052611", hat: "bone" },
  ];

  // ---------------------------------------------------------------- palco 9:16 escalado
  const stage = $("stage");
  let escala = 1;
  const fit = () => { escala = Math.min(innerWidth / 540, innerHeight / 960); stage.style.transform = `scale(${escala})`; if (window.renderer3d) { window.renderer3d.setPixelRatio(Math.max(1, Math.min(2, (devicePixelRatio || 1) * escala))); window.renderer3d.setSize(540, 960, false); } };
  addEventListener("resize", fit); fit();
  if (location.hash === "#live") document.documentElement.classList.add("live");

  // ---------------------------------------------------------------- cena 3D (janela da cidade)
  const canvas = $("city"), CW = 540, CH = 960;
  const CAM_R = 27, CAM_H = 25, CAM_Y = 5.5, CAM_DESCE = 170; // câmera: cidade aparece no meio de baixo da tela
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  // se a placa de vídeo "perder" a cidade (tela branca), recarrega a página sozinho; as perguntas continuam de onde pararam
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setTimeout(() => location.reload(), 1500); });
  window.renderer3d = renderer; fit(); // renderiza na resolução real da tela (nítido em 1080x1920)
  renderer.shadowMap.enabled = false; // sombras desligadas: deixa leve pro PC rodar junto com o LIVE Studio
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0c1335");
  scene.fog = new THREE.Fog("#0c1335", 60, 110);
  const cam = new THREE.PerspectiveCamera(52, CW / CH, 0.1, 300);
  cam.setViewOffset(CW, CH, 0, -CAM_DESCE, CW, CH); // empurra a cidade pra baixo (o topo fica pra pergunta)
  scene.add(new THREE.HemisphereLight("#8aa0ff", "#1a1630", 0.6));
  const moon = new THREE.DirectionalLight("#c8d2ff", 0.6); moon.position.set(-10, 20, 8); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 }); scene.add(moon);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.7, metalness: o.m ?? 0, ...o.x });
  const add = (geo, mat, parent, p = [0, 0, 0], o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (o.rot) m.rotation.set(...o.rot); m.castShadow = o.cast ?? true; m.receiveShadow = true; (parent || scene).add(m); return m; };

  // ilha, ruas, estrelas
  add(new THREE.CylinderGeometry(14.5, 13.5, 1.2, 64), M("#26315a"), null, [0, -0.6, 0]);
  add(new THREE.CylinderGeometry(13.5, 9, 3, 64), M("#2d2440"), null, [0, -2.7, 0]);
  const R = [-9, -3, 3, 9];
  const roadM = M("#3b4670", { r: 0.9 }), dashM = new THREE.MeshBasicMaterial({ color: "#c9d2ff" });
  for (const v of R) {
    add(new THREE.BoxGeometry(22, 0.04, 1.4), roadM, null, [0, 0.02, v], { cast: false }); add(new THREE.BoxGeometry(1.4, 0.04, 22), roadM, null, [v, 0.021, 0], { cast: false });
    for (let u = -10.5; u <= 10.5; u += 1.5) { add(new THREE.BoxGeometry(0.5, 0.01, 0.06), dashM, null, [u, 0.05, v], { cast: false }); add(new THREE.BoxGeometry(0.06, 0.01, 0.5), dashM, null, [v, 0.051, u], { cast: false }); }
  }
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 500; i++) { const a = Math.random() * Math.PI * 2, e = rnd(0.15, 1.2), r = 80; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#fff", size: 0.35, fog: false })));

  // prédios com janelas que acendem
  const winTex = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 64, 128); for (let y = 6; y < 128; y += 16) for (let x = 6; x < 64; x += 16) { g.fillStyle = Math.random() < 0.85 ? "#fff" : "#444"; g.fillRect(x, y, 9, 10); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const cols = ["#3b4a8a", "#5a3d7a", "#2f5f7a", "#6a4a5a", "#34506e", "#4b3f7f"];
  const blds = [];
  const special = { "6,-6": "prefeitura", "-6,6": "banco" };
  for (const bx of [-6, 0, 6]) for (const bz of [-6, 0, 6]) {
    if (bx === 0 && bz === 0) continue;
    if (special[`${bx},${bz}`]) continue;
    for (const dx of [-1.25, 1.25]) for (const dz of [-1.25, 1.25]) {
      const h = rnd(1.4, 4.0), w = rnd(1.5, 2.0), d = rnd(1.5, 2.0);
      const tex = winTex.clone(); tex.needsUpdate = true; tex.repeat.set(Math.round(w * 1.5), Math.round(h * 1.2));
      const mat = new THREE.MeshStandardMaterial({ color: pick(cols), roughness: 0.6, emissive: new THREE.Color("#ffcf4a"), emissiveMap: tex, emissiveIntensity: 0 });
      add(new THREE.BoxGeometry(w, h, d), mat, null, [bx + dx, h / 2, bz + dz]);
      add(new THREE.BoxGeometry(w * 0.4, 0.3, d * 0.4), M("#20284a"), null, [bx + dx, h + 0.15, bz + dz]);
      blds.push({ mat, lit: 0, target: 0 });
    }
  }
  blds.sort(() => Math.random() - 0.5);
  // prefeitura (colunas + cúpula + bandeira) e banco (cofre com cifrão)
  const pref = new THREE.Group(); pref.position.set(6, 0, -6); scene.add(pref);
  add(new THREE.BoxGeometry(4.2, 0.35, 3.4), M("#d9d2c0"), pref, [0, 0.18, 0]);
  add(new THREE.BoxGeometry(3.6, 1.9, 2.6), M("#f2ede0"), pref, [0, 1.3, -0.2]);
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.13, 0.13, 1.9, 10), M("#ffffff"), pref, [-1.5 + i * 0.75, 1.3, 1.25]);
  add(new THREE.BoxGeometry(3.9, 0.3, 3.0), M("#d9d2c0"), pref, [0, 2.4, 0]);
  add(new THREE.SphereGeometry(0.9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M("#ffd21f", { m: 0.5, r: 0.35 }), pref, [0, 2.55, 0]);
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), M("#9aa3b5"), pref, [0, 3.9, 0]);
  const flag = add(new THREE.BoxGeometry(0.7, 0.4, 0.02), M("#2fd27a"), pref, [0.36, 4.35, 0], { cast: false });
  const prefWin = new THREE.MeshStandardMaterial({ color: "#3b3320", emissive: "#ffcf4a", emissiveIntensity: 0.9 });
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.35, 0.55, 0.05), prefWin, pref, [-1.12 + i * 0.75, 1.4, 1.11], { cast: false });
  const banco = new THREE.Group(); banco.position.set(-6, 0, 6); scene.add(banco);
  add(new THREE.BoxGeometry(3.6, 2.4, 3.2), M("#2a6b4a"), banco, [0, 1.2, 0]);
  add(new THREE.BoxGeometry(3.9, 0.3, 3.5), M("#1d4a33"), banco, [0, 2.55, 0]);
  const cifra = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#ffd21f"; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = "#1d4a33"; g.font = "bold 92px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", 64, 70); return new THREE.CanvasTexture(c); })();
  for (const s of [1, -1]) { const m = add(new THREE.CircleGeometry(0.75, 32), new THREE.MeshBasicMaterial({ map: cifra }), banco, [0, 1.35, s * 1.62], { cast: false }); if (s < 0) m.rotation.y = Math.PI; }
  // postes (curtidas)
  const lamps = [];
  for (const v of R) for (const u of [-6, 0, 6]) for (const s of [-1, 1]) {
    const x = s > 0 ? u : v + 0.9, z = s > 0 ? v + 0.9 : u;
    add(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6), M("#9aa3b5", { m: 0.5 }), null, [x, 0.55, z]);
    lamps.push(add(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: "#555a70" }), null, [x, 1.15, z], { cast: false }));
  }
  // praça com a lâmpada mascote
  add(new THREE.CylinderGeometry(2.6, 2.8, 0.25, 40), M("#2f6b4a"), null, [0, 0.12, 0]);
  const bulbG = new THREE.Group(); bulbG.position.set(0, 0.25, 0); scene.add(bulbG);
  add(new THREE.CylinderGeometry(0.55, 0.65, 0.9, 24), M("#9aa3b5", { m: 0.6, r: 0.3 }), bulbG, [0, 0.45, 0]);
  const glass = add(new THREE.SphereGeometry(1.2, 32, 24), new THREE.MeshStandardMaterial({ color: "#ffd21f", emissive: "#ffb000", emissiveIntensity: 0.55, roughness: 0.35 }), bulbG, [0, 1.95, 0], { cast: false });
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.2, 16, 12), M("#ffffff"), bulbG, [s * 0.38, 2.3, 1.1], { cast: false }); add(new THREE.SphereGeometry(0.11, 12, 8), M("#151830"), bulbG, [s * 0.38, 2.32, 1.27], { cast: false }); }
  add(new THREE.TorusGeometry(0.32, 0.06, 8, 20, Math.PI), M("#7a3b00"), bulbG, [0, 1.9, 1.17], { rot: [-0.1, 0, Math.PI], cast: false });
  const bulbLight = new THREE.PointLight("#ffd21f", 2.2, 14); bulbLight.position.set(0, 3, 0); scene.add(bulbLight);

  // fogos
  const fw = [];
  const firework = (x, z) => {
    const n = 90, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = Math.acos(rnd(-1, 1)), s = rnd(2, 4.5); v.push([Math.sin(e) * Math.cos(a) * s, Math.cos(e) * s, Math.sin(e) * Math.sin(a) * s]); }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: pick(["#ffd21f", "#ff4d8d", "#5ee0ff", "#2fd27a", "#ffffff"]), size: 0.32, transparent: true, fog: false }));
    scene.add(pts); fw.push({ pts, v, t: 0, x, y: rnd(7, 10), z });
  };
  const fogos = (n = 6) => { for (let i = 0; i < n; i++) setTimeout(() => firework(rnd(-8, 8), rnd(-8, 8)), i * 350); };

  // ---------------------------------------------------------------- moradores
  const NODES = []; for (const x of R) for (const z of R) NODES.push([x, z]);
  const NB = NODES.map((a) => NODES.map((b, j) => j).filter((j) => { const b = NODES[j]; return (a[0] === b[0] && Math.abs(a[1] - b[1]) === 6) || (a[1] === b[1] && Math.abs(a[0] - b[0]) === 6); }));
  const labels = $("labels");
  const people = new Map();
  const skins = ["#f0c09a", "#d9a06f", "#a86b45", "#7a4a2e", "#ffd9b8"];
  const shirts = ["#ff4d8d", "#5ee0ff", "#2fd27a", "#ff9f40", "#ffffff", "#4d8dff", "#c48bff"];
  const ouro = M("#ffd21f", { m: 0.6, r: 0.3 });
  const morador = (user) => {
    const g = new THREE.Group(); scene.add(g);
    const pants = M(pick(["#2b3358", "#3b2a2a", "#1d1d24", "#2f4b7c"])), skin = M(pick(skins));
    const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.08, 0.32, 0); g.add(l); add(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 8), pants, l, [0, -0.16, 0]); return l; });
    const body = add(new THREE.CylinderGeometry(0.15, 0.17, 0.38, 12), M(pick(shirts)), g, [0, 0.5, 0]);
    add(new THREE.SphereGeometry(0.15, 14, 10), skin, g, [0, 0.84, 0]);
    const faixa = add(new THREE.BoxGeometry(0.07, 0.42, 0.34), M("#ffd21f"), g, [0, 0.52, 0], { rot: [0, Math.PI / 2, 0.75] }); faixa.visible = false;
    const hats = {
      bone: add(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14), M("#2fd27a"), g, [0, 0.96, 0]),
      cartola: add(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 14), M("#2a1850"), g, [0, 1.07, 0]),
      coroa: new THREE.Group(),
      gorro: add(new THREE.CylinderGeometry(0.1, 0.15, 0.12, 12), M(pick(["#ff4d8d", "#4d8dff", "#ff9f40"])), g, [0, 0.98, 0]),
    };
    hats.coroa.position.set(0, 1.0, 0); g.add(hats.coroa);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(new THREE.ConeGeometry(0.05, 0.16, 6), ouro, hats.coroa, [Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12]); }
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14, 1, true), ouro, hats.coroa, [0, 0, 0]);
    Object.values(hats).forEach((h) => (h.visible = false));
    const ni = Math.floor(Math.random() * NODES.length);
    const el = document.createElement("div"); el.className = "nm"; labels.appendChild(el);
    const p = { user, g, legs, body, hats, faixa, el, from: ni, to: pick(NB[ni]), u: Math.random(), sp: rnd(0.7, 1.2), off: rnd(-0.45, 0.45), coins: 0, jump: 0, born: 0, phase: Math.random() * 6, cargo: -1, big: 1 };
    g.scale.setScalar(0.001);
    people.set(user, p);
    if (people.size > 90) { let w = null; for (const q of people.values()) if (q !== p && (!w || q.coins < w.coins)) w = q; if (w) { scene.remove(w.g); w.el.remove(); people.delete(w.user); } }
    return p;
  };
  const visual = (p) => {
    Object.values(p.hats).forEach((h) => (h.visible = false)); p.faixa.visible = false;
    if (p.cargo >= 0) {
      const c = CARGOS[p.cargo];
      p.hats[c.hat].visible = true; p.big = [1.5, 1.3, 1.3][p.cargo];
      if (p.cargo === 0) p.faixa.visible = true;
      p.el.textContent = `${c.nome} · ${p.user}`;
      p.el.className = "nm"; p.el.style.background = c.cor; p.el.style.color = c.txt; p.el.style.zIndex = 9 - p.cargo;
    } else {
      if (p.coins >= 5) p.hats.gorro.visible = true;
      p.big = p.coins >= 5 ? 1.1 : 1;
      p.el.textContent = p.user; p.el.className = "nm" + (p.coins >= 5 ? " l2" : ""); p.el.style.background = ""; p.el.style.color = ""; p.el.style.zIndex = "";
    }
  };
  let cargos = [null, null, null];
  const recalcCargos = (quem) => {
    const top = [...people.values()].sort((a, b) => b.coins - a.coins).slice(0, 3).map((p) => p.user);
    const antes = cargos; cargos = [top[0] || null, top[1] || null, top[2] || null];
    for (const p of people.values()) { const c = cargos.indexOf(p.user); if (c !== p.cargo) { p.cargo = c; visual(p); } }
    if (cargos[0] && cargos[0] !== antes[0]) {
      banner("NOVO PREFEITO!", cargos[0], 3200); fogos(5);
      const p = people.get(cargos[0]); if (p) p.jump = 1;
    } else if (quem && cargos.indexOf(quem) > 0 && antes.indexOf(quem) !== cargos.indexOf(quem)) {
      toast(`<b>${esc(quem)}</b> agora é ${CARGOS[cargos.indexOf(quem)].nome}!`, "i-conf");
    }
    drawPainel();
  };

  // ---------------------------------------------------------------- quiz
  const PQ = window.PERGUNTAS.slice();
  let deck = [], qi = 0, cur = null, state = "q", tLeft = T_Q, votes = [0, 0, 0], ans = new Map(), off = new Set(), hintOn = false, dbl = false, dblNext = false;
  const pts = new Map();
  let energy = 0, festa = false;
  // perguntas já usadas ficam guardadas no PC: ao abrir de novo, continua das que faltam; acabou tudo, recomeça
  const CHAVE = "menteacesa_quiz_usadas";
  let usadas = new Set();
  try { usadas = new Set(JSON.parse(localStorage.getItem(CHAVE) || "[]")); } catch (e) {}
  const salvaUsadas = () => { try { localStorage.setItem(CHAVE, JSON.stringify([...usadas])); } catch (e) {} };
  const embaralha = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const next = () => {
    if (!deck.length) {
      deck = embaralha(PQ.filter((p) => !usadas.has(p[0])));
      if (!deck.length) { usadas.clear(); deck = embaralha(PQ.slice()); }
    }
    const [q, ops, ok, dica] = deck.pop();
    usadas.add(q); salvaUsadas();
    cur = { q, ops, ok, dica }; qi++;
    state = "q"; tLeft = T_Q; votes = [0, 0, 0]; ans = new Map(); off = new Set(); hintOn = false; dbl = dblNext; dblNext = false;
    $("qn").textContent = `Pergunta ${qi}` + (dbl ? " · pontos x2" : ""); $("qn").className = "chip" + (dbl ? " x2" : "");
    $("phase").textContent = "Comente A, B ou C";
    $("q").textContent = q;
    $("ops").innerHTML = ops.map((t, i) => `<div class="op" id="op${i}"><div class="bar"></div><div class="k">${"ABC"[i]}</div><div class="t">${esc(t)}</div><div class="v" id="v${i}">0%</div></div>`).join("");
    $("hint").className = "hint"; $("hint").textContent = "";
  };
  const drawVotes = () => {
    const tot = votes.reduce((a, b) => a + b, 0);
    votes.forEach((v, i) => { const o = $("op" + i); if (!o) return; const pc = tot ? Math.round((v / tot) * 100) : 0; o.querySelector(".bar").style.width = pc + "%"; $("v" + i).textContent = pc + "%"; o.classList.toggle("off", off.has(i)); });
  };
  const banner = (big, small = "", ms = 2400) => { const b = $("banner"); b.innerHTML = `<div>${esc(big)}${small ? `<small>${esc(small)}</small>` : ""}</div>`; b.classList.add("on"); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove("on"), ms); };
  // avisos: um de cada vez
  const fila = []; let toastOn = false;
  const toast = (html, icon = "i-gift") => { fila.push([html, icon]); if (fila.length > 6) fila.shift(); if (!toastOn) proxToast(); };
  const proxToast = () => {
    const t = $("toast"); const it = fila.shift();
    if (!it) { toastOn = false; t.classList.remove("on"); return; }
    toastOn = true; const url = /^https?:|\.png$/.test(it[1]);
    if (url) $("toastI").src = it[1]; else t.querySelector("use").setAttribute("href", "#" + it[1]);
    t.classList.toggle("img", url); $("toastT").innerHTML = it[0]; t.classList.add("on");
    setTimeout(() => { t.classList.remove("on"); setTimeout(proxToast, 350); }, 2300);
  };
  // painel da esquerda: alterna "Quem manda na cidade" e "Ranking do quiz"
  let painel = 0;
  const drawPainel = () => {
    const box = $("painel");
    if (painel === 0) {
      const nome = (i) => { const p = cargos[i] && people.get(cargos[i]); return p ? esc(p.user) : null; };
      const pref = nome(0);
      box.innerHTML = `<div class="l1">👑 Prefeito: <em>${pref || "vago"}</em></div><div class="l2">${pref ? `Dono do Bairro: ${nome(1) || "vago"}<br>Dono do Banco: ${nome(2) || "vago"}` : "Mande um presente e vire o prefeito da cidade!"}</div>`;
    } else {
      const top = [...pts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      box.innerHTML = `<div class="l1">🏆 Ranking do quiz</div><div class="l2">${top.length ? top.map(([u, p], i) => `${i + 1}º ${esc(u)} (${p})`).join("<br>") : "Acerte uma pergunta pra entrar no ranking!"}</div>`;
    }
  };
  setInterval(() => { painel = 1 - painel; drawPainel(); }, 9000);
  const lightUp = (n) => { const dark = blds.filter((b) => b.target < 1); for (let i = 0; i < n && i < dark.length; i++) dark[i].target = 1; if (blds.every((b) => b.target >= 1)) cidadeAcesa(); };
  const cidadeAcesa = () => {
    if (festa) return; festa = true;
    banner("CIDADE ACESA!", "valeu, moradores!", 3500); fogos(7);
    setTimeout(() => { blds.forEach((b, i) => (b.target = i < 5 ? 1 : 0)); festa = false; }, 9000);
  };
  const reveal = (pulou) => {
    state = "r"; tLeft = pulou ? 3 : T_R;
    $("phase").textContent = pulou ? "Pergunta pulada" : "Resposta certa";
    cur.ops.forEach((_, i) => $("op" + i).classList.add(i === cur.ok ? "win" : "lose"));
    if (pulou) return;
    const win = [...ans.entries()].filter(([, a]) => a.i === cur.ok).sort((a, b) => a[1].t - b[1].t);
    win.forEach(([u], k) => { pts.set(u, (pts.get(u) || 0) + (dbl ? 20 : 10) + (k === 0 ? 5 : 0)); const p = people.get(u); if (p) p.jump = 1; });
    lightUp(Math.min(4, win.length));
    banner(`Letra ${"ABC"[cur.ok]}!`, win.length ? `${win.length} acert${win.length > 1 ? "aram" : "ou"} · 1º: ${win[0][0]}` : "ninguém acertou", 3000);
    bulbG.userData.hop = 1;
    if (painel === 1) drawPainel();
  };

  // ---------------------------------------------------------------- eventos da live
  const GIFT_ICON = (c) => (c >= 1000 ? "i-gal" : c >= 100 ? "i-conf" : c >= 30 ? "i-ros" : c >= 5 ? "i-cor" : "i-rosa");
  const nGift = [0, 0, 0, 0];
  const pulsa = (i) => { const el = $("g" + i); el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); };
  const contaPresente = (cat, novo) => {
    nGift[cat]++; $("g" + cat).querySelector(".n").textContent = nGift[cat]; pulsa(cat);
    if (novo) { $("g4").querySelector(".n").textContent = people.size; pulsa(4); }
  };
  // presentes da lista do lado: [imagem, moedas]
  const PRES = [["rosa", 1], ["mao", 100], ["pistola", 500], ["galaxia", 1000]];
  const catDe = (c) => (c >= 1000 ? 3 : c >= 500 ? 2 : c >= 100 ? 1 : 0);
  const live = (e) => {
    if (e && e.type === "gifts") return;
    if (e && e.type === "status") { $("lv").classList.toggle("ok", !!e.ok); $("lv").querySelector("span").textContent = e.ok ? "lendo a live" : String(e.msg || "sem live"); if (e.ok) toast("Lendo os comentários da live!", "i-gift"); return; }
    if (!e || !e.user) return;
    const user = String(e.user).slice(0, 22);
    if (e.type === "comment") {
      const m = String(e.text || "").trim().match(/^([abc123])(?![a-z])/i);
      if (!m || state !== "q" || ans.has(user)) return;
      const i = "abc123".indexOf(m[1].toLowerCase()) % 3;
      if (off.has(i)) return;
      ans.set(user, { i, t: performance.now() }); votes[i]++; drawVotes();
    } else if (e.type === "like") {
      energy = Math.min(1000, energy + (e.count || 1));
      if (energy >= 1000) { energy = 0; banner("LUZ TOTAL!", "as curtidas acenderam a cidade"); lightUp(5); firework(0, 0); }
    } else if (e.type === "gift") {
      const coins = Math.max(1, (e.coins || 1) * (e.count || 1));
      let p = people.get(user); const novo = !p; if (!p) p = morador(user);
      p.coins += coins; p.jump = 1; visual(p);
      const nome = e.gift ? esc(e.gift) : `${coins} moeda${coins > 1 ? "s" : ""}`;
      let efeito = novo ? " e virou morador!" : "";
      const cat = catDe(coins);
      if (cat === 3) { dblNext = true; if (state === "q") { dbl = true; $("qn").textContent = `Pergunta ${qi} · pontos x2`; $("qn").className = "chip x2"; } efeito = " · pontos x2!"; blds.forEach((b) => (b.target = 1)); cidadeAcesa(); }
      else if (cat === 2 && state === "q") { reveal(true); efeito = " · pulou a pergunta!"; }
      else if (state === "q") {
        const wrong = [0, 1, 2].filter((i) => i !== cur.ok && !off.has(i));
        if (cat === 1 && wrong.length > 1) { off.add(pick(wrong)); drawVotes(); efeito = " · tirou uma errada!"; }
        else if (!hintOn) efeito = " · dica liberada!";
        if (!hintOn) { hintOn = true; $("hint").textContent = "Dica: " + cur.dica; $("hint").className = "hint on"; }
      }
      contaPresente(cat, novo);
      const fixo = (e.coins || 0) === PRES[cat][1] ? `presentes/${PRES[cat][0]}.png` : "";
      toast(`<b>${esc(user)}</b> mandou ${nome}${efeito}`, fixo || e.img || GIFT_ICON(coins));
      recalcCargos(user);
    }
  };
  window.live = live;
  // liga no conector; se ele cair ou reiniciar, tenta de novo sozinho a cada 3 s
  let jaAvisou = false;
  const conecta = () => {
    try {
      const ws = new WebSocket("ws://localhost:8787");
      ws.onopen = () => { document.documentElement.classList.add("live"); if (!jaAvisou) toast("Conectado na live!", "i-gift"); jaAvisou = true; };
      ws.onmessage = (m) => { try { live(JSON.parse(m.data)); } catch (_) { /* ignora */ } };
      ws.onerror = () => {};
      ws.onclose = () => { $("lv").classList.remove("ok"); $("lv").querySelector("span").textContent = "conector fechado"; setTimeout(conecta, 3000); };
    } catch (_) { /* sem conector: modo teste */ }
  };
  conecta();

  // ---------------------------------------------------------------- botões de teste
  const NOMES = ["ana_curiosa", "joaozinho", "bia.games", "pedrinho", "mari.lu", "lucas007", "carol_sp", "tio_beto", "duda", "rafa.mg", "gabi_rj", "vovo_net", "nanda", "kaique"];
  const test = $("test");
  test.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.id === "tg") { test.classList.toggle("min"); b.textContent = test.classList.contains("min") ? "Testar presentes" : "Fechar teste"; return; }
    if (b.dataset.t) live({ type: "comment", user: pick(NOMES) + Math.floor(rnd(1, 99)), text: b.dataset.t });
    if (b.dataset.g) live({ type: "gift", user: pick(NOMES), coins: +b.dataset.g, gift: { 1: "Rosa", 100: "Mão com coração", 500: "Pistola", 1000: "Galáxia" }[b.dataset.g] });
    if (b.dataset.l) live({ type: "like", user: pick(NOMES), count: 80 });
    if (b.dataset.c) for (let i = 0; i < 25; i++) setTimeout(() => live({ type: "comment", user: "fã" + Math.floor(rnd(1, 9999)), text: Math.random() < 0.55 && cur ? "ABC"[cur.ok] : pick(["A", "B", "C"]) }), i * 90);
  });

  // ---------------------------------------------------------------- loop
  const v3 = new THREE.Vector3();
  let last = performance.now(), tick = 0;
  next(); drawVotes(); drawPainel(); lightUp(5);
  let ultimo = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - ultimo < 32) return; // 30 quadros por segundo bastam pra live e aliviam o PC
    ultimo = now;
    const real = Math.min(1, (now - last) / 1000), dt = Math.min(0.05, real); last = now; const t = now / 1000;
    tLeft -= real; tick += real;
    if (tick > 0.1) {
      tick = 0;
      const frac = Math.max(0, tLeft / (state === "q" ? T_Q : T_R));
      const en = energy / 1000;
      lamps.forEach((l, i) => l.material.color.set(i / lamps.length < en + 0.15 ? "#fff1b0" : "#555a70"));
      $("tfill").style.width = frac * 100 + "%"; $("tbar").className = "tbar" + (state === "q" && tLeft < 5 ? " late" : "");
    }
    if (tLeft <= 0) { if (state === "q") reveal(false); else next(); }
    // câmera: vai e volta devagar, sempre de frente
    const a = 0.75 + Math.sin(t * 0.05) * 0.55;
    cam.position.set(Math.sin(a) * CAM_R, CAM_H, Math.cos(a) * CAM_R); cam.lookAt(0, CAM_Y, 0);
    blds.forEach((b) => { b.lit += (b.target - b.lit) * Math.min(1, dt * 2.5); b.mat.emissiveIntensity = b.lit * 1.1; });
    flag.rotation.y = Math.sin(t * 3) * 0.25;
    const hop = (bulbG.userData.hop = Math.max(0, (bulbG.userData.hop || 0) - dt * 1.5));
    bulbG.position.y = 0.25 + Math.abs(Math.sin(hop * Math.PI * 2)) * hop * 0.8;
    bulbG.rotation.y = a; bulbLight.intensity = 1.8 + 0.5 * Math.sin(t * 2);
    for (const p of people.values()) {
      const A = NODES[p.from], B = NODES[p.to];
      p.u += (p.sp * dt) / 6;
      if (p.u >= 1) { p.u = 0; const n = NB[p.to].filter((j) => j !== p.from); p.from = p.to; p.to = pick(n.length ? n : NB[p.to]); }
      const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1;
      const x = A[0] + dx * p.u - (dz / L) * p.off, z = A[1] + dz * p.u + (dx / L) * p.off;
      p.born = Math.min(1, p.born + dt * 2); p.jump = Math.max(0, p.jump - dt * 1.2);
      const jy = Math.abs(Math.sin(p.jump * Math.PI * 3)) * p.jump * 0.7;
      p.g.position.set(x, 0.05 + jy, z); p.g.rotation.y = Math.atan2(dx, dz);
      const k = p.born < 1 ? p.born * (1 + 0.4 * Math.sin(p.born * Math.PI)) : 1, s = k * p.big * 1.7;
      p.g.scale.setScalar(s);
      const w = t * 7 * p.sp + p.phase; p.legs[0].rotation.x = Math.sin(w) * 0.6; p.legs[1].rotation.x = -Math.sin(w) * 0.6;
      v3.set(x, 0.05 + jy + 1.2 * s, z).project(cam);
      const py = ((1 - v3.y) / 2) * CH;
      const vis = v3.z < 1 && Math.abs(v3.x) < 1.02 && py > 610 && py < 900;
      p.el.style.display = vis ? "" : "none";
      if (vis) { p.el.style.left = ((v3.x + 1) / 2) * CW + "px"; p.el.style.top = py + "px"; }
    }
    for (let i = fw.length - 1; i >= 0; i--) {
      const f = fw[i]; f.t += dt; const pa = f.pts.geometry.attributes.position;
      f.v.forEach((v, j) => pa.setXYZ(j, f.x + v[0] * f.t, f.y + v[1] * f.t - 2.5 * f.t * f.t, f.z + v[2] * f.t));
      pa.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / 1.8);
      if (f.t > 1.8) { scene.remove(f.pts); fw.splice(i, 1); }
    }
    renderer.render(scene, cam);
  };
  requestAnimationFrame(frame);
}
