/* Preços do Konso: seletor mensal/anual e quantidade de máquinas (1 a 20). */
(() => {
  // Mensal por máquina (em R$) conforme a quantidade total da conta (1 a 20 máquinas).
  const PRECO = [59, 58, 57, 56, 55, 54, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 39];
  const BONUS_POR_MAQ = 20;
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const $ = id => document.getElementById(id);

  const slider = $('kp-qty');
  const minus = $('kp-minus');
  const plus = $('kp-plus');
  const radios = [...document.querySelectorAll('input[name="kp-ciclo"]')];
  const ticks = [...document.querySelectorAll('.kp-ticks i')];
  const rows = [...document.querySelectorAll('.kp-tiers tbody tr')];
  if (!slider) return;

  function render() {
    const n = Math.min(20, Math.max(1, Number(slider.value) || 1));
    const anual = radios.find(r => r.checked)?.value === 'anual';
    const pmMensal = PRECO[n - 1];
    const totalMensal = n * pmMensal;
    const total12Mensal = totalMensal * 12;
    const totalAnual = Math.round(totalMensal * 12 * 90) / 100;
    const eqMesAnual = Math.round(totalAnual / 12 * 100) / 100;
    const pmAnual = Math.round(pmMensal * 90) / 100;
    const economia = Math.round((total12Mensal - totalAnual) * 100) / 100;
    const bonus = n * BONUS_POR_MAQ;
    const maq = n === 1 ? '1 máquina' : `${n} máquinas`;

    slider.value = String(n);
    slider.setAttribute('aria-valuetext', `${maq}, ${brl.format(anual ? pmAnual : pmMensal)} por máquina por mês`);
    minus.disabled = n <= 1;
    plus.disabled = n >= 20;

    $('kp-qty-out').textContent = maq;
    $('kp-unit-out').textContent = anual
      ? `${brl.format(pmAnual)} por máquina/mês no anual (10% a menos)`
      : `${brl.format(pmMensal)} por máquina/mês no mensal`;

    // Painel de totais (sempre mostra o total do mês e do ano).
    $('kp-box-mes').classList.toggle('is-active', !anual);
    $('kp-box-ano').classList.toggle('is-active', anual);
    $('kp-tot-mes').textContent = brl.format(anual ? eqMesAnual : totalMensal);
    $('kp-tot-mes-sub').textContent = anual
      ? `equivalente por mês (${maq} × ${brl.format(pmAnual)})`
      : `${maq} × ${brl.format(pmMensal)} por mês`;
    $('kp-tot-ano').textContent = brl.format(anual ? totalAnual : total12Mensal);
    $('kp-tot-ano-sub').textContent = anual
      ? `cobrado 1× ao ano · economia de ${brl.format(economia)}`
      : `em 12 meses no mensal · no anual: ${brl.format(totalAnual)}`;
    $('kp-tot-bonus').textContent = `${bonus} créditos`;
    $('kp-tot-bonus-sub').textContent = `por mês (${BONUS_POR_MAQ} por máquina contratada)`;

    // Cartão do Plano por máquina acompanha a seleção.
    $('kp-contratar').search = new URLSearchParams({ maquinas: n, ciclo: anual ? 'anual' : 'mensal' });
    $('kp-card-price').textContent = brl.format(anual ? pmAnual : pmMensal);
    $('kp-card-per').textContent = anual ? 'por máquina/mês (cobrado por ano)' : 'por máquina, por mês';
    $('kp-card-total').textContent = anual
      ? `Total para ${maq}: ${brl.format(totalAnual)}/ano (equivale a ${brl.format(eqMesAnual)}/mês).`
      : `Total para ${maq}: ${brl.format(totalMensal)}/mês (ou ${brl.format(totalAnual)}/ano com 10% de desconto).`;
    $('kp-card-bonus').textContent = `${bonus} créditos/mês`;

    ticks.forEach((el, i) => el.classList.toggle('is-on', i === n - 1));
    rows.forEach((tr, i) => {
      const on = i === n - 1;
      tr.classList.toggle('is-on', on);
      const btn = tr.querySelector('.kp-tier-btn');
      if (btn) btn.setAttribute('aria-pressed', String(on));
    });
  }

  slider.addEventListener('input', render);
  minus.addEventListener('click', () => { slider.value = String(Math.max(1, Number(slider.value) - 1)); render(); });
  plus.addEventListener('click', () => { slider.value = String(Math.min(20, Number(slider.value) + 1)); render(); });
  radios.forEach(r => r.addEventListener('change', render));
  rows.forEach((tr, i) => {
    tr.addEventListener('click', () => { slider.value = String(i + 1); render(); });
  });

  render();
})();
