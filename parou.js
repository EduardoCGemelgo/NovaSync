'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calmo = matchMedia('(prefers-reduced-motion: reduce)'), emPe = matchMedia('(max-aspect-ratio: 4/5)');
const semFilme = () => calmo.matches || navigator.connection?.saveData;
const lim = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const suave = x => x * x * (3 - 2 * x);

/* ---------- Palco: a rolagem conta PAROU, CHEGOU, VOLTOU ---------- */
// Cada momento em "passos" de rolagem. [começa, termina]
const T = {
  desce1: [.22, .62], texto1: [.08, .42], entra2: [.5, .66], filme1: [.58, 2.5],
  sobe2: [2.2, 2.6], texto2: [2.4, 2.65], desce2: [3, 3.25], entraVerde: [2.95, 3.05], filme2: [3, 3.95],
  texto3: [3.5, 3.7], fimTexto3: [4.15, 4.3], sai2: [4.28, 4.42],
  entra3: [4.6, 5], sobe3: [4.75, 5.15], desce3: [5.6, 5.85], entraLoja: [5.75, 5.87], filme3: [5.82, 6.9], texto4: [6.6, 6.85], fim: 7.3
};
const palco = $('.palco'), fixo = $('.fixo'), cena2 = $('#cena2'), cena3 = $('#cena3');
const [p1, p2, p3, e1, e3, t1, t2, t3, t4, luz] = ['p1', 'p2', 'p3', 'e1', 'e3', 't1', 't2', 't3', 't4', 'luz'].map(i => document.getElementById(i));
const brilho = $('.brilho'), filme = n => $(`video[data-filme=${n}]`), foto = n => $(`img[data-foto=${n}]`);
const filmes = { chegou: filme('chegou'), verde: filme('verde'), voltou: filme('voltou') };
let passo = 1, meta = 0, agora = -1, rodando = 0, antes = 0;

const opaco = (el, v) => { el.style.opacity = v; el.style.visibility = v > .002 ? 'visible' : 'hidden'; };
const arquivo = (n, ext) => `midia/${n}${emPe.matches ? '-v' : ''}.${ext}`;

async function baixar(n, v) {
  const nome = arquivo(n, 'mp4');
  if (v.dataset.nome === nome) return;
  v.dataset.nome = nome; v.pronto = false;
  let url = nome;
  // Baixado inteiro, o filme anda para frente e para trás mesmo em servidor sem Range; em file:// vale o caminho direto.
  if (location.protocol.startsWith('http')) try { const r = await fetch(nome); if (r.ok) url = URL.createObjectURL(await r.blob()); } catch { /* segue com o caminho direto */ }
  if (v.dataset.nome !== nome) return;
  if (v.src.startsWith('blob:')) URL.revokeObjectURL(v.src);
  await new Promise(ok => {
    v.onloadeddata = v.onerror = ok; v.preload = 'auto'; v.src = url; v.load();
  });
  if (v.error || v.dataset.nome !== nome) return;
  try { await v.play(); v.pause(); } catch { /* o iOS só pinta quadros depois de um play */ }
  v.pronto = true; pedir();
}
async function filmar() {
  if (semFilme()) return;
  await baixar('chegou', filmes.chegou);
  await baixar('verde', filmes.verde);
  baixar('voltou', filmes.voltou);
}
const fotos = () => ['voltou', 'voltou-obj'].forEach(n => carregar(n));
function carregar(n) {
  const i = foto(n), s = n === 'voltou-obj' ? (emPe.matches ? 'midia/voltou-obj-v.webp' : 'midia/voltou-obj.webp') : arquivo(n, 'webp');
  if (i.getAttribute('src') !== s) i.src = s;
}
// Sem filme (movimento reduzido, economia de dados ou rede lenta), a história anda por fotos.
function quadro(v, n, p) {
  if (!v.pronto) { carregar(n); return true; } // quando o filme chega, baixar() pede um novo quadro
  const t = p * (v.duration - .05);
  if (!v.seeking && Math.abs(v.currentTime - t) > .02) v.currentTime = t;
  return Math.abs(v.currentTime - t) <= .02;
}

function desenhar(s) {
  const f = (k) => suave(lim(s, ...T[k])), l = k => lim(s, ...T[k]);
  let parado = true;
  p1.style.transform = e1.style.transform = `translateY(${f('desce1') * 104}%)`;
  opaco(t1, 1 - f('texto1')); t1.inert = s > T.texto1[1];
  opaco(cena2, s < T.sai2[0] ? f('entra2') : 1 - f('sai2'));
  opaco(cena3, f('entra3'));
  luz.style.opacity = s > 3 ? 1 : 0; brilho.style.visibility = s > T.entra2[1] ? 'hidden' : '';
  p2.style.transform = `translateY(${(1 - f('sobe2') + f('desce2')) * 104}%)`;
  p3.style.transform = e3.style.transform = `translateY(${(1 - f('sobe3') + f('desce3')) * 104}%)`;
  opaco(t2, f('texto2') * (1 - f('desce2'))); opaco(t3, f('texto3') * (1 - f('fimTexto3'))); opaco(t4, f('texto4'));
  if (s > .3 && s < 4.6) {
    parado = quadro(filmes.chegou, 'chegou', l('filme1')) && parado; opaco(filmes.chegou, filmes.chegou.pronto ? 1 : 0);
    if (s > 2.4) {
      parado = quadro(filmes.verde, 'verde', l('filme2')) && parado;
      const v = f('entraVerde'); opaco(filmes.verde, filmes.verde.pronto ? v : 0); opaco(foto('verde'), filmes.verde.pronto ? 0 : lim(s, 3.2, 3.5));
    }
  }
  if (s > 3.6) fotos();
  if (s > 4.4) {
    parado = quadro(filmes.voltou, 'loja', l('filme3')) && parado;
    opaco(filmes.voltou, filmes.voltou.pronto ? f('entraLoja') : 0); opaco(foto('loja'), filmes.voltou.pronto ? 0 : lim(s, 6, 6.5)); $('#borda-loja').style.opacity = f('entraLoja');
  }
  return parado;
}
function medir() {
  passo = fixo.offsetHeight * (emPe.matches ? .7 : .78);
  document.documentElement.style.setProperty('--rolagem', T.fim * (emPe.matches ? 70 : 78));
  mirar();
}
function mirar() { meta = Math.min(T.fim, Math.max(0, (scrollY - palco.offsetTop) / passo)); document.documentElement.classList.toggle('solido', scrollY > palco.offsetHeight - 80); pedir(); }
function pedir() { if (!rodando) { antes = 0; rodando = requestAnimationFrame(andar); } }
function andar(t) {
  const dt = antes ? Math.min(60, t - antes) : 16; antes = t;
  if (agora < 0 || calmo.matches || Math.abs(meta - agora) > 2.4) agora = meta;
  agora += (meta - agora) * (1 - Math.exp(-dt / 110));
  if (Math.abs(meta - agora) < .0008) agora = meta;
  const parado = desenhar(agora);
  rodando = agora === meta && parado || document.hidden ? 0 : requestAnimationFrame(andar);
}
addEventListener('scroll', mirar, { passive: true });
addEventListener('resize', medir);
document.addEventListener('visibilitychange', pedir);
Object.values(filmes).forEach(v => v.addEventListener('seeked', pedir));
emPe.addEventListener('change', () => { ['chegou', 'verde', 'voltou', 'voltou-obj', 'loja'].forEach(n => foto(n).src && carregar(n)); filmar(); medir(); });
medir();
document.readyState === 'complete' ? filmar() : addEventListener('load', filmar);

/* ---------- O que ele olha ---------- */
const APARELHOS = {
  caixa: { p: 'CAIXA', k: 2.835, pos: [29.081, 13.791, 41.838], t: 'Disco cheio, Windows esperando reiniciar, leitor que caiu do cabo. O Konso diz qual foi.' },
  impressora: { p: 'IMPRESSORA', k: 6.084, pos: [38.272, 13.333, 23.456], t: 'Está ligada, tem papel e nada sai. O Konso mostra se foi o serviço de impressão que parou.' },
  rede: { p: 'INTERNET', k: 4.464, pos: [34.816, 10.784, 30.404], t: 'Caiu a internet da loja ou só a daquele computador? O Konso mostra a diferença.' },
  totem: { p: 'TOTEM', k: 3.183, pos: [37.978, 12.157, 20.846], t: 'Parece ligado, mas ninguém consegue pedir. O Konso mostra se foi a internet, o leitor ou a impressora.' }
};
const vitrine = $('#vitrine'), abas = $$('[role=tab]');
function montarFoto(n) {
  let f = $(`[data-n=${n}]`, vitrine); if (f) return f;
  const a = APARELHOS[n], [x, y, w] = a.pos;
  f = document.createElement('div'); f.className = 'foto'; f.dataset.n = n;
  // No celular a palavra fica acima do aparelho, com só 40% da altura atrás dele (o quadro tem 120vw de altura).
  f.style.setProperty('--chao-m', y + .4 * .734 * Math.min(95 / a.k, 40) / 1.2 + '%');
  f.innerHTML = `<img class="cheio" src="midia/${n}.webp" alt=""><i class="borda"></i><div class="palavra" style="--k:${a.k}"><span>${a.p}</span></div><img class="peca" src="midia/${n}-obj.webp" alt="" style="left:${x}%;top:${y}%;width:${w}%"><div class="palavra eco" style="--k:${a.k}"><span>${a.p}</span></div>`;
  vitrine.append(f); return f;
}
async function escolher(n) {
  abas.forEach(b => { const e = b.id === 'ap-' + n; b.setAttribute('aria-selected', e); b.tabIndex = e ? 0 : -1; });
  $('#ap-painel').setAttribute('aria-labelledby', 'ap-' + n);
  $('#ap-texto').textContent = APARELHOS[n].t;
  const f = montarFoto(n); vitrine.dataset.quer = n;
  await Promise.all($$('img', f).map(i => i.decode().catch(() => {})));
  if (vitrine.dataset.quer === n) $$('.foto', vitrine).forEach(x => x.classList.toggle('ativa', x === f));
}
abas.forEach((b, i) => {
  b.onclick = () => escolher(b.id.slice(3));
  b.onkeydown = e => {
    const j = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault(); const x = abas[(j + abas.length) % abas.length]; x.focus(); x.click();
  };
});
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); escolher(vitrine.dataset.quer || 'caixa').then(() => Object.keys(APARELHOS).forEach(montarFoto)); } }, { rootMargin: '60%' }).observe($('.aparelhos'));

/* ---------- As telas do Konso no celular gigante ---------- */
const visor = $('#visor'), momentos = $$('#momentos li');
const telas = momentos.map(li => { const c = $('[data-tela]', li).cloneNode(); c.alt = ''; visor.append(c); return c; });
function mostrar(n) { [momentos, telas].forEach(l => l.forEach((x, i) => x.classList.toggle('ativo', i === n))); }
const meio = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && mostrar(momentos.indexOf(e.target))), { rootMargin: '-49% 0px -49%' });
momentos.forEach(li => meio.observe(li));
mostrar(0);

/* ---------- O cupom e as palavras dos passos se mostram uma vez, quando chegam na tela ---------- */
const chegar = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vista'); chegar.unobserve(e.target); } }), { threshold: .15 });
[$('#impressao'), ...$$('.passo')].forEach(e => chegar.observe(e));

/* ---------- Entrar: a lista fecha com Esc, com um toque fora ou ao escolher ---------- */
const entrar = $('.entrar');
addEventListener('click', e => { if (!entrar.contains(e.target) || e.target.closest('a')) entrar.open = false; });
addEventListener('keydown', e => { if (e.key === 'Escape' && entrar.open) { entrar.open = false; $('summary', entrar).focus(); } });

/* ---------- Cobertura: o mapa e a lista escolhem o mesmo estado ---------- */
const uf = $('#uf'), estados = $$('#mapa path');
function escolherEstado() {
  estados.forEach(p => p.classList.toggle('ativo', p.dataset.uf === uf.value));
  $('#uf-ir').href = 'https://wa.me/5511993287070?text=' + encodeURIComponent(`Olá! Gostaria de consultar a cobertura de atendimento${uf.value ? ' em ' + uf.selectedOptions[0].text : ''}.`);
}
uf.onchange = escolherEstado;
estados.forEach(p => { p.onclick = () => { uf.value = p.dataset.uf; escolherEstado(); }; });
escolherEstado(); // o navegador pode devolver a lista preenchida ao voltar

/* ---------- Endereços da home antiga, usados no menu das outras páginas (/#contato) e pelo servidor (/contato) ---------- */
const ANTIGOS = { contato: 'tecnico', horus: 'konso', 'como-funciona': 'servicos', custo: 'precos', baixar: 'comecar', faq: 'duvidas', 'cadastro-tecnico': 'cadastro' };
function verAntigo() { const novo = ANTIGOS[location.hash.slice(1) || location.pathname.slice(1)]; if (novo) location.replace('#' + novo); }
addEventListener('hashchange', verAntigo);
verAntigo();

/* ---------- Cadastro do técnico: abre em #cadastro, como no site publicado (o Horus e as outras páginas usam esse endereço) ---------- */
const cadastro = $('#cadastro');
function verCadastro() {
  if (location.hash !== '#cadastro') { if (cadastro.open) cadastro.close(); return; } // o botão voltar do celular fecha
  if (cadastro.open) return;
  cadastro.showModal();
  // No toque o foco vai para o título, para o teclado não cobrir o texto.
  $(matchMedia('(pointer: fine)').matches ? '#technical-full-name' : '#ca-titulo').focus();
  if (!$('#robo')) document.head.append(Object.assign(document.createElement('script'), { id: 'robo', async: true, src: 'https://challenges.cloudflare.com/turnstile/v0/api.js' }));
}
addEventListener('hashchange', verCadastro);
$('#ca-fechar').onclick = () => cadastro.close();
cadastro.addEventListener('close', () => { if (location.hash === '#cadastro') history.replaceState(null, '', location.pathname.replace('/cadastro-tecnico', '/') + location.search); });
verCadastro();

/* ---------- Quanto custa: o cupom imprime a conta ---------- */
// Tabela publicada em nova-sync.net/konso-precos: reais por máquina por mês, conforme o total de máquinas (1 a 20).
const PRECO = [59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 39], CADASTRO = 'https://konso.nova-sync.net/konso/console/cadastro';
const real = (c, d = 2) => 'R$\u00a0' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const maqs = n => n + (n === 1 ? ' máquina' : ' máquinas');
// Contas em centavos inteiros. Devolve tudo o que o cupom mostra.
function conta(n, plano, ciclo) {
  if (n > 20) return {
    plano: 'Mais de 20 máquinas', linhas: [['Tudo do plano completo', 'incluso'], ['Chamados à distância e no local', 'inclusos'], ['Prazo escrito em contrato', 'incluso'], ['Valor fechado por mês', 'a combinar']],
    quando: ['Fale', 'com a gente'], total: '21+', nota: 'Para redes, fábricas e integradores.', ir: 'Montar a minha proposta', url: 'https://nova-sync.net/pos-venda'
  };
  if (plano === 'gratis' && n < 4) return {
    plano: 'Plano grátis', linhas: [[maqs(n) + ' ao vivo', real(0)], ['Conferidas a cada 10 minutos', 'incluso'], ['Pedir técnico quando precisar', 'à parte']],
    quando: ['Total', 'por mês'], total: real(0, 0), nota: 'Não pede cartão. Precisa de CNPJ, e MEI também vale.', ir: 'Criar conta grátis', url: CADASTRO
  };
  const por = PRECO[n - 1] * 100, anual = ciclo === 'anual', cheio = por * n * (anual ? 12 : 1), total = anual ? cheio * 9 / 10 : cheio;
  return {
    plano: 'Plano completo',
    linhas: [[`${maqs(n)} × ${real(por)}${anual ? ' × 12 meses' : ''}`, real(cheio)], ...(anual ? [['Desconto de 10%', '−' + real(cheio - total)]] : []), ['15 dias de histórico', 'incluso'], ['Avisos e correções automáticas', 'incluso'], [`${20 * n} créditos por mês para atendimento`, 'incluso']],
    quando: ['Total', anual ? 'por ano' : 'por mês'], total: real(total, total % 100 ? 2 : 0),
    nota: 'No cartão de crédito, com nota fiscal. Você só paga ao confirmar e cancela quando quiser.', ir: `Contratar para ${maqs(n)}`, url: `${CADASTRO}?maquinas=${n}&ciclo=${ciclo}`
  };
}
const faixa = $('#q-n'), valor = n => $(`[name=${n}]:checked`).value, papel = $('#papel');
const nova = (tag, texto) => Object.assign(document.createElement(tag), { textContent: texto });
function calcular() {
  const n = +faixa.value, livre = n < 4, pago = !livre || valor('plano') === 'completo', c = conta(n, valor('plano'), valor('ciclo'));
  // Acima de 3 o grátis não vale; a escolha da pessoa volta quando o número volta.
  $('#q-planos').hidden = !livre; $('#q-ciclos').hidden = !pago || n > 20; $('#q-limite').hidden = livre || n > 20;
  $('#q-num').textContent = n > 20 ? '21+' : n; faixa.setAttribute('aria-valuetext', n > 20 ? '21 máquinas ou mais' : maqs(n)); faixa.style.setProperty('--ate', (n - 1) / 20);
  $('#q-menos').disabled = n < 2; $('#q-mais').disabled = n > 20;
  $('#c-plano').textContent = c.plano; $('#c-total').textContent = c.total; $('#c-total').classList.toggle('longo', c.total.length > 7); $('#c-nota').textContent = c.nota;
  $('#c-quando').replaceChildren(c.quando[0], document.createElement('br'), c.quando[1]);
  $('#c-linhas').replaceChildren(...c.linhas.map(([a, b]) => { const d = document.createElement('div'); d.append(nova('dt', a), nova('dd', b)); return d; }));
  $('#c-ir').textContent = c.ir; $('#c-ir').href = c.url; $('#c-como').hidden = n > 20;
}
function mudar() { calcular(); if (!calmo.matches) papel.animate([{ transform: 'translateY(-26px)' }, { transform: 'none' }], { duration: 240, easing: 'steps(5,end)' }); }
$('#conta').oninput = mudar; $('#conta').onsubmit = e => e.preventDefault();
[['#q-menos', -1], ['#q-mais', 1]].forEach(([b, d]) => { $(b).onclick = () => { faixa.value = +faixa.value + d; mudar(); }; });
calcular(); // o navegador pode devolver o formulário preenchido ao voltar
