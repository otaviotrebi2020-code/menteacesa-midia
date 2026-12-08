// Adivinhe o Desenho (Mente Acesa) — a caneta desenha, a live adivinha nos comentários.
// Presentes: Rosa (1) = revela uma letra · Mão com coração (100) = termina o desenho na hora
//            Pistola (500) = pula · Galáxia (1000) = pontos x2 + fogos. Curtidas = ranking de curtidas.
// Eventos (do conector): live({type:"comment"|"gift"|"like"|"status", user, text, coins, count, gift, img}).
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  if (location.hash === "#live") document.documentElement.classList.add("live");

  // tempos (s). A live chega uns 5–10 s atrasada pra quem assiste, por isso a rodada é longa.
  const T_DESENHO = 26, T_RODADA = 55, T_FIM = 7;

  // ---------------------------------------------------------------- palco e quadro
  const stage = $("stage"), cv = $("tela"), ctx = cv.getContext("2d"), fx = $("fx"), fctx = fx.getContext("2d");
  const QW = 498, QH = 290, LADO = 268, OX = (QW - LADO) / 2 - 22, OY = (QH - LADO) / 2;
  let escala = 1, pr = 1;
  const fit = () => {
    escala = Math.min(innerWidth / 540, innerHeight / 960);
    stage.style.transform = `scale(${escala})`;
    pr = Math.max(1, Math.min(3, (devicePixelRatio || 1) * escala));
    cv.width = Math.round(QW * pr); cv.height = Math.round(QH * pr);
    fx.width = Math.round(540 * Math.min(pr, 1.5)); fx.height = Math.round(960 * Math.min(pr, 1.5));
    sujo = true;
  };
  let sujo = true;
  addEventListener("resize", fit);

  // ---------------------------------------------------------------- baralho sem repetir (lembra entre aberturas)
  const CHAVE = "menteacesa_desenho_usados";
  let usados = new Set();
  try { usados = new Set(JSON.parse(localStorage.getItem(CHAVE) || "[]")); } catch (_) {}
  const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify([...usados])); } catch (_) {} };
  const embaralha = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let deck = [];

  // ---------------------------------------------------------------- comparar palpites
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const lev = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  const confere = (txt) => {
    const c = norm(txt); if (!c) return 0;
    const cj = c.replace(/ /g, "");
    for (const r of cur.aceitas) {
      const a = norm(r), aj = a.replace(/ /g, "");
      if (c === a || cj === aj || c === a + "s" || c === a + "es" || (" " + c + " ").includes(" " + a + " ")) return 2;
    }
    for (const r of cur.aceitas) {
      const aj = norm(r).replace(/ /g, "");
      if (aj.length >= 4 && lev(cj, aj) <= (aj.length >= 7 ? 2 : 1)) return 1; // quase!
    }
    return 0;
  };

  // ---------------------------------------------------------------- estado
  let cur = null, d = null, prog = 0, vel = 1, estado = "d", tLeft = T_RODADA, tPassou = 0, rodada = 0;
  let acertou = new Map(), primeiro = null, abertas = new Set(), dbl = false, dblNext = false, palpites = 0;
  const pts = new Map(), curt = new Map(), nGift = [0, 0, 0, 0];

  const letras = () => [...cur.palavra].map((ch, i) => ({ ch, i, letra: /[A-ZÀ-Ü0-9]/i.test(ch) }));
  const desenhaPalavra = (fim) => {
    const ls = letras(), n = ls.length, w = Math.max(16, Math.min(36, (498 - n * 5) / n));
    $("palavra").innerHTML = ls.map((l) => {
      if (l.ch === " ") return `<div class="le sp"></div>`;
      if (!l.letra) return `<div class="le si" style="--w:${w * 0.5}px">${esc(l.ch)}</div>`;
      const ab = fim || abertas.has(l.i);
      return `<div class="le${fim ? " fim" : ab ? " ab" : ""}" style="--w:${w}px;font-size:${Math.min(25, w * 0.78)}px">${ab ? esc(l.ch) : ""}</div>`;
    }).join("");
  };
  const abreLetra = () => {
    const fechadas = letras().filter((l) => l.letra && !abertas.has(l.i));
    if (fechadas.length <= 1) return false; // nunca entrega a palavra inteira
    abertas.add(pick(fechadas).i); desenhaPalavra(false); return true;
  };

  const novaRodada = () => {
    if (!deck.length) {
      deck = embaralha(DESENHOS.filter((x) => !usados.has(x[0])));
      if (!deck.length) { usados.clear(); deck = embaralha(DESENHOS.slice()); }
    }
    const [palavra, aceitas, tracos] = deck.pop(); usados.add(palavra); salva();
    cur = { palavra, aceitas: [palavra, ...aceitas] };
    d = prepara(tracos); prog = 0; vel = d.total / T_DESENHO;
    estado = "d"; tLeft = T_RODADA; tPassou = 0; rodada++;
    acertou = new Map(); primeiro = null; abertas = new Set(); palpites = 0;
    dbl = dblNext; dblNext = false;
    $("rod").textContent = dbl ? `Rodada ${rodada} · x2` : `Rodada ${rodada}`; $("rod").className = "chip" + (dbl ? " x2" : "");
    $("palp").textContent = "💬 0 palpites";
    $("dicaTxt").innerHTML = `Comente o que é o desenho! <b>${letras().filter((l) => l.letra).length} letras</b>`;
    $("caneta").classList.remove("off");
    Som.nova(); desenhaPalavra(false); fala(pick(["O que será que eu tô desenhando?", "Adivinha aí!", "Hmm… que será?", "Comenta o que é!"]));
    const nl = letras().filter((l) => l.letra).length;
    voz(pick([`Rodada ${rodada}! O que será que eu tô desenhando? São ${nl} letras. Comenta aí!`, `Novo desenho! ${nl} letras. Quem adivinha primeiro?`, `Lá vai mais um! Tem ${nl} letras. Comenta o que você acha que é!`]), 3);
    const lid = top3(pts)[0];
    if (lid && rodada % 3 === 0) voz(`Quem tá liderando é ${nm(lid[0])}, com ${lid[1]} pontos!`, 1);
    sujo = true;
  };

  const fimRodada = (pulou) => {
    if (estado !== "d") return;
    estado = "r"; tLeft = T_FIM; prog = d.total + 30; sujo = true; $("caneta").classList.add("off");
    desenhaPalavra(true);
    const ganhadores = [...acertou.keys()];
    const linha = pulou ? "pergunta pulada!" : ganhadores.length ? `1º: ${ganhadores[0]}${ganhadores.length > 1 ? ` · +${ganhadores.length - 1}` : ""}` : "ninguém acertou";
    $("banner").innerHTML = `<div><small>Era…</small><strong>${esc(cur.palavra)}</strong><small>${esc(linha)}</small></div>`;
    $("banner").classList.add("on");
    Som.fim(ganhadores.length > 0);
    const pal = cur.palavra.toLowerCase();
    if (pulou) voz(`Pulamos esse! Era ${pal}.`, 3);
    else if (!ganhadores.length) voz(pick([`Ninguém acertou! Era ${pal}.`, `Ixi, ninguém! Era ${pal}. Bora pro próximo!`]), 3);
    else voz(ganhadores.length > 1 ? `Era ${pal}! ${ganhadores.length} pessoas acertaram!` : `Era ${pal}! Parabéns, ${nm(ganhadores[0])}!`, 3);
    if (ganhadores.length) { masc("pula"); fogos(1); }
    desenhaRanking();
  };

  // ---------------------------------------------------------------- narrador (voz) — ver narrador.js
  const N = window.Narrador;
  const voz = (t, p = 2) => N && N.diz(t, p);
  const nm = (u) => (N ? N.nome(u) : u);
  const espera = {}; // tempo mínimo entre respostas do mesmo tipo
  const pode = (k, s) => { const t = performance.now(); if (espera[k] && t - espera[k] < s * 1000) return false; espera[k] = t; return true; };
  const saudados = new Set();
  let ultPalpite = 0, ultCutuca = 0, curtRecentes = new Map();
  // respostas pra conversa do chat; devolve true se respondeu
  const conversa = (user, txt) => {
    const t = N ? N.palpite(txt) || "" : "", n = nm(user), c = norm(txt);
    if (/^(oi+e?|ola|eae|eai|e ai|salve|opa|bom dia|boa tarde|boa noite|hello|hi|hey)\b/.test(c)) {
      if (!saudados.has(user) && pode("oi", 6)) { saudados.add(user); voz(pick([`Oi, ${n}! Bem-vindo! Comenta o que você acha que é o desenho!`, `Olá, ${n}! Chegou na hora certa, tenta adivinhar!`, `E aí, ${n}! Bora jogar? Comenta o que é o desenho!`]), 2); }
      return true;
    }
    if (/como (joga|jogar|funciona|faz)|regra|explica/.test(c)) { if (pode("regra", 30)) voz(`É fácil, ${n}! Eu desenho e você comenta o que é. Quem acertar primeiro ganha dez pontos!`, 2); return true; }
    if (/\bdica\b|ajuda|socorro/.test(c)) { if (pode("dica", 25)) voz(`Quer uma dica, ${n}? Manda uma rosa que eu abro uma letra!`, 2); return true; }
    if (/\b(pula|pular|proximo|outro desenho)\b/.test(c)) { if (pode("pula", 25)) voz(`Pra pular o desenho é só mandar uma pistola, ${n}!`, 2); return true; }
    if (/dificil|nao sei|sei la|desisto/.test(c)) { if (pode("dif", 25)) voz(pick([`Tá difícil, ${n}? Calma, daqui a pouco eu abro uma letra!`, `Não desiste, ${n}! Olha bem o desenho!`]), 1); return true; }
    if (/\bfacil\b/.test(c)) { if (pode("facil", 25)) voz(`Fácil? Então acerta aí, ${n}!`, 1); return true; }
    if (/^(k{3,}|(ha){2,}|(rs){2,}|kkk)/.test(c)) { if (pode("kkk", 30) && Math.random() < 0.5) voz(pick(["Hahaha!", "Kkkkk!", "Hahaha, adoro essa galera!"]), 1); return true; }
    if (/(lindo|bonito|amei|adorei|top|legal|massa|incrivel|perfeito)/.test(c) && c.split(" ").length <= 6) { if (pode("elogio", 30)) voz(`Obrigado, ${n}! Fico feliz que você gostou!`, 1); return true; }
    if (/(voce|vc|tu) (e|eh) (um |uma )?(robo|ia|bot|real|gente)|quem (e|eh) (voce|vc)/.test(c)) { if (pode("quem", 40)) voz(`Eu sou o Mente Acesa, o desenhista mais rápido do TikTok!`, 2); return true; }
    if (/(segue|seguir|sigo)/.test(c)) { if (pode("segue", 40)) voz(`Segue o perfil, ${n}, pra jogar comigo de novo!`, 1); return true; }
    return false;
  };

  // ---------------------------------------------------------------- mascote e avisos
  let falaT;
  const fala = (txt, ms = 3500) => { const b = $("bal"); b.textContent = txt; b.classList.add("on"); clearTimeout(falaT); falaT = setTimeout(() => b.classList.remove("on"), ms); };
  const masc = (cls) => { const m = $("masc"); m.classList.remove(cls); void m.offsetWidth; m.classList.add(cls); setTimeout(() => m.classList.remove(cls), 1500); };
  const fila = []; let toastOn = false;
  const toast = (html, img = "") => { fila.push([html, img]); if (fila.length > 6) fila.shift(); if (!toastOn) proxToast(); };
  const proxToast = () => {
    const t = $("toast"), it = fila.shift();
    if (!it) { toastOn = false; t.classList.remove("on"); return; }
    toastOn = true; $("toastI").src = it[1] || ""; $("toastT").innerHTML = it[0]; t.classList.add("on");
    setTimeout(() => { t.classList.remove("on"); setTimeout(proxToast, 350); }, 2400);
  };
  const top3 = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const desenhaRanking = () => {
    const a = top3(pts), c = top3(curt);
    const k = (p) => (p >= 1000 ? (p / 1000).toFixed(1).replace(".0", "") + "k" : p);
    $("rkA").innerHTML = "<i>🏆</i>" + (a.length ? a.map(([u, p]) => `<span>${esc(u)} <b>${p}</b></span>`).join("") : `<span class="vz">Acerte o desenho e entre aqui!</span>`);
    $("rkC").innerHTML = "<i>❤️</i>" + (c.length ? c.map(([u, p]) => `<span>${esc(u)} <b>${k(p)}</b></span>`).join("") : `<span class="vz">Curta a live e entre aqui!</span>`);
  };
  let rkT = 0;
  const rankingDepois = () => { if (!rkT) rkT = setTimeout(() => { rkT = 0; desenhaRanking(); }, 600); };

  // ---------------------------------------------------------------- fogos (confete leve)
  const parts = [];
  const fogos = (n) => {
    const cores = ["#ffd21f", "#ff4d8d", "#5ee0ff", "#2fd27a", "#ffffff", "#c39bd3"];
    for (let k = 0; k < n; k++) {
      const x = 80 + Math.random() * 380, y = 200 + Math.random() * 250;
      for (let i = 0; i < 46; i++) { const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, t: 0, c: pick(cores), r: 2 + Math.random() * 2.5 }); }
    }
  };
  const animaFogos = (dt) => {
    if (!parts.length && !fogos.limpo) { fctx.clearRect(0, 0, fx.width, fx.height); fogos.limpo = true; return; }
    if (!parts.length) return;
    fogos.limpo = false; const k = fx.width / 540;
    fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, fx.width, fx.height); fctx.setTransform(k, 0, 0, k, 0, 0);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985;
      if (p.t > 1.8) { parts.splice(i, 1); continue; }
      fctx.globalAlpha = Math.max(0, 1 - p.t / 1.8); fctx.fillStyle = p.c; fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, 7); fctx.fill();
    }
    fctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- eventos da live
  const PRES = [["rosa", 1], ["mao", 100], ["pistola", 500], ["galaxia", 1000]];
  const catDe = (c) => (c >= 1000 ? 3 : c >= 500 ? 2 : c >= 100 ? 1 : 0);
  const pulsa = (i) => { const el = $("g" + i); el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); };
  const live = (e) => {
    if (!e) return;
    if (e.type === "gifts") return;
    if (e.type === "status") { $("lv").classList.toggle("ok", !!e.ok); $("lv").querySelector("span").textContent = e.ok ? "lendo a live" : String(e.msg || "sem live"); if (e.ok) toast("Lendo os comentários da live!"); return; }
    if (!e.user) return;
    const user = String(e.user).slice(0, 22);
    if (e.type === "comment") {
      if (estado !== "d" || acertou.has(user)) return;
      Som.palpite(); palpites++; ultPalpite = performance.now(); $("palp").textContent = `💬 ${palpites} palpite${palpites > 1 ? "s" : ""}`;
      const r = confere(e.text);
      if (r === 2) {
        const p = (primeiro ? 5 : 10) * (dbl ? 2 : 1);
        acertou.set(user, p); pts.set(user, (pts.get(user) || 0) + p); rankingDepois();
        if (!primeiro) {
          primeiro = user; Som.acerto(); masc("pula"); fala(`${user} acertou! 🎉`, 4000); voz(pick([`Uhuul! ${nm(user)} acertou!`, `Isso! ${nm(user)} acertou primeiro!`, `Na mosca, ${nm(user)}!`]), 3);
          toast(`<b>${esc(user)}</b> acertou primeiro! +${p}`);
          vel = Math.max(vel, (d.total - prog) / 1.5); // termina o desenho rapidinho
          tLeft = Math.min(tLeft, 6); // quem acertar nesses segundos ganha +5
        } else { Som.tambem(); if (acertou.size <= 3) voz(`${nm(user)} também!`, 1); toast(`<b>${esc(user)}</b> também acertou! +${p}`); }
      } else if (r === 1) { if (pode("quase", 4)) { Som.quase(); fala(`Quase, ${user}!`, 2200); voz(pick([`Quase, ${nm(user)}! Tá quente!`, `Uiii, quase, ${nm(user)}!`]), 2); } }
      else if (!conversa(user, e.text)) {
        const pt = N && N.palpite(e.text);
        if (pt && pode("chute", 7) && Math.random() < 0.5) voz(pick([`${pt}? Não é não, ${nm(user)}!`, `${nm(user)} acha que é ${pt}… mas não é!`, `${pt}? Boa tentativa, ${nm(user)}!`]), 1);
      }
    } else if (e.type === "like") {
      curtRecentes.set(user, (curtRecentes.get(user) || 0) + (e.count || 1));
      Som.curtida(); curt.set(user, (curt.get(user) || 0) + (e.count || 1)); rankingDepois();
    } else if (e.type === "join") {
      if (!saudados.has(user) && pode("entra", 12)) { saudados.add(user); voz(pick([`Bem-vindo, ${nm(user)}! Comenta o que você acha que é o desenho!`, `Oi, ${nm(user)}! Chegou bem na hora, tenta adivinhar!`]), 1); }
    } else if (e.type === "follow") {
      if (pode("segue", 8)) voz(`Obrigado por seguir, ${nm(user)}!`, 3); toast(`<b>${esc(user)}</b> começou a seguir! 💛`);
    } else if (e.type === "share") {
      if (pode("share", 10)) voz(`Valeu por compartilhar a live, ${nm(user)}!`, 2);
    } else if (e.type === "gift") {
      const coins = Math.max(1, (e.coins || 1) * (e.count || 1)), cat = catDe(coins);
      const nome = e.gift ? esc(e.gift) : `${coins} moeda${coins > 1 ? "s" : ""}`;
      let efeito = "";
      if (cat === 3) { if (estado === "d") { dbl = true; $("rod").textContent = `Rodada ${rodada} · x2`; $("rod").className = "chip x2"; } else dblNext = true; efeito = " · pontos x2!"; fogos(4); masc("pula"); fala("UAU! Valeu demais! 🤩", 3500); }
      else if (cat === 2 && estado === "d") { efeito = " · pulou o desenho!"; fimRodada(true); }
      else if (cat === 1 && estado === "d") { vel = Math.max(vel, (d.total - prog) / 1.2); efeito = " · terminou o desenho!"; fala("Tá bom, vou terminar! ✏️"); }
      else if (estado === "d") { efeito = abreLetra() ? " · abriu uma letra!" : ""; fala(`Valeu, ${user}! 🌹`, 2500); }
      const n = nm(user);
      voz(cat === 3 ? `Uau! ${n} mandou uma galáxia! Pontos em dobro!` : cat === 2 ? `${n} mandou uma pistola! Pulando o desenho!` : cat === 1 ? `Obrigado, ${n}! Vou terminar o desenho agora!` : efeito ? `Valeu pela rosa, ${n}! Abri uma letra pra vocês!` : `Valeu pelo presente, ${n}!`, 3);
      Som.presente(cat); nGift[cat]++;
      const fixo = (e.coins || 0) === PRES[cat][1] ? `presentes/${PRES[cat][0]}.png` : "";
      toast(`<b>${esc(user)}</b> mandou ${nome}${efeito}`, fixo || e.img || `presentes/${PRES[cat][0]}.png`);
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
  const test = $("test");
  test.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.id === "tg") { test.classList.toggle("min"); b.textContent = test.classList.contains("min") ? "Testar" : "Fechar teste"; return; }
    const u = pick(NOMES) + Math.floor(Math.random() * 99);
    if (b.dataset.t === "certo") live({ type: "comment", user: u, text: pick(cur.aceitas) });
    if (b.dataset.t === "quase") live({ type: "comment", user: u, text: norm(cur.palavra).slice(0, -1) + "x" });
    if (b.dataset.t === "erro") live({ type: "comment", user: u, text: pick(["casa", "bola", "uva", "sei la", "kkkk"]) });
    if (b.dataset.g) live({ type: "gift", user: pick(NOMES), coins: +b.dataset.g, gift: { 1: "Rosa", 100: "Mão com coração", 500: "Pistola", 1000: "Galáxia" }[b.dataset.g] });
    if (b.dataset.l) live({ type: "like", user: pick(NOMES), count: 15 });
    if (b.dataset.c) live({ type: "comment", user: u, text: b.dataset.c });
    if (b.dataset.j) live({ type: "join", user: u });
  });

  // ---------------------------------------------------------------- laço (30 quadros/s)
  const caneta = $("caneta"), tf = $("tf"), tb = $("tb");
  let last = performance.now(), ultimo = 0, tick = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - ultimo < 32) return; ultimo = now;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    tLeft -= dt; tick += dt;
    if (estado === "d") {
      tPassou += dt;
      if (prog < d.total + 30) { prog = Math.min(d.total + 30, prog + vel * dt); sujo = true; if (prog >= d.total) caneta.classList.add("off"); } // +30: as últimas cores aparecem
      // dicas automáticas: uma letra aos 30 s e outra aos 42 s
      if ((tPassou > 30 && abertas.size < 1) || (tPassou > 42 && abertas.size < 2)) { if (abreLetra()) { Som.letra(); fala("Vou dar uma dica…"); voz(pick(["Vou dar uma dica! Abri uma letra, olha aí embaixo!", "Dica! Olha a letra que apareceu!"]), 2); } else abertas.add(-1 - abertas.size); }
      // ninguém comentando? o narrador puxa conversa
      if (N && tPassou > 14 && now - ultPalpite > 16000 && now - ultCutuca > 22000 && !N.ocupado()) {
        ultCutuca = now; voz(pick(["Ninguém arriscou ainda? Comenta aí o que você acha!", "Olha a caneta… já dá pra saber o que é?", "Vale chutar! Comenta qualquer palpite!", "Quem acertar primeiro ganha dez pontos!", "Tá difícil? Manda uma rosa que eu abro uma letra!"]), 1);
      }
      if (curtRecentes.size && pode("curt", 40)) { const [u] = [...curtRecentes.entries()].sort((a, b) => b[1] - a[1])[0]; curtRecentes = new Map(); voz(pick([`Obrigado pelas curtidas, ${nm(u)}!`, `Valeu pelos coraçõezinhos, ${nm(u)}! Continua curtindo!`]), 1); }
      if (tLeft <= 0) fimRodada(false);
    } else if (tLeft <= 0) { $("banner").classList.remove("on"); novaRodada(); }
    if (tick > 0.1) {
      tick = 0;
      const frac = Math.max(0, tLeft / (estado === "d" ? T_RODADA : T_FIM));
      tf.style.width = frac * 100 + "%"; tb.className = "ui" + (estado === "d" && tLeft < 8 ? " late" : "");
    }
    if (sujo) {
      sujo = false;
      ctx.setTransform(pr, 0, 0, pr, 0, 0); ctx.clearRect(0, 0, QW, QH);
      const ponta = desenha(ctx, d, prog, LADO / 100, OX, OY);
      if (ponta && prog < d.total) caneta.style.transform = `translate(${OX + (ponta[0] * LADO) / 100 - 16}px,${OY + (ponta[1] * LADO) / 100 - 42}px)`;
    }
    animaFogos(dt);
  };

  fit(); desenhaRanking(); novaRodada(); requestAnimationFrame(frame);
})();
