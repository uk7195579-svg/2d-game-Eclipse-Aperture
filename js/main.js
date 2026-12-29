import { CONFIG } from './config.js';
import { CanvasManager } from './canvas.js';
import { ObservatoryRenderer } from './observatory.js';

const canvasEl = document.getElementById('eclipse-canvas');
const apertureSlider = document.getElementById('aperture-slider');
const togglePlayBtn = document.getElementById('toggle-play');
const resetBtn = document.getElementById('reset-btn');

const canvasManager = new CanvasManager(canvasEl);
const observatoryRenderer = new ObservatoryRenderer(CONFIG);

const state = {
  aperture: CONFIG.eclipse.defaultAperture,
  isPlaying: true,
  elapsed: 0,
  lastTimestamp: 0,
};

function updateControlsUI() {
  apertureSlider.value = state.aperture.toFixed(2);
  togglePlayBtn.textContent = state.isPlaying ? 'Pause' : 'Play';
}

function bindEvents() {
  apertureSlider.addEventListener('input', (event) => {
    state.aperture = parseFloat(event.target.value);
    state.isPlaying = false;
    updateControlsUI();
  });

  togglePlayBtn.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    updateControlsUI();
  });

  resetBtn.addEventListener('click', () => {
    state.aperture = CONFIG.eclipse.defaultAperture;
    state.elapsed = 0;
    state.isPlaying = true;
    updateControlsUI();
  });
}

function animate(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }
  const delta = (timestamp - state.lastTimestamp) / 1000;
  state.lastTimestamp = timestamp;

  if (state.isPlaying) {
    state.elapsed += delta;
    const wave = (Math.sin(state.elapsed * CONFIG.eclipse.oscillationSpeed) + 1) / 2;
    state.aperture = wave * 0.7;
    apertureSlider.value = state.aperture.toFixed(2);
  }

  canvasManager.clear(CONFIG.background.color);
  observatoryRenderer.render(canvasManager.ctx, canvasManager.width, canvasManager.height, state);

  requestAnimationFrame(animate);
}

bindEvents();
updateControlsUI();
requestAnimationFrame(animate);
