/* Simulador de comissão do programa de indicação do Konso. */
(() => {
  // Preço mensal por máquina (em R$) conforme o total da conta (1 a 20 máquinas).
  const PRECO = [59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 39];
  const brl = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const $ = (id) => document.getElementById(id);
  const maqInput = $('ki-maq');
  const cliInput = $('ki-cli');
  if (!maqInput || !cliInput) return;

  const maqMinus = $('ki-maq-minus');
  const maqPlus = $('ki-maq-plus');
  const cliMinus = $('ki-cli-minus');
  const cliPlus = $('ki-cli-plus');

  const maqOut = $('ki-maq-out');
  const faixaOut = $('ki-faixa-out');
  const cliOut = $('ki-cli-out');
  const comissaoOut = $('ki-comissao-mes');
  const formulaOut = $('ki-formula');
  const faturaOut = $('ki-fatura-cliente');
  const precoFaixaOut = $('ki-preco-faixa');

  const presetRows = [...document.querySelectorAll('.ki-table tbody tr[data-preset]')];

  function clamp(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 1;
    return Math.min(20, Math.max(1, Math.round(n)));
  }

  function updateRangeFill(input, value) {
    const pct = ((value - 1) / 19) * 100;
    input.style.setProperty('--fill', `${pct}%`);
  }

  function render() {
    const maquinas = clamp(maqInput.value);
    const clientes = clamp(cliInput.value);
    const precoFaixa = PRECO[maquinas - 1];
    const faturaCliente = maquinas * precoFaixa;
    const comissaoMes = Math.round(clientes * faturaCliente * 10) / 100;

    const maqTexto = maquinas === 1 ? '1 máquina' : `${maquinas} máquinas`;
    const cliTexto = clientes === 1 ? '1 cliente' : `${clientes} clientes`;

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
    if (faixaOut) faixaOut.textContent = `${brl.format(precoFaixa)} por máquina/mês`;
    if (cliOut) cliOut.textContent = cliTexto;

    if (comissaoOut) comissaoOut.textContent = brl.format(comissaoMes);
    if (formulaOut) {
      formulaOut.textContent = `${cliTexto} × ${maqTexto} × ${brl.format(precoFaixa)} × 10%`;
    }
    if (faturaOut) faturaOut.textContent = brl.format(faturaCliente);
    if (precoFaixaOut) precoFaixaOut.textContent = brl.format(precoFaixa);

    presetRows.forEach((tr) => {
      const preset = Number(tr.dataset.preset);
      const active = preset === maquinas;
      tr.classList.toggle('is-on', active);
      const btn = tr.querySelector('.ki-preset-btn');
      if (btn) btn.setAttribute('aria-pressed', String(active));
    });
  }

  maqInput.addEventListener('input', render);
  cliInput.addEventListener('input', render);

  maqMinus?.addEventListener('click', () => {
    maqInput.value = String(clamp(Number(maqInput.value) - 1));
    render();
  });
  maqPlus?.addEventListener('click', () => {
    maqInput.value = String(clamp(Number(maqInput.value) + 1));
    render();
  });
  cliMinus?.addEventListener('click', () => {
    cliInput.value = String(clamp(Number(cliInput.value) - 1));
    render();
  });
  cliPlus?.addEventListener('click', () => {
    cliInput.value = String(clamp(Number(cliInput.value) + 1));
    render();
  });

  presetRows.forEach((tr) => {
    tr.addEventListener('click', () => {
      const preset = tr.dataset.preset;
      if (!preset) return;
      maqInput.value = preset;
      render();
    });
  });

  render();
})();
