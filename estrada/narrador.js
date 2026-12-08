// Narrador: o Mente Acesa fala com voz gravada (voz/*.mp3).
// Narrador.diz(fala, prioridade) — prioridade 3 = importante (acerto, presente), 1 = conversa (pode ser descartada).
// Nada do chat é lido em voz alta; nome() e palpite() filtram o que aparece no balão.
(() => {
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

  // ---------------------------------------------------------------- fila de falas (voz gravada, arquivos em voz/*.mp3)
  const cache = {};
  const clip = (k) => cache[k] || (cache[k] = Object.assign(new Audio("voz/" + k + ".mp3"), { preload: "auto" }));
  ["direita1", "direita2", "esquerda1", "esquerda2", "acelera1", "acelera2", "perigo1", "perigo2", "bateu1", "bateu2"].forEach(clip); // já deixa carregado
  const fila = []; let falando = false, ultimoFim = 0;
  const proxima = () => {
    if (falando || !fila.length) return;
    fila.sort((a, b) => b.p - a.p);
    const { t } = fila.shift();
    const a = clip(t);
    falando = true; window.Som && Som.abaixa && Som.abaixa(true);
    let seg = 0;
    const fim = () => { if (!falando) return; falando = false; clearTimeout(seg); ultimoFim = performance.now(); window.Som && Som.abaixa && Som.abaixa(false); setTimeout(proxima, 300); };
    a.onended = fim; a.onerror = fim; seg = setTimeout(fim, 9000); // garante que nunca trava
    try { a.currentTime = 0; a.volume = 1; const pr = a.play(); if (pr && pr.catch) pr.catch(fim); } catch (_) { fim(); }
  };
  // diz("acerto1", 3): toca a fala gravada. Prioridade 1 = conversa (só se estiver quieto).
  const diz = (k, p = 2) => {
    if (!k) return false;
    if (p <= 1 && (falando || fila.length >= 1)) return false;
    if (p === 2 && fila.length >= 2) return false;
    if (fila.length >= 4) fila.splice(fila.findIndex((f) => f.p < p), 1);
    fila.push({ t: k, p }); proxima(); return true;
  };
  window.Narrador = { diz, nome, palpite, limpo, ocupado: () => falando || fila.length > 0, quieto: () => performance.now() - ultimoFim };
})();
