/* Home: a página anda de parada em parada (trava.js). Dois trechos presos usam o mesmo mecanismo de cenas com corte
   de cinema: o trailer do topo e a passagem Konso → Horus. O resto é solto: painel vivo do Konso no topo, calculadora,
   o atendimento em três atos do "como funciona" (as fotos trocam com o mesmo corte), mapa clicável (despacho.js),
   parceiros e o pedido em uma frase.
   html.still = movimento reduzido ou "Pausar animações": sem trava, sem cortes, as cenas viram blocos. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const low = matchMedia('(max-height: 560px)'); // tela baixa (zoom alto, celular deitado): cena presa de 100svh não cabe
  const still = () => reduce.matches || low.matches || root.dataset.motion === 'paused';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let queued = false;

  // 1. Cenas presas: uma tela de rolagem por cena; entre cenas, um corte (animações hm-<corte>-in/out do home.css).
  // cuts[i] = corte entre a cena i e a i+1: [nome, duração em ms, curva].
  function story(el, cuts) {
    const shots = $$('.hm-beat', el), wall = el.querySelector('.hm-wall');
    const s = { el, shots, scene: 0 };
    // Decodifica já as fotos das cenas escondidas: sem isso o Brave decodifica no meio do corte e a cena pisca.
    shots.forEach(b => b.querySelector('img')?.decode?.().catch(() => {}));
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
      // Fim do corte: solta as camadas presas no estado final (escala, desfoque, parede). Guardadas, somam memória
      // de vídeo e o Brave numa tela larga deixa pedaço da cena preto.
      const n = s.n = (s.n || 0) + 1;
      setTimeout(() => {
        if (s.n !== n) return;
        shots.forEach(b => { b.style.animation = ''; if (b !== shots[to]) b.classList.remove('is-out'); });
        if (wall) wall.style.animation = '';
      }, ms + 60);
    };
    return s;
  }
  const WALL = ['wall', 1200, 'cubic-bezier(.65,0,.35,1)'];
  const stories = [
    story($('#inicio .hm-story'), [WALL, ['whip', 800, 'cubic-bezier(.8,0,.2,1)'], ['volta', 1500, 'cubic-bezier(.2,.7,.1,1)'], ['zoom', 1100, 'cubic-bezier(.7,0,.3,1)']]),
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
      if (!(prev >= held[0] && y <= held[1]) && y - prev > h + 24) {
        // a última parada intermediária encosta o fim do trecho no pé da tela: nada de meia tela vazia
        const last = y - h;
        for (let v = prev + h * .92; v < last - h * .3; v += h * .92) a.push(Math.round(v));
        a.push(Math.round(last));
      }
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
  // Konso ⇄ Horus: a seta de cada tela leva à outra (o corte toca porque a rolagem passa para a outra cena).
  $$('[data-hk-go]').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.hkGo, shot = stories[1].shots[i], to = shot.querySelector('[data-hk-go]');
    if (still()) { shot.scrollIntoView({ behavior: 'smooth' }); to?.focus({ preventScroll: true }); return; }
    scrollTo({ top: stops().beats[1][i], behavior: 'instant' });
    to?.focus({ preventScroll: true });
  }));

  // Link "Horus" (menu, rodapé, endereço com #horus): novasync.js chama isto em vez de rolar ao início da seção, que abre no Konso.
  window.irHorus = () => {
    const shot = stories[1].shots[1];
    if (still()) shot.scrollIntoView(); else scrollTo({ top: stops().beats[1][1], behavior: 'instant' });
  };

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
    const PRECO = [59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 39]; // por máquina, por mês; todas pagam o valor da faixa
    const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
    const f = { hora: $('#calc-hora'), horas: $('#calc-horas'), maq: $('#calc-maq') };
    const touched = new Set();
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
      maq: 'Informe um número inteiro de máquinas, de 1 a 20.',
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
      const big = ok.maq && v.maq > 20;
      grande.hidden = !big;
      res.hidden = big;
      if (big) { nota.textContent = ''; return; }
      if (!(ok.hora && ok.horas && ok.maq)) {
        res.classList.add('is-off');
        nota.textContent = Object.keys(f).some(k => f[k].getAttribute('aria-invalid') === 'true') ? 'Corrija o campo marcado para ver a conta.' : 'Preencha os três campos para ver a conta.';
        return;
      }
      res.classList.remove('is-off');
      const n = v.maq, p = PRECO[n - 1], perda = v.hora * v.horas;
      $('[data-calc-perda]', calc).textContent = brl.format(perda);
      $('[data-calc-perda-conta]', calc).textContent = `${brl.format(v.hora)} × ${nf.format(v.horas)} h`;
      $('[data-calc-konso]', calc).textContent = brl.format(n * p);
      $('[data-calc-konso-conta]', calc).textContent = `${n} ${n > 1 ? 'máquinas' : 'máquina'} × ${brl.format(p)} · no anual, ${brl.format(Math.round(n * p * 90) / 100)} por mês`;
      nota.textContent = 'Estimativa feita com os valores informados.';
    }
    for (const k in f) {
      f[k].addEventListener('input', run);
      f[k].addEventListener('blur', () => { touched.add(k); run(); });
    }
    calc.addEventListener('submit', e => { e.preventDefault(); Object.keys(f).forEach(k => touched.add(k)); run(); });
    run();
  }

  // 4. Como funciona: um atendimento do Totem 2 em três atos. O palco muda por data-act (home.css); o relógio grande
  // corre de um horário ao outro; as fotos trocam com o corte "parede". Anda sozinho com a barra de progresso enquanto
  // está à vista; clique nos atos, setas, teclado ou arrasto passam a mão ao visitante. Parado: os três atos à vista.
  const fx = $('#como-funciona.fx');
  let fxSync = () => {};
  if (fx) {
    const tabs = $$('[role="tab"]', fx), says = $$('[role="tabpanel"]', fx), bars = $$('.fx-bar b', fx);
    const clock = $('[data-fx-clock]', fx), play = $('[data-fx-play]', fx);
    const shots = story($('.fx-shots', fx), [WALL, WALL]);
    const MIN = [134, 490, 700]; // 02:14, 08:10, 11:40
    const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    let act = 0, auto = true, raf = 0;
    const run = (from, to) => { // relógio em lapso de tempo
      cancelAnimationFrame(raf);
      if (still() || from === to) { clock.textContent = hhmm(to); return; }
      const t0 = performance.now();
      raf = requestAnimationFrame(function f(now) {
        const t = Math.min(1, (now - t0) / 1100), e = 1 - (1 - t) ** 3;
        clock.textContent = hhmm(Math.round(from + (to - from) * e));
        if (t < 1) raf = requestAnimationFrame(f);
      });
    };
    // play: anda sozinho; paused: parado pelo botão (a barra guarda onde estava); manual: o visitante assumiu; end: acabou
    const label = { play: 'Pausar', paused: 'Continuar', manual: 'Continuar sozinho', end: 'Ver de novo' };
    const setPlay = st => { play.dataset.state = fx.dataset.play = st; play.setAttribute('aria-label', label[st]); };
    function go(i, user) {
      i = Math.max(0, Math.min(tabs.length - 1, i));
      if (user) { auto = false; setPlay('manual'); }
      const from = act;
      act = i;
      fx.dataset.act = i;
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; t.classList.toggle('is-done', k < i); });
      says.forEach((p, k) => { p.hidden = !still() && k !== i; });
      run(MIN[from], MIN[i]);
      if (from !== i) shots.cut(i, from);
    }
    // a barra do ato da vez enche (animação do home.css); cheia, passa ao próximo
    bars.forEach((b, k) => b.addEventListener('animationend', () => {
      if (!auto || k !== act) return;
      if (act < tabs.length - 1) go(act + 1);
      else { auto = false; setPlay('end'); }
    }));
    play.addEventListener('click', () => {
      if (play.dataset.state === 'end') { auto = true; setPlay('play'); go(0); return; }
      auto = play.dataset.state !== 'play'; setPlay(auto ? 'play' : 'paused');
    });
    $('[data-fx-prev]', fx).addEventListener('click', () => go(act - 1, true));
    $('[data-fx-next]', fx).addEventListener('click', () => go(act + 1, true));
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => go(k, true));
      t.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        const k2 = d ? act + d : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (k2 === null) return;
        e.preventDefault(); go(k2, true); tabs[act].focus();
      });
    });
    // arrasto de lado (dedo ou mouse) troca de ato; o vertical segue para a página
    let down = null;
    fx.addEventListener('pointerdown', e => { if (!e.target.closest('button, a') && e.button === 0) down = { x: e.clientX, y: e.clientY }; });
    fx.addEventListener('pointerup', e => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(act - Math.sign(dx), true);
    });
    fx.addEventListener('pointercancel', () => { down = null; });
    fx.addEventListener('dragstart', e => e.preventDefault());
    new IntersectionObserver(([e]) => fx.classList.toggle('is-seen', e.isIntersecting), { threshold: .55 }).observe(fx);
    fxSync = () => {
      if (still()) { auto = false; setPlay('manual'); }
      says.forEach((p, k) => { p.hidden = !still() && k !== act; });
      clock.textContent = hhmm(MIN[act]);
    };
    setPlay('play');
    go(0);
  }

  // 5. Cobertura: só o mapa (despacho.js) e o select. Escolhido o estado, aparece o nome e o botão do WhatsApp
  // (o link com o estado é montado em novasync.js).
  const sel = $('#state'), cobOn = $('[data-cob-on]');
  if (sel && cobOn) sel.addEventListener('change', () => {
    cobOn.hidden = !sel.value;
    const nm = $('#coverage-state-name');
    if (nm && sel.value) nm.textContent = sel.options[sel.selectedIndex].text;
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
    fxSync();
    window.despacho?.set(1, still()); // o mapa já abre no fim: clicável, sem a cena dos chamados
    schedule();
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  reduce.addEventListener('change', mode);
  low.addEventListener('change', mode);
  new MutationObserver(mode).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  mode();
})();

// Marcas: clona a lista de logos para a faixa rolar sem emenda (a cópia fica fora da leitura de tela).
(() => {
  const list = document.querySelector('.pw-marquee .pw-logos');
  if (!list) return;
  const copy = list.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('aria-label');
  copy.querySelectorAll('img').forEach((img) => { img.alt = ''; });
  list.after(copy);
  // Celular: segunda faixa com a metade final das marcas, rolando no sentido contrário (o CSS mostra só com animação ligada).
  const row = document.createElement('div');
  row.className = 'pw-marquee pw-m2';
  const half = list.cloneNode(true);
  [...half.children].slice(0, 7).forEach((li) => li.remove());
  half.setAttribute('aria-label', 'Marcas atendidas, continuação');
  const half2 = half.cloneNode(true);
  half2.setAttribute('aria-hidden', 'true');
  half2.removeAttribute('aria-label');
  half2.querySelectorAll('img').forEach((img) => { img.alt = ''; });
  row.append(half, half2);
  list.parentNode.after(row);
})();

// Preços: calculadora do plano aberto (1 a 20 máquinas, mensal ou anual -10%, bônus 20 créditos/máquina/mês).
(() => {
  const box = document.getElementById('plano-calc');
  if (!box) return;
  const PRECO = [59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 39];
  const BONUS_POR_MAQ = 20;
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const $ = (id) => document.getElementById(id);
  const rows = [...document.querySelectorAll('.pc-tiers tbody tr')];
  const contratar = document.querySelectorAll('[data-pc-contratar]');
  const calc = () => {
    const n = Math.min(20, Math.max(1, +$('pc-n').value || 1));
    const anual = (box.querySelector('input[name="pc-p"]:checked') || {}).value === 'a';
    const plano = new URLSearchParams({ maquinas: n, ciclo: anual ? 'anual' : 'mensal' });
    contratar.forEach((link) => { link.search = plano; });
    const base = PRECO[n - 1];
    const unit = anual ? Math.round(base * 90) / 100 : base;
    const totalMensal = n * base;
    const totalAnual = Math.round(totalMensal * 12 * 90) / 100;
    const eqMesAnual = Math.round(totalAnual / 12 * 100) / 100;
    const bonus = n * BONUS_POR_MAQ;
    const maq = n === 1 ? '1 máquina' : n + ' máquinas';
    const [int, cent] = unit.toFixed(2).split('.');
    $('pc-n-out').innerHTML = '<b>' + n + '</b> ' + (n === 1 ? 'máquina' : 'máquinas');
    $('pc-n').setAttribute('aria-valuetext', `${maq}, ${brl.format(unit)} por máquina por mês`);
    $('pc-minus').disabled = n <= 1;
    $('pc-plus').disabled = n >= 20;
    $('pc-unit').innerHTML = 'R$\u00a0' + int + (cent === '00' ? '' : '<span>,' + cent + '</span>');
    $('pc-total-l').textContent = anual ? 'Total por ano' : 'Total por mês';
    $('pc-total').textContent = anual ? brl.format(totalAnual) + '/ano' : brl.format(totalMensal) + '/mês';
    $('pc-total-s').textContent = anual
      ? `Equivale a ${brl.format(eqMesAnual)}/mês`
      : `${maq} × ${brl.format(base)} · no anual: ${brl.format(totalAnual)}/ano`;
    $('pc-cred').textContent = `${bonus} créditos`;
    if ($('pc-card-price')) $('pc-card-price').textContent = brl.format(unit);
    if ($('pc-card-per')) $('pc-card-per').textContent = anual ? 'por máquina/mês (cobrado por ano)' : 'por máquina, por mês';
    if ($('pc-card-total')) $('pc-card-total').textContent = anual
      ? `Total para ${maq}: ${brl.format(totalAnual)}/ano (equiv. ${brl.format(eqMesAnual)}/mês) · ${bonus} créditos/mês`
      : `Total para ${maq}: ${brl.format(totalMensal)}/mês · ${bonus} créditos/mês`;
    rows.forEach((tr, i) => {
      const on = i === n - 1;
      tr.classList.toggle('is-on', on);
      const btn = tr.querySelector('.pc-tier-btn');
      if (btn) btn.setAttribute('aria-pressed', String(on));
    });
  };
  box.addEventListener('change', calc);
  box.addEventListener('input', calc);
  for (const [id, d] of [['pc-minus', -1], ['pc-plus', 1]]) $(id).addEventListener('click', () => { $('pc-n').value = +$('pc-n').value + d; calc(); });
  rows.forEach((tr, i) => tr.addEventListener('click', () => { $('pc-n').value = String(i + 1); calc(); }));
  calc();
})();

// Downloads no hero: detecta o sistema do visitante e destaca o botão dele, mantendo os demais visíveis.
(() => {
  const dlBox = document.querySelector('[data-downloads]');
  if (!dlBox) return;
  const plat = (navigator.userAgentData?.platform || '').toLowerCase();
  const ua = (navigator.userAgent || '').toLowerCase();
  const np = (navigator.platform || '').toLowerCase();
  let os = '';
  if (plat.includes('android') || ua.includes('android')) os = 'android';
  else if (plat.includes('win') || ua.includes('windows') || np.startsWith('win')) os = 'windows';
  else if (plat.includes('linux') || (ua.includes('linux') && !ua.includes('android')) || np.includes('linux')) os = 'linux';
  const match = os && dlBox.querySelector(`[data-dl-os="${os}"]`);
  if (match) {
    dlBox.classList.add('has-os');
    match.classList.add('is-os');
  }
})();
