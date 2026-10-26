export const state = {
  screen: 1,
  email: '',
  imageUrl: '',
  imageFile: null,
  fileName: '',
  analyzed: false,
  analysisResult: null,
  cadViews: [],
  confirmed: false,
  labGrownConfirmed: false,
  cadApproved: false,
  zoom: 100,
  view: 'overall',
  details: {
    category: 'Ring',
    subcategory: 'Solitaire',
    setting: 'Prong',
    reference: '',
    metal: 'Gold',
    purity: '18K',
    metalColor: 'Yellow',
    weight: '',
    gemstone: '',
    gemColor: '',
    gemQty: '',
    gemNotes: '',
    notes: ''
  },
  stones: [],
  cad: { ringSize: '', bandWidth: '', bandThickness: '', stonePlacement: '', settingSpec: '' },
  estimate: {
    purity: '18K', metalColor: 'Yellow', goldWeight: '', goldRate: '',
    diamondShape: 'Round', diamondColor: '', diamondClarity: '',
    diamondCarat: '', diamondQty: '', diamondRate: '',
    colorStoneCost: '', labour: '', certification: '', otherCharges: '', gstPercent: '3'
  },
  costs: null,
  variations: []
};

export function numberValue(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function money(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(value);
}

export function toast(message, type = 'success') {
  const region = document.querySelector('#toastRegion');
  const item = document.createElement('div');
  item.className = `toast${type === 'error' ? ' error' : ''}`;
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 3600);
}

export function clearDraft() {
  Object.assign(state, {
    screen: 1, imageUrl: '', imageFile: null, fileName: '', analyzed: false,
    analysisResult: null, cadViews: [], confirmed: false,
    labGrownConfirmed: false, cadApproved: false, zoom: 100,
    view: 'overall', costs: null
  });
  Object.assign(state.details, {
    category: 'Ring', subcategory: 'Solitaire', setting: 'Prong', reference: '',
    metal: 'Gold', purity: '18K', metalColor: 'Yellow', weight: '',
    gemstone: '', gemColor: '', gemQty: '', gemNotes: '', notes: ''
  });
  state.stones = [];
  Object.assign(state.cad, { ringSize: '', bandWidth: '', bandThickness: '', stonePlacement: '', settingSpec: '' });
  Object.assign(state.estimate, {
    purity: '18K', metalColor: 'Yellow', goldWeight: '', goldRate: '',
    diamondShape: 'Round', diamondColor: '', diamondClarity: '',
    diamondCarat: '', diamondQty: '', diamondRate: '',
    colorStoneCost: '', labour: '', certification: '', otherCharges: '', gstPercent: '3'
  });
  state.variations = [];
}
