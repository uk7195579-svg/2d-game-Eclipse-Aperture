import { CONFIG } from './config.js';
import { clamp } from './utils.js';
import { CanvasManager } from './canvas.js';
import { ObservatoryRenderer } from './observatory.js';

const canvasEl = document.getElementById('eclipse-canvas');
const apertureSlider = document.getElementById('aperture-slider');
const focusSlider = document.getElementById('focus-slider');
const togglePlayBtn = document.getElementById('toggle-play');
const resetBtn = document.getElementById('reset-btn');
const missionLabelEl = document.getElementById('mission-label');
const missionTimerEl = document.getElementById('mission-timer');
const nextLevelBtn = document.getElementById('next-level-btn');
const captureBarEl = document.getElementById('capture-bar');
const alignmentReadoutEl = document.getElementById('alignment-readout');
const captureReadoutEl = document.getElementById('capture-readout');
const sunlightReadoutEl = document.getElementById('sunlight-readout');
const levelChallengeEl = document.getElementById('level-challenge');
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
const selectA3Btn = document.getElementById('select-a3');
const rotSliders = [
  document.getElementById('rot-a1'),
  document.getElementById('rot-a2'),
  document.getElementById('rot-a3'),
];
const focSliders = [
  document.getElementById('foc-a1'),
  document.getElementById('foc-a2'),
  document.getElementById('foc-a3'),
];

const canvasManager = new CanvasManager(canvasEl);
const observatoryRenderer = new ObservatoryRenderer(CONFIG);

const MAX_ANGLE = 0.55; // radians (~31 deg)
const MISSION_DURATION = 30; // seconds

function createDefaultApertures() {
  return [
    { id: 1, xFrac: 0.36, angle: 0, opening: 0.48, focus: 0.55 },
    { id: 2, xFrac: 0.44, angle: 0, opening: 0.55, focus: 0.62 },
    { id: 3, xFrac: 0.52, angle: 0, opening: 0.60, focus: 0.70 },
  ];
}

const LEVELS = {
  1: {
    label: 'MISSION 01 · SILHOUETTE CAPTURE',
    duration: 30,
    minAlignment: 0.72,
    minSharpness: 0.55,
    captureRate: 45,
    failOnAlert: false,
  },
  2: {
    label: 'MISSION 02 · SILENT OBSERVATORY',
    duration: 40,
    minAlignment: 0.78,
    minSharpness: 0.6,
    captureRate: 38,
    failOnAlert: true,
  },
  3: {
    label: 'MISSION 03 · TRIPLE ECLIPSE',
    duration: 45,
    minAlignment: 0.84,
    minSharpness: 0.66,
    captureRate: 32,
    failOnAlert: true,
  },
  4: {
    label: 'MISSION 04 · GRAND ECLIPSE',
    duration: 50,
    minAlignment: 0.88,
    minSharpness: 0.72,
    captureRate: 28,
    failOnAlert: true,
  },
  5: {
    label: 'MISSION 05 · COSMIC FINALE',
    duration: 55,
    minAlignment: 0.9,
    minSharpness: 0.75,
    captureRate: 25,
    failOnAlert: true,
  },
};

const state = {
  level: 1,
  aperture: CONFIG.eclipse.defaultAperture,
  apertureAngle: 0,
  focus: 0.5,
  apertures: createDefaultApertures(),
  activeApertureIndex: 0,
  isPlaying: true,
  elapsed: 0,
  lastTimestamp: 0,
  missionPhase: 'playing', // 'playing' | 'victory' | 'failure'
  timeLeft: LEVELS[1].duration,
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
  if (selectA3Btn) selectA3Btn.classList.toggle('is-active', state.activeApertureIndex === 2);
  state.apertures.forEach((ap, idx) => {
    if (rotSliders[idx]) rotSliders[idx].value = ap.angle.toFixed(2);
    if (focSliders[idx]) focSliders[idx].value = ap.focus.toFixed(2);
  });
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
  if (sunlightReadoutEl) {
    const pct = Math.round((state.sunFade ?? 1) * 100);
    sunlightReadoutEl.textContent = `Sunlight: ${pct}%`;
    sunlightReadoutEl.style.color = pct <= 30 ? '#ff6b6b' : pct <= 55 ? '#ffb347' : '';
  }
  if (levelChallengeEl) {
    const stage =
      state.captureProgress < 34
        ? 'Chain 1/3: Lock T1'
        : state.captureProgress < 67
        ? 'Chain 2/3: Lock T2'
        : 'Chain 3/3: Lock T3';
    levelChallengeEl.textContent = stage;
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

function showMissionResult(result, reason = 'time') {
  state.missionPhase = result;
  if (!missionOverlayEl) return;
  missionOverlayEl.classList.remove('hidden', 'is-victory', 'is-failure');
  if (nextLevelBtn) {
    nextLevelBtn.classList.toggle('hidden', !(result === 'victory' && state.level < 5));
    nextLevelBtn.textContent =
      state.level === 4
        ? 'Start Level 5'
        : state.level === 3
        ? 'Start Level 4'
        : state.level === 2
        ? 'Start Level 3'
        : 'Next Level';
  }
  if (result === 'victory') {
    missionOverlayEl.classList.add('is-victory');
    overlayBadgeEl.textContent = state.level === 5 ? 'ALL 5 LEVELS COMPLETE · CREDITS' : `LEVEL ${state.level} COMPLETE`;
    overlayTitleEl.textContent =
      state.level === 5
        ? 'Eclipse Aperture Master!'
        : state.level === 4
        ? 'Grand Eclipse Conquered!'
        : state.level === 3
        ? 'Triple Eclipse Solved!'
        : state.level === 2
        ? 'Observatory Mastered!'
        : 'Silhouette Captured!';
    overlayMessageEl.textContent =
      state.level === 5
        ? `Final Time Left: ${state.timeLeft.toFixed(1)}s. Created with HTML5 Canvas, JavaScript ES Modules & CSS3. Thank you for playing Eclipse Aperture!`
        : `You locked a crisp lunar eclipse silhouette with ${state.timeLeft.toFixed(1)}s remaining.`;
  } else {
    missionOverlayEl.classList.add('is-failure');
    overlayBadgeEl.textContent = 'MISSION FAILED';
    if (reason === 'alert') {
      overlayTitleEl.textContent = 'Sentries Alerted!';
      overlayMessageEl.textContent = 'Noise reached critical level. Hold Shift while adjusting apertures to stay silent.';
    } else {
      overlayTitleEl.textContent = 'Time Expired';
      overlayMessageEl.textContent = 'Align the beam with the Moon and sharpen the focus before the timer runs out.';
    }
  }
}

function restartMission(targetLevel = state.level) {
  const cfg = LEVELS[targetLevel] || LEVELS[1];
  state.level = targetLevel;
  state.apertures = createDefaultApertures();
  state.activeApertureIndex = 0;
  state.aperture = state.apertures[0].opening;
  state.apertureAngle = 0;
  state.focus = state.apertures[0].focus;
  state.elapsed = 0;
  state.isPlaying = true;
  state.missionPhase = 'playing';
  state.timeLeft = cfg.duration;
  state.captureProgress = 0;
  state.soundLevel = 0;
  if (missionLabelEl) {
    missionLabelEl.textContent = cfg.label;
  }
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
  if (selectA3Btn) {
    selectA3Btn.addEventListener('click', () => {
      state.activeApertureIndex = 2;
      updateControlsUI();
    });
  }

  // Separate rotation & focus sliders for each aperture (A1, A2, A3)
  state.apertures.forEach((_, idx) => {
    if (rotSliders[idx]) {
      rotSliders[idx].addEventListener('input', (event) => {
        state.activeApertureIndex = idx;
        state.apertures[idx].angle = parseFloat(event.target.value);
        state.apertureAngle = state.apertures[idx].angle;
        updateControlsUI();
      });
    }
    if (focSliders[idx]) {
      focSliders[idx].addEventListener('input', (event) => {
        state.activeApertureIndex = idx;
        state.apertures[idx].focus = parseFloat(event.target.value);
        state.focus = state.apertures[idx].focus;
        updateControlsUI();
      });
    }
  });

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
      restartMission(state.level);
    });
  }

  if (nextLevelBtn) {
    nextLevelBtn.addEventListener('click', () => {
      restartMission(Math.min(state.level + 1, 5));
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
    } else if (key === '3') {
      state.activeApertureIndex = 2;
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

  const activeCfg = LEVELS[state.level] || LEVELS[1];
  state.sunFade = clamp(state.timeLeft / activeCfg.duration, 0, 1);

  canvasManager.clear(CONFIG.background.color);
  observatoryRenderer.render(canvasManager.ctx, canvasManager.width, canvasManager.height, state);

  // Update Silhouette Capture mission progress & countdown timer
  const alignment = observatoryRenderer.lastAlignment || 0;
  const sharpness = observatoryRenderer.lastSharpness || 0;

  if (state.missionPhase === 'playing') {
    const cfg = LEVELS[state.level] || LEVELS[1];
    state.timeLeft -= delta;
    if (alignment >= cfg.minAlignment && sharpness >= cfg.minSharpness) {
      state.captureProgress = clamp(state.captureProgress + delta * cfg.captureRate, 0, 100);
    } else {
      state.captureProgress = clamp(state.captureProgress - delta * 12, 0, 100);
    }
    updateMissionUI(alignment);

    if (cfg.failOnAlert && state.soundLevel >= 0.98) {
      showMissionResult('failure', 'alert');
    } else if (state.captureProgress >= 100) {
      showMissionResult('victory');
    } else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateMissionUI(alignment);
      showMissionResult('failure', 'time');
    }
  }

  requestAnimationFrame(animate);
}

bindEvents();
updateControlsUI();
requestAnimationFrame(animate);
