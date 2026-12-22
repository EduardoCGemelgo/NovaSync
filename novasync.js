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
    if (id === "horus" && window.irHorus) { window.irHorus(); return true; } // a seção abre no Konso; o link leva à tela do Horus (home.js)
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

// Medição (Google Ads / Analytics, Microsoft Clarity e Meta Pixel). Só carrega depois do aceite no aviso de cookies.
// Preencher quando a conta existir. Vazio = nada carrega e o aviso não aparece.
const MEDICAO_IDS = ["G-ZFPHL9ZYF6", "AW-18610338625"]; // ex.: ["G-XXXXXXXXXX", "AW-XXXXXXXXXX"]
const CLARITY_ID = "zn1mrj09q4"; // Microsoft Clarity: mapa de calor e gravação das visitas
const META_PIXEL_ID = "2240861599792853"; // Pixel da Meta (Facebook / Instagram)
const MEDICAO_CONVERSAO_CONTATO = "AW-18610338625/6G4JCIHhzsQdEMH2jKpF"; // ex.: "AW-XXXXXXXXXX/rotulo-da-conversao"
const MEDICAO_CONVERSAO_KONSO = "AW-18610338625/P-RXCP7gzsQdEMH2jKpF"; // ex.: "AW-XXXXXXXXXX/rotulo-da-conversao"
(() => {
  if (!MEDICAO_IDS.length && !CLARITY_ID && !META_PIXEL_ID) return;
  const CHAVE = "ns-cookies";
  const ler = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
  const gravar = (valor) => { try { localStorage.setItem(CHAVE, valor); } catch {} };

  // Consent Mode v2: padrão negado antes de qualquer tag, sem carregar gtag.js antes do aceite.
  if (MEDICAO_IDS.length) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      wait_for_update: 500,
    });
  }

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

  function ligarMeta() {
    if (!META_PIXEL_ID || window.fbq) return;
    const fbq = (window.fbq = function () {
      fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
    });
    if (!window._fbq) window._fbq = fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(tag);
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");
  }

  const DOWNLOADS_KONSO = {
    "/konso/console/baixar/windows": "windows",
    "/konso/console/baixar/linux": "linux",
    "/konso/console/android": "android",
  };

  function ligar() {
    ligarClarity();
    ligarMeta();
    if (MEDICAO_IDS.length) {
      window.gtag("consent", "update", {
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "granted",
        analytics_storage: "granted",
      });
      window.gtag("js", new Date());
      MEDICAO_IDS.forEach((id) => window.gtag("config", id));
      const tag = document.createElement("script");
      tag.async = true;
      tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(MEDICAO_IDS[0]);
      document.head.append(tag);
    }
    if (!MEDICAO_IDS.length && !META_PIXEL_ID) return;
    // Eventos de clique: contato comercial (sem cadastro de técnico), cadastro e download do Konso.
    document.addEventListener("click", (e) => {
      const link = e.target.closest?.("a[href]");
      if (!link) return;
      const temGtag = typeof window.gtag === "function";
      const temFbq = typeof window.fbq === "function";
      if (link.matches('a[href*="wa.me"]:not(#technical-form-fallback a), a[href^="mailto:comercial"]')) {
        if (temGtag) {
          window.gtag("event", "contato_comercial", { canal: link.href.startsWith("mailto:") ? "email" : "whatsapp" });
          if (MEDICAO_CONVERSAO_CONTATO) window.gtag("event", "conversion", { send_to: MEDICAO_CONVERSAO_CONTATO });
        }
        if (temFbq) window.fbq("track", "Contact");
        return;
      }
      if (link.hostname !== "konso.nova-sync.net") return;
      const caminho = link.pathname.replace(/\/+$/, "");
      if (caminho === "/konso/console/cadastro") {
        if (temGtag) {
          window.gtag("event", "konso_cadastro_clique", { pagina: location.pathname });
          if (MEDICAO_CONVERSAO_KONSO) window.gtag("event", "conversion", { send_to: MEDICAO_CONVERSAO_KONSO });
        }
        if (temFbq) window.fbq("track", "Lead", { content_name: "konso_cadastro" });
        return;
      }
      const sistema = DOWNLOADS_KONSO[caminho];
      if (sistema) {
        if (temGtag) window.gtag("event", "konso_download", { sistema });
        if (temFbq) window.fbq("trackCustom", "KonsoDownload", { sistema });
      }
    });
  }

  function avisar() {
    const aviso = document.createElement("div");
    aviso.className = "cookie-aviso";
    aviso.setAttribute("role", "region");
    aviso.setAttribute("aria-label", "Aviso de cookies");
    aviso.innerHTML =
      '<p>Usamos cookies do Google, da Microsoft e da Meta para medir visitas, o uso das páginas e o resultado dos nossos anúncios. <a href="/politica-de-privacidade#cookies-tecnologias">Saiba mais</a></p>' +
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

// Origem do cadastro de técnico: campanha (utm), anúncio do Google ou só o domínio de onde a visita veio. Fica nesta
// aba (sem cookie, sem código de clique; independe do aceite) e só sai do navegador se a pessoa enviar o cadastro.
(() => {
  const busca = new URLSearchParams(location.search);
  const utm = ["utm_source", "utm_medium", "utm_campaign"].map((c) => busca.get(c)).filter(Boolean).join(" / ");
  const anuncio = ["gclid", "gbraid", "wbraid"].some((c) => busca.has(c)) ? "google ads" : "";
  let veioDe = "";
  try { veioDe = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch {}
  const interna = veioDe === location.hostname.replace(/^www\./, "");
  const canal = (utm || anuncio || (interna ? "" : veioDe)).slice(0, 120);
  try {
    if (canal) sessionStorage.setItem("ns-canal", canal);
    else if (!interna && !sessionStorage.getItem("ns-canal")) sessionStorage.setItem("ns-canal", "direto");
  } catch {}
})();

// Repasse de origem para o Konso: só copia parâmetros da URL nesta aba (sem cookie; independe do aceite).
(() => {
  const CHAVE = "ns-origem";
  const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "gbraid", "wbraid", "fbclid"];
  const busca = new URLSearchParams(location.search);
  const encontrados = {};
  for (const chave of PARAMS) {
    const valor = busca.get(chave);
    if (valor) encontrados[chave] = valor;
  }
  if (Object.keys(encontrados).length) {
    encontrados.pagina_entrada = location.pathname;
    try { sessionStorage.setItem(CHAVE, JSON.stringify(encontrados)); } catch {}
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest?.("a[href]");
    if (!link || link.hostname !== "konso.nova-sync.net") return;
    let dados;
    try { dados = JSON.parse(sessionStorage.getItem(CHAVE) || "null"); } catch { return; }
    if (!dados || typeof dados !== "object") return;
    const url = new URL(link.href);
    let mudou = false;
    for (const chave of PARAMS) {
      const valor = dados[chave];
      if (typeof valor === "string" && valor && !url.searchParams.has(chave)) {
        url.searchParams.set(chave, valor);
        mudou = true;
      }
    }
    if (mudou) link.href = url.toString();
  });
})();
