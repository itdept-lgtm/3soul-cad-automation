import { state, toast } from './store.js';

const shapeOptions = ['Round', 'Princess', 'Oval', 'Pear', 'Emerald', 'Cushion', 'Marquise', 'Radiant', 'Asscher', 'Heart', 'Baguette', 'Trillion', 'Other'];
const settingOptions = ['Prong', 'Bezel', 'Pavé', 'Channel', 'Other'];

export function renderStoneRows() {
  const body = document.querySelector('#stoneRows');
  body.replaceChildren();
  state.stones.forEach((stone, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><input aria-label="Diamond group" data-stone="${index}" data-key="group" value="${escapeValue(stone.group)}"></td>
      <td><select aria-label="Diamond shape" data-stone="${index}" data-key="shape">${options(shapeOptions, stone.shape)}</select></td>
      <td><input aria-label="Stone size in millimetres" data-stone="${index}" data-key="size" type="number" min="0" step="0.1" value="${escapeValue(stone.size)}"></td>
      <td><input aria-label="Stone quantity" data-stone="${index}" data-key="qty" type="number" min="0" step="1" value="${escapeValue(stone.qty)}"></td>
      <td><input aria-label="Total carat" data-stone="${index}" data-key="carat" type="number" min="0" step="0.01" value="${escapeValue(stone.carat)}"></td>
      <td><select aria-label="Stone setting" data-stone="${index}" data-key="setting">${options(settingOptions, stone.setting)}</select></td>
      <td><button class="row-delete" type="button" data-remove-stone="${index}" aria-label="Remove diamond group">×</button></td>`;
    body.append(row);
  });
  document.querySelector('#stoneCount').textContent = `${state.stones.length} component${state.stones.length === 1 ? '' : 's'}`;
  renderAnalysisStoneRows();
  renderCadGroupSummary();
}

export function initAnalysis() {
  renderStoneRows();
  document.querySelector('#addStone').addEventListener('click', () => {
    state.stones.push({ group: 'Accent', shape: 'Round', size: '', qty: '', carat: '', setting: 'Prong', rate: '' });
    state.costs = null;
    state.labGrownConfirmed = false;
    document.querySelector('#labGrownConfirm').checked = false;
    renderStoneRows();
    updateReviewStatus();
  });
  document.querySelector('#stoneRows').addEventListener('input', updateStone);
  document.querySelector('#stoneRows').addEventListener('change', updateStone);
  document.querySelector('#stoneRows').addEventListener('click', event => {
    const button = event.target.closest('[data-remove-stone]');
    if (!button) return;
    state.stones.splice(Number(button.dataset.removeStone), 1);
    state.costs = null;
    state.labGrownConfirmed = false;
    document.querySelector('#labGrownConfirm').checked = false;
    renderStoneRows();
    updateReviewStatus();
  });
  document.querySelector('#labGrownConfirm').addEventListener('change', event => {
    state.labGrownConfirmed = event.target.checked;
    state.confirmed = false;
    updateReviewStatus();
  });
  document.querySelectorAll('[data-field]').forEach(field => {
    const key = field.dataset.field;
    field.value = state.details[key] ?? '';
    field.addEventListener('input', () => {
      state.details[key] = field.value;
      state.confirmed = false;
      if (['purity', 'metalColor', 'weight', 'gemstone', 'gemColor', 'gemQty'].includes(key)) state.costs = null;
      updateReviewStatus();
    });
    field.addEventListener('change', () => {
      state.details[key] = field.value;
      state.confirmed = false;
      if (['purity', 'metalColor', 'weight', 'gemstone', 'gemColor', 'gemQty'].includes(key)) state.costs = null;
      updateReviewStatus();
    });
  });
  document.querySelector('#saveChanges').addEventListener('click', () => {
    state.confirmed = false;
    toast('Changes saved in this browser session.');
  });
  document.querySelector('#confirmSpecs').addEventListener('click', () => {
    if (!state.labGrownConfirmed) {
      toast('Confirm that all included diamond groups are lab-grown and natural stones are excluded.', 'error');
      return;
    }
    state.confirmed = true;
    updateReviewStatus();
    toast('Specifications and lab-grown-only scope marked staff verified for this demo.');
  });
}

export function clearAnalysisResults() {
  state.analyzed = false;
  state.analysisResult = null;
  state.cadViews = [];
  state.confirmed = false;
  state.labGrownConfirmed = false;
  state.costs = null;
  state.stones = [];
  Object.assign(state.details, {
    category: 'Ring', subcategory: 'Solitaire', setting: 'Prong', reference: '',
    metal: '', purity: '', metalColor: '', weight: '',
    gemstone: '', gemColor: '', gemQty: '', gemNotes: '', notes: ''
  });
  document.querySelectorAll('[data-field]').forEach(field => {
    field.value = state.details[field.dataset.field] ?? '';
  });
  document.querySelector('#analysisCategory').textContent = 'Not analysed';
  document.querySelector('#analysisMetalColor').textContent = 'Not identified';
  document.querySelector('#analysisSettingType').textContent = 'Not identified';
  document.querySelector('#analysisConfidence').textContent = 'AI analysis has not run.';
  document.querySelector('#labGrownConfirm').checked = false;
  renderStoneRows();
  updateReviewStatus();
}

export function applyImageAnalysis(result) {
  state.analysisResult = result;
  state.details.category = result.category;
  state.details.subcategory = result.subcategory || 'Other';
  state.details.setting = result.setting_type || 'Other';
  state.details.metal = result.metal === 'Unknown' ? '' : result.metal || '';
  state.details.metalColor = result.metal_color === 'Unknown' ? '' : result.metal_color || '';
  state.details.purity = result.metal_purity || '';
  state.details.notes = result.observations || '';
  state.stones = result.stone_groups.map(group => ({
    group: group.name,
    shape: group.shape,
    size: group.size_mm ?? '',
    qty: group.quantity ?? '',
    carat: group.total_carat ?? '',
    setting: group.setting_type || 'Other',
    rate: ''
  }));
  document.querySelectorAll('[data-field]').forEach(field => {
    const value = state.details[field.dataset.field] ?? '';
    if (field instanceof HTMLSelectElement && value && !Array.from(field.options).some(option => option.value === value)) {
      field.add(new Option(value, value));
    }
    field.value = value;
  });
  document.querySelector('#analysisCategory').textContent = [result.category, result.subcategory].filter(Boolean).join(' · ');
  document.querySelector('#analysisMetalColor').textContent = result.metal_color || 'Not identified';
  document.querySelector('#analysisSettingType').textContent = result.setting_type || 'Not identified';
  const confidence = result.confidence.charAt(0).toUpperCase() + result.confidence.slice(1);
  document.querySelector('#analysisConfidence').textContent = `${confidence} confidence. ${result.observations}`;
  state.analyzed = true;
  state.confirmed = false;
  state.labGrownConfirmed = false;
  document.querySelector('#labGrownConfirm').checked = false;
  state.costs = null;
  renderStoneRows();
  updateReviewStatus();
  syncDetailsToEstimate();
}

function updateStone(event) {
  const field = event.target.closest('[data-stone][data-key]');
  if (!field) return;
  const stone = state.stones[Number(field.dataset.stone)];
  if (!stone) return;
  stone[field.dataset.key] = field.value;
  state.confirmed = false;
  state.costs = null;
  state.labGrownConfirmed = false;
  document.querySelector('#labGrownConfirm').checked = false;
  renderAnalysisStoneRows();
  renderCadGroupSummary();
  updateReviewStatus();
}

function updateReviewStatus() {
  const label = document.querySelector('#reviewStatusLabel');
  const ring = document.querySelector('.status-ring');
  if (state.confirmed) {
    label.textContent = 'Staff verified · demo';
    ring.textContent = '✓';
  } else {
    label.textContent = 'Needs review';
    ring.textContent = '!';
  }
}

function renderAnalysisStoneRows() {
  const body = document.querySelector('#analysisStoneRows');
  body.replaceChildren();
  state.stones.forEach(stone => {
    const row = document.createElement('tr');
    const sizeAndCarat = [stone.size && `${stone.size} mm`, stone.carat && `${stone.carat} ct`].filter(Boolean).join(' · ') || 'Not estimated';
    row.innerHTML = `<td>${escapeValue(stone.group)}</td><td>${escapeValue(stone.shape)}</td><td>${escapeValue(stone.qty || 'Not estimated')}</td><td>${escapeValue(sizeAndCarat)}</td>`;
    body.append(row);
  });
  document.querySelector('#analysisStoneCount').textContent = `${state.stones.length} stone group${state.stones.length === 1 ? '' : 's'}`;
}

function renderCadGroupSummary() {
  const summary = document.querySelector('#cadGroupSummary');
  if (!summary) return;
  summary.textContent = state.stones.length
    ? `AI-suggested groups: ${state.stones.map(stone => `${stone.qty || '—'} ${stone.group || 'stones'} · ${stone.shape || 'shape not set'}`).join(' · ')}`
    : 'No diamond groups specified';
}

function options(items, selected) {
  return items.map(item => `<option${item === selected ? ' selected' : ''}>${item}</option>`).join('');
}

function escapeValue(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export function syncDetailsToEstimate() {
  state.estimate.purity = state.details.purity;
  state.estimate.metalColor = state.details.metalColor;
  state.estimate.goldWeight = state.details.weight;
  const primaryStone = state.stones[0];
  if (primaryStone) {
    state.estimate.diamondShape = primaryStone.shape;
    const carat = state.stones.reduce((total, stone) => total + (Number(stone.carat) || 0), 0);
    const qty = state.stones.reduce((total, stone) => total + (Number(stone.qty) || 0), 0);
    state.estimate.diamondCarat = carat || '';
    state.estimate.diamondQty = qty || '';
  }
  document.querySelectorAll('[data-estimate]').forEach(field => {
    field.value = state.estimate[field.dataset.estimate] ?? '';
  });
}

export function notifyAnalysisReady() {
  if (!state.analyzed) toast('Upload an image and run AI analysis first.', 'error');
}
