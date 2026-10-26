import { state, toast } from './store.js';

const apiBaseUrl = window.THREESOUL_API_URL || 'http://127.0.0.1:8000';
let generationId = 0;
let activeController = null;

export function initCad() {
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    state.view = button.dataset.view;
    renderCurrentView();
  }));
  document.querySelector('#zoomIn').addEventListener('click', () => setZoom(Math.min(140, state.zoom + 10)));
  document.querySelector('#zoomOut').addEventListener('click', () => setZoom(Math.max(70, state.zoom - 10)));
  document.querySelector('#generateCad').addEventListener('click', generateCadViews);
  document.querySelector('#regenerateCad').addEventListener('click', generateCadViews);
  document.addEventListener('generate-cad-views', generateCadViews);
  document.addEventListener('cad-views-cleared', clearCadViews);
  renderCurrentView();
  renderCadViewsActions();
}

function setZoom(value) {
  state.zoom = value;
  document.querySelector('#zoomLabel').textContent = `${value}%`;
  document.querySelector('#cadViewImage').style.scale = String(value / 100);
}

function renderCurrentView() {
  const view = state.cadViews.find(item => item.name === state.view);
  const image = document.querySelector('#cadViewImage');
  document.querySelectorAll('[data-view]').forEach(button => {
    const available = state.cadViews.some(item => item.name === button.dataset.view);
    button.disabled = !available;
    button.classList.toggle('active', button.dataset.view === state.view);
  });
  document.querySelector('#cadStage').dataset.view = state.view;
  document.querySelector('#cadViewLabel').textContent = view
    ? `${view.label} · AI concept`
    : 'Overall / three-quarter · AI concept';
  if (view) {
    image.src = `data:${view.mime_type};base64,${view.image_base64}`;
    image.alt = `${view.label} AI-generated jewellery design concept`;
    image.classList.remove('hidden');
    image.style.scale = String(state.zoom / 100);
    document.querySelector('#cadEmptyState').classList.add('hidden');
    document.querySelector('#cadGeneratedBadge').classList.remove('hidden');
  } else {
    image.removeAttribute('src');
    image.classList.add('hidden');
    document.querySelector('#cadEmptyState').classList.remove('hidden');
    document.querySelector('#cadGeneratedBadge').classList.add('hidden');
  }
}

async function generateCadViews() {
  if (activeController || !state.imageFile) return;

  const requestId = ++generationId;
  const controller = new AbortController();
  activeController = controller;
  const progress = document.querySelector('#cadProgress');
  progress.classList.remove('hidden');
  document.querySelector('#cadProgressMessage').textContent =
    'Generating five AI design views. This may take a minute…';
  document.querySelectorAll('[data-view]').forEach(button => { button.disabled = true; });
  renderCadViewsActions(true);

  try {
    const response = await fetch(`${apiBaseUrl}/api/cad-views`, {
      method: 'POST',
      headers: { 'Content-Type': state.imageFile.type },
      body: state.imageFile,
      signal: controller.signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.detail || `AI view generation failed (HTTP ${response.status}).`);
    }
    if (!Array.isArray(payload.views) || payload.views.length !== 5 ||
        payload.views.some(view => !view.name || !view.label || !view.mime_type || !view.image_base64)) {
      throw new Error('The image service returned an incomplete set of design views. Please try again.');
    }
    if (requestId !== generationId) return;

    state.cadViews = payload.views;
    state.view = 'overall';
    renderCurrentView();
    document.querySelector('#cadGroupSummary').textContent =
      `Generated AI views · ${state.stones.length} suggested stone groups`;
    toast('Five AI-generated concept views are ready. They are approximate images, not CAD geometry.');
  } catch (error) {
    if (error.name !== 'AbortError' && requestId === generationId) {
      toast(error instanceof TypeError
        ? 'Cannot reach the analysis server. Start the backend and try again.'
        : error.message || 'AI view generation failed. Please try again.', 'error');
    }
  } finally {
    if (requestId === generationId) {
      activeController = null;
      progress.classList.add('hidden');
      renderCadViewsActions();
      renderCurrentView();
    }
  }
}

function clearCadViews() {
  generationId += 1;
  activeController?.abort();
  activeController = null;
  state.cadViews = [];
  state.view = 'overall';
  state.zoom = 100;
  document.querySelector('#zoomLabel').textContent = '100%';
  document.querySelector('#cadViewImage').style.scale = '1';
  document.querySelector('#cadGroupSummary').textContent = 'No analysis results yet';
  document.querySelector('#cadProgress').classList.add('hidden');
  renderCadViewsActions();
  renderCurrentView();
}

function renderCadViewsActions(isGenerating = false) {
  const hasViews = state.cadViews.length === 5;
  const generate = document.querySelector('#generateCad');
  const regenerate = document.querySelector('#regenerateCad');
  generate.classList.toggle('hidden', hasViews);
  regenerate.classList.toggle('hidden', !hasViews);
  generate.disabled = isGenerating || !state.imageFile;
  regenerate.disabled = isGenerating || !state.imageFile;
}
