/* Konso: cenas, downloads, hora da falha e painel simulado. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = s => document.querySelector(s);

  const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  // A hora da falha: quanto tempo o equipamento fica parado sem ninguém ver, comparado ao Konso (leitura a cada 10 min).
  const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  const KONSO_MIN = 10, ABRE = 8, FECHA = 18;
  const dur = m => m >= 60 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}min` : `${Math.round(m)} min`;
  const slider = $('#hora-slider');
  function hora() {
    const w = Number(slider.value) * 60;                 // minutos desde segunda 00:00
    const d = Math.floor(w / 1440), t = w % 1440;
    $('#hora-quando').textContent = `${DIAS[d]}, ${hm(t)}`;
    const util = d < 5 && t >= ABRE * 60 && t < FECHA * 60;
    let gap = 0, quando = '';
    if (!util) {
      let dia = d + (d < 5 && t >= FECHA * 60 ? 1 : 0);  // depois das 18h: dia seguinte
      if (dia > 4) dia = 7;                              // sexta à noite e fim de semana: segunda
      gap = dia * 1440 + ABRE * 60 - w;
      quando = `${DIAS[dia % 7]} às ${hm(ABRE * 60)}`;
    }
    $('#hora-sem').textContent = util ? 'Dentro do expediente: alguém pode ver' : `${dur(gap)} parado até alguém ver`;
    $('#hora-sem-txt').textContent = util
      ? 'Com sorte alguém percebe logo. Sem registro automático, a hora real da falha fica na memória de quem viu.'
      : `A operação só volta ${quando} e o chamado abre depois disso.`;
    $('#hora-com-txt').textContent = util
      ? 'A falha entra na leitura seguinte, com a hora e o que a máquina mostrava antes. O suspeito aparece no Konso.'
      : 'A falha entra na leitura seguinte, com a hora e o que a máquina mostrava antes. Quem abre a operação já encontra o suspeito.';
    const max = 62 * 60;
    $('#hora-bar-sem').style.width = `${Math.max(2, Math.min(100, gap / max * 100))}%`;
    $('#hora-bar-com').style.width = `${Math.max(2, KONSO_MIN / max * 100)}%`;
  }
  slider.addEventListener('input', hora);
  hora();

  // Downloads no hero: detecta o sistema do visitante e destaca o botão dele, mantendo os demais visíveis.
  const dlBox = $('[data-downloads]');
  if (dlBox) {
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
  }


  // Cada cena segue a posição da página no trecho em que a foto fica presa.
  const clamp = n => Math.min(1, Math.max(0, n));
  const scenes = [...document.querySelectorAll('[data-scene]')];
  const sticks = scenes.map(scene => scene.querySelector('.kx-stick'));
  const words = $('.kx-words');
  const list = words.textContent.trim().split(/\s+/);
  words.replaceChildren(...list.flatMap((word, i) => {
    const span = document.createElement('span');
    span.textContent = word;
    span.style.setProperty('--i', i);
    return [span, ' '];
  }));
  words.style.setProperty('--n', list.length);

  const night = $('.kx-night');
  const beats = night.dataset.stops.split(' ').map(Number);
  const events = [...night.querySelectorAll('.kx-events article')];
  const marks = [...night.querySelectorAll('.kx-hours li')];
  const layers = [...night.querySelectorAll('.kx-night-fig picture')];
  const times = events.map(event => {
    const [h, m] = event.querySelector('b').textContent.split(':').map(Number);
    return (h < 18 ? h + 24 : h) * 60 + m;
  });
  const occurrences = [0, 1, 2, 3, 4, 4, 5, 5];
  const nightClock = $('#noite-clock');
  const readings = $('#m-leituras');
  const incidents = $('#m-ocorrencias');
  const warnings = $('#m-avisos');
  const format = new Intl.NumberFormat('pt-BR');

  let stage = -1;
  function setNight(p) {
    const f = Math.max(0, Math.min(times.length - 1, (p - beats[0]) / (beats[1] - beats[0])));
    const i = Math.min(times.length - 2, Math.floor(f));
    const time = hm(Math.round(times[i] + (times[i + 1] - times[i]) * (f - i)));
    if (nightClock.textContent !== time) nightClock.textContent = time;
    const count = format.format(Math.round(p * 41280));
    if (readings.textContent !== count) readings.textContent = count;

    // A camada nova cobre a anterior sem escurecer entre as fotos.
    layers[1].style.setProperty('--layer', clamp((p - .20) / .29));
    layers[2].style.setProperty('--layer', clamp((p - .68) / .18));
    layers[3].style.setProperty('--layer', clamp((p - .89) / .11));

    const next = Math.min(events.length - 1, Math.floor(p * events.length));
    if (next === stage) return;
    stage = next;
    incidents.textContent = occurrences[stage];
    warnings.textContent = stage >= 4 ? '1' : '0';
    events.forEach((event, index) => event.classList.toggle('is-on', index === stage));
    marks.forEach((mark, index) => {
      if (index === stage) mark.setAttribute('aria-current', 'step');
      else mark.removeAttribute('aria-current');
    });
  }

  let queued = false;
  const previous = [];
  function frame() {
    queued = false;
    if (reduce.matches) return;
    const bounds = scenes.map((scene, i) => {
      const box = scene.getBoundingClientRect();
      const distance = box.height - sticks[i].offsetHeight;
      return distance > 0 ? clamp(-box.top / distance) : 0;
    });
    scenes.forEach((scene, i) => {
      const p = bounds[i];
      if (p === previous[i]) return;
      previous[i] = p;
      scene.style.setProperty('--p', p);
      if (scene === night) setNight(p);
    });
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  }
  function motion() {
    document.documentElement.classList.toggle('kx-motion', !reduce.matches);
    if (reduce.matches) {
      nightClock.textContent = '18:00';
      readings.textContent = '41.280';
      incidents.textContent = '5';
      warnings.textContent = '1';
      stage = -1;
      previous.length = 0;
    } else {
      schedule();
    }
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  reduce.addEventListener('change', motion);
  motion();

  // Números do vigia contam ao entrar na tela.
  const countIO = new IntersectionObserver((es, o) => es.forEach(e => {
    if (!e.isIntersecting) return;
    o.unobserve(e.target);
    const to = Number(e.target.dataset.count);
    if (reduce.matches) return;
    const t0 = performance.now();
    requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - t0) / 1400);
      e.target.textContent = Math.round(to * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    });
  }), { threshold: .6 });
  document.querySelectorAll('[data-count]').forEach(c => { if (!reduce.matches) c.textContent = '0'; countIO.observe(c); });

  // Ao vivo: Konso simulado. Estados: ok, tol (investigando), bad (aviso), tec (visita pedida), val (conferindo).
  const EQ = [
    ['PDV 03', 'Loja 214 · Pinheiros'], ['Totem 2', 'Mercado Aurora · Loja 2'], ['Totem de senha', 'Agência Centro'], ['PC da etiqueta', 'Clínica Vila Mariana'],
    ['Caixa 2', 'Padaria Central'], ['Quiosque', 'Shopping Oeste'], ['PDV 01', 'Loja 108 · Moema'], ['Servidor da loja', 'CD Barueri'],
  ];
  const LABEL = { ok: 'Tudo certo', tol: 'Investigando', bad: 'Aviso', tec: 'Visita pedida', val: 'Conferindo' };
  // [o que a leitura mostrou, suspeito]
  const FALHAS = [['leitor de cartão caiu pela 4ª vez em 7 dias', 'cabo USB do leitor'], ['impressora com a fila presa há 20 min', 'serviço de impressão'],
    ['rede caindo e voltando desde 01:40', 'cabo ou porta do switch'], ['disco em 96%, enchendo 2% por dia', 'registros do aplicativo']];
  const tiles = $('#live-tiles'), log = $('#live-log'), clock = $('#live-clock'), btn = $('#live-run');
  const els = EQ.map(([n, l]) => {
    const li = document.createElement('li');
    li.className = 'kx-tile';
    li.innerHTML = `<strong>${n}</strong><small>${l}</small><em></em>`;
    tiles.append(li);
    return li;
  });
  let now = 2 * 60, running = false;
  const setS = (i, s) => { els[i].dataset.s = s; els[i].querySelector('em').textContent = LABEL[s]; };
  els.forEach((_, i) => setS(i, 'ok'));
  const say = (txt, cls = '') => {
    const li = document.createElement('li');
    li.className = cls;
    li.innerHTML = `<b>${hm(now)}</b>${txt}`;
    log.append(li);
    while (log.children.length > 6) log.firstChild.remove();
  };
  const tick = () => { clock.textContent = hm(now); };
  const wait = ms => new Promise(r => setTimeout(r, reduce.matches ? 0 : ms));
  async function queda() {
    if (running) return;
    running = true; btn.disabled = true;
    const livres = els.map((_, i) => i).filter(i => els[i].dataset.s === 'ok' && els[i].offsetParent); // só os que aparecem (no celular são 4)
    const i = livres[Math.floor(Math.random() * livres.length)];
    const nome = `${EQ[i][0]} · ${EQ[i][1]}`;
    const [lido, suspeito] = FALHAS[Math.floor(Math.random() * FALHAS.length)];
    now += 10; tick(); setS(i, 'tol'); say(`${nome}: ${lido}. Montando a linha do tempo.`, 'bad');
    await wait(1600);
    now += 1; tick(); setS(i, 'bad'); say(`Aviso de ${EQ[i][0]}. Suspeito principal: ${suspeito}.`, 'bad');
    await wait(1700);
    now += 340; tick(); setS(i, 'tec'); say(`Visita pedida para ${EQ[i][0]}. Técnico da região sai com o escopo.`);
    await wait(1700);
    now += 95; tick(); setS(i, 'val'); say(`Técnico atendeu ${EQ[i][0]}. Conferindo as próximas leituras.`);
    await wait(1700);
    now += 20; tick(); setS(i, 'ok'); say(`${EQ[i][0]}: leituras normais de novo. Aviso encerrado.`, 'ok');
    running = false; btn.disabled = false;
  }
  btn.addEventListener('click', queda);
  say(`Konso lendo ${els.filter(e => e.offsetParent).length} máquinas. Nenhum aviso.`, 'ok');
  // sozinho, a cada ~11 s, enquanto o painel estiver na tela (parado se a pessoa prefere menos movimento)
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: .4 }).observe($('.kx-board'));
  setInterval(() => { if (!reduce.matches && visible && !running && !document.hidden) queda(); }, 11000);
  tick();
})();
