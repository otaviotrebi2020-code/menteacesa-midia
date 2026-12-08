// Narrador: o Mente Acesa fala em voz alta (voz do navegador, em português).
// Narrador.diz(texto, prioridade) — prioridade 3 = importante (acerto, presente), 1 = conversa (pode ser descartada).
// Nada que vem do chat é lido sem passar pelo filtro (palavrão, link, número, texto comprido).
(() => {
  const sint = window.speechSynthesis;
  let voz = null;
  const escolheVoz = () => {
    const vs = (sint && sint.getVoices()) || [];
    const pt = vs.filter((v) => /^pt(-|_)?BR/i.test(v.lang)), qualquerPt = vs.filter((v) => /^pt/i.test(v.lang));
    const pref = ["Francisca", "Thalita", "Brenda", "Leila", "Antonio", "Google português do Brasil", "Luciana", "Maria"];
    voz = pref.map((n) => pt.find((v) => v.name.includes(n))).find(Boolean) || pt.find((v) => /natural|online/i.test(v.name)) || pt[0] || qualquerPt[0] || null;
  };
  if (sint) { escolheVoz(); sint.onvoiceschanged = escolheVoz; }

  // ---------------------------------------------------------------- filtro do que pode ser lido em voz alta
  const RUINS = ["porra", "caralh", "buceta", "boceta", "puta", "puto", "merda", "foda", "fode", "fdp", "vsf", "pqp", "tnc", "cu", "cuzao", "viado", "bicha",
    "arromb", "piroca", "pau", "rola", "xota", "xoxota", "bosta", "corno", "vagabund", "vadia", "prostitut", "penis", "vagina", "sexo", "nude", "nudes",
    "gostos", "macaco", "macaca", "retardad", "mongol", "idiota", "otario", "otaria", "babaca", "lixo", "nazi", "hitler", "estupr", "matar", "morre", "suicid",
    "droga", "maconha", "cocaina", "crack", "pinto", "peitos", "bunda", "safad", "tesao", "punheta", "siririca", "cacete", "desgraca", "imbecil", "burro", "burra"];
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const limpo = (s) => { const n = " " + norm(s).replace(/[^a-z ]+/g, " ") + " "; return !RUINS.some((r) => (r.length <= 3 ? n.includes(" " + r + " ") : n.includes(r))); };
  // nome pra falar: só letras e espaço, curto; se tiver coisa feia vira "alguém"
  const nome = (u) => {
    let s = String(u || "").replace(/[_\.\-]+/g, " ").replace(/[^\p{L} ]+/gu, " ").replace(/\s+/g, " ").trim();
    if (s.length > 16) s = s.split(" ")[0].slice(0, 16);
    return s.length >= 2 && limpo(s) ? s : "alguém";
  };
  // palpite pra ler: até 3 palavras, só letras, sem palavrão
  const palpite = (t) => {
    const s = String(t || "").trim();
    if (!s || s.length > 22 || /[0-9@#/:]|http|www/i.test(s)) return null;
    const p = s.replace(/[^\p{L} \-]+/gu, "").trim();
    if (!p || p.split(/\s+/).length > 3 || !limpo(p)) return null;
    return p.toLowerCase();
  };

  // ---------------------------------------------------------------- fila de falas
  const fila = []; let falando = false, ultimoFim = 0;
  const proxima = () => {
    if (falando || !fila.length) return;
    fila.sort((a, b) => b.p - a.p);
    const { t } = fila.shift();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "pt-BR"; if (voz) u.voice = voz; u.rate = 1.08; u.pitch = 1.12; u.volume = 1;
    falando = true; window.Som && Som.abaixa && Som.abaixa(true);
    const fim = () => { if (!falando) return; falando = false; ultimoFim = performance.now(); window.Som && Som.abaixa && Som.abaixa(false); setTimeout(proxima, 250); };
    u.onend = fim; u.onerror = fim; setTimeout(fim, 9000 + t.length * 90); // garante que nunca trava
    try { sint.speak(u); } catch (_) { fim(); }
  };
  const LIGADO = /voz/.test(location.hash); // voz desligada (só liga com #live-voz no link)
  const diz = (texto, p = 2) => {
    if (!LIGADO || !sint || !texto) return false;
    if (p <= 1 && (falando || fila.length >= 1)) return false; // conversa só quando está quieto
    if (p === 2 && fila.length >= 3) return false;
    if (fila.length >= 5) fila.splice(fila.findIndex((f) => f.p < p), 1);
    fila.push({ t: texto, p }); proxima(); return true;
  };
  window.Narrador = { diz, nome, palpite, limpo, ocupado: () => falando || fila.length > 0, quieto: () => performance.now() - ultimoFim };
})();
