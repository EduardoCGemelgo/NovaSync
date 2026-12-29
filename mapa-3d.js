/* Mapa da cobertura (home): o Brasil em relevo, em canvas 2D com os contornos de mapa-ufs.js.
   O <select id="uf"> é o controle acessível; o clique no mapa escolhe nele. */
(() => {
  const box = document.querySelector('.mapa3d');
  if (!box || !window.MAPA_UFS) return;
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
  const sel = document.getElementById('uf');
  const ufs = Object.keys(MAPA_UFS);
  const claro = getComputedStyle(box).getPropertyValue('--claro').trim() || '#f2f2ee';
  const NOMES = Object.fromEntries([...(sel.options || [])].map(o => [o.value, o.text]));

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
  const ty = TILT;
  const hOf = uf => relief(uf) + lift[uf];

  // Câmera e geometria
  let W = 0, H = 0, dpr = 1, area = { x: 0, y: 0, w: 1, h: 1 }, s0 = 1;
  const cam = { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2, k: 1 };
  const goal = { x: cam.x, y: cam.y, k: 1 };
  function resize() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    area = { x: 8, y: 24, w: W - 16, h: H - 32 };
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
  let chosen = sel.value, visible = false; // o navegador pode devolver a lista preenchida ao voltar
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw(now) {
    const k = cam.k * s0, cx = area.x + area.w / 2, cy = area.y + area.h / 2;
    for (const u of ufs) lift[u] += (((u === chosen ? 26 : u === pointer.uf ? 14 : 0)) - lift[u]) * (reduced ? 1 : .18);
    const sx = x => (x - cam.x) * k + cx, sy = (y, uf) => (y - cam.y) * k * ty + cy - (uf ? hOf(uf) : 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // estados: laterais em camadas (a extrusão), depois o topo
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
        ctx.fillStyle = on ? `rgb(${90 + t * 70 | 0},${90 + t * 70 | 0},${86 + t * 68 | 0})` : `rgb(${10 + t * 34 | 0},${10 + t * 34 | 0},${10 + t * 32 | 0})`;
        ctx.fill(paths[uf]);
      }
      ctx.setTransform(dpr * k, 0, 0, dpr * k * ty, dpr * (cx - cam.x * k), dpr * (cy - cam.y * k * ty - h));
      ctx.lineWidth = 1 / k;
      ctx.fillStyle = on ? claro : uf === pointer.uf ? '#3a3a38' : '#1b1b1b';
      ctx.strokeStyle = on ? claro : uf === pointer.uf ? '#8a8a86' : '#5a5a57';
      ctx.fill(paths[uf]); ctx.stroke(paths[uf]);
      ctx.restore();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // etiqueta do estado sob o ponteiro
    if (pointer.uf) {
      ctx.font = '600 13px Manrope, system-ui, sans-serif';
      const t = NOMES[pointer.uf] || pointer.uf, w = ctx.measureText(t).width + 20;
      const bx = Math.min(W - w - 8, pointer.x + 14), by = Math.max(8, pointer.y - 38);
      ctx.fillStyle = 'rgba(12,12,12,.95)'; ctx.strokeStyle = '#5a5a57';
      ctx.beginPath(); ctx.roundRect(bx, by, w, 28, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2f2ee'; ctx.fillText(t, bx + 10, by + 18);
    }
  }

  function frame(now) {
    if (!visible) return;
    const f = reduced ? 1 : .14;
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
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') Object.assign(pointer, pick(e)); else pointer.uf = ''; });
  cv.addEventListener('pointerleave', () => { pointer.uf = ''; });
  cv.addEventListener('click', e => {
    const { uf } = pick(e);
    if (uf) { sel.value = uf === sel.value ? '' : uf; sel.dispatchEvent(new Event('change')); }
  });
  sel.addEventListener('change', () => {
    chosen = sel.value;
    box.classList.toggle('zoom', !!chosen);
    aim();
  });
  new ResizeObserver(resize).observe(cv);
  box.classList.toggle('zoom', !!chosen);
  resize();
  aim();
})();
