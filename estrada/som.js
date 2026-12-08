// Som do jogo do carrinho: musiquinha de fundo, motor e efeitos, tudo gerado aqui mesmo (sem arquivos, sem direitos autorais).
// Uso: Som.liga(); Som.acerto(); Som.presente(0..3); ...  Tecla M liga/desliga a música.
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, mestre, musGain, sfxGain, ruido;
  const VOL_MUS = 0.16, VOL_SFX = 0.5;
  const nota = (n) => 440 * Math.pow(2, (n - 69) / 12); // número MIDI → Hz

  const cria = () => {
    if (ac) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    mestre = ac.createGain(); mestre.gain.value = 0.9; mestre.connect(comp).connect(ac.destination);
    musGain = ac.createGain(); musGain.gain.value = VOL_MUS; musGain.connect(mestre);
    sfxGain = ac.createGain(); sfxGain.gain.value = VOL_SFX; sfxGain.connect(mestre);
    ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };

  // ---------------------------------------------------------------- instrumentos
  const tom = (freq, t, dur, { tipo = "sine", vol = 0.3, ataque = 0.005, saida = sfxGain, ate = null } = {}) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(freq, t);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(saida); o.start(t); o.stop(t + dur + 0.05);
  };
  const sino = (freq, t, vol = 0.25, saida = sfxGain) => { tom(freq, t, 1.2, { vol, saida }); tom(freq * 2.01, t, 0.7, { vol: vol * 0.4, saida }); tom(freq * 3.02, t, 0.4, { vol: vol * 0.2, saida }); };
  const chiado = (t, dur, { vol = 0.2, de = 800, ate = 6000, tipo = "bandpass", saida = sfxGain } = {}) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = ruido; f.type = tipo; f.Q.value = 1.2; f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(saida); s.start(t); s.stop(t + dur + 0.05);
  };

  // ---------------------------------------------------------------- música: Dó – Lá menor – Fá – Sol, alegrinha, 100 bpm
  const BPM = 116, COL = 60 / BPM / 2; // colcheia
  const ACORDES = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
  const BAIXO = [36, 33, 29, 31];
  const ESCALA = [72, 74, 76, 79, 81, 84]; // pentatônica
  let musLigada = true, passo = 0, proximo = 0, timer = null, motivo = [];
  const novoMotivo = () => { motivo = Array.from({ length: 8 }, (_, i) => (i % 2 && Math.random() < 0.45 ? null : ESCALA[Math.floor(Math.random() * ESCALA.length)])); };
  const agenda = () => {
    while (proximo < ac.currentTime + 0.15) {
      const compasso = Math.floor(passo / 8) % 4, p = passo % 8, t = proximo, ac0 = ACORDES[compasso];
      if (p === 0) { ac0.forEach((n) => tom(nota(n), t, COL * 8, { tipo: "triangle", vol: 0.05, ataque: 0.25, saida: musGain })); if (compasso === 0 && Math.random() < 0.5) novoMotivo(); }
      if (p === 0 || p === 4) { tom(nota(BAIXO[compasso]), t, COL * 3.5, { tipo: "sine", vol: 0.32, ataque: 0.01, saida: musGain }); tom(120, t, 0.18, { vol: 0.35, ate: 45, saida: musGain }); }
      if (p % 2 === 1) chiado(t, 0.05, { vol: 0.05, de: 7000, ate: 9000, tipo: "highpass", saida: musGain });
      if (p === 2 || p === 6) chiado(t, 0.12, { vol: 0.07, de: 1500, ate: 2500, saida: musGain });
      tom(nota(ac0[p % 3] + 12), t, COL * 0.9, { tipo: "triangle", vol: 0.07, saida: musGain });
      const m = motivo[p]; if (m && (compasso % 2 === 1 || p < 4)) tom(nota(m), t, COL * 1.6, { tipo: "sine", vol: 0.1, saida: musGain });
      passo++; proximo += COL;
    }
  };
  const tocaMusica = () => { if (timer || !musLigada) return; novoMotivo(); proximo = ac.currentTime + 0.1; timer = setInterval(agenda, 40); };
  const paraMusica = () => { clearInterval(timer); timer = null; };

  // ---------------------------------------------------------------- liga (navegador só deixa tocar som depois de um clique, a não ser na live)
  const liga = () => {
    try { cria(); } catch (_) { return; }
    const ok = () => { if (ac.state === "running") { tocaMusica(); document.documentElement.classList.add("som"); } };
    ac.resume().then(ok, () => {}); ok();
  };
  ["pointerdown", "keydown"].forEach((ev) => addEventListener(ev, liga, { passive: true }));
  addEventListener("keydown", (e) => { if (e.key === "m" || e.key === "M") { musLigada = !musLigada; musLigada ? tocaMusica() : paraMusica(); } });

  // ---------------------------------------------------------------- efeitos
  let ultPalp = 0, ultCurt = 0;
  const pronto = () => ac && ac.state === "running";
  const agora = () => ac.currentTime + 0.01;
  // motor: dois osciladores graves passando num filtro; a rotação segue a velocidade
  let mot = null;
  const motorLiga = () => {
    if (mot || !ac) return;
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = "sawtooth"; o2.type = "square"; f.type = "lowpass"; f.frequency.value = 420; f.Q.value = 3; g.gain.value = 0.0001;
    o1.connect(f); o2.connect(f); f.connect(g).connect(sfxGain); o1.start(); o2.start();
    mot = { o1, o2, f, g };
  };
  window.Som = {
    motor(v) { // v = 0..1
      if (!pronto()) return; motorLiga(); const t = ac.currentTime, hz = 38 + v * 70;
      mot.o1.frequency.setTargetAtTime(hz, t, 0.25); mot.o2.frequency.setTargetAtTime(hz * 0.5, t, 0.25);
      mot.f.frequency.setTargetAtTime(300 + v * 900, t, 0.25); mot.g.gain.setTargetAtTime(v > 0.01 ? 0.05 + v * 0.05 : 0.0001, t, 0.3);
    },
    vira() { if (!pronto()) return; const t = agora(); chiado(t, 0.35, { vol: 0.16, de: 900, ate: 3500 }); tom(nota(79), t, 0.12, { tipo: "triangle", vol: 0.12 }); tom(nota(84), t + 0.07, 0.18, { tipo: "triangle", vol: 0.12 }); },
    turbo() { if (!pronto()) return; const t = agora(); chiado(t, 0.9, { vol: 0.22, de: 300, ate: 6000 }); tom(110, t, 0.9, { tipo: "sawtooth", vol: 0.06, ate: 420 }); },
    buzina() { if (!pronto()) return; const t = agora(); [0, 0.22].forEach((d) => { tom(392, t + d, 0.18, { tipo: "square", vol: 0.07 }); tom(494, t + d, 0.18, { tipo: "square", vol: 0.05 }); }); },
    batida() { if (!pronto()) return; const t = agora(); chiado(t, 0.6, { vol: 0.35, de: 2500, ate: 200, tipo: "lowpass" }); tom(80, t, 0.5, { vol: 0.4, ate: 30 }); [0.15, 0.3, 0.45].forEach((d, i) => tom(nota(88 - i * 3), t + d, 0.2, { tipo: "triangle", vol: 0.08 })); },
    desvio() { if (!pronto()) return; const t = agora(); [76, 81, 88].forEach((n, i) => tom(nota(n), t + i * 0.07, 0.25, { tipo: "triangle", vol: 0.12 })); },
    moeda() { if (!pronto()) return; const t = agora(); tom(nota(88), t, 0.08, { tipo: "square", vol: 0.05 }); tom(nota(95), t + 0.07, 0.2, { tipo: "square", vol: 0.05 }); },
    cidade() { if (!pronto()) return; const t = agora(); [72, 76, 79, 84, 88].forEach((n, i) => sino(nota(n), t + i * 0.09, 0.1)); },

    liga,
    abaixa(sim) { if (!ac) return; musGain.gain.setTargetAtTime(sim ? VOL_MUS * 0.3 : VOL_MUS, ac.currentTime, 0.15); }, // música baixa enquanto o narrador fala
    palpite() { if (!pronto() || performance.now() - ultPalp < 140) return; ultPalp = performance.now(); tom(1400 + Math.random() * 400, agora(), 0.06, { vol: 0.05 }); },
    curtida() { if (!pronto() || performance.now() - ultCurt < 220) return; ultCurt = performance.now(); const t = agora(); tom(500 + Math.random() * 200, t, 0.12, { vol: 0.12, ate: 1100 }); },
    quase() { if (!pronto()) return; const t = agora(); tom(520, t, 0.35, { tipo: "triangle", vol: 0.18, ate: 260 }); },
    letra() { if (!pronto()) return; const t = agora(); tom(nota(84), t, 0.12, { tipo: "square", vol: 0.06 }); tom(nota(91), t + 0.09, 0.2, { tipo: "square", vol: 0.06 }); },
    acerto() { if (!pronto()) return; const t = agora(); [72, 76, 79, 84].forEach((n, i) => tom(nota(n), t + i * 0.08, 0.35, { tipo: "triangle", vol: 0.22 })); sino(nota(96), t + 0.34, 0.12); },
    tambem() { if (!pronto()) return; const t = agora(); tom(nota(79), t, 0.15, { tipo: "triangle", vol: 0.15 }); tom(nota(84), t + 0.08, 0.25, { tipo: "triangle", vol: 0.15 }); },
    nova() { if (!pronto()) return; const t = agora(); chiado(t, 0.35, { vol: 0.12, de: 400, ate: 5000 }); [67, 72, 76].forEach((n, i) => tom(nota(n), t + 0.15 + i * 0.1, 0.25, { tipo: "triangle", vol: 0.12 })); },
    fim(alguem) {
      if (!pronto()) return; const t = agora();
      if (alguem) [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.52], [84, 0.64]].forEach(([n, d]) => tom(nota(n), t + d, 0.3, { tipo: "square", vol: 0.07 }));
      else [[67, 0], [66, 0.3], [65, 0.6]].forEach(([n, d]) => tom(nota(n), t + d, 0.45, { tipo: "triangle", vol: 0.16, ate: nota(n) * 0.97 }));
    },
    presente(cat) {
      if (!pronto()) return; const t = agora();
      if (cat === 0) { sino(nota(88), t, 0.2); sino(nota(91), t + 0.1, 0.16); }
      if (cat === 1) { chiado(t, 0.4, { vol: 0.14, de: 600, ate: 7000 }); [76, 79, 83, 88].forEach((n, i) => sino(nota(n), t + 0.2 + i * 0.07, 0.12)); }
      if (cat === 2) { chiado(t, 0.5, { vol: 0.2, de: 5000, ate: 300 }); tom(300, t, 0.4, { tipo: "sawtooth", vol: 0.05, ate: 1200 }); }
      if (cat === 3) { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tom(nota(n), t + i * 0.06, 0.6, { tipo: "triangle", vol: 0.14 })); this.fogos(); }
    },
    fogos() { if (!pronto()) return; const t = agora(); for (let i = 0; i < 7; i++) { const d = 0.2 + Math.random() * 1.2; chiado(t + d, 0.25, { vol: 0.18, de: 3000, ate: 600, tipo: "lowpass" }); tom(90, t + d, 0.15, { vol: 0.2, ate: 40 }); } },
  };
  liga(); // na live (Link do LIVE Studio / janela aberta pelo conector) já começa tocando
})();
