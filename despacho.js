/* Mapa da cobertura (home): o Brasil em relevo, só contornos (sem pontos nem números: a cobertura é confirmada pela equipe).
   O visitante clica no estado dele; o <select id="state"> é o controle acessível e recebe a escolha.
   Desenhado em canvas 2D com os contornos de mapa-ufs.js. home.js chama window.despacho.set(1): o mapa abre pronto. */
(() => {
  const box = document.querySelector('.dp');
  if (!box || !window.MAPA_UFS) return;
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
  const sel = document.getElementById('state');
  const ufs = Object.keys(MAPA_UFS);
  const NOMES = Object.fromEntries([...(sel?.options || [])].map(o => [o.value, o.text]));
  const clamp = n => Math.min(1, Math.max(0, n));
  const ease = n => 1 - (1 - n) ** 3;

  // Contornos: Path2D por UF, em coordenadas do mapa.
  const bbox = {}, paths = {};
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  for (const uf of ufs) {
    const b = bbox[uf] = [Infinity, Infinity, -Infinity, -Infinity], p = paths[uf] = new Path2D();
    for (const poly of MAPA_UFS[uf]) for (const r of poly) {
      for (let i = 0; i < r.length; i += 2) {
        const x = r[i], y = r[i + 1];
        i ? p.lineTo(x, y) : p.moveTo(x, y);
        b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
      }
      p.closePath();
    }
    X0 = Math.min(X0, b[0]); Y0 = Math.min(Y0, b[1]); X1 = Math.max(X1, b[2]); Y1 = Math.max(Y1, b[3]);
  }
  const inside = (uf, x, y) => MAPA_UFS[uf].some(poly => {
    let c = 0; // par-ímpar entre todos os anéis do polígono (anel externo e furos)
    for (const r of poly) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c++;
    return c % 2 === 1;
  });

  // Relevo: cada estado tem uma altura baixa e estável (derivada da sigla); o escolhido e o sob o ponteiro sobem mais.
  const TILT = .66; // o mapa deita: o eixo vertical encolhe, dando a perspectiva
  const relief = uf => 9 + ((uf.charCodeAt(0) * 31 + uf.charCodeAt(1) * 17) % 11) / 10 * 7;
  const lift = {}; ufs.forEach(u => { lift[u] = 0; });
  const order = [...ufs].sort((p, q) => (bbox[p][1] + bbox[p][3]) - (bbox[q][1] + bbox[q][3])); // do norte ao sul: o sul cobre o norte
  let up = 0, ty = 1; // entrada do relevo (0..1) e escala vertical atual
  const hOf = uf => (relief(uf) + lift[uf]) * up;

  // Câmera e geometria
  let W = 0, H = 0, dpr = 1, area = { x: 0, y: 0, w: 1, h: 1 }, s0 = 1;
  const cam = { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2, k: 1 };
  const goal = { x: cam.x, y: cam.y, k: 1 };
  function resize() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    area = W > 900 ? { x: W * .36, y: 90, w: W * .62, h: H - 130 } : { x: 8, y: 84, w: W - 16, h: H * .5 };
    s0 = Math.min(area.w / (X1 - X0), area.h / (Y1 - Y0));
    aim();
  }
  function aim() {
    if (!chosen) { Object.assign(goal, { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2, k: 1 }); return; }
    const [a, b, c, d] = bbox[chosen];
    goal.x = (a + c) / 2; goal.y = (b + d) / 2;
    goal.k = Math.min(3.4, .78 * Math.min(area.w / ((c - a) * s0), area.h / ((d - b) * s0)));
  }

  // Estado
  let target = 0, pp = 0, chosen = '', hover = '', visible = false, reduced = false;
  window.despacho = { set(p, still) { target = p; reduced = !!still; if (!visible) { pp = target; draw(performance.now()); } } };

  function draw(now) {
    const k = cam.k * s0, cx = area.x + area.w / 2, cy = area.y + area.h / 2;
    up = ease(clamp(pp / .1)); ty = 1 - (1 - TILT) * up;
    for (const u of ufs) lift[u] += (((u === chosen ? 26 : u === pointer.uf ? 14 : 0)) - lift[u]) * (reduced ? 1 : .18);
    const sx = x => (x - cam.x) * k + cx, sy = (y, uf) => (y - cam.y) * k * ty + cy - (uf ? hOf(uf) : 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const a4 = ease(clamp((pp - .78) / .18));
    // estados: laterais em camadas (a extrusão), depois o topo
    hover = '';
    for (const uf of order) {
      const on = uf === chosen, h = hOf(uf);
      ctx.save();
      ctx.lineJoin = 'round';
      if (h > 1) { // sombra no chão
        ctx.setTransform(dpr * k, 0, 0, dpr * k * ty, dpr * (cx - cam.x * k + 6), dpr * (cy - cam.y * k * ty + 4));
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill(paths[uf]);
      }
      for (let j = h; j > 0; j -= 1.5) {
        ctx.setTransform(dpr * k, 0, 0, dpr * k * ty, dpr * (cx - cam.x * k), dpr * (cy - cam.y * k * ty - j));
        const t = 1 - j / h; // base escura, borda de cima mais clara
        ctx.fillStyle = on ? `rgb(${24 + t * 40 | 0},${40 + t * 56 | 0},${84 + t * 80 | 0})` : `rgb(${10 + t * 24 | 0},${14 + t * 30 | 0},${30 + t * 52 | 0})`;
        ctx.fill(paths[uf]);
      }
      ctx.setTransform(dpr * k, 0, 0, dpr * k * ty, dpr * (cx - cam.x * k), dpr * (cy - cam.y * k * ty - h));
      ctx.lineWidth = 1 / k;
      ctx.fillStyle = on ? '#33559e' : uf === pointer.uf ? '#2d3b6b' : '#1e2745';
      ctx.strokeStyle = on ? '#9db6ec' : uf === pointer.uf ? '#7d93c9' : '#38435f';
      ctx.fill(paths[uf]); ctx.stroke(paths[uf]);
      ctx.restore();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // etiqueta do estado sob o ponteiro
    if (a4 > .5 && pointer.uf) {
      ctx.font = '600 13px Manrope, system-ui, sans-serif';
      const t = NOMES[pointer.uf] || pointer.uf, w = ctx.measureText(t).width + 20;
      const bx = Math.min(W - w - 8, pointer.x + 14), by = Math.max(8, pointer.y - 38);
      ctx.fillStyle = 'rgba(16,19,31,.95)'; ctx.strokeStyle = '#3d4058';
      ctx.beginPath(); ctx.roundRect(bx, by, w, 28, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eef1ff'; ctx.fillText(t, bx + 10, by + 18);
    }
  }

  function frame(now) {
    if (!visible) return;
    const f = reduced ? 1 : .14;
    pp += (target - pp) * f; if (Math.abs(target - pp) < .0005) pp = target;
    cam.x += (goal.x - cam.x) * f; cam.y += (goal.y - cam.y) * f; cam.k += (goal.k - cam.k) * f;
    draw(now);
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestAnimationFrame(frame); }, { rootMargin: '100px' }).observe(box);

  // Ponteiro: só escolhe estado quando a última tela está acesa; o <select> segue sendo o controle acessível.
  const pointer = { x: 0, y: 0, uf: '' };
  function pick(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const k = cam.k * s0, cx = area.x + area.w / 2, cy = area.y + area.h / 2;
    const mx = (x - cx) / k + cam.x;
    let uf = '';
    for (let i = order.length - 1; i >= 0 && !uf; i--) { // de cima (sul) para baixo, como foi pintado
      const u = order[i], my = (y - cy + hOf(u)) / (k * ty) + cam.y; // o estado está erguido: desfaz a altura antes de testar
      if (mx >= bbox[u][0] && mx <= bbox[u][2] && my >= bbox[u][1] && my <= bbox[u][3] && inside(u, mx, my)) uf = u;
    }
    return { x, y, uf };
  }
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && target > .85) Object.assign(pointer, pick(e)); else pointer.uf = ''; });
  cv.addEventListener('pointerleave', () => { pointer.uf = ''; });
  cv.addEventListener('click', e => {
    if (target < .85 || !sel) return;
    const { uf } = pick(e);
    if (uf) { sel.value = uf === sel.value ? '' : uf; sel.dispatchEvent(new Event('change')); }
  });
  sel?.addEventListener('change', () => {
    chosen = sel.value;
    aim();
  });
  new ResizeObserver(resize).observe(cv);
  resize();
})();
