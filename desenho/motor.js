// Motor da caneta: transforma os traços de desenhos.js em pontos e desenha até um certo comprimento.
(function () {
  const TINTA = "#1d2340";
  const rad = (g) => (g * Math.PI) / 180;
  const opc = (a) => (a.length && typeof a[a.length - 1] === "object" && !Array.isArray(a[a.length - 1]) ? a[a.length - 1] : null);
  const nums = (a) => a.slice(1).filter((v) => typeof v === "number");
  const arco = (cx, cy, rx, ry, a0, a1) => {
    const n = Math.max(8, Math.ceil((Math.abs(a1 - a0) / 360) * 60)), pts = [];
    for (let i = 0; i <= n; i++) { const a = rad(a0 + ((a1 - a0) * i) / n); pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
    return pts;
  };
  const curva = (p0, c, p1) => { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]); } return pts; };
  const curva2 = (p0, c1, c2, p1) => { const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30, u = 1 - t; pts.push([0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * p1[k])); } return pts; };
  const pares = (v) => { const r = []; for (let i = 0; i + 1 < v.length; i += 2) r.push([v[i], v[i + 1]]); return r; };
  // um traço vira uma lista de pontos (fechado ou não)
  const pontos = (t) => {
    const v = nums(t);
    switch (t[0]) {
      case "l": return pares(v);
      case "p": { const p = pares(v); return p.concat([p[0]]); }
      case "c": return arco(v[0], v[1], v[2], v[2], -90, 270);
      case "e": return arco(v[0], v[1], v[2], v[3], 180, 540);
      case "a": return arco(v[0], v[1], v[2], v[2], v[3], v[4]);
      case "q": return curva([v[0], v[1]], [v[2], v[3]], [v[4], v[5]]);
      case "b": return curva2([v[0], v[1]], [v[2], v[3]], [v[4], v[5]], [v[6], v[7]]);
      case "s": case "n": {
        const [cx, cy, R] = v, estrela = t[0] === "s", r = estrela ? v[3] : R, n = estrela ? v[4] : v[3], pts = [];
        for (let i = 0; i <= n * (estrela ? 2 : 1); i++) { const a = rad(-90 + (i * 360) / (n * (estrela ? 2 : 1))), rr = estrela && i % 2 ? r : R; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
        return pts;
      }
      case "z": {
        const [cx, cy, r0, r1, voltas] = v, n = Math.ceil(voltas * 50), pts = [];
        for (let i = 0; i <= n; i++) { const k = i / n, a = k * voltas * Math.PI * 2, r = r0 + (r1 - r0) * k; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
        return pts;
      }
    }
    return [];
  };
  const comp = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  // prepara: lista de traços com comprimento acumulado, e as pinturas que aparecem quando o traço termina
  window.prepara = (tracos) => {
    const st = [], pint = []; let cor = TINTA, total = 0;
    const poe = (pts, fim) => { const L = comp(pts); st.push({ pts, cor, ini: total, L }); total += L; return total; };
    for (const t of tracos) {
      if (typeof t === "string") { cor = t; continue; }
      if (t[0] === "k") {
        const o = t[1] || {}; let todos = [];
        for (const s of t.slice(2)) { const p = pontos(s); todos = todos.concat(p); poe(p); }
        if (o.f) pint.push({ pts: todos, f: o.f, quando: total });
        continue;
      }
      const p = pontos(t), o = opc(t); poe(p);
      if (o && o.f) pint.push({ pts: p, f: o.f, quando: total });
    }
    return { st, pint, total };
  };
  // desenha até "ate" (comprimento); devolve a ponta da caneta [x,y] em coordenadas 0–100
  window.desenha = (ctx, d, ate, esc, ox, oy, grossura = 3.4) => {
    const X = (p) => ox + p[0] * esc, Y = (p) => oy + p[1] * esc;
    for (const p of d.pint) {
      if (ate < p.quando) continue;
      const a = Math.min(1, (ate - p.quando) / 25); // pintura aparece aos poucos
      ctx.globalAlpha = a; ctx.fillStyle = p.f; ctx.beginPath();
      p.pts.forEach((q, i) => (i ? ctx.lineTo(X(q), Y(q)) : ctx.moveTo(X(q), Y(q)))); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = grossura * (esc / 3);
    let ponta = null;
    for (const s of d.st) {
      if (ate <= s.ini) break;
      ctx.strokeStyle = s.cor; ctx.beginPath(); ctx.moveTo(X(s.pts[0]), Y(s.pts[0]));
      let feito = s.ini; ponta = s.pts[0];
      for (let i = 1; i < s.pts.length; i++) {
        const a = s.pts[i - 1], b = s.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (feito + l <= ate) { ctx.lineTo(X(b), Y(b)); feito += l; ponta = b; continue; }
        const k = Math.max(0, (ate - feito) / (l || 1)); ponta = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        ctx.lineTo(X(ponta), Y(ponta)); feito = ate; break;
      }
      ctx.stroke();
      if (feito >= ate) break;
    }
    return ponta;
  };
})();
