import { state, toast, clearDraft } from './store.js';
import { initUpload } from './upload.js';
import { initAnalysis, renderStoneRows, syncDetailsToEstimate } from './analysis.js';
import { initCad } from './cad.js';
import { initEstimate, renderCosts, renderEstimateStoneRows } from './estimate.js';
import { initReport, renderReport } from './report.js';

const screenTitles = {
  1: ['Start with a photograph', 'Upload one jewellery image to begin your estimate.'],
  2: ['AI-generated design views', 'Compare AI-generated views based on the uploaded photo. They are visual concepts, not measured CAD.'],
  3: ['Review the visual analysis', 'Inspect AI-suggested jewellery details and separate stone groups.'],
  4: ['Refine the specifications', 'Review and edit every design detail before moving ahead.'],
  5: ['Build a manual estimate', 'Enter your own rates to calculate a lab-grown diamond demo estimate.'],
  6: ['Your estimate preview', 'Review the report and print or save it as a PDF from your browser.']
};

function init() {
  initUpload();
  initAnalysis();
  initCad();
  initEstimate();
  initReport();
  bindLogin();
  bindNavigation();
  bindModals();
  bindNavMenu();
  document.addEventListener('analysis-ready', () => {
    navigate(2);
    document.dispatchEvent(new CustomEvent('generate-cad-views'));
  });
  document.addEventListener('navigate-step', event => navigate(event.detail));
  document.querySelector('#helpButton').addEventListener('click', () => toast('This is a frontend prototype. No help service is connected.'));
  document.querySelector('#startNewEstimate').addEventListener('click', openNewEstimateModal);
  document.querySelector('#signOut').addEventListener('click', signOut);
  document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => handleSidebarNavigation(button.dataset.nav)));
  navigate(1);
}

function bindLogin() {
  const form = document.querySelector('#loginForm');
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    state.email = document.querySelector('#loginEmail').value.trim();
    document.querySelector('#profileEmail').textContent = state.email || 'Studio user';
    document.querySelector('#loginScreen').classList.add('hidden');
    document.querySelector('#appShell').classList.remove('hidden');
    navigate(1);
    toast('Demo sign-in successful. No password was stored.');
  });
  document.querySelector('#togglePassword').addEventListener('click', event => {
    const input = document.querySelector('#loginPassword');
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    event.currentTarget.textContent = reveal ? 'Hide' : 'Show';
    event.currentTarget.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
  });
  document.querySelector('#forgotPassword').addEventListener('click', () => toast('Password reset is not connected in this demo.'));
}

function bindNavigation() {
  document.querySelectorAll('[data-step-link]').forEach(button => button.addEventListener('click', () => {
    const target = Number(button.dataset.stepLink);
    if (target > 1 && !state.imageUrl) {
      toast('Upload an image to start an estimate.', 'error');
      navigate(1);
      return;
    }
    if (target > 1 && !state.analyzed) {
      toast('Upload an image and run AI analysis before continuing.', 'error');
      navigate(1);
      return;
    }
    if (target >= 5 && !canProceedToEstimate()) {
      navigate(4);
      return;
    }
    if (target === 5) syncDetailsToEstimate();
    if (target === 6) renderReport();
    navigate(target);
  }));
  document.querySelectorAll('[data-continue]').forEach(button => button.addEventListener('click', () => {
    const current = Number(button.dataset.continue);
    if (current === 1 && !state.imageUrl) {
      toast('Upload a jewellery image before continuing.', 'error');
      return;
    }
    if (current === 1 && !state.analyzed) {
      toast('Run AI analysis before continuing.', 'error');
      return;
    }
    if (current === 2 && !state.analyzed) return;
    if (current === 4 && !canProceedToEstimate()) return;
    if (current === 4) syncDetailsToEstimate();
    if (current === 5) renderReport();
    navigate(current + 1);
  }));
  document.querySelectorAll('[data-back]').forEach(button => button.addEventListener('click', () => navigate(Number(button.dataset.back) - 1)));
  document.querySelectorAll('[data-goto]').forEach(button => button.addEventListener('click', () => navigate(Number(button.dataset.goto))));
}

function canProceedToEstimate() {
  if (!state.confirmed || !state.labGrownConfirmed) {
    toast('Staff must confirm the specifications and that only lab-grown diamonds are included before estimating.', 'error');
    return false;
  }
  return true;
}

function navigate(screen) {
  state.screen = Math.max(1, Math.min(6, screen));
  document.querySelectorAll('[data-screen]').forEach(section => section.classList.toggle('hidden', Number(section.dataset.screen) !== state.screen));
  document.querySelectorAll('[data-step-link]').forEach(button => {
    const step = Number(button.dataset.stepLink);
    button.classList.toggle('active', step === state.screen);
    button.classList.toggle('done', step < state.screen);
    button.setAttribute('aria-current', step === state.screen ? 'step' : 'false');
  });
  const [title, subtitle] = screenTitles[state.screen];
  document.querySelector('#screenHeading').textContent = title;
  document.querySelector('#screenSubheading').textContent = subtitle;
  document.querySelector('#pageTitle').textContent = state.screen === 1 ? 'New estimate' : `${String(state.screen).padStart(2, '0')} · ${['', 'Upload', 'CAD preview', 'Analysis', 'Review', 'Estimate', 'Report'][state.screen]}`;
  if (state.screen === 5) {
    syncDetailsToEstimate();
    renderEstimateStoneRows();
    renderCosts();
  }
  if (state.screen === 6) renderReport();
  document.querySelector('#sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindNavMenu() {
  document.querySelector('#menuToggle').addEventListener('click', () => document.querySelector('#sidebar').classList.toggle('open'));
  document.addEventListener('click', event => {
    const sidebar = document.querySelector('#sidebar');
    if (window.innerWidth <= 850 && sidebar.classList.contains('open') && !sidebar.contains(event.target) && !event.target.closest('#menuToggle')) {
      sidebar.classList.remove('open');
    }
  });
}

function handleSidebarNavigation(item) {
  document.querySelectorAll('[data-nav]').forEach(button => button.classList.toggle('active', button.dataset.nav === item));
  if (item === 'new' || item === 'dashboard') {
    navigate(1);
    return;
  }
  if (item === 'variations') {
    if (!state.analyzed) {
      toast('Upload an image and run AI analysis before opening the estimate.', 'error');
      navigate(1);
      return;
    }
    if (!canProceedToEstimate()) {
      navigate(4);
      return;
    }
    navigate(5);
    document.querySelector('#variationsPanel').open = true;
    return;
  }
  if (item === 'reports') {
    if (!state.analyzed) {
      toast('Upload an image and run AI analysis before opening the report.', 'error');
      navigate(1);
      return;
    }
    if (!canProceedToEstimate()) {
      navigate(4);
      return;
    }
    navigate(6);
    return;
  }
  const messages = {
    library: 'The design library is a demo placeholder; no saved designs are connected.',
    settings: 'Settings are a demo placeholder.'
  };
  toast(messages[item] || 'This section is not connected in the prototype.');
}

function bindModals() {
  const modal = document.querySelector('#confirmModal');
  const close = () => modal.classList.add('hidden');
  document.querySelector('#closeModal').addEventListener('click', close);
  document.querySelector('#cancelModal').addEventListener('click', close);
  modal.addEventListener('click', event => { if (event.target === modal) close(); });
  document.querySelector('#confirmModalAction').addEventListener('click', () => {
    clearDraft();
    document.querySelectorAll('[data-field]').forEach(field => { field.value = state.details[field.dataset.field] ?? ''; });
    document.querySelectorAll('[data-estimate]').forEach(field => { field.value = state.estimate[field.dataset.estimate] ?? ''; });
    document.querySelectorAll('[data-cad]').forEach(field => { field.value = state.cad[field.dataset.cad] ?? ''; });
    document.querySelector('#customerName').value = '';
    document.querySelector('#uploadPlaceholder').classList.remove('hidden');
    document.querySelector('#uploadPreviewWrap').classList.add('hidden');
    document.querySelector('#uploadPreview').removeAttribute('src');
    document.querySelector('#uploadFileName').textContent = '';
    document.querySelector('#analyseButton').disabled = true;
    document.querySelector('#uploadContinue').disabled = true;
    document.querySelector('#uploadError').classList.add('hidden');
    document.querySelector('#estimateNumber').textContent = '3S — DRAFT';
    document.querySelector('#reportEstimateNo').textContent = '3S — DRAFT';
    document.querySelector('#reviewStatusLabel').textContent = 'Needs review';
    document.querySelector('.status-ring').textContent = '!';
    document.querySelector('#labGrownConfirm').checked = false;
    state.cadViews = [];
    state.view = 'overall';
    document.querySelector('#cadStage').dataset.view = 'overall';
    document.querySelector('#cadViewLabel').textContent = 'Overall / three-quarter · AI concept';
    document.querySelector('#cadViewImage').removeAttribute('src');
    document.querySelector('#cadViewImage').classList.add('hidden');
    document.querySelector('#cadEmptyState').classList.remove('hidden');
    document.querySelector('#cadGeneratedBadge').classList.add('hidden');
    document.querySelector('#generateCad').classList.remove('hidden');
    document.querySelector('#regenerateCad').classList.add('hidden');
    document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === 'overall'));
    document.dispatchEvent(new CustomEvent('cad-views-cleared'));
    document.querySelector('#zoomLabel').textContent = '100%';
    document.querySelector('#conceptJewel').style.scale = '1';
    document.querySelector('#variationsPanel').open = false;
    document.querySelector('#variationFilter').value = '';
    document.querySelector('#variationSort').value = 'purity';
    document.querySelector('#cadSourceImage').removeAttribute('src');
    document.querySelector('#cadSourceDetailImage').removeAttribute('src');
    document.querySelector('#cadReferenceName').textContent = 'Jewellery photograph';
    document.querySelector('#analysisImage').removeAttribute('src');
    document.querySelector('#analysisStoneRows').replaceChildren();
    renderStoneRows();
    renderEstimateStoneRows();
    document.querySelector('#costRows').replaceChildren();
    document.querySelector('#finalAmount').textContent = '—';
    document.querySelector('#calcStatus').textContent = 'No calculation until you enter values.';
    document.querySelector('#breakdownNote').textContent = 'Enter the relevant specifications and manual rates to see a demo calculation.';
    document.querySelector('#variationRows').replaceChildren();
    document.querySelector('#variationEmpty').classList.remove('hidden');
    document.querySelector('#variationEmpty').textContent = 'No combinations saved. Add a combination; no prices are generated automatically.';
    document.querySelector('#reportJewelleryImage').classList.add('hidden');
    document.querySelector('#reportNotes').textContent = 'No additional notes provided.';
    document.querySelector('#reportDate').textContent = '';
    document.querySelector('#analysisCategory').textContent = 'Not analysed';
    document.querySelector('#analysisMetalColor').textContent = 'Not identified';
    document.querySelector('#analysisSettingType').textContent = 'Not identified';
    document.querySelector('#analysisConfidence').textContent = 'AI analysis has not run.';
    close();
    document.querySelectorAll('[data-nav]').forEach(button => button.classList.toggle('active', button.dataset.nav === 'new'));
    navigate(1);
    toast('New draft started. Previous image and values were cleared.');
  });
}

function openNewEstimateModal() {
  document.querySelector('#confirmModal').classList.remove('hidden');
}

function signOut() {
  document.querySelector('#loginPassword').value = '';
  document.querySelector('#loginScreen').classList.remove('hidden');
  document.querySelector('#appShell').classList.add('hidden');
}

init();
