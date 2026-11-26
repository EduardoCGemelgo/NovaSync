/* Home: a página anda de parada em parada (trava.js). Dois trechos presos usam o mesmo mecanismo de cenas com corte
   de cinema: o trailer do topo e a passagem Konso → Horus. O resto é solto: painel vivo do Konso no topo, calculadora,
   carrossel do "como funciona", mapa clicável (despacho.js), parceiros e o pedido em uma frase.
   html.still = movimento reduzido ou "Pausar animações": sem trava, sem cortes, as cenas viram blocos. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduce.matches || root.dataset.motion === 'paused';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let queued = false;

  // 1. Cenas presas: uma tela de rolagem por cena; entre cenas, um corte (animações hm-<corte>-in/out do home.css).
  // cuts[i] = corte entre a cena i e a i+1: [nome, duração em ms, curva].
  function story(el, cuts) {
    const shots = $$('.hm-beat', el), wall = el.querySelector('.hm-wall');
    const s = { el, shots, scene: 0 };
    s.cut = (to, from) => {
      s.scene = to;
      shots.forEach(b => { b.classList.remove('is-on', 'is-out'); b.style.animation = ''; });
      if (wall) wall.style.animation = '';
      shots[to].classList.add('is-on');
      if (from === null || from === to || still()) return;
      // Voltando, o mesmo corte toca de trás para frente. Salto de várias cenas usa o corte que chega ao destino.
      const fwd = to > from;
      const [name, ms, ease] = cuts[fwd ? to - 1 : to];
      const run = `${ms}ms ${ease} both ${fwd ? 'normal' : 'reverse'}`;
      shots[from].classList.add('is-out');
      void el.offsetWidth; // reinicia a animação mesmo quando o corte repete
      (fwd ? shots[from] : shots[to]).style.animation = `hm-${name}-out ${run}`;
      (fwd ? shots[to] : shots[from]).style.animation = `hm-${name}-in ${run}`;
      if (name === 'wall' && wall) wall.style.animation = `hm-wall ${run}`;
    };
    return s;
  }
  const WALL = ['wall', 1200, 'cubic-bezier(.65,0,.35,1)'];
  const stories = [
    story($('#inicio .hm-story'), [WALL, ['whip', 800, 'cubic-bezier(.8,0,.2,1)'], ['zoom', 1100, 'cubic-bezier(.7,0,.3,1)'], ['volta', 1500, 'cubic-bezier(.2,.7,.1,1)']]),
    story($('#horus .hm-story'), [WALL]), // Konso → Horus: o mesmo corte "parede" da 1ª passagem do trailer
  ];

  // Trava de rolagem (trava.js). Paradas: o topo, cada cena presa, o início de cada seção e o fim; um trecho mais
  // alto que a tela ganha paradas intermediárias. O corte começa no mesmo instante do deslize.
  const blocks = $$('main > section');
  const strip = $('#custo');
  const top = el => el.getBoundingClientRect().top + scrollY;
  function stops() {
    const h = innerHeight, end = root.scrollHeight - h;
    const fitY = y => Math.round(Math.min(end, Math.max(0, y)));
    const beats = stories.map(s => s.shots.map((_, i) => fitY(top(s.el) + i * s.el.offsetHeight / s.shots.length)));
    // Início de cada seção, onde o link do menu leva, e o fim: essas nunca saem.
    const pins = new Set([0, end, ...blocks.map(s => fitY(top(s) - parseFloat(getComputedStyle(s).scrollMarginTop)))]);
    const held = [beats[0][0], fitY(top(strip))]; // o trailer vai direto à calculadora
    const a = [0];
    for (const y of [...pins, ...beats.flat()].sort((p, q) => p - q)) {
      if (y - a.at(-1) < h * .3) { // quase iguais: fica a de cima, salvo início de seção e fim
        if (!pins.has(y) || y - a.at(-1) < 3) continue;
        if (y === end && !pins.has(a.at(-1))) a.pop();
      }
      const prev = a.at(-1);
      if (!(prev >= held[0] && y <= held[1]) && y - prev > h * 1.2)
        for (let n = Math.ceil((y - prev) / (h * .92)), i = 1; i < n; i++) a.push(Math.round(prev + (y - prev) * i / n));
      a.push(y);
    }
    return { a, beats };
  }
  // a parada define a cena de cada trecho preso: a última já passada
  const tag = (list, y) => Math.max(0, list.filter(v => v <= y).length - 1);
  function show(y, { beats }, first) {
    stories.forEach((s, k) => { const to = tag(beats[k], y); if (first || to !== s.scene) s.cut(to, first ? null : s.scene); });
  }
  const pick = trava(stops, show);
  // Teclado: o foco que entra numa cena escondida leva a rolagem até ela (a cena da vez é a única à vista).
  stories.forEach((s, k) => s.shots.forEach((b, i) => b.addEventListener('focusin', () => {
    if (s.scene === i || still()) return;
    scrollTo({ top: stops().beats[k][i], behavior: 'instant' });
  })));

  // 2. Topo: painel do Konso. A cada leitura o relógio anda; na 3ª o Totem 2 vira aviso, depois volta ao normal.
  const live = $('.hm-live');
  if (live) {
    const rows = $$('li', live), bad = $('[data-live-bad]', live);
    const clock = $('[data-live-clock]', live), log = $('[data-live-log]', live);
    const LABEL = { ok: 'Tudo certo', bad: 'Aviso', tec: 'Técnico a caminho', val: 'Conferindo' };
    const SEQ = [ // [hora, estado do Totem 2, linha do registro]
      ['02:00', 'ok', '4 máquinas lidas. Nenhum aviso.'],
      ['02:10', 'ok', '4 máquinas lidas. Nenhum aviso.'],
      ['02:14', 'bad', 'Totem 2: leitor de cartão caiu, 4ª queda em 7 dias. Suspeito: cabo USB.'],
      ['08:10', 'tec', 'Técnico da região a caminho, com o escopo.'],
      ['11:40', 'val', 'Técnico atendeu o Totem 2. Conferindo as próximas leituras.'],
      ['11:50', 'ok', 'Totem 2: leituras normais de novo. Aviso encerrado.'],
    ];
    const paint = i => {
      const [t, st, msg] = SEQ[i];
      clock.textContent = t;
      bad.dataset.s = st; bad.querySelector('em').textContent = LABEL[st];
      log.textContent = `${t} · ${msg}`;
      log.dataset.s = st;
      rows.forEach(r => r.classList.remove('is-read'));
      void live.offsetWidth;
      rows.forEach(r => r.classList.add('is-read'));
    };
    let step = 0, seen = true;
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(live);
    const still0 = () => { if (still()) paint(2); }; // parado, o painel mostra o aviso
    still0();
    setInterval(() => { if (!still() && seen && !document.hidden) paint(step = (step + 1) % SEQ.length); }, 2600);
    reduce.addEventListener('change', still0);
    new MutationObserver(still0).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  }

  // 3. Calculadora: prejuízo do mês ao lado do preço do Konso para a mesma quantidade de máquinas.
  const calc = $('#calc');
  if (calc) {
    const PRECO = [59, 57, 54, 52, 50, 48, 46, 43, 41, 39]; // por máquina, por mês; todas pagam o valor da faixa
    const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
    const f = { hora: $('#calc-hora'), horas: $('#calc-horas'), maq: $('#calc-maq') };
    const touched = new Set(), edited = new Set();
    // "1.200,50", "1200.5", "R$ 200" viram número; vazio ou texto vira NaN
    const num = v => {
      v = v.replace(/\s|R\$/g, '');
      if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
      else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '');
      return v === '' || !/^\d*\.?\d+$/.test(v) ? NaN : Number(v);
    };
    const MSG = {
      hora: 'Informe quanto custa uma hora parada, em reais: um número maior que zero, como 200.',
      horas: 'Informe as horas paradas no mês: um número maior que zero, como 6.',
      maq: 'Informe um número inteiro de máquinas, de 1 a 10.',
    };
    const res = $('[data-calc-res]', calc), grande = $('[data-calc-grande]', calc), nota = $('[data-calc-nota]', calc);
    function run() {
      const v = { hora: num(f.hora.value), horas: num(f.horas.value), maq: num(f.maq.value) };
      const ok = { hora: v.hora > 0, horas: v.horas > 0, maq: Number.isInteger(v.maq) && v.maq >= 1 };
      for (const k in f) {
        const bad = !ok[k] && (touched.has(k) || f[k].value.trim() !== '');
        f[k].setAttribute('aria-invalid', String(bad));
        $(`#${f[k].id}-err`).textContent = bad ? MSG[k] : '';
      }
      const big = ok.maq && v.maq > 10;
      grande.hidden = !big;
      res.hidden = big;
      if (big) { nota.textContent = ''; return; }
      if (!(ok.hora && ok.horas && ok.maq)) {
        res.classList.add('is-off');
        nota.textContent = 'Corrija o campo marcado para ver a conta.';
        return;
      }
      res.classList.remove('is-off');
      const n = v.maq, p = PRECO[n - 1], perda = v.hora * v.horas;
      $('[data-calc-perda]', calc).textContent = brl.format(perda);
      $('[data-calc-perda-conta]', calc).textContent = `${brl.format(v.hora)} × ${nf.format(v.horas)} h`;
      $('[data-calc-konso]', calc).textContent = brl.format(n * p);
      $('[data-calc-konso-conta]', calc).textContent = `${n} ${n > 1 ? 'máquinas' : 'máquina'} × ${brl.format(p)} · no anual, ${brl.format(Math.round(n * p * 90) / 100)}`;
      nota.textContent = edited.size === 3 ? 'Estimativa feita com os valores informados.'
        : edited.size ? 'Estimativa feita com os valores informados. Os campos marcados ainda são exemplo.'
        : 'Estimativa feita com os valores de exemplo. Troque pelos seus.';
    }
    for (const k in f) {
      f[k].addEventListener('input', () => { if (!edited.has(k)) { edited.add(k); const ex = f[k].parentNode.querySelector('[data-ex]'); if (ex) ex.hidden = true; } run(); });
      f[k].addEventListener('blur', () => { touched.add(k); run(); });
    }
    calc.addEventListener('submit', e => { e.preventDefault(); Object.keys(f).forEach(k => touched.add(k)); run(); });
    run();
  }

  // 4. Como funciona: carrossel livre (scroll-snap). Setas, teclado, dedo e arrasto com o mouse.
  const track = $('#flow-track');
  if (track) {
    const slides = $$('.hm-slide', track), prev = $('[data-car-prev]'), next = $('[data-car-next]'), pos = $('[data-car-pos]');
    // paradas reais: o início de cada passo, limitado ao fim da trilha (na tela larga os dois últimos passos dividem a mesma)
    const xs = () => { const max = track.scrollWidth - track.clientWidth; return slides.map(s => Math.max(0, Math.min(max, s.offsetLeft - slides[0].offsetLeft))); };
    const cur = () => { const x = xs(); return x.reduce((b, v, i) => Math.abs(v - track.scrollLeft) < Math.abs(x[b] - track.scrollLeft) ? i : b, 0); };
    const to = left => track.scrollTo({ left, behavior: still() ? 'auto' : 'smooth' });
    const go = i => to(xs()[Math.max(0, Math.min(slides.length - 1, i))]);
    // um passo na direção d a partir de onde a trilha está; sem passo nessa direção, encaixa no mais próximo
    const step = d => { const x = xs(), l = track.scrollLeft; const t = d > 0 ? x.find(v => v > l + 2) : x.findLast(v => v < l - 2); to(t ?? x[cur()]); };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max - 2;
      if (pos) pos.textContent = String(track.scrollLeft >= max - 2 ? slides.length : cur() + 1).padStart(2, '0');
    };
    prev?.addEventListener('click', () => step(-1));
    next?.addEventListener('click', () => step(1));
    track.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); step(d); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); go(e.key === 'Home' ? 0 : slides.length - 1); }
    });
    let drag = null;
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 4) { drag.moved = true; track.classList.add('is-drag'); }
      if (drag.moved) { track.scrollLeft = drag.left - dx; e.preventDefault(); }
    });
    addEventListener('pointerup', () => {
      if (!drag) return;
      const moved = drag.moved, from = drag.left;
      drag = null;
      if (!moved) return;
      track.classList.remove('is-drag');
      // solta: encaixa no passo seguinte na direção do arrasto
      step(Math.sign(track.scrollLeft - from));
    });
    track.addEventListener('dragstart', e => e.preventDefault());
    track.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }

  // 5. Cobertura: só o mapa (despacho.js) e o select. Escolhido o estado, aparece o nome e o botão do WhatsApp
  // (o link com o estado é montado em novasync.js).
  const sel = $('#state'), cobOn = $('[data-cob-on]');
  if (sel && cobOn) sel.addEventListener('change', () => {
    cobOn.hidden = !sel.value;
    const nm = $('#coverage-state-name');
    if (nm && sel.value) nm.textContent = sel.options[sel.selectedIndex].text;
  });

  // Parceiros: um depoimento por vez, escolhido pela célula do logo.
  const pqTabs = $$('.pq-tabs button'), pqQuotes = $$('.pq-quote'), pqBox = $('.pw-box');
  const pq = i => {
    pqTabs.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    pqQuotes.forEach((p, k) => { p.hidden = k !== i; });
    if (pqBox) pqBox.dataset.sel = i;
  };
  pqTabs.forEach((b, i) => {
    b.addEventListener('click', () => pq(i));
    b.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (d) { const k = (i + d + pqTabs.length) % pqTabs.length; pq(k); pqTabs[k].focus(); e.preventDefault(); } });
  });

  // 6. O pedido em uma frase: a frase vira a primeira mensagem.
  const cm = ['#cm-ramo', '#cm-uf', '#cm-fazer'].map(s => $(s)), wa = $('#cm-wa');
  if (cm.every(Boolean) && wa) {
    const compose = () => {
      const [r, u, f] = cm.map(s => s.value);
      wa.href = 'https://wa.me/5511993287070?text=' + encodeURIComponent(`Olá. Meu ramo é ${r} e preciso de técnicos em ${u} para ${f}.`);
    };
    // Cada seleção ganha a largura do texto escolhido (field-sizing ainda não existe em todo navegador).
    const meter = document.createElement('span');
    meter.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit;letter-spacing:inherit';
    const fitSel = s => {
      if (innerWidth <= 700) { s.style.width = ''; return; }
      const cs = getComputedStyle(s); meter.style.font = cs.font; meter.style.letterSpacing = cs.letterSpacing;
      meter.textContent = s.selectedOptions[0].text; s.parentNode.append(meter);
      s.style.width = Math.ceil(meter.getBoundingClientRect().width + parseFloat(cs.paddingLeft) * 2 + 8) + 'px'; meter.remove();
    };
    cm.forEach(s => { s.addEventListener('change', () => fitSel(s)); fitSel(s); });
    addEventListener('resize', () => cm.forEach(fitSel));
    document.fonts?.ready.then(() => cm.forEach(fitSel));
    cm.forEach(s => s.addEventListener('change', compose));
    compose();
    // o estado escolhido no mapa entra na frase
    sel?.addEventListener('change', () => { if (sel.value) { cm[1].value = sel.value; fitSel(cm[1]); compose(); } });
  }

  function frame() { queued = false; pick(); }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function mode() {
    root.classList.toggle('still', still());
    window.despacho?.set(1, still()); // o mapa já abre no fim: clicável, sem a cena dos chamados
    schedule();
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  reduce.addEventListener('change', mode);
  new MutationObserver(mode).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  mode();
})();
