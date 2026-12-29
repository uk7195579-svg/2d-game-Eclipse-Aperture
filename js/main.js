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
const noiseBarEl = document.getElementById('noise-bar');
const noiseStatusEl = document.getElementById('noise-status');
const stealthWarningEl = document.getElementById('stealth-warning');
const missionOverlayEl = document.getElementById('mission-overlay');
const overlayBadgeEl = document.getElementById('overlay-badge');
const overlayTitleEl = document.getElementById('overlay-title');
const overlayMessageEl = document.getElementById('overlay-message');
const restartMissionBtn = document.getElementById('restart-mission-btn');
const selectA1Btn = document.getElementById('select-a1');
const selectA2Btn = document.getElementById('select-a2');

const canvasManager = new CanvasManager(canvasEl);
const observatoryRenderer = new ObservatoryRenderer(CONFIG);

const MAX_ANGLE = 0.55; // radians (~31 deg)
const MISSION_DURATION = 30; // seconds

function createDefaultApertures() {
  return [
    { id: 1, xFrac: 0.39, angle: 0, opening: 0.45, focus: 0.55 },
    { id: 2, xFrac: 0.49, angle: 0, opening: 0.55, focus: 0.65 },
  ];
}

const state = {
  aperture: CONFIG.eclipse.defaultAperture,
  apertureAngle: 0,
  focus: 0.5,
  apertures: createDefaultApertures(),
  activeApertureIndex: 0,
  isPlaying: true,
  elapsed: 0,
  lastTimestamp: 0,
  missionPhase: 'playing', // 'playing' | 'victory' | 'failure'
  timeLeft: MISSION_DURATION,
  captureProgress: 0,
  soundLevel: 0,
};

function getActiveAperture() {
  return state.apertures[state.activeApertureIndex];
}

let isDragging = false;
const keysPressed = new Set();

function updateControlsUI() {
  const active = getActiveAperture();
  apertureSlider.value = active.opening.toFixed(2);
  if (focusSlider) focusSlider.value = active.focus.toFixed(2);
  togglePlayBtn.textContent = state.isPlaying ? 'Pause' : 'Play';
  if (selectA1Btn) selectA1Btn.classList.toggle('is-active', state.activeApertureIndex === 0);
  if (selectA2Btn) selectA2Btn.classList.toggle('is-active', state.activeApertureIndex === 1);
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
  if (noiseBarEl) {
    noiseBarEl.style.width = `${Math.round(state.soundLevel * 100)}%`;
  }
  if (noiseStatusEl) {
    noiseStatusEl.classList.remove('is-safe', 'is-caution', 'is-alert');
    if (state.soundLevel > 0.65) {
      noiseStatusEl.textContent = 'ALERT!';
      noiseStatusEl.classList.add('is-alert');
    } else if (state.soundLevel > 0.28) {
      noiseStatusEl.textContent = 'CAUTION';
      noiseStatusEl.classList.add('is-caution');
    } else {
      noiseStatusEl.textContent = 'SAFE';
      noiseStatusEl.classList.add('is-safe');
    }
  }
  if (stealthWarningEl) {
    stealthWarningEl.classList.toggle('hidden', state.soundLevel <= 0.65);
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
  state.apertures = createDefaultApertures();
  state.activeApertureIndex = 0;
  state.aperture = state.apertures[0].opening;
  state.apertureAngle = 0;
  state.focus = state.apertures[0].focus;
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
  const active = getActiveAperture();
  const apertureY = canvasManager.height * 0.37;
  const dy = clientY - apertureY;
  const dx = Math.max(canvasManager.width * 0.14, 1);
  active.angle = clamp(Math.atan2(dy, dx), -MAX_ANGLE, MAX_ANGLE);
  state.apertureAngle = active.angle;
}

function bindEvents() {
  if (selectA1Btn) {
    selectA1Btn.addEventListener('click', () => {
      state.activeApertureIndex = 0;
      updateControlsUI();
    });
  }
  if (selectA2Btn) {
    selectA2Btn.addEventListener('click', () => {
      state.activeApertureIndex = 1;
      updateControlsUI();
    });
  }

  apertureSlider.addEventListener('input', (event) => {
    const val = parseFloat(event.target.value);
    const active = getActiveAperture();
    active.opening = val;
    state.aperture = val;
    state.isPlaying = false;
    updateControlsUI();
  });

  if (focusSlider) {
    focusSlider.addEventListener('input', (event) => {
      const val = parseFloat(event.target.value);
      getActiveAperture().focus = val;
      state.focus = val;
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

  // Keyboard controls: 1/2 select aperture, A/D or Left/Right rotate, W/S or Up/Down focus
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === '1') {
      state.activeApertureIndex = 0;
      updateControlsUI();
    } else if (key === '2') {
      state.activeApertureIndex = 1;
      updateControlsUI();
    }
    keysPressed.add(key);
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

  // Apply continuous keyboard rotation & focus adjustments to the active aperture
  // Holding Shift enables safe silent movement (slower speed, far less noise)
  const active = getActiveAperture();
  const isSilent = keysPressed.has('shift');
  const speedScale = isSilent ? 0.42 : 1;
  const rotateSpeed = 1.1 * speedScale;
  const focusSpeed = 0.7 * speedScale;
  let madeNoise = false;
  if (keysPressed.has('arrowup') || keysPressed.has('w')) {
    active.focus = clamp(active.focus + focusSpeed * delta, 0, 1);
    state.focus = active.focus;
    if (focusSlider) focusSlider.value = active.focus.toFixed(2);
    madeNoise = true;
  }
  if (keysPressed.has('arrowdown') || keysPressed.has('s')) {
    active.focus = clamp(active.focus - focusSpeed * delta, 0, 1);
    state.focus = active.focus;
    if (focusSlider) focusSlider.value = active.focus.toFixed(2);
    madeNoise = true;
  }
  if (keysPressed.has('arrowleft') || keysPressed.has('a')) {
    active.angle = clamp(active.angle - rotateSpeed * delta, -MAX_ANGLE, MAX_ANGLE);
    state.apertureAngle = active.angle;
    madeNoise = true;
  }
  if (keysPressed.has('arrowright') || keysPressed.has('d')) {
    active.angle = clamp(active.angle + rotateSpeed * delta, -MAX_ANGLE, MAX_ANGLE);
    state.apertureAngle = active.angle;
    madeNoise = true;
  }

  // Update sound level for patrolling sentries (spikes on input/drag, lower in Shift silent mode)
  if (madeNoise || isDragging) {
    const noiseRate = isSilent ? 0.35 : 1.45;
    state.soundLevel = clamp(state.soundLevel + delta * noiseRate, 0, 1);
  } else {
    state.soundLevel = clamp(state.soundLevel - delta * 0.55, 0, 1);
  }

  if (state.isPlaying) {
    state.elapsed += delta;
    const wave = (Math.sin(state.elapsed * CONFIG.eclipse.oscillationSpeed) + 1) / 2;
    state.apertures[0].opening = clamp(0.2 + wave * 0.6, 0, 1);
    state.aperture = state.apertures[0].opening;
    apertureSlider.value = active.opening.toFixed(2);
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
