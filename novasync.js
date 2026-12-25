// Menu (telas menores), Setores e Entrar: fecham com Esc, com um toque fora ou ao escolher.
(() => {
  const abre = document.querySelector(".abre-menu");
  if (!abre) return;
  const topo = abre.closest(".topo"), listas = [...topo.querySelectorAll("details")];
  const menu = (v) => abre.setAttribute("aria-expanded", v), aberto = () => abre.getAttribute("aria-expanded") === "true";
  abre.addEventListener("click", () => menu(!aberto()));
  addEventListener("click", (e) => {
    const link = e.target.closest("a");
    listas.forEach((d) => { if (link || !d.contains(e.target)) d.open = false; });
    if (link || !e.target.closest(".abre-menu, #menu")) menu(false);
  });
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const lista = listas.find((d) => d.open);
    if (lista) { lista.open = false; lista.querySelector("summary").focus(); }
    else if (aberto()) { menu(false); abre.focus(); }
  });
})();

// Endereços sem "#": cada seção da home tem endereço próprio (nova-sync.net/cobertura), que o Caddy da VPS responde
// com a home (infra/vps/caddy/Caddyfile do novasync-app) e este trecho rola até a seção. Nos demais links de seção,
// a página rola e o endereço fica limpo. Mesma lista no Caddyfile.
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
    if (id === "cadastro" || (id && !document.getElementById(id))) return; // #cadastro abre o formulário (parou.js)
    e.preventDefault();
    // Endereço antes da rolagem: no Chrome, o pushState durante a rolagem suave a interrompe.
    if (endereco(id) !== location.pathname + location.search) history.pushState(null, "", endereco(id));
    ir(id);
  });
  // Chegada por /cobertura ou por um link antigo com "#": rola até a seção e tira o "#" do endereço.
  const hash = decodeURIComponent(location.hash.slice(1));
  const caminho = location.pathname.slice(1);
  const alvo = hash && hash !== "cadastro" ? hash : aqui === "/" && SECOES.includes(caminho) ? caminho : "";
  if (alvo && document.getElementById(alvo)) {
    if (hash) history.replaceState(null, "", endereco(alvo));
    // Só depois do load: as paradas da trava (trava.js) são medidas com a página no topo, e imagens e fontes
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
      '<p>Usamos cookies do Google, da Microsoft e da Meta para medir as visitas e os nossos anúncios. <a href="/politica-de-privacidade#cookies-tecnologias">Saiba mais</a></p>' +
      '<div><button type="button" class="button primary" data-cookie="sim">Aceitar</button><button type="button" class="button" data-cookie="nao">Recusar</button></div>';
    aviso.addEventListener("click", (e) => {
      const escolha = e.target.closest("[data-cookie]")?.dataset.cookie;
      if (!escolha) return;
      gravar(escolha);
      medida.disconnect();
      aviso.remove();
      raiz.removeProperty("--aviso");
      if (escolha === "sim") ligar();
    });
    document.body.append(aviso);
    // A página desconta a altura da barra (modelo.css), para ela não cobrir botão nem rodapé.
    const raiz = document.documentElement.style;
    const medida = new ResizeObserver(() => raiz.setProperty("--aviso", aviso.offsetHeight + "px"));
    medida.observe(aviso);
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
