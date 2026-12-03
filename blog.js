/* Blog. Índice: filtro pela linha do chamado. Post: barra de leitura, sumário que acompanha, números que entram,
   copiar link e a pergunta de um toque ([data-pergunta], configurada só por atributos no HTML).
   Sem movimento (prefers-reduced-motion ou "Pausar animações"), tudo aparece pronto. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduce.matches || root.dataset.motion === 'paused';
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = n => Math.min(1, Math.max(0, n));
  const onFrame = fn => { let q = false; return () => { if (!q) { q = true; requestAnimationFrame(() => { q = false; fn(); }); } }; };
  root.classList.add('bl-js');

  // ===== Índice: um toque numa parada mostra só os textos dela =====
  const paradas = document.querySelector('[data-paradas]');
  if (paradas) {
    const ORDEM = ['escolha', 'prazo', 'espera', 'visita', 'rat'];
    const botoes = $$('[data-etapa]', paradas.closest('.bl-linha'));
    const nos = $$('.bl-parada', paradas);
    const itens = $$('.bl-lista > li');
    const destaque = document.querySelector('.bl-destaque');
    const estado = document.querySelector('.bl-linha-estado');
    const total = itens.length + (destaque ? 1 : 0);
    nos.forEach((b, i) => b.querySelector('.bl-no')?.style.setProperty('--i', i));

    const escolher = (etapa, anima = true) => {
      const n = ORDEM.indexOf(etapa) + 1; // 0 = todas
      botoes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.etapa === etapa)));
      nos.forEach((b, i) => b.classList.toggle('is-passou', n > 0 && i < n - 1));
      paradas.dataset.sel = n;
      paradas.style.setProperty('--sel', Math.max(0, n - 1));
      let k = 0;
      itens.forEach(li => {
        const fica = !n || li.dataset.etapa === etapa;
        li.hidden = !fica;
        li.classList.remove('is-entra');
        if (fica && anima && !still()) { li.style.setProperty('--i', k++); void li.offsetWidth; li.classList.add('is-entra'); }
      });
      const noDestaque = destaque && (!n || destaque.dataset.etapa === etapa);
      destaque?.classList.toggle('is-fora', !noDestaque);
      if (estado) {
        const qtd = itens.filter(li => !li.hidden).length + (noDestaque ? 1 : 0);
        const nome = botoes.find(b => b.dataset.etapa === etapa)?.querySelector('b')?.textContent;
        estado.textContent = n ? `${nome}: ${qtd} ${qtd === 1 ? 'texto' : 'textos'} nesta parada.` : `Todos os ${total} textos, do mais novo ao mais antigo.`;
      }
      history.replaceState(null, '', n ? `#etapa-${etapa}` : location.pathname + location.search);
    };
    botoes.forEach(b => b.addEventListener('click', () => escolher(b.dataset.etapa)));
    const doEndereco = location.hash.replace('#etapa-', '');
    escolher(ORDEM.includes(doEndereco) ? doEndereco : 'todas', false);
    if (!still()) paradas.classList.add('is-entrando');
  }

  // ===== Post: barra de leitura e sumário =====
  const texto = document.querySelector('.bl-texto');
  const barra = document.querySelector('.bl-progresso i');
  const links = $$('.bl-sumario a[href^="#"]');
  const secoes = links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
  if (texto) {
    let atual = -1;
    const ler = onFrame(() => {
      const r = texto.getBoundingClientRect();
      if (barra) barra.style.transform = `scaleX(${clamp((innerHeight * .6 - r.top) / r.height).toFixed(4)})`;
      let k = 0;
      secoes.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight * .4) k = i; });
      if (k !== atual) { atual = k; links.forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'))); }
    });
    addEventListener('scroll', ler, { passive: true });
    addEventListener('resize', ler);
    ler();
  }

  // ===== Números e barras: entram uma vez, quando aparecem =====
  const contar = el => {
    const alvo = Number(el.dataset.conta), t0 = performance.now(), dur = 1100;
    const passo = t => { const p = clamp((t - t0) / dur); el.textContent = Math.round(alvo * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(passo); };
    el.textContent = '0';
    requestAnimationFrame(passo);
  };
  // Conferido na rolagem (não por IntersectionObserver): um salto rápido ou um link do sumário não deixa número escondido.
  let pendentes = $$('.bl-dado, .bl-barras, .bl-tempo-ch');
  const mostrar = el => { el.classList.add('in'); if (!still()) $$('[data-conta]', el).forEach(contar); };
  if (still()) { pendentes.forEach(el => el.classList.add('in')); pendentes = []; }
  const conferir = onFrame(() => {
    pendentes = pendentes.filter(el => (el.getBoundingClientRect().top < innerHeight * .88 ? (mostrar(el), false) : true));
    if (!pendentes.length) removeEventListener('scroll', conferir);
  });
  if (pendentes.length) { addEventListener('scroll', conferir, { passive: true }); addEventListener('resize', conferir); conferir(); }

  // ===== Compartilhar: copiar o link =====
  $$('[data-copiar]').forEach(b => {
    const rotulo = b.querySelector('span');
    const antes = rotulo.textContent;
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copiar || location.href); rotulo.textContent = 'Link copiado'; b.dataset.copiado = ''; }
      catch { rotulo.textContent = 'Copie pela barra de endereço'; }
      setTimeout(() => { rotulo.textContent = antes; delete b.dataset.copiado; }, 2600);
    });
  });

  // ===== Pergunta de um toque =====
  // <section data-pergunta data-slug data-titulo [data-whats] [data-marcos="a|b|c"] [data-ref="1.9"] [data-ref-rotulo]>
  //   botões .bl-q-op com data-leitura e, se houver escala, data-faixa="de até" (posições na escala dos marcos)
  $$('[data-pergunta]').forEach(q => {
    const ops = $$('.bl-q-op', q);
    const leitura = q.querySelector('.bl-q-leitura');
    const acoes = q.querySelector('.bl-q-acoes');
    const whats = q.querySelector('[data-q-whats]');
    const numero = q.dataset.whats || '5511993287070';
    const marcos = (q.dataset.marcos || '').split('|').map(s => s.trim()).filter(Boolean);
    const max = marcos.length - 1;
    const pct = v => `${(clamp(v / max) * 100).toFixed(2)}%`;
    let faixa = null;
    if (max > 0) {
      const el = (tag, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; return x; };
      const escala = el('div', 'bl-q-escala'), trilho = el('div', 'bl-q-trilho'), lista = el('div', 'bl-q-marcos');
      escala.setAttribute('aria-hidden', 'true');
      faixa = el('i', 'bl-q-faixa');
      trilho.append(faixa);
      if (q.dataset.ref) {
        const r = clamp(Number(q.dataset.ref) / max), ref = el('i', 'bl-q-ref'), rot = el('span');
        ref.style.setProperty('--r', pct(Number(q.dataset.ref)));
        ref.style.setProperty('--rx', r > .75 ? '-100%' : r < .25 ? '0%' : '-50%');
        rot.textContent = q.dataset.refRotulo || '';
        ref.append(rot);
        trilho.append(ref);
      }
      marcos.forEach((m, i) => { const s = el('span'); s.textContent = m; s.style.setProperty('--m', pct(i)); lista.append(s); });
      escala.append(trilho, lista);
      q.querySelector('.bl-q-opcoes').after(escala);
    }
    if (acoes) acoes.hidden = true; // sem JS, os links ficam à vista com um texto geral

    ops.forEach(op => op.addEventListener('click', () => {
      const opcao = op.textContent.replace(/\s+/g, ' ').trim();
      ops.forEach(o => o.setAttribute('aria-pressed', String(o === op)));
      q.classList.add('is-respondida');
      leitura.textContent = op.dataset.leitura || '';
      leitura.style.animation = 'none'; void leitura.offsetWidth; leitura.style.animation = '';
      if (faixa) {
        const [a, b = a] = (op.dataset.faixa || '').trim().split(/\s+/).map(Number);
        const tem = op.dataset.faixa && Number.isFinite(a) && Number.isFinite(b);
        faixa.classList.remove('is-on');
        if (tem) {
          faixa.classList.toggle('is-ponto', a === b);
          faixa.style.setProperty('--a', pct(Math.min(a, b)));
          faixa.style.setProperty('--w', pct(Math.abs(b - a)));
          void faixa.offsetWidth;
          faixa.classList.add('is-on');
        }
      }
      const msg = `Vim pelo blog da NovaSync (${q.dataset.titulo}). Minha resposta: ${opcao}. Quero entender como melhorar.`;
      if (whats) whats.href = `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
      if (acoes) acoes.hidden = false;
      // Medição só se o visitante aceitou os cookies e o gtag já existe (novasync.js). Nada novo é carregado aqui.
      try { if (localStorage.getItem('ns-cookies') === 'sim' && typeof window.gtag === 'function') window.gtag('event', 'blog_pergunta', { slug: q.dataset.slug, opcao }); } catch {}
    }));
  });
})();
