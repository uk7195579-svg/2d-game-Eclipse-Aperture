import { CONFIG } from './config.js';
import { clamp } from './utils.js';
import { CanvasManager } from './canvas.js';
import { ObservatoryRenderer } from './observatory.js';

const canvasEl = document.getElementById('eclipse-canvas');
const apertureSlider = document.getElementById('aperture-slider');
const focusSlider = document.getElementById('focus-slider');
const togglePlayBtn = document.getElementById('toggle-play');
const resetBtn = document.getElementById('reset-btn');

const canvasManager = new CanvasManager(canvasEl);
const observatoryRenderer = new ObservatoryRenderer(CONFIG);

const MAX_ANGLE = 0.55; // radians (~31 deg)

const state = {
  aperture: CONFIG.eclipse.defaultAperture,
  apertureAngle: 0,
  focus: 0.5,
  isPlaying: true,
  elapsed: 0,
  lastTimestamp: 0,
};

let isDragging = false;
const keysPressed = new Set();

function updateControlsUI() {
  apertureSlider.value = state.aperture.toFixed(2);
  if (focusSlider) focusSlider.value = state.focus.toFixed(2);
  togglePlayBtn.textContent = state.isPlaying ? 'Pause' : 'Play';
}

function updateAngleFromPointer(clientY) {
  const apertureX = canvasManager.width * 0.42;
  const apertureY = canvasManager.height * 0.37;
  const dy = clientY - apertureY;
  const dx = Math.max(canvasManager.width * 0.14, 1);
  state.apertureAngle = clamp(Math.atan2(dy, dx), -MAX_ANGLE, MAX_ANGLE);
}

function bindEvents() {
  apertureSlider.addEventListener('input', (event) => {
    state.aperture = parseFloat(event.target.value);
    state.isPlaying = false;
    updateControlsUI();
  });

  if (focusSlider) {
    focusSlider.addEventListener('input', (event) => {
      state.focus = parseFloat(event.target.value);
    });
  }

  togglePlayBtn.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    updateControlsUI();
  });

  resetBtn.addEventListener('click', () => {
    state.aperture = CONFIG.eclipse.defaultAperture;
    state.apertureAngle = 0;
    state.focus = 0.5;
    state.elapsed = 0;
    state.isPlaying = true;
    updateControlsUI();
  });

  // Mouse drag to rotate aperture direction
  canvasEl.addEventListener('pointerdown', (event) => {
    isDragging = true;
    updateAngleFromPointer(event.clientY);
  });
  window.addEventListener('pointermove', (event) => {
    if (!isDragging) return;
    updateAngleFromPointer(event.clientY);
  });
  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  // Mouse wheel to adjust beam focus
  canvasEl.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      state.focus = clamp(state.focus - event.deltaY * 0.0008, 0, 1);
      updateControlsUI();
    },
    { passive: false }
  );

  // Keyboard controls: A/D or Left/Right rotate, W/S or Up/Down focus
  window.addEventListener('keydown', (event) => {
    keysPressed.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    keysPressed.delete(event.key.toLowerCase());
  });
}

function animate(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }
  const delta = (timestamp - state.lastTimestamp) / 1000;
  state.lastTimestamp = timestamp;

  // Apply continuous keyboard rotation & focus adjustments
  const rotateSpeed = 1.1;
  const focusSpeed = 0.7;
  if (keysPressed.has('arrowup') || keysPressed.has('w')) {
    state.focus = clamp(state.focus + focusSpeed * delta, 0, 1);
    if (focusSlider) focusSlider.value = state.focus.toFixed(2);
  }
  if (keysPressed.has('arrowdown') || keysPressed.has('s')) {
    state.focus = clamp(state.focus - focusSpeed * delta, 0, 1);
    if (focusSlider) focusSlider.value = state.focus.toFixed(2);
  }
  if (keysPressed.has('arrowleft') || keysPressed.has('a')) {
    state.apertureAngle = clamp(state.apertureAngle - rotateSpeed * delta, -MAX_ANGLE, MAX_ANGLE);
  }
  if (keysPressed.has('arrowright') || keysPressed.has('d')) {
    state.apertureAngle = clamp(state.apertureAngle + rotateSpeed * delta, -MAX_ANGLE, MAX_ANGLE);
  }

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
