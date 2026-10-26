import { state, toast } from './store.js';
import { applyImageAnalysis, clearAnalysisResults } from './analysis.js';

const maxFileSize = 15 * 1024 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const apiBaseUrl = window.THREESOUL_API_URL || 'http://127.0.0.1:8000';

export function initUpload() {
  const fileInput = document.querySelector('#imageInput');
  const dropzone = document.querySelector('#dropzone');
  document.querySelector('#browseButton').addEventListener('click', () => fileInput.click());
  document.querySelector('#replaceImage').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files?.[0]) loadFile(fileInput.files[0]);
    fileInput.value = '';
  });
  document.querySelector('#removeImage').addEventListener('click', clearImage);
  dropzone.addEventListener('click', event => {
    if (!event.target.closest('button') && !state.imageUrl) fileInput.click();
  });
  dropzone.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && !state.imageUrl) {
      event.preventDefault();
      fileInput.click();
    }
  });
  ['dragenter', 'dragover'].forEach(name => dropzone.addEventListener(name, event => {
    event.preventDefault();
    dropzone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach(name => dropzone.addEventListener(name, event => {
    event.preventDefault();
    dropzone.classList.remove('dragover');
  }));
  dropzone.addEventListener('drop', event => {
    const file = event.dataTransfer?.files?.[0];
    if (file) loadFile(file);
  });
  document.querySelector('#analyseButton').addEventListener('click', runImageAnalysis);
}

function loadFile(file) {
  const error = document.querySelector('#uploadError');
  error.classList.add('hidden');
  if (!allowedTypes.has(file.type)) {
    showError('Choose a JPG, PNG or WEBP image.');
    return;
  }
  if (file.size > maxFileSize) {
    showError('This image is larger than 15 MB. Choose a smaller file.');
    return;
  }
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    if (typeof reader.result !== 'string') {
      showError('The image could not be read. Please try another file.');
      return;
    }
    state.imageUrl = reader.result;
    state.imageFile = file;
    state.fileName = file.name;
    clearAnalysisResults();
    document.dispatchEvent(new CustomEvent('cad-views-cleared'));
    renderImage();
  });
  reader.addEventListener('error', () => showError('The image could not be read. Please try another file.'));
  reader.readAsDataURL(file);
}

function renderImage() {
  const hasImage = Boolean(state.imageUrl);
  document.querySelector('#uploadPlaceholder').classList.toggle('hidden', hasImage);
  document.querySelector('#uploadPreviewWrap').classList.toggle('hidden', !hasImage);
  document.querySelector('#uploadPreview').src = state.imageUrl;
  document.querySelector('#uploadFileName').textContent = state.fileName;
  document.querySelector('#analyseButton').disabled = !hasImage;
  document.querySelector('#uploadContinue').disabled = !state.analyzed;
}

function clearImage(event) {
  event?.stopPropagation();
  state.imageUrl = '';
  state.imageFile = null;
  state.fileName = '';
  clearAnalysisResults();
  document.dispatchEvent(new CustomEvent('cad-views-cleared'));
  renderImage();
}

function showError(message) {
  const error = document.querySelector('#uploadError');
  error.textContent = message;
  error.classList.remove('hidden');
  toast(message, 'error');
}

async function runImageAnalysis() {
  if (!state.imageFile) {
    showError('Upload an image before starting AI analysis.');
    return;
  }
  const button = document.querySelector('#analyseButton');
  const progress = document.querySelector('#analysisProgress');
  const progressMessage = progress.querySelector('span:last-child');
  button.disabled = true;
  document.querySelector('#uploadContinue').disabled = true;
  progressMessage.textContent = 'Sending image to OpenAI for visual analysis…';
  progress.classList.remove('hidden');
  try {
    const response = await fetch(`${apiBaseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': state.imageFile.type },
      body: state.imageFile
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.detail || `Analysis failed (HTTP ${response.status}).`);
    }
    applyImageAnalysis(payload);
    document.querySelector('#analysisImage').src = state.imageUrl;
    document.querySelector('#cadSourceImage').src = state.imageUrl;
    document.querySelector('#cadSourceDetailImage').src = state.imageUrl;
    document.querySelector('#cadReferenceName').textContent = state.fileName;
    document.querySelector('#uploadContinue').disabled = false;
    document.dispatchEvent(new CustomEvent('analysis-ready'));
    toast('AI analysis is ready for staff review. CAD has not been generated.');
  } catch (error) {
    const message = error instanceof TypeError
      ? 'Cannot reach the analysis server. Start the backend and try again.'
      : error.message || 'Image analysis failed. Please try again.';
    showError(message);
  } finally {
    button.disabled = false;
    progress.classList.add('hidden');
  }
}
