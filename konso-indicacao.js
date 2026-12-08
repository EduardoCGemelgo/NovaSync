/* Simulador "Monte sua carteira" e barra mobile de /konso-indicacao. */
(() => {
  const PRECO = [59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 39];

  const brl = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const brlInt = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  const $ = (id) => document.getElementById(id);
  const maqInput = $('ki-maq');
  const cliInput = $('ki-cli');
  if (!maqInput || !cliInput) return;

  const wallet = $('ki-wallet');
  const maqMinus = $('ki-maq-minus');
  const maqPlus = $('ki-maq-plus');
  const cliMinus = $('ki-cli-minus');
  const cliPlus = $('ki-cli-plus');

  const maqOut = $('ki-maq-out');
  const faixaOut = $('ki-faixa-out');
  const cliOut = $('ki-cli-out');
  const litCountOut = $('ki-lit-count');
  const comissaoOut = $('ki-comissao-mes');
  const formulaOut = $('ki-formula');
  const liveOut = $('ki-live');
  const mobMoneyOut = $('ki-mob-money');

  const shopButtons = [...document.querySelectorAll('.ki-shop[data-shop]')];
  const scenarioButtons = [...document.querySelectorAll('.ki-sc-btn[data-cli][data-maq]')];

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let displayedMoney = 500;
  let prevClientes = 10;
  let rafId = 0;
  let liveTimer = 0;

  function clamp(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 1;
    return Math.min(20, Math.max(1, Math.round(n)));
  }

  function formatCompact(value) {
    return Number.isInteger(value) ? brlInt.format(value) : brl.format(value);
  }

  function updateRangeFill(input, value) {
    const pct = ((value - 1) / 19) * 100;
    input.style.setProperty('--fill', `${pct.toFixed(2)}%`);
  }

  function animateMoney(target, shouldAnimate) {
    if (!comissaoOut) return;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    if (!shouldAnimate || motionQuery.matches || Math.abs(target - displayedMoney) < 0.005) {
      displayedMoney = target;
      comissaoOut.textContent = brl.format(target);
      comissaoOut.classList.remove('is-active');
      return;
    }

    const from = displayedMoney;
    const delta = target - from;
    const duration = 280;
    const start = performance.now();

    comissaoOut.classList.add('is-active');

    function tick(now) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + delta * eased;

      displayedMoney = current;
      comissaoOut.textContent = brl.format(t < 1 ? current : target);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        displayedMoney = target;
        rafId = 0;
        comissaoOut.classList.remove('is-active');
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function scheduleLiveAnnouncement(message) {
    if (!liveOut) return;
    if (liveTimer) clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      liveOut.textContent = message;
      liveTimer = 0;
    }, 340);
  }

  function render(options = {}) {
    const { animate = true, announce = true } = options;
    const maquinas = clamp(maqInput.value);
    const clientes = clamp(cliInput.value);
    const precoFaixa = PRECO[maquinas - 1];
    const faturaLoja = maquinas * precoFaixa;
    const comissaoLoja = Math.round(faturaLoja * 10) / 100;
    const comissaoMes = Math.round(clientes * faturaLoja * 10) / 100;

    const maqTexto = maquinas === 1 ? '1 máquina' : `${maquinas} máquinas`;
    const cliTexto = clientes === 1 ? '1 loja' : `${clientes} lojas`;
    const gainCompact = `+${formatCompact(comissaoLoja)}`;

    maqInput.value = String(maquinas);
    cliInput.value = String(clientes);
    updateRangeFill(maqInput, maquinas);
    updateRangeFill(cliInput, clientes);

    maqInput.setAttribute('aria-valuetext', `${maqTexto}, ${brl.format(precoFaixa)} por máquina por mês`);
    cliInput.setAttribute('aria-valuetext', cliTexto);

    if (maqMinus) maqMinus.disabled = maquinas <= 1;
    if (maqPlus) maqPlus.disabled = maquinas >= 20;
    if (cliMinus) cliMinus.disabled = clientes <= 1;
    if (cliPlus) cliPlus.disabled = clientes >= 20;

    if (maqOut) maqOut.textContent = maqTexto;
    if (faixaOut) faixaOut.textContent = `${brlInt.format(precoFaixa)}/máq`;
    if (cliOut) cliOut.textContent = cliTexto;
    if (litCountOut) litCountOut.textContent = String(clientes);

    if (wallet) {
      wallet.style.setProperty('--load', (clientes / 20).toFixed(2));
      wallet.style.setProperty('--maq-pct', `${Math.round((maquinas / 20) * 100)}%`);
    }

    if (formulaOut) {
      formulaOut.textContent = `${cliTexto} × ${maqTexto} · ${brl.format(precoFaixa)}/máq · 10%`;
    }

    if (mobMoneyOut) {
      mobMoneyOut.textContent = brl.format(comissaoMes);
    }

    const animateShops = animate && !motionQuery.matches;
    shopButtons.forEach((btn) => {
      const idx = Number(btn.dataset.shop);
      const lit = idx <= clientes;
      const newlyLit = lit && idx > prevClientes;

      btn.classList.toggle('is-lit', lit);
      btn.setAttribute('aria-pressed', String(idx === clientes));

      const gainEl = btn.querySelector('.ki-shop-gain');
      if (gainEl) gainEl.textContent = lit ? gainCompact : '—';

      if (newlyLit && animateShops) {
        btn.classList.remove('is-pop');
        const delay = Math.min((idx - prevClientes - 1) * 24, 220);
        btn.style.animationDelay = `${delay}ms`;
        void btn.offsetWidth;
        btn.classList.add('is-pop');
      } else {
        btn.classList.remove('is-pop');
        btn.style.animationDelay = '';
      }
    });

    scenarioButtons.forEach((btn) => {
      const active = Number(btn.dataset.cli) === clientes && Number(btn.dataset.maq) === maquinas;
      btn.classList.toggle('is-on', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    animateMoney(comissaoMes, animate);

    if (announce) {
      scheduleLiveAnnouncement(
        `${cliTexto}, ${maqTexto} por loja: comissão simulada de ${brl.format(comissaoMes)} por mês.`
      );
    }

    prevClientes = clientes;
  }

  maqInput.addEventListener('input', () => render({ animate: true, announce: true }));
  cliInput.addEventListener('input', () => render({ animate: true, announce: true }));

  maqMinus?.addEventListener('click', () => {
    maqInput.value = String(clamp(Number(maqInput.value) - 1));
    render({ animate: true, announce: true });
  });
  maqPlus?.addEventListener('click', () => {
    maqInput.value = String(clamp(Number(maqInput.value) + 1));
    render({ animate: true, announce: true });
  });
  cliMinus?.addEventListener('click', () => {
    cliInput.value = String(clamp(Number(cliInput.value) - 1));
    render({ animate: true, announce: true });
  });
  cliPlus?.addEventListener('click', () => {
    cliInput.value = String(clamp(Number(cliInput.value) + 1));
    render({ animate: true, announce: true });
  });

  shopButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.shop;
      if (!target) return;
      cliInput.value = target;
      render({ animate: true, announce: true });
    });
  });

  scenarioButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.cli) cliInput.value = btn.dataset.cli;
      if (btn.dataset.maq) maqInput.value = btn.dataset.maq;
      render({ animate: true, announce: true });
    });
  });

  render({ animate: false, announce: false });

  /* Barra fixa no celular: só aparece depois do herói e desaparece antes da chamada final e do rodapé. */
  const mobBar = $('ki-mob-bar');
  const mobCta = $('ki-mob-cta');
  const heroEl = $('ki-hero');
  const closeEl = $('quero-indicar');
  const footerEl = document.querySelector('footer.footer');

  if (mobBar && heroEl && 'IntersectionObserver' in window) {
    const visible = { hero: true, close: false, footer: false };

    function syncMobBar() {
      const show = !visible.hero && !visible.close && !visible.footer;
      mobBar.classList.toggle('is-visible', show);
      mobBar.setAttribute('aria-hidden', String(!show));
      if (mobCta) mobCta.tabIndex = show ? 0 : -1;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.target === heroEl) visible.hero = entry.isIntersecting;
          if (entry.target === closeEl) visible.close = entry.isIntersecting;
          if (entry.target === footerEl) visible.footer = entry.isIntersecting;
        });
        syncMobBar();
      },
      { threshold: 0.05 }
    );

    observer.observe(heroEl);
    if (closeEl) observer.observe(closeEl);
    if (footerEl) observer.observe(footerEl);
  }
})();
