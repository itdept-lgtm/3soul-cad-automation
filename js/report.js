import { state, money, toast } from './store.js';

export function initReport() {
  document.querySelector('#printReport').addEventListener('click', () => window.print());
  document.querySelector('#saveEstimate').addEventListener('click', () => {
    toast('Estimate remains in this browser session. No server save is connected.');
  });
  document.querySelector('#customerName').addEventListener('input', () => renderReport());
  document.querySelector('#editReport').addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('navigate-step', { detail: 5 }));
  });
}

export function renderReport() {
  document.querySelector('#reportDate').textContent = new Intl.DateTimeFormat('en-IN', {
    year: 'numeric', month: 'long', day: 'numeric'
  }).format(new Date());
  document.querySelector('#reportEstimateNo').textContent = '3S — DRAFT';
  document.querySelector('#reportJewelleryImage').src = state.imageUrl || '';
  document.querySelector('#reportJewelleryImage').classList.toggle('hidden', !state.imageUrl);
  const customer = document.querySelector('#customerName').value.trim();
  document.querySelector('#reportSpecs').innerHTML = [
    ['Category', `${state.details.category} · ${state.details.subcategory}`],
    ['Metal', `${state.details.purity} ${state.details.metalColor} ${state.details.metal}`],
    ['Approx. metal weight', state.estimate.goldWeight ? `${state.estimate.goldWeight} g` : 'Not specified'],
    ['Setting', state.details.setting],
    ['Diamond scope', 'Lab-grown only'],
    ['Diamond colour / clarity', `${state.estimate.diamondColor || 'Not specified'} / ${state.estimate.diamondClarity || 'Not specified'}`],
    ['Customer', customer || 'Not specified'],
    ['CAD status', state.cadApproved ? 'Demo concept approved' : 'Demo preview only'],
    ['Estimate type', 'Manual demo calculation']
  ].map(([label, value]) => `<div class="report-spec"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`).join('');
  const stoneBody = document.querySelector('#reportStoneRows');
  stoneBody.innerHTML = state.stones.length
    ? state.stones.map((stone, index) => {
      const cost = state.costs?.diamondRows?.[index];
      return `<tr><td>${escapeHTML(stone.group)}</td><td>${escapeHTML(stone.shape)}</td><td>${escapeHTML(stone.size ? `${stone.size} mm` : '—')}</td><td>${escapeHTML(stone.qty || '—')}</td><td>${escapeHTML(stone.carat ? `${stone.carat} ct` : '—')}</td><td class="align-right">${cost?.rate === null || cost?.rate === undefined ? '—' : money(cost.rate)}</td><td class="align-right">${money(cost?.amount)}</td></tr>`;
    }).join('')
    : '<tr><td colspan="7">No diamond groups specified.</td></tr>';
  renderCostTable();
  const variationBody = document.querySelector('#reportVariationRows');
  variationBody.innerHTML = state.variations.length
    ? state.variations.map(item => `<tr><td>${escapeHTML(item.purity)}</td><td>${escapeHTML(item.colour)}</td><td>${escapeHTML(item.diamondColor)}</td><td>${escapeHTML(item.clarity)}</td><td>${money(item.amount)}</td></tr>`).join('')
    : '<tr><td colspan="5">No price variations saved.</td></tr>';
  document.querySelector('#reportNotes').textContent = state.details.notes.trim() || 'No additional notes provided.';
}

function renderCostTable() {
  const costs = state.costs;
  const rows = [
    ['Metal cost', `${state.estimate.goldWeight || '—'} g × manual gold rate`, costs?.gold],
    ...state.stones.map((stone, index) => {
      const row = costs?.diamondRows?.[index];
      return [
        `Lab-grown · ${stone.group || `Group ${index + 1}`}`,
        `${stone.shape || 'Shape not set'} · ${stone.qty || '—'} pcs · ${stone.carat || '—'} ct${row?.rate === null || row?.rate === undefined ? '' : ` × ${money(row.rate)}/ct`}`,
        row?.amount
      ];
    }),
    ['Colour stone cost', state.details.gemstone || 'If applicable · manual amount', costs?.colorStones],
    ['Labour & setting', 'Manual amount', costs?.labour],
    ['Certification', 'If applicable', costs?.certification],
    ['Other charges', 'If applicable', costs?.otherCharges],
    ['Subtotal', 'Entered amounts only', costs?.subtotal],
    ['GST', costs?.gstPercent === null || costs?.gstPercent === undefined ? 'If applicable' : `${costs.gstPercent}%`, costs?.gst]
  ];
  document.querySelector('#reportCostRows').innerHTML = rows.map(([name, basis, amount]) =>
    `<tr><td>${escapeHTML(name)}</td><td>${escapeHTML(basis)}</td><td class="align-right">${money(amount)}</td></tr>`).join('');
  document.querySelector('#reportFinalAmount').textContent = money(costs?.total);
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
