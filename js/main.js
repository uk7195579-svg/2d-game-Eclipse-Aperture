import { CONFIG } from './config.js';
import { clamp } from './utils.js';
import { CanvasManager } from './canvas.js';
import { ObservatoryRenderer } from './observatory.js';

const canvasEl = document.getElementById('eclipse-canvas');
const apertureSlider = document.getElementById('aperture-slider');
const focusSlider = document.getElementById('focus-slider');
const togglePlayBtn = document.getElementById('toggle-play');
const resetBtn = document.getElementById('reset-btn');
const missionTimerEl = document.getElementById('mission-timer');
const captureBarEl = document.getElementById('capture-bar');
const alignmentReadoutEl = document.getElementById('alignment-readout');
const captureReadoutEl = document.getElementById('capture-readout');
const missionOverlayEl = document.getElementById('mission-overlay');
const overlayBadgeEl = document.getElementById('overlay-badge');
const overlayTitleEl = document.getElementById('overlay-title');
const overlayMessageEl = document.getElementById('overlay-message');
const restartMissionBtn = document.getElementById('restart-mission-btn');

const canvasManager = new CanvasManager(canvasEl);
const observatoryRenderer = new ObservatoryRenderer(CONFIG);

const MAX_ANGLE = 0.55; // radians (~31 deg)
const MISSION_DURATION = 30; // seconds

const state = {
  aperture: CONFIG.eclipse.defaultAperture,
  apertureAngle: 0,
  focus: 0.5,
  isPlaying: true,
  elapsed: 0,
  lastTimestamp: 0,
  missionPhase: 'playing', // 'playing' | 'victory' | 'failure'
  timeLeft: MISSION_DURATION,
  captureProgress: 0,
};

let isDragging = false;
const keysPressed = new Set();

function updateControlsUI() {
  apertureSlider.value = state.aperture.toFixed(2);
  if (focusSlider) focusSlider.value = state.focus.toFixed(2);
  togglePlayBtn.textContent = state.isPlaying ? 'Pause' : 'Play';
}

function updateMissionUI(alignment = 0) {
  if (missionTimerEl) {
    missionTimerEl.textContent = `${Math.max(0, state.timeLeft).toFixed(1)}s`;
    missionTimerEl.classList.toggle('is-urgent', state.timeLeft <= 8);
  }
  if (captureBarEl) {
    captureBarEl.style.width = `${state.captureProgress.toFixed(0)}%`;
  }
  if (alignmentReadoutEl) {
    alignmentReadoutEl.textContent = `Alignment: ${Math.round(alignment * 100)}%`;
  }
  if (captureReadoutEl) {
    captureReadoutEl.textContent = `Capture: ${Math.round(state.captureProgress)}%`;
  }
}

function showMissionResult(result) {
  state.missionPhase = result;
  if (!missionOverlayEl) return;
  missionOverlayEl.classList.remove('hidden', 'is-victory', 'is-failure');
  if (result === 'victory') {
    missionOverlayEl.classList.add('is-victory');
    overlayBadgeEl.textContent = 'MISSION COMPLETE';
    overlayTitleEl.textContent = 'Silhouette Captured!';
    overlayMessageEl.textContent = `You locked a crisp lunar eclipse silhouette with ${state.timeLeft.toFixed(1)}s remaining.`;
  } else {
    missionOverlayEl.classList.add('is-failure');
    overlayBadgeEl.textContent = 'MISSION FAILED';
    overlayTitleEl.textContent = 'Time Expired';
    overlayMessageEl.textContent = 'Align the beam with the Moon and sharpen the focus before the timer runs out.';
  }
}

function restartMission() {
  state.aperture = CONFIG.eclipse.defaultAperture;
  state.apertureAngle = 0;
  state.focus = 0.5;
  state.elapsed = 0;
  state.isPlaying = true;
  state.missionPhase = 'playing';
  state.timeLeft = MISSION_DURATION;
  state.captureProgress = 0;
  if (missionOverlayEl) {
    missionOverlayEl.classList.add('hidden');
  }
  updateControlsUI();
  updateMissionUI(0);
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
    restartMission();
  });

  if (restartMissionBtn) {
    restartMissionBtn.addEventListener('click', () => {
      restartMission();
    });
  }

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

  // Update Silhouette Capture mission progress & countdown timer
  const alignment = observatoryRenderer.lastAlignment || 0;
  const sharpness = observatoryRenderer.lastSharpness || 0;

  if (state.missionPhase === 'playing') {
    state.timeLeft -= delta;
    if (alignment >= 0.72 && sharpness >= 0.55) {
      state.captureProgress = clamp(state.captureProgress + delta * 45, 0, 100);
    } else {
      state.captureProgress = clamp(state.captureProgress - delta * 12, 0, 100);
    }
    updateMissionUI(alignment);

    if (state.captureProgress >= 100) {
      showMissionResult('victory');
    } else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateMissionUI(alignment);
      showMissionResult('failure');
    }
  }

  requestAnimationFrame(animate);
}

bindEvents();
updateControlsUI();
requestAnimationFrame(animate);
