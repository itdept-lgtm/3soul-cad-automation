import { state, numberValue, money, toast } from './store.js';

export function initEstimate() {
  document.querySelectorAll('[data-estimate]').forEach(field => {
    const key = field.dataset.estimate;
    field.value = state.estimate[key] ?? '';
    field.addEventListener('input', () => {
      state.estimate[key] = field.value;
      state.costs = null;
      renderCosts();
      renderEstimateStoneRows();
    });
    field.addEventListener('change', () => { state.estimate[key] = field.value; });
  });
  document.querySelector('#estimateStoneRows').addEventListener('input', updateStoneRate);
  document.querySelector('#calculateEstimate').addEventListener('click', calculate);
  document.querySelector('#addVariation').addEventListener('click', addVariation);
  document.querySelector('#variationFilter').addEventListener('change', renderVariations);
  document.querySelector('#variationSort').addEventListener('change', renderVariations);
  renderCosts();
  renderEstimateStoneRows();
  renderVariations();
}

export function renderEstimateStoneRows() {
  const body = document.querySelector('#estimateStoneRows');
  if (!body) return;
  body.replaceChildren();
  state.stones.forEach((stone, index) => {
    const row = document.createElement('tr');
    const result = state.costs?.diamondRows?.[index];
    row.innerHTML = `
      <td>${escapeHTML(stone.group || 'Diamond group')}</td>
      <td>${escapeHTML(stone.shape || '—')}</td>
      <td>${escapeHTML(stone.qty || '—')}</td>
      <td>${escapeHTML(stone.carat || '—')}</td>
      <td><input aria-label="Rate per carat for ${escapeHTML(stone.group)}" data-estimate-stone="${index}" data-key="rate" type="number" min="0" step="0.01" value="${escapeHTML(stone.rate || '')}" placeholder="Use default"></td>
      <td data-stone-cost>${money(result?.amount)}</td>`;
    body.append(row);
  });
  const totalCarat = state.stones.reduce((total, stone) => total + (Number(stone.carat) || 0), 0);
  const totalQuantity = state.stones.reduce((total, stone) => total + (Number(stone.qty) || 0), 0);
  const caratField = document.querySelector('[data-estimate="diamondCarat"]');
  const quantityField = document.querySelector('[data-estimate="diamondQty"]');
  caratField.value = totalCarat || '';
  quantityField.value = totalQuantity || '';
  state.estimate.diamondCarat = caratField.value;
  state.estimate.diamondQty = quantityField.value;
}

function updateStoneRate(event) {
  const input = event.target.closest('[data-estimate-stone][data-key="rate"]');
  if (!input) return;
  const stone = state.stones[Number(input.dataset.estimateStone)];
  if (!stone) return;
  stone.rate = input.value;
  state.costs = null;
  input.closest('tr').querySelector('[data-stone-cost]').textContent = '—';
  renderCosts();
}

function calculate() {
  const estimate = state.estimate;
  const goldWeight = numberValue(estimate.goldWeight);
  const goldRate = numberValue(estimate.goldRate);
  const gold = goldWeight !== null && goldRate !== null ? goldWeight * goldRate : null;
  const diamondRows = state.stones.map(stone => {
    const carat = numberValue(stone.carat);
    const specificRate = numberValue(stone.rate);
    const rate = specificRate ?? numberValue(estimate.diamondRate);
    return {
      group: stone.group,
      shape: stone.shape,
      qty: stone.qty,
      carat: stone.carat,
      rate,
      amount: carat !== null && rate !== null ? carat * rate : null
    };
  });
  const pricedDiamonds = diamondRows.filter(row => row.amount !== null);
  const diamonds = pricedDiamonds.length
    ? pricedDiamonds.reduce((sum, row) => sum + row.amount, 0)
    : null;
  const colorStones = numberValue(estimate.colorStoneCost);
  const labour = numberValue(estimate.labour);
  const certification = numberValue(estimate.certification);
  const otherCharges = numberValue(estimate.otherCharges);
  const components = [gold, diamonds, colorStones, labour, certification, otherCharges];
  const hasAny = components.some(amount => amount !== null);
  const subtotal = hasAny ? components.reduce((sum, amount) => sum + (amount ?? 0), 0) : null;
  const gstPercent = numberValue(estimate.gstPercent);
  const gst = subtotal !== null && gstPercent !== null
    ? Math.round((subtotal * gstPercent / 100 + Number.EPSILON) * 100) / 100
    : null;
  state.costs = {
    gold, diamonds, diamondRows, colorStones, labour, certification,
    otherCharges, gst, gstPercent, subtotal,
    total: subtotal === null ? null : subtotal + (gst ?? 0),
    hasAny,
    hasUnpricedDiamonds: diamondRows.some(row => numberValue(row.carat) !== null && row.amount === null)
  };
  renderCosts();
  renderEstimateStoneRows();
  toast(hasAny ? 'Demo calculation updated from the values entered.' : 'Enter at least one amount or valid rate to calculate.', hasAny ? 'success' : 'error');
}

export function renderCosts() {
  const costs = state.costs;
  const rows = [
    ['Gold', `Weight × manual rate${costs?.gold === null || costs?.gold === undefined ? '' : ` · ${state.estimate.goldWeight} g × ${money(Number(state.estimate.goldRate))}`}`, costs?.gold]
  ];
  if (state.stones.length) {
    state.stones.forEach((stone, index) => {
      const cost = costs?.diamondRows?.[index];
      rows.push([
        `Lab-grown · ${stone.group || `Group ${index + 1}`}`,
        `${stone.shape || 'Shape not set'} · ${stone.qty || '—'} pcs · ${stone.carat || '—'} ct${cost?.rate === null || cost?.rate === undefined ? '' : ` × ${money(cost.rate)}/ct`}`,
        cost?.amount
      ]);
    });
  } else {
    rows.push(['Lab-grown diamonds', 'No diamond groups specified', null]);
  }
  rows.push(
    ['Coloured stones', state.details.gemstone || 'If applicable · manual amount', costs?.colorStones],
    ['Labour & setting', 'Manual amount', costs?.labour],
    ['Certification', 'If applicable · manual amount', costs?.certification],
    ['Other charges', 'If applicable · manual amount', costs?.otherCharges],
    ['Subtotal', 'Entered amounts only', costs?.subtotal],
    ['GST', costs?.gstPercent === null || costs?.gstPercent === undefined ? 'Enter applicable rate' : `${costs.gstPercent}%`, costs?.gst]
  );
  const container = document.querySelector('#costRows');
  container.innerHTML = rows.map(([name, detail, amount]) => `
    <div class="cost-row"><div><strong>${escapeHTML(name)}</strong><small>${escapeHTML(detail)}</small></div><strong>${money(amount)}</strong></div>`).join('');
  document.querySelector('#finalAmount').textContent = money(costs?.total);
  document.querySelector('#breakdownNote').textContent = costs?.hasAny
    ? costs.hasUnpricedDiamonds
      ? 'Demo calculation uses entered values only. Unpriced diamond groups are excluded from the subtotal.'
      : 'Demo calculation based only on the values and manual rates entered.'
    : 'Enter the relevant specifications and manual rates to see a demo calculation.';
  document.querySelector('#calcStatus').textContent = costs?.hasAny
    ? 'Calculated from entered values only.'
    : 'No calculation until you enter values.';
}

function addVariation() {
  const variation = {
    purity: state.estimate.purity,
    colour: state.estimate.metalColor,
    diamondColor: state.estimate.diamondColor || '—',
    clarity: state.estimate.diamondClarity || '—',
    amount: state.costs?.total ?? null
  };
  state.variations.push(variation);
  renderVariations();
  toast('Current combination added. Amounts are demo calculations only.');
}

export function renderVariations() {
  const filter = document.querySelector('#variationFilter').value;
  const sort = document.querySelector('#variationSort').value;
  const variations = state.variations
    .map((variation, index) => ({ ...variation, index }))
    .filter(item => !filter || item.purity === filter)
    .sort((a, b) => String(a[sort] ?? '').localeCompare(String(b[sort] ?? '')));
  const body = document.querySelector('#variationRows');
  body.replaceChildren();
  variations.forEach(item => {
    const row = document.createElement('tr');
    row.innerHTML = `<td>${escapeHTML(item.purity)}</td><td>${escapeHTML(item.colour)}</td><td>${escapeHTML(item.diamondColor)}</td><td>${escapeHTML(item.clarity)}</td><td>${money(item.amount)}</td><td><button type="button" class="row-delete" data-delete-variation="${item.index}" aria-label="Remove variation">×</button></td>`;
    body.append(row);
  });
  const empty = document.querySelector('#variationEmpty');
  empty.textContent = state.variations.length && !variations.length
    ? 'No saved combinations match this filter.'
    : 'No combinations saved. Add a combination; no prices are generated automatically.';
  empty.classList.toggle('hidden', variations.length > 0);
  body.onclick = event => {
    const button = event.target.closest('[data-delete-variation]');
    if (!button) return;
    state.variations.splice(Number(button.dataset.deleteVariation), 1);
    renderVariations();
  };
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
