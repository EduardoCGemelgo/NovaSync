(() => {
  const api = 'https://app.nova-sync.net/api/blog/inscricao';
  const indisponivel = 'Não conseguimos enviar agora. Tente novamente em instantes.';

  async function post(url, body) {
    const signal = AbortSignal.timeout(10_000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify(body),
        signal,
      });
      const result = await response.json().catch(() => null);
      signal.throwIfAborted();
      return { status: response.status, result };
    } catch {
      throw new Error(signal.aborted
        ? 'O envio demorou demais. Tente novamente.'
        : 'Não conseguimos conectar. Confira sua internet e tente novamente.');
    }
  }

  function avisar(status, texto, erro = false) {
    status.classList.toggle('is-error', erro);
    status.textContent = texto;
  }

  function medir(origem) {
    if (typeof window.gtag !== 'function') return;
    let consentimento;
    try { consentimento = localStorage.getItem('ns-cookies'); } catch {}
    const cookie = document.cookie.split(';').some(item => item.trim() === 'ns-cookies=sim');
    if (consentimento === 'sim' || (!consentimento && cookie)) {
      window.gtag('event', 'blog_inscricao', { origem });
    }
  }

  for (const form of document.querySelectorAll('[data-blog-inscricao]')) {
    const { email, website } = form.elements;
    const botao = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[aria-live]');
    const widget = form.querySelector('.cf-turnstile');
    form.noValidate = true;
    email.addEventListener('input', () => {
      if (email.hasAttribute('aria-invalid')) avisar(status, '');
      email.removeAttribute('aria-invalid');
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (botao.disabled || website.value) return;

      function emailInvalido(mensagem) {
        email.setAttribute('aria-invalid', 'true');
        avisar(status, mensagem, true);
        email.focus();
      }

      if (!email.validity.valid) {
        emailInvalido('Informe um e-mail válido.');
        return;
      }

      const origem = form.dataset.blogInscricao;
      const body = { email: email.value, origem, website: '' };
      const token = form.elements.namedItem('cf-turnstile-response')?.value;
      if (token) body['cf-turnstile-response'] = token;

      email.removeAttribute('aria-invalid');
      botao.disabled = true;
      email.readOnly = true;
      avisar(status, 'Enviando sua inscrição…');
      let resposta;
      try {
        resposta = await post(api, body);
      } catch (error) {
        avisar(status, error.message, true);
        return;
      } finally {
        email.readOnly = false;
        botao.disabled = false;
        if (token) window.turnstile?.reset(widget);
      }

      const { status: code, result } = resposta;
      if (code === 200 && result?.ok === true) {
        email.value = '';
        avisar(status, result.message || 'Confira seu e-mail para confirmar a inscrição.');
        medir(origem);
      } else if (code === 400 && result?.errors?.email) {
        emailInvalido(result.errors.email);
      } else if (code === 429) {
        avisar(status, result?.message || 'Recebemos muitos pedidos. Tente novamente em instantes.', true);
      } else if (code === 403) {
        avisar(status, 'Não conseguimos verificar o envio. Aguarde a verificação e tente novamente.', true);
      } else {
        avisar(status, (code === 400 && result?.message) || indisponivel, true);
      }
    });
  }

  const pagina = document.querySelector('[data-blog-inscricao-pagina]');
  if (!pagina) return;

  const url = new URL(location.href);
  const token = url.searchParams.get('token');
  if (url.searchParams.has('token')) {
    // Tira o token da URL antes de carregar scripts de terceiros.
    url.searchParams.delete('token');
    history.replaceState(null, '', url);
  }

  const titulos = {
    confirmado: 'Inscrição confirmada. Você recebe o próximo texto por e-mail.',
    invalido: 'Este link expirou ou já foi usado.',
    confirmar: 'Falta um clique para confirmar a inscrição.',
    sair: 'Quer parar de receber os e-mails do blog?',
    cancelado: 'Pronto, você não recebe mais os e-mails do blog.',
  };
  const titulo = pagina.querySelector('h1');
  const reinscricao = pagina.querySelector('[data-blog-inscricao]');
  const formSair = pagina.querySelector('[data-blog-inscricao-sair]');
  const botaoSair = formSair.querySelector('button');
  const statusSair = formSair.querySelector('[aria-live]');

  function mostrar(estado) {
    titulo.textContent = titulos[estado];
    reinscricao.hidden = estado !== 'invalido' && estado !== 'cancelado';
    formSair.hidden = estado !== 'sair' && estado !== 'confirmar';
    if (acoes[estado]) botaoSair.textContent = acoes[estado].botao;
  }

  // Confirmar e sair pedem um clique: robôs de e-mail abrem links sozinhos.
  const acoes = {
    confirmar: { botao: 'Confirmar inscrição', caminho: '/confirmar', espera: 'Confirmando sua inscrição…', fim: 'confirmado', erro: 'Não conseguimos confirmar agora. Tente novamente em instantes.' },
    sair: { botao: 'Parar de receber', caminho: '/sair', espera: 'Cancelando sua inscrição…', fim: 'cancelado', erro: 'Não conseguimos cancelar agora. Tente novamente em instantes.' },
  };
  const estado = url.searchParams.get('estado');
  if (!Object.hasOwn(titulos, estado)) {
    location.replace('/blog');
    return;
  }
  const acao = acoes[estado];
  mostrar(acao && !token ? 'invalido' : estado);
  if (!acao || !token) return;

  formSair.addEventListener('submit', async event => {
    event.preventDefault();
    if (botaoSair.disabled) return;
    botaoSair.disabled = true;
    avisar(statusSair, acao.espera);
    try {
      const { status, result } = await post(api + acao.caminho, { token });
      if (status === 200 && result?.ok === true) {
        url.searchParams.set('estado', acao.fim);
        history.replaceState(null, '', url);
        avisar(statusSair, '');
        mostrar(acao.fim);
        titulo.focus();
        return;
      }
      if (status === 400) { mostrar('invalido'); return; }
      avisar(statusSair, result?.message || acao.erro, true);
    } catch (error) {
      avisar(statusSair, error.message, true);
    } finally {
      botaoSair.disabled = false;
    }
  });
})();
