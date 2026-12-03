document.querySelectorAll(".nav-sectors").forEach((sectors) => {
  const trigger = sectors.querySelector("summary");
  sectors.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") sectors.open = true;
  });
  sectors.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !sectors.contains(document.activeElement)) sectors.open = false;
  });
  sectors.addEventListener("focusout", (event) => {
    if (!sectors.contains(event.relatedTarget)) sectors.open = false;
  });
  sectors.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sectors.open) {
      event.stopPropagation();
      sectors.open = false;
      trigger.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!sectors.contains(event.target)) sectors.open = false;
  });
});

const toggle = document.querySelector(".menu-toggle"),
  menu = document.querySelector(".mobile-menu");
toggle?.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  menu.hidden = !open;
});
menu?.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir menu");
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu && !menu.hidden) {
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir menu");
    toggle.focus();
  }
});
const state = document.querySelector("#state"),
  coverageLink = document.querySelector("#coverage-link");
state?.addEventListener("change", () => {
  coverageLink.href =
    "https://wa.me/5511993287070?text=" +
    encodeURIComponent(
      "Olá! Gostaria de consultar a cobertura de atendimento" +
        (state.value ? " em " + state.options[state.selectedIndex].text : "") +
        ".",
    );
});
const dialog = document.querySelector("#technician-dialog");
// Com mouse e teclado o foco vai para o primeiro campo; no toque vai para o título, sem o teclado do celular cobrir o texto.
const abrirCadastro = () => {
  dialog.showModal();
  document.getElementById(matchMedia("(pointer: fine)").matches ? "technical-full-name" : "technician-title")?.focus();
};
document
  .querySelectorAll("[data-technician]")
  .forEach((button) =>
    button.addEventListener("click", abrirCadastro),
  );
document
  .querySelector("[data-close]")
  ?.addEventListener("click", () => dialog.close());
// nova-sync.net/#cadastro abre o cadastro direto (link do botão "Novo técnico" do app).
// O endereço antigo /cadastro-tecnico (o Caddy responde com a home) também abre.
const abrirCadastroPeloLink = () => {
  if (dialog && (location.hash === "#cadastro" || location.pathname === "/cadastro-tecnico") && !dialog.open) abrirCadastro();
};
abrirCadastroPeloLink();
window.addEventListener("hashchange", abrirCadastroPeloLink);
// Ao fechar, tira o #cadastro do endereço: recarregar a página não reabre o formulário.
dialog?.addEventListener("close", () => {
  if (location.pathname === "/cadastro-tecnico") history.replaceState(null, "", "/" + location.search);
  else if (location.hash === "#cadastro") history.replaceState(null, "", location.pathname + location.search);
});

// Endereços sem "#": cada seção da home tem endereço próprio (nova-sync.net/cobertura), que o Caddy da VPS responde
// com a home (infra/vps/caddy/Caddyfile do novasync-app) e este trecho rola até a seção. Nos demais links de seção,
// a página rola e o endereço fica limpo. Mesma lista em sidenav.js e no Caddyfile.
(() => {
  const SECOES = ["servicos", "como-funciona", "cobertura", "faq", "cadastro-tecnico", "contato", "setores"];
  const pagina = (p) => (SECOES.includes(p.slice(1)) ? "/" : p.replace(/\.html$/, "").replace(/^\/index$/, "/"));
  const aqui = pagina(location.pathname);
  const endereco = (id) => (aqui === "/" && SECOES.includes(id) ? "/" + id : aqui) + location.search;
  // Sem modo, vale o scroll-behavior do CSS (suave, ou direto com reduced-motion).
  const ir = (id, behavior) => {
    const el = id ? document.getElementById(id) : null;
    if (id && !el) return false;
    if (el) el.scrollIntoView({ behavior }); else scrollTo({ top: 0, behavior });
    if (id === "conteudo") { el.tabIndex = -1; el.focus({ preventScroll: true }); } // link "pular para o conteúdo"
    return true;
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target || a.origin !== location.origin || pagina(a.pathname) !== aqui) return;
    const id = decodeURIComponent(a.hash.slice(1)) || (SECOES.includes(a.pathname.slice(1)) ? a.pathname.slice(1) : "");
    if (id === "cadastro" || (id && !document.getElementById(id))) return; // #cadastro abre o formulário (acima)
    e.preventDefault();
    // Endereço antes da rolagem: no Chrome, o pushState durante a rolagem suave a interrompe.
    if (endereco(id) !== location.pathname + location.search) history.pushState(null, "", endereco(id));
    ir(id);
  });
  // Chegada por /cobertura ou por um link antigo com "#": rola até a seção e tira o "#" do endereço.
  const hash = decodeURIComponent(location.hash.slice(1));
  const ANTIGOS = { servicos: "como-funciona" }; // seção que saiu da home: o endereço antigo cai na que a substitui
  const caminho = location.pathname.slice(1);
  const alvo = hash && hash !== "cadastro" ? hash : aqui === "/" && SECOES.includes(caminho) ? ANTIGOS[caminho] || caminho : "";
  if (alvo && document.getElementById(alvo)) {
    if (hash) history.replaceState(null, "", endereco(alvo));
    // Só depois do load: as paradas da trava (home.js, trava.js) são medidas com a página no topo, e imagens e fontes
    // já deram a altura final.
    const rolar = () => setTimeout(() => ir(alvo, "instant"));
    if (document.readyState === "complete") rolar(); else addEventListener("load", rolar, { once: true });
  }
})();

// Reveal progressivo (respeita reduced-motion).
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const targets = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    targets.forEach((t) => t.classList.add("on"));
    return;
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); } }), { threshold: 0.12 });
  targets.forEach((t) => io.observe(t));
})();
const motionButton=document.getElementById('motion-toggle');
if(motionButton){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){motionButton.hidden=true;}
 motionButton.addEventListener('click',()=>{const paused=document.documentElement.dataset.motion!=='paused';document.documentElement.dataset.motion=paused?'paused':'running';motionButton.setAttribute('aria-pressed',String(paused));motionButton.textContent=paused?'Retomar animações':'Pausar animações';});
}
const coverageMap=document.getElementById('coverage-map');
function connectCoverageMap(){
 const svg=coverageMap?.contentDocument?.querySelector('svg'); if(!svg||!state) return; svg.style.background='#0e0e1a';
 const regions=[...svg.querySelectorAll('[id^="BR"]')];
 // Fit the existing state geometry without changing geographic shapes.
 if(document.body.classList.contains('landing-art') && regions.length){
  const boxes=regions.map(region=>region.getBBox());
  const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));
  const right=Math.max(...boxes.map(b=>b.x+b.width)),bottom=Math.max(...boxes.map(b=>b.y+b.height));
  const padding=900;
  svg.setAttribute('viewBox',[x-padding,y-padding,right-x+padding*2,bottom-y+padding*2].join(' '));
 }
 const names=new Map([...state.options].map(o=>[o.value,o.text]));
 const update=()=>regions.forEach(region=>{region.style.fill=region.id==='BR'+state.value?'#a9c3ff':'#353e59';region.style.stroke='#8898b4';region.style.strokeWidth='24';});
 regions.forEach(region=>{region.style.cursor='pointer';const title=svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=names.get(region.id.slice(2))||region.id.slice(2);region.append(title);region.addEventListener('click',()=>{if(names.has(region.id.slice(2))){state.value=region.id.slice(2);state.dispatchEvent(new Event('change'));}});});
 state.addEventListener('change',update);update();
}
coverageMap?.addEventListener('load',connectCoverageMap);
if(coverageMap?.contentDocument?.querySelector('svg'))connectCoverageMap();

// Rede cadastrada: valores preservados do index.html original fornecido pelo usuário.
const referenceCapacity={"AC":7,"AL":9,"AM":6,"AP":5,"BA":17,"CE":15,"DF":9,"ES":8,"GO":10,"MA":12,"MG":28,"MS":9,"MT":15,"PA":16,"PB":13,"PE":18,"PI":7,"PR":13,"RJ":13,"RN":7,"RO":8,"RR":6,"RS":26,"SC":14,"SE":7,"SP":47,"TO":5};
function updateCoverageCard(){if(!state||!state.value)return;document.getElementById("coverage-state-name").textContent=state.options[state.selectedIndex].text;const target=referenceCapacity[state.value]??0;const count=document.getElementById("coverage-count");count.dataset.target=String(target);count.textContent=String(target);const readable=document.getElementById("coverage-count-readable");if(readable)readable.textContent=String(target);document.dispatchEvent(new CustomEvent("novasync:coverage",{detail:target}));}
state?.addEventListener("change",updateCoverageCard);if(document.getElementById("coverage-count"))updateCoverageCard();

// Medição (Google Ads / Analytics). Só carrega depois do aceite no aviso de cookies.
// Preencher quando a conta existir. Vazio = nada carrega e o aviso não aparece.
const MEDICAO_IDS = ["G-ZFPHL9ZYF6"]; // ex.: ["G-XXXXXXXXXX", "AW-XXXXXXXXXX"]
const CLARITY_ID = "zn1mrj09q4"; // Microsoft Clarity: mapa de calor e gravação das visitas
const MEDICAO_CONVERSAO_CONTATO = ""; // ex.: "AW-XXXXXXXXXX/rotulo-da-conversao"
(() => {
  if (!MEDICAO_IDS.length && !CLARITY_ID) return;
  const CHAVE = "ns-cookies";
  const ler = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
  const gravar = (valor) => { try { localStorage.setItem(CHAVE, valor); } catch {} };

  function ligarClarity() {
    if (!CLARITY_ID) return;
    // Nada do que é digitado em formulário (cadastro de técnico tem CPF) vai para a gravação.
    document.querySelectorAll("form").forEach((f) => f.setAttribute("data-clarity-mask", "true"));
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.clarity.ms/tag/" + encodeURIComponent(CLARITY_ID);
    document.head.append(tag);
  }

  function ligar() {
    ligarClarity();
    if (!MEDICAO_IDS.length) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    MEDICAO_IDS.forEach((id) => window.gtag("config", id));
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(MEDICAO_IDS[0]);
    document.head.append(tag);
    // Contato comercial = clique no WhatsApp ou no e-mail comercial. Cadastro de técnico não conta.
    document.addEventListener("click", (e) => {
      const link = e.target.closest?.('a[href*="wa.me"]:not(#technical-form-fallback a), a[href^="mailto:comercial"]');
      if (!link) return;
      window.gtag("event", "contato_comercial", { canal: link.href.startsWith("mailto:") ? "email" : "whatsapp" });
      if (MEDICAO_CONVERSAO_CONTATO) window.gtag("event", "conversion", { send_to: MEDICAO_CONVERSAO_CONTATO });
    });
  }

  function avisar() {
    const aviso = document.createElement("div");
    aviso.className = "cookie-aviso";
    aviso.setAttribute("role", "region");
    aviso.setAttribute("aria-label", "Aviso de cookies");
    aviso.innerHTML =
      '<p>Usamos cookies do Google e da Microsoft para medir visitas, o uso das páginas e o resultado dos nossos anúncios. <a href="/politica-de-privacidade#cookies-tecnologias">Saiba mais</a></p>' +
      '<div><button type="button" class="button" data-cookie="nao">Recusar</button><button type="button" class="button primary" data-cookie="sim">Aceitar</button></div>';
    aviso.addEventListener("click", (e) => {
      const escolha = e.target.closest("[data-cookie]")?.dataset.cookie;
      if (!escolha) return;
      gravar(escolha);
      aviso.remove();
      if (escolha === "sim") ligar();
    });
    document.body.append(aviso);
  }

  // Botão "Rever minha escolha" da política de privacidade.
  const rever = document.querySelector("[data-cookie-rever]");
  if (rever) {
    rever.hidden = false;
    rever.addEventListener("click", () => {
      try { localStorage.removeItem(CHAVE); } catch {}
      location.reload();
    });
  }

  const escolha = ler();
  if (escolha === "sim") ligar();
  else if (escolha !== "nao") avisar();
})();
