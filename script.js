const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');
const screen = document.querySelector('#screen');
const playButton = document.querySelector('#play-button');
const screenPanels = Array.from(document.querySelectorAll('.menu-panel'));
const levelSelectionButton = document.querySelector('#level-selection-button');
const instructionsButton = document.querySelector('#instructions-button');
const soundSettingsButton = document.querySelector('#sound-settings-button');
const soundSettingsToggleButton = document.querySelector('#sound-settings-toggle');
const resumeButton = document.querySelector('#resume-button');
const restartButton = document.querySelector('#restart-button');
const pauseButton = document.querySelector('#pause-button');
const scoreLabel = document.querySelector('#score');
const bestLabel = document.querySelector('#best-score');
const screenEyebrow = document.querySelector('#screen-eyebrow');
const screenTitle = document.querySelector('#screen-title');
const screenCopy = document.querySelector('#screen-copy');
const campaignProgressLabel = document.querySelector('#campaign-progress');
const levelSelectButtons = Array.from(document.querySelectorAll('.level-select-button'));
const activeColorLabel = document.querySelector('#active-color-label');
const activeColorSwatch = document.querySelector('#active-color-swatch');
const targetColorLabel = document.querySelector('#target-color-label');
const targetColorSwatch = document.querySelector('#target-color-swatch');
const gravityButton = document.querySelector('#gravity-button');
const gravityHint = document.querySelector('#gravity-hint');
const collectedObjectsLabel = document.querySelector('#collected-objects');
const currentLevelLabel = document.querySelector('#current-level');
const soundToggleButton = document.querySelector('#sound-toggle');

const colorPalette = {
  red: { label: 'RED', fill: '#ff5d73', glow: '#ff4968', outline: '#ffe0e5' },
  blue: { label: 'BLUE', fill: '#55a8ff', glow: '#459bff', outline: '#e0f0ff' },
  green: { label: 'GREEN', fill: '#43dda0', glow: '#3be69f', outline: '#dcffef' },
  yellow: { label: 'YELLOW', fill: '#ffd45c', glow: '#ffc83d', outline: '#fff5ce' }
};
const colorNames = Object.keys(colorPalette);
const gravityDirections = ['up', 'right', 'down', 'left'];
const gravityVectors = {
  down: { x: 0, y: 1, arrow: '↓' },
  left: { x: -1, y: 0, arrow: '←' },
  up: { x: 0, y: -1, arrow: '↑' },
  right: { x: 1, y: 0, arrow: '→' }
};
const gravityKeyDirections = { '1': 'up', '2': 'down', '3': 'left', '4': 'right' };
const gravityStrength = 720;
const colorCrystalPoints = 25;
const starPoints = 50;
const musicSequence = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23];
const levelTargetSequences = {
  1: ['blue', 'green', 'yellow'],
  2: ['blue', 'yellow', 'red', 'green', 'blue', 'red'],
  3: ['green', 'yellow', 'blue', 'red', 'green', 'blue', 'yellow', 'red']
};
const campaignProgressStorageKey = 'starfall-campaign-progress';
let levelTargetSequence = levelTargetSequences[1];
let campaignProgress = readCampaignProgress();

const keys = new Set();
const meteors = [];
let stars = [];
let walls = [];
let platforms = [];
let movingPlatforms = [];
let barriers = [];
let movingBarriers = [];
let spikeHazards = [];
let rotatingObstacles = [];
let coloredObjects = [];
let colorPickups = [];
let starPickups = [];
let collectionEffects = [];
let solidObstacles = [];
let finishPoint = null;
let width = 0;
let height = 0;
let pixelRatio = 1;
let backgroundGradient = null;
let backgroundGlow = null;
let player;
let state = 'ready';
let score = 0;
let scoreBonus = 0;
let collectedObjectCount = 0;
let level = 1;
let levelMatchIndex = 0;
let bestScore = readBestScore();
let elapsed = 0;
let lastFrame = 0;
let animationFrameId = null;
let renderPending = true;
let pointerHeld = false;
let pointerX = null;
let pointerY = null;
const touchDirections = new Set();
let audioEnabled = true;
let audioContext = null;
let masterGain = null;
let musicGain = null;
let soundEffectsGain = null;
let musicTimer = null;
let musicStep = 0;
let movementSoundTimer = 0;
let targetColor = pickColor();
let activeColor = pickDifferentColor(targetColor);
let gravityDirection = 'down';
let gravityX = 0;
let gravityY = gravityStrength;
let gravityEffect = null;

bestLabel.textContent = bestScore;
updateCampaignDisplay();
updateColorDisplay();
updateAudioButton();

function updateAudioButton() {
  soundToggleButton.textContent = audioEnabled ? 'SOUND ON' : 'SOUND OFF';
  soundToggleButton.setAttribute('aria-label', audioEnabled ? 'Mute sound' : 'Unmute sound');
  soundToggleButton.setAttribute('aria-pressed', String(audioEnabled));
  soundSettingsToggleButton.textContent = audioEnabled ? 'SOUND ON' : 'SOUND OFF';
  soundSettingsToggleButton.setAttribute('aria-pressed', String(audioEnabled));
  soundSettingsToggleButton.disabled = soundToggleButton.disabled;
}

function showScreenPanel(panelId) {
  for (const panel of screenPanels) panel.hidden = panel.id !== panelId;
}

function initializeAudio() {
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      soundToggleButton.disabled = true;
      soundToggleButton.textContent = 'AUDIO N/A';
      soundToggleButton.setAttribute('aria-label', 'Audio is not supported in this browser');
      console.warn('Web Audio API is not supported in this browser.');
      return false;
    }

    try {
      audioContext = new AudioContextConstructor();
      masterGain = audioContext.createGain();
      musicGain = audioContext.createGain();
      soundEffectsGain = audioContext.createGain();
      musicGain.connect(masterGain);
      soundEffectsGain.connect(masterGain);
      masterGain.connect(audioContext.destination);
      masterGain.gain.value = 0.7;
      musicGain.gain.value = 0;
      soundEffectsGain.gain.value = 0;
    } catch (error) {
      audioContext = null;
      soundToggleButton.disabled = true;
      soundToggleButton.textContent = 'AUDIO N/A';
      soundToggleButton.setAttribute('aria-label', 'Audio is unavailable');
      console.warn('Could not initialize game audio.', error);
      return false;
    }
  }

  if (audioContext.state === 'suspended') {
    audioContext.resume().catch((error) => {
      soundToggleButton.disabled = true;
      soundToggleButton.textContent = 'AUDIO BLOCKED';
      soundToggleButton.setAttribute('aria-label', 'Audio playback is blocked');
      console.warn('Could not resume game audio.', error);
    });
  }
  return true;
}

function setGain(gainNode, value) {
  const now = audioContext.currentTime;
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setTargetAtTime(value, now, 0.04);
}

function updateAudioLevels() {
  if (!audioContext) return;
  setGain(musicGain, audioEnabled ? 0.16 : 0);
  setGain(soundEffectsGain, audioEnabled ? 0.55 : 0);
}

function playTone(frequency, startAt, duration, waveform, volume, bus, endFrequency) {
  if (!audioEnabled || !audioContext || !bus) return;

  const oscillator = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  const targetFrequency = endFrequency || frequency;
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  if (targetFrequency !== frequency) {
    oscillator.frequency.exponentialRampToValueAtTime(targetFrequency, startAt + duration);
  }
  envelope.gain.setValueAtTime(0.0001, startAt);
  envelope.gain.exponentialRampToValueAtTime(volume, startAt + Math.min(0.025, duration * 0.3));
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(envelope);
  envelope.connect(bus);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

function playMovementSound(inputX, inputY) {
  if (!audioContext || !audioEnabled) return;
  const pitch = 240 + Math.abs(inputX) * 55 + Math.abs(inputY) * 35 + Math.random() * 18;
  playTone(pitch, audioContext.currentTime, 0.07, 'triangle', 0.035, soundEffectsGain);
}

function playColorMatchSound() {
  if (!audioContext || !audioEnabled) return;
  const startAt = audioContext.currentTime;
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    playTone(frequency, startAt + index * 0.055, 0.22, 'sine', 0.055, soundEffectsGain);
  });
}

function playGravityChangeSound(direction) {
  if (!audioContext || !audioEnabled) return;
  const frequencies = { up: 660, right: 587, down: 392, left: 494 };
  const startFrequency = frequencies[direction];
  const endFrequency = frequencies[direction] * 1.5;
  playTone(startFrequency, audioContext.currentTime, 0.18, 'triangle', 0.07, soundEffectsGain, endFrequency);
}

function playCollectSound(isStar) {
  if (!audioContext || !audioEnabled) return;
  const startAt = audioContext.currentTime;
  const notes = isStar ? [783.99, 1046.5] : [587.33, 783.99];
  notes.forEach((frequency, index) => {
    playTone(frequency, startAt + index * 0.045, 0.16, 'sine', 0.06, soundEffectsGain);
  });
}

function playLevelCompleteSound() {
  if (!audioContext || !audioEnabled) return;
  const startAt = audioContext.currentTime;
  [392, 493.88, 587.33, 783.99].forEach((frequency, index) => {
    playTone(frequency, startAt + index * 0.09, 0.3, 'triangle', 0.07, soundEffectsGain);
  });
}

function scheduleMusicStep() {
  if (!audioContext || !audioEnabled || state !== 'playing') return;
  const frequency = musicSequence[musicStep % musicSequence.length];
  const startAt = audioContext.currentTime + 0.025;
  playTone(frequency, startAt, 0.2, 'sine', 0.045, musicGain);
  if (musicStep % 4 === 0) {
    playTone(frequency / 2, startAt, 0.38, 'triangle', 0.05, musicGain);
  }
  musicStep++;
}

function startBackgroundMusic() {
  if (!audioEnabled || !audioContext || musicTimer !== null) return;
  updateAudioLevels();
  musicStep = 0;
  scheduleMusicStep();
  musicTimer = setInterval(scheduleMusicStep, 250);
}

function stopBackgroundMusic() {
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (audioContext && musicGain) setGain(musicGain, 0);
}

function toggleSound() {
  audioEnabled = !audioEnabled;
  updateAudioButton();
  if (!audioEnabled) {
    stopBackgroundMusic();
    updateAudioLevels();
    return;
  }
  if (!initializeAudio()) return;
  updateAudioLevels();
  if (state === 'playing') startBackgroundMusic();
}

function pickColor() {
  return colorNames[Math.floor(Math.random() * colorNames.length)];
}

function pickDifferentColor(color) {
  const choices = colorNames.filter((name) => name !== color);
  return choices[Math.floor(Math.random() * choices.length)];
}

function updateColorDisplay() {
  const active = colorPalette[activeColor];
  const target = colorPalette[targetColor];
  activeColorLabel.textContent = active.label;
  activeColorSwatch.style.backgroundColor = active.fill;
  targetColorLabel.textContent = target.label;
  targetColorSwatch.style.backgroundColor = target.fill;
  updateGravityButton();
}

function isColorMatched() {
  return (player ? player.color : activeColor) === targetColor;
}

function setActiveColor(color) {
  if (!colorPalette[color]) return;
  const wasMatched = isColorMatched();
  activeColor = color;
  if (player) player.color = color;
  updateColorDisplay();
  if (!wasMatched && isColorMatched()) {
    playColorMatchSound();
    cycleGravityDirection();
  }
}

function advanceLevelMatch() {
  levelMatchIndex++;
  if (levelMatchIndex < levelTargetSequence.length) {
    targetColor = levelTargetSequence[levelMatchIndex];
  }
  updateColorDisplay();
  updateFinishGate();
}

function setGravityDirection(direction) {
  const vector = gravityVectors[direction];
  if (!vector || !isColorMatched()) return;
  const changed = gravityDirection !== direction;
  gravityDirection = direction;
  gravityX = vector.x * gravityStrength;
  gravityY = vector.y * gravityStrength;
  if (changed) {
    gravityEffect = { direction, startedAt: lastFrame, duration: 700 };
    playGravityChangeSound(direction);
  }
  updateGravityButton();
}

function updateGravityButton() {
  const vector = gravityVectors[gravityDirection];
  gravityButton.textContent = 'GRAVITY ' + vector.arrow + ' ' + gravityDirection.toUpperCase();
  const matched = isColorMatched();
  gravityButton.disabled = !matched;
  if (state === 'playing' && levelMatchIndex >= levelTargetSequence.length) {
    gravityHint.textContent = 'MATCHES COMPLETE · REACH EXIT';
  } else if (state === 'playing') {
    const progress = (levelMatchIndex + 1) + '/' + levelTargetSequence.length;
    gravityHint.textContent = matched ? 'MATCH ' + progress + ' · GRAVITY ACTIVE' : 'MATCH ' + progress + ' TO UNLOCK';
  } else {
    gravityHint.textContent = matched ? 'MATCH! GRAVITY ACTIVE' : 'MATCH TARGET TO UNLOCK';
  }
  gravityButton.setAttribute(
    'aria-label',
    matched ? 'Change gravity direction. Current direction: ' + gravityDirection : 'Gravity locked. Match the target color to change direction.'
  );
}

function cycleGravityDirection() {
  const nextIndex = (gravityDirections.indexOf(gravityDirection) + 1) % gravityDirections.length;
  setGravityDirection(gravityDirections[nextIndex]);
}

function readBestScore() {
  try {
    return Number(localStorage.getItem('starfall-best')) || 0;
  } catch (error) {
    console.warn('Could not read the saved best score.', error);
    return 0;
  }
}

function readCampaignProgress() {
  const defaultProgress = {
    unlockedLevel: 1,
    completedLevels: [],
    levelBestScores: { 1: 0, 2: 0, 3: 0 }
  };
  try {
    const storedProgress = localStorage.getItem(campaignProgressStorageKey);
    if (!storedProgress) return defaultProgress;
    const parsedProgress = JSON.parse(storedProgress);
    if (!parsedProgress || typeof parsedProgress !== 'object') {
      throw new Error('Saved campaign progress is not an object.');
    }

    const completedLevels = Array.isArray(parsedProgress.completedLevels)
      ? Array.from(new Set(parsedProgress.completedLevels.filter(
        (completedLevel) => Number.isInteger(completedLevel) && completedLevel >= 1 && completedLevel <= 3
      ))).sort((a, b) => a - b)
      : [];
    const storedUnlockedLevel = Number.isInteger(parsedProgress.unlockedLevel)
      ? Math.max(1, Math.min(3, parsedProgress.unlockedLevel))
      : 1;
    const completedUnlockLevel = completedLevels.length
      ? Math.min(3, completedLevels[completedLevels.length - 1] + 1)
      : 1;
    const storedBestScores = parsedProgress.levelBestScores || {};
    const levelBestScores = { 1: 0, 2: 0, 3: 0 };
    for (const levelNumber of [1, 2, 3]) {
      const savedScore = storedBestScores[levelNumber];
      if (typeof savedScore === 'number' && Number.isFinite(savedScore) && savedScore >= 0) {
        levelBestScores[levelNumber] = Math.floor(savedScore);
      }
    }

    return {
      unlockedLevel: Math.max(storedUnlockedLevel, completedUnlockLevel),
      completedLevels,
      levelBestScores
    };
  } catch (error) {
    console.warn('Could not read saved campaign progress.', error);
    return defaultProgress;
  }
}

function saveCampaignProgress() {
  try {
    localStorage.setItem(campaignProgressStorageKey, JSON.stringify(campaignProgress));
  } catch (error) {
    console.warn('Could not save campaign progress.', error);
  }
}

function updateCampaignDisplay() {
  const completedCount = campaignProgress.completedLevels.length;
  campaignProgressLabel.textContent = 'CAMPAIGN ' + completedCount + '/3 COMPLETE · LEVEL '
    + campaignProgress.unlockedLevel + (completedCount === 3 ? ' REPLAYABLE' : ' UNLOCKED');
  if (state === 'ready') {
    const startLabel = completedCount === 0 && campaignProgress.unlockedLevel === 1
      ? 'LET’S PLAY'
      : completedCount === 3
        ? 'REPLAY LEVEL 3'
        : 'CONTINUE LEVEL ' + campaignProgress.unlockedLevel;
    playButton.innerHTML = startLabel + ' <span aria-hidden="true">→</span>';
  }

  for (const button of levelSelectButtons) {
    const levelNumber = Number(button.dataset.level);
    const completed = campaignProgress.completedLevels.includes(levelNumber);
    const unlocked = levelNumber <= campaignProgress.unlockedLevel;
    const status = completed ? 'COMPLETE' : unlocked ? 'READY' : 'LOCKED';
    const best = campaignProgress.levelBestScores[levelNumber] || 0;
    button.disabled = !unlocked;
    button.querySelector('.level-select-status').textContent = status + ' · BEST ' + best;
    button.setAttribute('aria-label', 'Level ' + levelNumber + ', ' + status.toLowerCase() + ', best score ' + best);
  }
}

function saveBestScore() {
  try {
    localStorage.setItem('starfall-best', String(bestScore));
  } catch (error) {
    console.warn('Could not save the best score.', error);
  }
}

function resizeCanvas() {
  const colorPickupStates = colorPickups.map((pickup) => ({
    collected: pickup.collected,
    respawnTimer: pickup.respawnTimer
  }));
  const starPickupStates = starPickups.map((pickup) => ({
    collected: pickup.collected,
    respawnTimer: pickup.respawnTimer
  }));
  const rect = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  backgroundGradient = ctx.createLinearGradient(0, 0, width, height);
  backgroundGradient.addColorStop(0, '#131b3d');
  backgroundGradient.addColorStop(0.55, '#111733');
  backgroundGradient.addColorStop(1, '#25143d');
  backgroundGlow = ctx.createRadialGradient(width * 0.5, height * 0.45, 0, width * 0.5, height * 0.45, width * 0.7);
  backgroundGlow.addColorStop(0, 'rgba(64, 115, 190, 0.17)');
  backgroundGlow.addColorStop(1, 'rgba(64, 115, 190, 0)');
  buildWorldGeometry();
  if (colorPickupStates.length === colorPickups.length) {
    colorPickups.forEach((pickup, index) => Object.assign(pickup, colorPickupStates[index]));
  }
  if (starPickupStates.length === starPickups.length) {
    starPickups.forEach((pickup, index) => Object.assign(pickup, starPickupStates[index]));
  }
  stars = Array.from({ length: Math.round(width * height / 4200) }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: Math.random() * 1.3 + 0.3,
    phase: Math.random() * Math.PI * 2
  }));
  if (player) {
    constrainPlayer();
  }
  collectionEffects.length = 0;
  renderPending = true;
  scheduleGameLoop();
}

function buildWorldGeometry() {
  const wallWidth = Math.max(13, width * 0.045);
  const floorY = height * 0.92;
  const platformWidth = level === 3
    ? Math.min(width * 0.105, 110)
    : level === 2 ? Math.min(width * 0.13, 135) : Math.min(width * 0.24, 190);
  const platformHeight = Math.max(11, height * 0.03);

  walls = [
    { x: 0, y: 0, width, height: height * 0.12 },
    { x: 0, y: height * 0.12, width: wallWidth, height: height * 0.8 },
    { x: width - wallWidth, y: height * 0.12, width: wallWidth, height: height * 0.8 },
    { x: 0, y: floorY, width, height: height - floorY }
  ];

  const platformLayout = level === 3
    ? [
      { x: 0.07, y: 0.78, color: '#58e6d4' },
      { x: 0.23, y: 0.65, color: '#91a4ff' },
      { x: 0.39, y: 0.52, color: '#70e8df' },
      { x: 0.55, y: 0.39, color: '#f5bc68' },
      { x: 0.7, y: 0.28, color: '#b28cff' },
      { x: 0.83, y: 0.44, color: '#58e6d4' },
      { x: 0.67, y: 0.59, color: '#ff86ae' },
      { x: 0.82, y: 0.73, color: '#ffd45c' }
    ].map((platform) => ({ ...platform, x: width * platform.x, y: height * platform.y }))
    : level === 2
      ? [
      { x: 0.07, y: 0.78, color: '#58e6d4' },
      { x: 0.23, y: 0.68, color: '#91a4ff' },
      { x: 0.39, y: 0.58, color: '#70e8df' },
      { x: 0.55, y: 0.48, color: '#f5bc68' },
      { x: 0.71, y: 0.38, color: '#b28cff' },
      { x: 0.83, y: 0.3, color: '#58e6d4' }
      ].map((platform) => ({ ...platform, x: width * platform.x, y: height * platform.y }))
      : [
      { x: width * 0.17, y: height * 0.75, color: '#58e6d4' },
      { x: width * 0.37, y: height * 0.59, color: '#91a4ff' },
      { x: width * 0.57, y: height * 0.43, color: '#70e8df' },
      { x: width * 0.77, y: height * 0.32, color: '#f5bc68' }
      ];
  platforms = platformLayout.map((platform) => ({
    ...platform,
    x: Math.max(wallWidth + 4, Math.min(platform.x, width - wallWidth - platformWidth - 4)),
    width: platformWidth,
    height: platformHeight
  }));

  const movingPlatformLayout = level === 3 ? [
    {
      baseX: width * 0.16,
      baseY: height * 0.72,
      width: Math.min(width * 0.085, 88),
      height: platformHeight,
      axis: 'x',
      range: width * 0.035,
      speed: 1.3,
      phase: 0.5,
      color: '#70e8df'
    },
    {
      baseX: width * 0.34,
      baseY: height * 0.57,
      width: Math.min(width * 0.085, 88),
      height: platformHeight,
      axis: 'y',
      range: height * 0.04,
      speed: 1.1,
      phase: 1.1,
      color: '#91a4ff'
    },
    {
      baseX: width * 0.57,
      baseY: height * 0.35,
      width: Math.min(width * 0.085, 88),
      height: platformHeight,
      axis: 'x',
      range: width * 0.035,
      speed: 1.25,
      phase: 1.8,
      color: '#f5bc68'
    },
    {
      baseX: width * 0.75,
      baseY: height * 0.61,
      width: Math.min(width * 0.085, 88),
      height: platformHeight,
      axis: 'y',
      range: height * 0.045,
      speed: 1.05,
      phase: 2.4,
      color: '#ff86ae'
    }
  ] : level === 2 ? [
    {
      baseX: width * 0.15,
      baseY: height * 0.73,
      width: Math.min(width * 0.1, 105),
      height: platformHeight,
      axis: 'y',
      range: height * 0.045,
      speed: 1.15,
      phase: 0.6,
      color: '#70e8df'
    },
    {
      baseX: width * 0.46,
      baseY: height * 0.53,
      width: Math.min(width * 0.1, 105),
      height: platformHeight,
      axis: 'x',
      range: width * 0.045,
      speed: 0.95,
      phase: 1.2,
      color: '#91a4ff'
    },
    {
      baseX: width * 0.75,
      baseY: height * 0.33,
      width: Math.min(width * 0.1, 105),
      height: platformHeight,
      axis: 'y',
      range: height * 0.04,
      speed: 1.05,
      phase: 2,
      color: '#f5bc68'
    }
  ] : [
    {
      baseX: width * 0.4,
      baseY: height * 0.81,
      width: Math.min(width * 0.14, 140),
      height: platformHeight,
      axis: 'x',
      range: width * 0.05,
      speed: 0.75,
      phase: 0.8,
      color: '#91a4ff'
    },
    {
      baseX: width * 0.79,
      baseY: height * 0.56,
      width: Math.min(width * 0.12, 120),
      height: platformHeight,
      axis: 'y',
      range: height * 0.07,
      speed: 0.85,
      phase: 1.2,
      color: '#70e8df'
    }
  ];
  movingPlatforms = movingPlatformLayout.map((platform) => ({
    ...platform,
    x: platform.baseX + (platform.axis === 'x' ? Math.sin(elapsed * platform.speed + platform.phase) * platform.range : 0),
    y: platform.baseY + (platform.axis === 'y' ? Math.sin(elapsed * platform.speed + platform.phase) * platform.range : 0)
  }));
  barriers = [];
  const movingBarrierLayout = level === 3 ? [
    {
      baseX: width * 0.35,
      baseY: height * 0.45,
      width: Math.max(7, width * 0.014),
      height: height * 0.08,
      axis: 'y',
      range: height * 0.03,
      speed: 1.4,
      phase: 0.7,
      color: '#ff7b99'
    },
    {
      baseX: width * 0.48,
      baseY: height * 0.22,
      width: width * 0.1,
      height: Math.max(7, height * 0.015),
      axis: 'x',
      range: width * 0.035,
      speed: 1.1,
      phase: 2,
      color: '#ed74fa'
    }
  ] : level === 2 ? [
    {
      baseX: width * 0.34,
      baseY: height * 0.48,
      width: Math.max(7, width * 0.014),
      height: height * 0.08,
      axis: 'y',
      range: height * 0.025,
      speed: 1.3,
      phase: 0.4,
      color: '#ff7b99'
    },
    {
      baseX: width * 0.62,
      baseY: height * 0.31,
      width: width * 0.1,
      height: Math.max(7, height * 0.015),
      axis: 'x',
      range: width * 0.04,
      speed: 1.05,
      phase: 1.5,
      color: '#ed74fa'
    }
  ] : [];
  movingBarriers = movingBarrierLayout.map((barrier) => ({
    ...barrier,
    x: barrier.baseX + (barrier.axis === 'x' ? Math.sin(elapsed * barrier.speed + barrier.phase) * barrier.range : 0),
    y: barrier.baseY + (barrier.axis === 'y' ? Math.sin(elapsed * barrier.speed + barrier.phase) * barrier.range : 0)
  }));
  const spikeWidth = Math.max(18, width * 0.075);
  const spikeHeight = Math.max(10, height * 0.025);
  const spikePositions = level === 3 ? [0.2, 0.47, 0.74]
    : level === 2 ? [0.27, 0.65]
      : [0.53];
  spikeHazards = spikePositions.map((position) => ({
    x: width * position,
    y: floorY - spikeHeight,
    width: spikeWidth,
    height: spikeHeight
  }));
  rotatingObstacles = level === 3 ? [
    {
      x: width * 0.3,
      y: height * 0.47,
      length: width * 0.1,
      thickness: Math.max(6, width * 0.012),
      speed: 1.25,
      phase: 0.35,
      color: '#ed74fa',
      angle: 0.35
    },
    {
      x: width * 0.48,
      y: height * 0.27,
      length: width * 0.09,
      thickness: Math.max(6, width * 0.012),
      speed: -1.05,
      phase: 1.4,
      color: '#ff7b99',
      angle: 1.4
    },
    {
      x: width * 0.56,
      y: height * 0.67,
      length: width * 0.1,
      thickness: Math.max(6, width * 0.012),
      speed: 0.9,
      phase: 2.1,
      color: '#b28cff',
      angle: 2.1
    }
  ] : level === 2 ? [
    {
      x: width * 0.32,
      y: height * 0.54,
      length: width * 0.12,
      thickness: Math.max(6, width * 0.012),
      speed: 1.2,
      phase: 0.3,
      color: '#ed74fa',
      angle: 0.3
    },
    {
      x: width * 0.7,
      y: height * 0.61,
      length: width * 0.11,
      thickness: Math.max(6, width * 0.012),
      speed: -0.95,
      phase: 1.1,
      color: '#ff7b99',
      angle: 1.1
    }
  ] : [];
  coloredObjects = [];

  const pickupRadius = Math.max(9, Math.min(13, width * 0.022));
  const pickupPositions = levelTargetSequence.map((color, index) => ({
    color,
    requiredMatchIndex: index,
    x: platforms[index].x + platforms[index].width * 0.55,
    y: platforms[index].y - pickupRadius
  }));
  if (level === 1) {
    pickupPositions.unshift({ color: 'red', requiredMatchIndex: -1, x: width * 0.25, y: floorY - pickupRadius });
  }
  colorPickups = pickupPositions.map((pickup) => ({
    color: pickup.color,
    requiredMatchIndex: pickup.requiredMatchIndex,
    x: Math.max(width * 0.045 + pickupRadius + 5, Math.min(pickup.x, width * 0.955 - pickupRadius - 5)),
    y: pickup.y,
    radius: pickupRadius,
    collected: false,
    respawnTimer: 0,
    respawns: false
  }));

  const starRadius = Math.max(10, Math.min(14, width * 0.024));
  const starPositions = platforms.map((platform) => ({
    x: platform.x + platform.width * 0.3,
    y: platform.y - starRadius * 2.8
  }));
  starPickups = starPositions.map((position, index) => ({
    x: Math.max(width * 0.045 + starRadius + 5, Math.min(position.x, width * 0.955 - starRadius - 5)),
    y: position.y,
    radius: starRadius,
    phase: index * 2.1,
    collected: false,
    respawnTimer: 0,
    respawns: false
  }));

  const finishWidth = Math.max(28, width * 0.045);
  const finishHeight = Math.max(42, height * 0.12);
  const lastPlatform = platforms[platforms.length - 1];
  finishPoint = {
    x: level > 1
      ? Math.min(width * 0.88, width - wallWidth - finishWidth - 2)
      : width * 0.845,
    y: level > 1 ? floorY - finishHeight : lastPlatform.y - finishHeight,
    width: finishWidth,
    height: finishHeight
  };
  updateFinishGate();
}

function updateFinishGate() {
  solidObstacles = [...walls, ...platforms, ...movingPlatforms, ...barriers, ...movingBarriers, ...coloredObjects];
  if (finishPoint && levelMatchIndex < levelTargetSequence.length) {
    solidObstacles.push(finishPoint);
  }
}

function constrainPlayer() {
  const halfSize = player.size / 2;
  const wallWidth = Math.max(13, width * 0.045);
  const minX = wallWidth + halfSize;
  const maxX = width - wallWidth - halfSize;
  const minY = height * 0.12 + halfSize;
  const maxY = height * 0.92 - halfSize;

  player.x = Math.max(minX, Math.min(maxX, player.x));
  player.y = Math.max(minY, Math.min(maxY, player.y));
  if (player.x === minX || player.x === maxX) player.vx = 0;
  if (player.y === minY || player.y === maxY) player.vy = 0;
}

function ensureClearSpawnPosition() {
  if (!solidObstacles.some(playerOverlapsRect)) return;

  const halfSize = player.size / 2;
  const startingY = player.y;
  if (platforms.length) {
    player.y = platforms[0].y - halfSize - 1;
    if (!solidObstacles.some(playerOverlapsRect)) return;
    player.y = startingY;
  }

  const wallWidth = Math.max(13, width * 0.045);
  const minX = wallWidth + halfSize;
  const maxX = width - wallWidth - halfSize;
  const startingX = player.x;
  const step = Math.max(4, halfSize);

  for (let distance = step; distance <= maxX - minX; distance += step) {
    for (const candidateX of [startingX + distance, startingX - distance]) {
      if (candidateX < minX || candidateX > maxX) continue;
      player.x = candidateX;
      if (!solidObstacles.some(playerOverlapsRect)) return;
    }
  }

  player.x = startingX;
  console.warn('No clear player spawn was found at this viewport size.', { level, width, height });
}

function playerSupportedOnPlatform(platform, x, y) {
  const halfSize = player.size / 2;
  const overlapsX = player.x + halfSize > x && player.x - halfSize < x + platform.width;
  const overlapsY = player.y + halfSize > y && player.y - halfSize < y + platform.height;
  const gravity = gravityVectors[gravityDirection];

  if (gravity.y > 0) return overlapsX && Math.abs(player.y + halfSize - y) <= 5;
  if (gravity.y < 0) return overlapsX && Math.abs(player.y - halfSize - (y + platform.height)) <= 5;
  if (gravity.x > 0) return overlapsY && Math.abs(player.x + halfSize - x) <= 5;
  return overlapsY && Math.abs(player.x - halfSize - (x + platform.width)) <= 5;
}

function updateMovingPlatforms() {
  for (const platform of movingPlatforms) {
    const oldX = platform.x;
    const oldY = platform.y;
    const supported = player && playerSupportedOnPlatform(platform, oldX, oldY);
    const movement = Math.sin(elapsed * platform.speed + platform.phase) * platform.range;
    platform.x = platform.baseX + (platform.axis === 'x' ? movement : 0);
    platform.y = platform.baseY + (platform.axis === 'y' ? movement : 0);

    if (supported) {
      player.x += platform.x - oldX;
      player.y += platform.y - oldY;
    } else if (player) {
      resolvePlayerAgainstMovingObstacle(platform);
    }
  }
  for (const barrier of movingBarriers) {
    const oldX = barrier.x;
    const oldY = barrier.y;
    const movement = Math.sin(elapsed * barrier.speed + barrier.phase) * barrier.range;
    barrier.x = barrier.baseX + (barrier.axis === 'x' ? movement : 0);
    barrier.y = barrier.baseY + (barrier.axis === 'y' ? movement : 0);
    if (player && (barrier.x !== oldX || barrier.y !== oldY)) {
      resolvePlayerAgainstMovingObstacle(barrier);
    }
  }
}

function resolvePlayerAgainstMovingObstacle(obstacle) {
  if (!playerOverlapsRect(obstacle)) return;

  const halfSize = player.size / 2;
  if (obstacle.axis === 'x') {
    player.x = player.x < obstacle.x + obstacle.width / 2
      ? obstacle.x - halfSize
      : obstacle.x + obstacle.width + halfSize;
    player.vx = 0;
  } else {
    player.y = player.y < obstacle.y + obstacle.height / 2
      ? obstacle.y - halfSize
      : obstacle.y + obstacle.height + halfSize;
    player.vy = 0;
  }
}

function updateRotatingObstacles() {
  for (const obstacle of rotatingObstacles) {
    obstacle.angle = obstacle.phase + elapsed * obstacle.speed;
  }
}

function movePlayerAxis(axis, distance) {
  if (distance === 0) return;

  const halfSize = player.size / 2;
  player[axis] += distance;

  for (const obstacle of solidObstacles) {
    const playerRect = {
      x: player.x - halfSize,
      y: player.y - halfSize,
      width: player.size,
      height: player.size
    };
    const overlaps = playerRect.x < obstacle.x + obstacle.width
      && playerRect.x + playerRect.width > obstacle.x
      && playerRect.y < obstacle.y + obstacle.height
      && playerRect.y + playerRect.height > obstacle.y;
    if (!overlaps) continue;

    if (axis === 'x') {
      player.x = distance > 0 ? obstacle.x - halfSize : obstacle.x + obstacle.width + halfSize;
      player.vx = 0;
    } else {
      player.y = distance > 0 ? obstacle.y - halfSize : obstacle.y + obstacle.height + halfSize;
      player.vy = 0;
    }
  }
}

function playerOverlapsRect(rect) {
  const halfSize = player.size / 2;
  return player.x - halfSize < rect.x + rect.width
    && player.x + halfSize > rect.x
    && player.y - halfSize < rect.y + rect.height
    && player.y + halfSize > rect.y;
}

function playerHitsRotatingObstacle(obstacle) {
  const halfLength = obstacle.length / 2;
  const directionX = Math.cos(obstacle.angle) * halfLength;
  const directionY = Math.sin(obstacle.angle) * halfLength;
  const startX = obstacle.x - directionX;
  const startY = obstacle.y - directionY;
  const endX = obstacle.x + directionX;
  const endY = obstacle.y + directionY;
  const segmentX = endX - startX;
  const segmentY = endY - startY;
  const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
  const projection = Math.max(0, Math.min(1,
    ((player.x - startX) * segmentX + (player.y - startY) * segmentY) / segmentLengthSquared
  ));
  const closestX = startX + projection * segmentX;
  const closestY = startY + projection * segmentY;
  const dx = player.x - closestX;
  const dy = player.y - closestY;
  const hitRadius = player.size * Math.SQRT1_2 + obstacle.thickness / 2;
  return dx * dx + dy * dy <= hitRadius * hitRadius;
}

function checkHazardCollisions() {
  if (spikeHazards.some((spike) => playerOverlapsRect(spike))) {
    endGame();
    return true;
  }
  if (rotatingObstacles.some(playerHitsRotatingObstacle)) {
    endGame();
    return true;
  }
  return false;
}

function startGame(selectedLevel = level) {
  const selectedLevelNumber = Number(selectedLevel);
  if (!Number.isInteger(selectedLevelNumber) || !levelTargetSequences[selectedLevelNumber]) {
    console.warn('Cannot start an invalid level.', selectedLevel);
    return false;
  }
  if (selectedLevelNumber > campaignProgress.unlockedLevel) {
    screenCopy.textContent = 'Complete Level ' + (selectedLevelNumber - 1) + ' to unlock Level ' + selectedLevelNumber + '.';
    console.warn('Cannot start a locked level.', selectedLevelNumber);
    return false;
  }

  state = 'playing';
  score = 0;
  scoreBonus = 0;
  collectedObjectCount = 0;
  level = selectedLevelNumber;
  levelTargetSequence = levelTargetSequences[level];
  levelMatchIndex = 0;
  elapsed = 0;
  gravityDirection = 'down';
  gravityX = gravityVectors.down.x * gravityStrength;
  gravityY = gravityVectors.down.y * gravityStrength;
  gravityEffect = null;
  movementSoundTimer = 0;
  meteors.length = 0;
  keys.clear();
  touchDirections.clear();
  pointerHeld = false;
  pointerX = null;
  pointerY = null;
  targetColor = levelTargetSequence[0];
  activeColor = 'red';
  buildWorldGeometry();
  collectionEffects.length = 0;
  const playerSize = Math.max(24, Math.min(38, width * 0.065));
  player = {
    x: width * 0.1,
    y: height * 0.92 - playerSize / 2 - Math.max(2, height * 0.01),
    size: playerSize,
    speed: Math.max(260, width * 0.55),
    color: activeColor,
    vx: 0,
    vy: 0,
    animationState: 'idle',
    animationStateTime: 0,
    animationPhase: 0,
    rotation: 0,
    visualScaleX: 1,
    visualScaleY: 1,
    visualOffsetX: 0,
    visualOffsetY: 0
  };
  updateColorDisplay();
  constrainPlayer();
  ensureClearSpawnPosition();
  scoreLabel.textContent = score;
  collectedObjectsLabel.textContent = collectedObjectCount;
  currentLevelLabel.textContent = level;
  screen.classList.remove('is-complete');
  screen.classList.remove('is-paused');
  screen.classList.add('is-hidden');
  showScreenPanel('main-menu-panel');
  if (audioEnabled && initializeAudio()) startBackgroundMusic();
  scheduleGameLoop();
  return true;
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  stopBackgroundMusic();
  keys.clear();
  touchDirections.clear();
  pointerHeld = false;
  pointerX = null;
  pointerY = null;
  screen.classList.remove('is-complete');
  screen.classList.add('is-paused');
  screen.classList.remove('is-hidden');
  showScreenPanel('pause-menu-panel');
  renderPending = true;
  scheduleGameLoop();
}

function resumeGame() {
  if (state !== 'paused') return;
  state = 'playing';
  screen.classList.remove('is-paused');
  screen.classList.add('is-hidden');
  if (audioEnabled && initializeAudio()) startBackgroundMusic();
  scheduleGameLoop();
}

function restartGame() {
  if (state !== 'paused') return;
  startGame(level);
}

function saveRunProgress(completed = false) {
  if (completed && !campaignProgress.completedLevels.includes(level)) {
    campaignProgress.completedLevels.push(level);
    campaignProgress.completedLevels.sort((a, b) => a - b);
    campaignProgress.unlockedLevel = Math.max(campaignProgress.unlockedLevel, Math.min(3, level + 1));
  }
  campaignProgress.levelBestScores[level] = Math.max(campaignProgress.levelBestScores[level], score);
  if (score > bestScore) {
    bestScore = score;
    bestLabel.textContent = bestScore;
    saveBestScore();
  }
  saveCampaignProgress();
  updateCampaignDisplay();
}

function endGame() {
  state = 'over';
  stopBackgroundMusic();
  saveRunProgress();
  renderPending = true;
  scheduleGameLoop();
  screen.classList.remove('is-paused');
  showScreenPanel('main-menu-panel');
  screenEyebrow.textContent = 'LEVEL ' + level + ' TRY AGAIN';
  screenTitle.innerHTML = 'The orbit<br><span>shifted.</span>';
  screenCopy.textContent = 'A moving hazard caught you. Try Level ' + level + ' again.';
  playButton.innerHTML = 'RETRY LEVEL ' + level + ' <span aria-hidden="true">→</span>';
  screen.classList.remove('is-complete');
  screen.classList.remove('is-hidden');
}

function completeLevel() {
  state = 'complete';
  stopBackgroundMusic();
  saveRunProgress(true);
  playLevelCompleteSound();
  renderPending = true;
  scheduleGameLoop();
  screen.classList.remove('is-paused');
  showScreenPanel('main-menu-panel');
  screenEyebrow.textContent = 'LEVEL ' + level + ' COMPLETE';
  screenTitle.innerHTML = level < 3 ? 'One more<br><span>orbit awaits.</span>' : 'Campaign<br><span>complete!</span>';
  screenCopy.textContent = 'Score: ' + score + ' · Collectibles: ' + collectedObjectCount + '.'
    + (level < 3 ? ' Level ' + (level + 1) + ' is unlocked.' : ' You completed all three levels.');
  playButton.innerHTML = level < 3
    ? 'START LEVEL ' + (level + 1) + ' <span aria-hidden="true">→</span>'
    : 'REPLAY LEVEL 3 <span aria-hidden="true">→</span>';
  screen.classList.add('is-complete');
  screen.classList.remove('is-hidden');
}

function playSelectedLevel() {
  const nextLevel = state === 'over'
    ? level
    : state === 'complete' && level < 3
      ? level + 1
      : state === 'complete'
        ? level
        : campaignProgress.unlockedLevel;
  startGame(nextLevel);
}

function drawBackground(time) {
  ctx.fillStyle = backgroundGradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = backgroundGlow;
  ctx.fillRect(0, 0, width, height);

  drawArcadeArena(time);

  for (const star of stars) {
    const alpha = 0.3 + (Math.sin(time * 0.0015 + star.phase) + 1) * 0.28;
    ctx.fillStyle = 'rgba(222, 220, 255, ' + alpha + ')';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarPath(radius, innerRadius) {
  ctx.beginPath();
  for (let point = 0; point < 10; point++) {
    const angle = -Math.PI / 2 + point * Math.PI / 5;
    const pointRadius = point % 2 === 0 ? radius : innerRadius;
    const x = Math.cos(angle) * pointRadius;
    const y = Math.sin(angle) * pointRadius;
    if (point === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawArcadeArena(time) {
  const wallWidth = Math.max(13, width * 0.045);
  const floorY = height * 0.92;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 12, 34, 0.3)';
  ctx.fillRect(0, 0, width, height * 0.12);
  ctx.fillStyle = 'rgba(110, 150, 231, 0.13)';
  ctx.fillRect(0, height * 0.12, width, 2);

  for (let i = 0; i < 7; i++) {
    const x = width * (0.12 + i * 0.12);
    ctx.fillStyle = i % 2 ? 'rgba(125, 141, 215, 0.045)' : 'rgba(95, 222, 227, 0.035)';
    ctx.fillRect(x, height * 0.16, width * 0.055, height * 0.7);
    ctx.fillStyle = 'rgba(178, 191, 255, 0.12)';
    ctx.fillRect(x, height * 0.16, 1, height * 0.7);
  }

  for (const side of [0, width - wallWidth]) {
    const isLeft = side === 0;
    ctx.fillStyle = 'rgba(13, 19, 50, 0.88)';
    ctx.fillRect(side, height * 0.12, wallWidth, height * 0.8);
    ctx.fillStyle = isLeft ? 'rgba(70, 231, 215, 0.78)' : 'rgba(255, 124, 174, 0.78)';
    ctx.fillRect(isLeft ? side + wallWidth - 3 : side, height * 0.12, 3, height * 0.8);

    for (let i = 0; i < 4; i++) {
      const y = height * (0.21 + i * 0.16);
      ctx.fillStyle = 'rgba(149, 169, 240, 0.2)';
      ctx.fillRect(side + wallWidth * 0.25, y, wallWidth * 0.5, 2);
      ctx.fillStyle = i % 2 ? '#f5bc68' : (isLeft ? '#58e6d4' : '#f47cac');
      ctx.globalAlpha = 0.65 + Math.sin(time * 0.003 + i) * 0.2;
      ctx.beginPath();
      ctx.arc(side + wallWidth / 2, y + 9, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  ctx.fillStyle = 'rgba(12, 18, 45, 0.92)';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.fillStyle = 'rgba(83, 229, 218, 0.7)';
  ctx.fillRect(0, floorY, width, 2);
  const tileSize = Math.max(28, width * 0.055);
  ctx.strokeStyle = 'rgba(119, 157, 223, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, floorY + (height - floorY) * 0.48);
  ctx.lineTo(width, floorY + (height - floorY) * 0.48);
  ctx.stroke();

  for (const platform of platforms) {
    ctx.shadowColor = platform.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(22, 31, 69, 0.96)';
    ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
    ctx.shadowBlur = 0;
    ctx.fillStyle = platform.color;
    ctx.fillRect(platform.x, platform.y, platform.width, 4);
    ctx.fillStyle = 'rgba(213, 227, 255, 0.42)';
    ctx.fillRect(platform.x + 5, platform.y + 5, platform.width - 10, 1);
    ctx.fillStyle = 'rgba(9, 15, 41, 0.8)';
    ctx.fillRect(platform.x + 8, platform.y + platform.height - 3, platform.width - 16, 3);
  }

  for (const platform of movingPlatforms) {
    ctx.save();
    ctx.strokeStyle = 'rgba(177, 191, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (platform.axis === 'x') {
      const centerY = platform.baseY + platform.height / 2;
      ctx.moveTo(platform.baseX - platform.range, centerY);
      ctx.lineTo(platform.baseX + platform.range + platform.width, centerY);
    } else {
      const centerX = platform.baseX + platform.width / 2;
      ctx.moveTo(centerX, platform.baseY - platform.range);
      ctx.lineTo(centerX, platform.baseY + platform.range + platform.height);
    }
    ctx.stroke();
    ctx.shadowColor = platform.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(24, 34, 74, 0.98)';
    ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
    ctx.shadowBlur = 0;
    ctx.fillStyle = platform.color;
    ctx.fillRect(platform.x, platform.y, platform.width, 3);
    ctx.fillStyle = 'rgba(235, 241, 255, 0.55)';
    ctx.fillRect(platform.x + 7, platform.y + platform.height - 3, platform.width - 14, 1);
    ctx.restore();
  }

  for (const barrier of barriers.concat(movingBarriers)) {
    ctx.save();
    ctx.shadowColor = barrier.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(65, 103, 163, 0.35)';
    ctx.fillRect(barrier.x, barrier.y, barrier.width, barrier.height);
    ctx.fillStyle = barrier.color;
    if (barrier.width < barrier.height) {
      ctx.fillRect(barrier.x + barrier.width * 0.35, barrier.y, barrier.width * 0.3, barrier.height);
    } else {
      ctx.fillRect(barrier.x, barrier.y + barrier.height * 0.35, barrier.width, barrier.height * 0.3);
    }
    ctx.restore();
  }

  for (const spike of spikeHazards) {
    ctx.save();
    ctx.shadowColor = '#ff627d';
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#ff647c';
    ctx.beginPath();
    ctx.moveTo(spike.x, spike.y + spike.height);
    ctx.lineTo(spike.x + spike.width / 2, spike.y);
    ctx.lineTo(spike.x + spike.width, spike.y + spike.height);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffd8df';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  for (const obstacle of rotatingObstacles) {
    const halfLength = obstacle.length / 2;
    const dx = Math.cos(obstacle.angle) * halfLength;
    const dy = Math.sin(obstacle.angle) * halfLength;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = obstacle.color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = obstacle.thickness + 5;
    ctx.beginPath();
    ctx.moveTo(obstacle.x - dx, obstacle.y - dy);
    ctx.lineTo(obstacle.x + dx, obstacle.y + dy);
    ctx.stroke();
    ctx.strokeStyle = obstacle.color;
    ctx.lineWidth = obstacle.thickness;
    ctx.beginPath();
    ctx.moveTo(obstacle.x - dx, obstacle.y - dy);
    ctx.lineTo(obstacle.x + dx, obstacle.y + dy);
    ctx.stroke();
    ctx.fillStyle = '#fff1ff';
    ctx.beginPath();
    ctx.arc(obstacle.x, obstacle.y, obstacle.thickness * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const object of coloredObjects) {
    if (object.type === 'crystal') {
      const centerX = object.x + object.width / 2;
      ctx.shadowColor = object.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = object.color;
      ctx.beginPath();
      ctx.moveTo(centerX, object.y);
      ctx.lineTo(centerX + object.width / 2, object.y + object.height * 0.62);
      ctx.lineTo(centerX, object.y + object.height);
      ctx.lineTo(centerX - object.width / 2, object.y + object.height * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (object.type === 'console') {
      ctx.fillStyle = '#28345d';
      ctx.fillRect(object.x, object.y, object.width, object.height);
      ctx.fillStyle = object.color;
      ctx.fillRect(object.x + 4, object.y + 3, object.width - 8, 2);
      ctx.fillStyle = '#f6d279';
      ctx.beginPath();
      ctx.arc(object.x + object.width - 6, object.y + 10, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const centerX = object.x + 10;
      const stemY = object.y + object.height;
      ctx.strokeStyle = '#79e2a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX, stemY);
      ctx.lineTo(object.x + 3, object.y + 9);
      ctx.moveTo(centerX, stemY);
      ctx.lineTo(object.x + 16, object.y + 6);
      ctx.moveTo(centerX, stemY);
      ctx.lineTo(centerX, object.y + 3);
      ctx.stroke();
      ctx.fillStyle = '#f1a6c5';
      ctx.beginPath();
      ctx.arc(object.x + 3, object.y + 9, 3, 0, Math.PI * 2);
      ctx.arc(object.x + 16, object.y + 6, 3, 0, Math.PI * 2);
      ctx.arc(centerX, object.y + 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let index = 0; index < colorPickups.length; index++) {
    const pickup = colorPickups[index];
    if (pickup.collected || (pickup.requiredMatchIndex >= 0 && pickup.requiredMatchIndex !== levelMatchIndex)) continue;
    const color = colorPalette[pickup.color];
    const pulse = 0.85 + Math.sin(time * 0.004 + index) * 0.15;
    const bob = Math.sin(time * 0.003 + index) * 2;
    const radius = pickup.radius;
    ctx.save();
    ctx.translate(pickup.x, pickup.y + bob);
    ctx.globalAlpha = pulse;
    ctx.shadowColor = color.glow;
    ctx.shadowBlur = 17;
    ctx.fillStyle = color.fill;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 1.35);
    ctx.lineTo(radius * 0.9, -radius * 0.2);
    ctx.lineTo(radius * 0.55, radius * 0.85);
    ctx.lineTo(0, radius * 1.25);
    ctx.lineTo(-radius * 0.55, radius * 0.85);
    ctx.lineTo(-radius * 0.9, -radius * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color.outline;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.45, -radius * 0.25);
    ctx.lineTo(0, -radius * 1.05);
    ctx.lineTo(radius * 0.1, radius * 0.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(radius * 0.45, -radius * 0.25);
    ctx.lineTo(radius * 0.1, radius * 0.88);
    ctx.stroke();
    ctx.fillStyle = '#17203b';
    ctx.font = 'bold ' + Math.max(8, radius * 0.8) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(color.label[0], 0, radius * 0.2);
    ctx.restore();
  }

  for (const pickup of starPickups) {
    if (pickup.collected) continue;
    const bob = Math.sin(time * 0.003 + pickup.phase) * 3;
    const rotation = time * 0.0012 + pickup.phase * 0.15;
    ctx.save();
    ctx.translate(pickup.x, pickup.y + bob);
    ctx.rotate(rotation);
    ctx.globalAlpha = 0.88 + Math.sin(time * 0.004 + pickup.phase) * 0.12;
    ctx.shadowColor = '#ffd76d';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd76d';
    drawStarPath(pickup.radius, pickup.radius * 0.46);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff2bd';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, pickup.radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (finishPoint) {
    const unlocked = levelMatchIndex >= levelTargetSequence.length;
    const doorColor = unlocked ? '#58e6d4' : '#b7a4ff';
    ctx.save();
    ctx.shadowColor = doorColor;
    ctx.shadowBlur = unlocked ? 18 : 8;
    ctx.fillStyle = unlocked ? 'rgba(23, 71, 79, 0.9)' : 'rgba(35, 38, 72, 0.94)';
    ctx.fillRect(finishPoint.x, finishPoint.y, finishPoint.width, finishPoint.height);
    ctx.strokeStyle = doorColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(finishPoint.x, finishPoint.y, finishPoint.width, finishPoint.height);
    ctx.shadowBlur = 0;
    ctx.fillStyle = doorColor;
    ctx.fillRect(finishPoint.x + finishPoint.width * 0.22, finishPoint.y + finishPoint.height * 0.18,
      finishPoint.width * 0.56, 2);
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('EXIT', finishPoint.x + finishPoint.width / 2, finishPoint.y + finishPoint.height - 4);
    ctx.restore();
  }
  ctx.restore();
}

function drawGravityEffect(time) {
  if (!gravityEffect || !player) return;
  const progress = (time - gravityEffect.startedAt) / gravityEffect.duration;
  if (progress >= 1) {
    gravityEffect = null;
    return;
  }

  const easedProgress = 1 - Math.pow(1 - Math.max(0, progress), 3);
  const color = colorPalette[player.color];
  const vector = gravityVectors[gravityEffect.direction];
  const radius = player.size * (0.7 + easedProgress * 1.4);
  const alpha = (1 - easedProgress) * 0.8;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color.outline;
  ctx.lineWidth = 2.5 * (1 - easedProgress) + 0.5;
  ctx.shadowColor = color.glow;
  ctx.shadowBlur = 14 * (1 - easedProgress);
  ctx.beginPath();
  ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color.outline;
  ctx.font = 'bold ' + Math.max(14, player.size * 0.8) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    vector.arrow,
    player.x + vector.x * player.size * 0.8,
    player.y + vector.y * player.size * 0.8
  );
  ctx.restore();
}

function drawPlayer(time) {
  if (!player) return;
  drawGravityEffect(time);
  const { x, y, size } = player;
  const color = colorPalette[player.color];
  const halfSize = size / 2;
  const pulse = 0.8 + Math.sin(elapsed * 8) * 0.12;

  ctx.save();
  ctx.translate(x + player.visualOffsetX, y + player.visualOffsetY);
  ctx.rotate(player.rotation);
  ctx.scale(player.visualScaleX, player.visualScaleY);
  ctx.shadowColor = color.glow;
  ctx.shadowBlur = 18 * pulse;
  ctx.fillStyle = color.fill;
  ctx.fillRect(-halfSize, -halfSize, size, size);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color.outline;
  ctx.lineWidth = 2;
  ctx.strokeRect(-halfSize + 1, -halfSize + 1, size - 2, size - 2);
  ctx.fillStyle = '#153b5c';
  ctx.fillRect(-size * 0.28, -size * 0.12, size * 0.16, size * 0.2);
  ctx.fillRect(size * 0.12, -size * 0.12, size * 0.16, size * 0.2);
  ctx.fillStyle = '#f7d879';
  ctx.fillRect(-size * 0.14, size * 0.2, size * 0.28, Math.max(2, size * 0.07));
  ctx.restore();
}

function drawMeteor(meteor) {
  ctx.save();
  ctx.translate(meteor.x, meteor.y);
  ctx.rotate(meteor.rotation);

  const tail = ctx.createLinearGradient(0, -meteor.length, 0, meteor.radius);
  tail.addColorStop(0, 'rgba(255, 138, 105, 0)');
  tail.addColorStop(1, 'rgba(255, 138, 105, 0.5)');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(-meteor.radius * 0.65, 0);
  ctx.lineTo(0, -meteor.length);
  ctx.lineTo(meteor.radius * 0.65, 0);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = '#ff9272';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffb08a';
  ctx.beginPath();
  ctx.arc(0, 0, meteor.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(126, 53, 65, 0.32)';
  ctx.beginPath();
  ctx.arc(-meteor.radius * 0.2, -meteor.radius * 0.1, meteor.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function spawnMeteor() {
  const radius = 7 + Math.random() * 9;
  meteors.push({
    x: radius + Math.random() * Math.max(1, width - radius * 2),
    y: -radius - 6,
    radius,
    length: radius * (2.5 + Math.random() * 2),
    speed: 145 + Math.random() * 100 + Math.min(elapsed * 4, 100),
    drift: (Math.random() - 0.5) * 75,
    rotation: Math.random() * 0.4 - 0.2
  });
}

function playerOverlapsPickup(pickup) {
  const halfSize = player.size / 2;
  const closestX = Math.max(player.x - halfSize, Math.min(pickup.x, player.x + halfSize));
  const closestY = Math.max(player.y - halfSize, Math.min(pickup.y, player.y + halfSize));
  const dx = pickup.x - closestX;
  const dy = pickup.y - closestY;
  return dx * dx + dy * dy <= pickup.radius * pickup.radius;
}

function updatePickupRespawn(pickup, delta) {
  if (!pickup.collected) return false;
  if (!pickup.respawns) return true;
  pickup.respawnTimer -= delta;
  if (pickup.respawnTimer <= 0) pickup.collected = false;
  return true;
}

function collectPickup(pickup, points, color) {
  pickup.collected = true;
  pickup.respawnTimer = 3;
  collectedObjectCount++;
  collectedObjectsLabel.textContent = collectedObjectCount;
  scoreBonus += points;
  score = Math.floor(elapsed) + scoreBonus;
  scoreLabel.textContent = score;
  playCollectSound(points === starPoints);
  collectionEffects.push({
    x: pickup.x,
    y: pickup.y,
    radius: pickup.radius,
    color,
    points,
    age: 0,
    duration: 0.72
  });
}

function updateColorPickups(delta) {
  for (const pickup of colorPickups) {
    if (pickup.requiredMatchIndex >= 0 && pickup.requiredMatchIndex !== levelMatchIndex) continue;
    if (updatePickupRespawn(pickup, delta)) continue;
    if (!playerOverlapsPickup(pickup)) continue;

    setActiveColor(pickup.color);
    if (pickup.color === targetColor && isColorMatched() && levelMatchIndex < levelTargetSequence.length) {
      advanceLevelMatch();
    }
    collectPickup(pickup, colorCrystalPoints, colorPalette[pickup.color].glow);
  }
}

function updateStarPickups(delta) {
  for (const pickup of starPickups) {
    if (updatePickupRespawn(pickup, delta)) continue;
    if (playerOverlapsPickup(pickup)) collectPickup(pickup, starPoints, '#ffd76d');
  }
}

function updateCollectionEffects(delta) {
  for (let index = collectionEffects.length - 1; index >= 0; index--) {
    const effect = collectionEffects[index];
    effect.age += delta;
    if (effect.age >= effect.duration) collectionEffects.splice(index, 1);
  }
}

function drawCollectionEffects() {
  for (const effect of collectionEffects) {
    const progress = effect.age / effect.duration;
    const fade = 1 - progress;
    const spread = effect.radius + progress * (effect.radius * 1.5 + 12);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = effect.color;
    ctx.lineWidth = 2 * fade;
    ctx.shadowColor = effect.color;
    ctx.shadowBlur = 12 * fade;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, spread, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = effect.color;
    for (let particle = 0; particle < 8; particle++) {
      const angle = particle * Math.PI / 4;
      const distance = spread + effect.radius * 0.35;
      ctx.beginPath();
      ctx.arc(
        effect.x + Math.cos(angle) * distance,
        effect.y + Math.sin(angle) * distance,
        Math.max(0.7, 2.5 * fade),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+' + effect.points, effect.x, effect.y - spread - 9);
    ctx.restore();
  }
}

function updatePlayerAnimation(inputX, inputY, delta) {
  const gravity = gravityVectors[gravityDirection];
  const inputAlongGravity = inputX * gravity.x + inputY * gravity.y;
  const velocityAlongGravity = player.vx * gravity.x + player.vy * gravity.y;
  const velocity = Math.hypot(player.vx, player.vy);
  let nextState = 'idle';

  if (inputAlongGravity < -0.15 || velocityAlongGravity < -player.speed * 0.12) {
    nextState = 'jumping';
  } else if (Math.hypot(inputX, inputY) > 0.1) {
    nextState = 'moving';
  } else if (velocityAlongGravity > 18) {
    nextState = 'falling';
  } else if (velocity > 26) {
    nextState = 'moving';
  }

  if (nextState !== player.animationState) {
    player.animationState = nextState;
    player.animationStateTime = 0;
  } else {
    player.animationStateTime += delta;
  }
  player.animationPhase += delta * (nextState === 'moving' ? 12 : nextState === 'falling' ? 7 : 4);

  const gravityIsHorizontal = gravity.x !== 0;
  const motion = Math.min(1, velocity / player.speed);
  let scaleAlongGravity = 1;
  let scaleAcrossGravity = 1;
  let offsetX = 0;
  let offsetY = 0;

  if (nextState === 'idle') {
    const breath = Math.sin(player.animationPhase) * 0.025;
    scaleAlongGravity += breath;
    scaleAcrossGravity -= breath;
    offsetY = -Math.sin(player.animationPhase) * player.size * 0.035;
  } else if (nextState === 'moving') {
    const stride = Math.abs(Math.sin(player.animationPhase));
    scaleAlongGravity += motion * 0.07;
    scaleAcrossGravity -= motion * 0.045;
    offsetY = -stride * player.size * 0.045;
  } else if (nextState === 'falling') {
    const stretch = Math.min(0.13, Math.abs(velocityAlongGravity) / player.speed * 0.13);
    scaleAlongGravity += stretch;
    scaleAcrossGravity -= stretch * 0.6;
    offsetX = gravity.x * Math.sin(player.animationPhase) * player.size * 0.025;
    offsetY = gravity.y * Math.sin(player.animationPhase) * player.size * 0.025;
  } else {
    scaleAlongGravity = 1.1;
    scaleAcrossGravity = 0.91;
    const jump = Math.sin(Math.min(player.animationStateTime / 0.24, 1) * Math.PI) * player.size * 0.14;
    offsetX = -gravity.x * jump;
    offsetY = -gravity.y * jump;
  }

  const targetScaleX = gravityIsHorizontal ? scaleAlongGravity : scaleAcrossGravity;
  const targetScaleY = gravityIsHorizontal ? scaleAcrossGravity : scaleAlongGravity;
  const smoothing = 1 - Math.exp(-delta * 14);
  player.visualScaleX += (targetScaleX - player.visualScaleX) * smoothing;
  player.visualScaleY += (targetScaleY - player.visualScaleY) * smoothing;
  player.visualOffsetX += (offsetX - player.visualOffsetX) * smoothing;
  player.visualOffsetY += (offsetY - player.visualOffsetY) * smoothing;

  if (velocity > 14) {
    const targetRotation = Math.atan2(player.vy, player.vx) + Math.PI / 2;
    const difference = Math.atan2(
      Math.sin(targetRotation - player.rotation),
      Math.cos(targetRotation - player.rotation)
    );
    player.rotation += difference * smoothing;
  }
}

function update(delta) {
  if (state !== 'playing') return;
  updateCollectionEffects(delta);

  elapsed += delta;
  const updatedScore = Math.floor(elapsed) + scoreBonus;
  if (updatedScore !== score) {
    score = updatedScore;
    scoreLabel.textContent = score;
  }

  updateMovingPlatforms();
  updateRotatingObstacles();

  let inputX = Number(keys.has('ArrowRight') || keys.has('d') || keys.has('D') || touchDirections.has('right'))
    - Number(keys.has('ArrowLeft') || keys.has('a') || keys.has('A') || touchDirections.has('left'));
  let inputY = Number(keys.has('ArrowDown') || keys.has('s') || keys.has('S') || touchDirections.has('down'))
    - Number(keys.has('ArrowUp') || keys.has('w') || keys.has('W') || touchDirections.has('up'));

  if (pointerHeld && pointerX !== null && pointerY !== null) {
    const dx = pointerX - player.x;
    const dy = pointerY - player.y;
    const distance = Math.hypot(dx, dy);
    inputX = distance > 5 ? dx / distance : 0;
    inputY = distance > 5 ? dy / distance : 0;
  } else if (inputX !== 0 && inputY !== 0) {
    inputX *= Math.SQRT1_2;
    inputY *= Math.SQRT1_2;
  }

  if (Math.hypot(inputX, inputY) > 0.1) {
    movementSoundTimer -= delta;
    if (movementSoundTimer <= 0) {
      playMovementSound(inputX, inputY);
      movementSoundTimer = 0.24;
    }
  } else {
    movementSoundTimer = 0;
  }

  const acceleration = player.speed * 9;
  player.vx += inputX * acceleration * delta;
  player.vy += inputY * acceleration * delta;
  const friction = Math.exp(-7 * delta);
  player.vx *= friction;
  player.vy *= friction;
  player.vx += gravityX * delta;
  player.vy += gravityY * delta;
  const velocity = Math.hypot(player.vx, player.vy);
  if (velocity > player.speed) {
    player.vx = player.vx / velocity * player.speed;
    player.vy = player.vy / velocity * player.speed;
  }
  movePlayerAxis('x', player.vx * delta);
  movePlayerAxis('y', player.vy * delta);
  constrainPlayer();
  updatePlayerAnimation(inputX, inputY, delta);
  if (checkHazardCollisions()) return;
  updateColorPickups(delta);
  updateStarPickups(delta);
  if (levelMatchIndex >= levelTargetSequence.length && playerOverlapsRect(finishPoint)) {
    completeLevel();
  }
}

function render(time) {
  drawBackground(time);
  for (const meteor of meteors) drawMeteor(meteor);
  drawPlayer(time);
  drawCollectionEffects();
}

function gameLoop(time) {
  animationFrameId = null;
  const delta = Math.min((time - (lastFrame || time)) / 1000, 0.04);
  lastFrame = time;
  update(delta);
  if (state === 'playing' || renderPending) {
    render(time);
    renderPending = false;
  }
  if (state === 'playing' || renderPending) scheduleGameLoop();
}

function scheduleGameLoop() {
  if (animationFrameId === null) animationFrameId = requestAnimationFrame(gameLoop);
}

playButton.addEventListener('click', playSelectedLevel);
levelSelectionButton.addEventListener('click', () => showScreenPanel('level-selection-panel'));
instructionsButton.addEventListener('click', () => showScreenPanel('instructions-panel'));
soundSettingsButton.addEventListener('click', () => showScreenPanel('sound-settings-panel'));
document.querySelector('#level-selection-back').addEventListener('click', () => showScreenPanel('main-menu-panel'));
document.querySelector('#instructions-back').addEventListener('click', () => showScreenPanel('main-menu-panel'));
document.querySelector('#sound-settings-back').addEventListener('click', () => showScreenPanel('main-menu-panel'));
soundSettingsToggleButton.addEventListener('click', toggleSound);
resumeButton.addEventListener('click', resumeGame);
restartButton.addEventListener('click', restartGame);
pauseButton.addEventListener('click', pauseGame);
for (const button of levelSelectButtons) {
  button.addEventListener('click', () => startGame(Number(button.dataset.level)));
}
soundToggleButton.addEventListener('click', toggleSound);
gravityButton.addEventListener('click', cycleGravityDirection);
window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeGame();
    else showScreenPanel('main-menu-panel');
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) event.preventDefault();
  if (state === 'playing' && gravityKeyDirections[event.key]) setGravityDirection(gravityKeyDirections[event.key]);
  if (state === 'playing') keys.add(event.key);
  if ((event.key === ' ' || event.key === 'Enter') && event.target === document.body
    && ['ready', 'over', 'complete'].includes(state)) playSelectedLevel();
});
window.addEventListener('keyup', (event) => keys.delete(event.key));
window.addEventListener('blur', () => {
  keys.clear();
  pointerHeld = false;
  pointerX = null;
  pointerY = null;
  touchDirections.clear();
});

canvas.addEventListener('pointerdown', (event) => {
  if (state !== 'playing') return;
  pointerHeld = true;
  canvas.setPointerCapture(event.pointerId);
  pointerX = event.offsetX;
  pointerY = event.offsetY;
});
canvas.addEventListener('pointermove', (event) => {
  if (pointerHeld) {
    pointerX = event.offsetX;
    pointerY = event.offsetY;
  }
});
canvas.addEventListener('pointerup', () => {
  pointerHeld = false;
  pointerX = null;
  pointerY = null;
});
canvas.addEventListener('pointercancel', () => {
  pointerHeld = false;
  pointerX = null;
  pointerY = null;
});

document.querySelectorAll('.move-button').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    touchDirections.add(button.dataset.direction);
    button.setPointerCapture(event.pointerId);
  });
  const release = () => { touchDirections.delete(button.dataset.direction); };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});

resizeCanvas();
