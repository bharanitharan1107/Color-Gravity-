const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');
const screen = document.querySelector('#screen');
const playButton = document.querySelector('#play-button');
const scoreLabel = document.querySelector('#score');
const bestLabel = document.querySelector('#best-score');
const screenEyebrow = document.querySelector('#screen-eyebrow');
const screenTitle = document.querySelector('#screen-title');
const screenCopy = document.querySelector('#screen-copy');

const keys = new Set();
const meteors = [];
let stars = [];
let width = 0;
let height = 0;
let pixelRatio = 1;
let player;
let state = 'ready';
let score = 0;
let bestScore = readBestScore();
let elapsed = 0;
let spawnTimer = 0;
let lastFrame = 0;
let pointerHeld = false;
let pointerX = null;
let buttonDirection = 0;

bestLabel.textContent = bestScore;

function readBestScore() {
  try {
    return Number(localStorage.getItem('starfall-best')) || 0;
  } catch (error) {
    console.warn('Could not read the saved best score.', error);
    return 0;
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
  const rect = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  stars = Array.from({ length: Math.round(width * height / 4200) }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: Math.random() * 1.3 + 0.3,
    phase: Math.random() * Math.PI * 2
  }));
  if (player) {
    player.x = Math.min(Math.max(player.x, player.radius), width - player.radius);
    player.y = height - Math.max(65, height * 0.15);
  }
}

function startGame() {
  state = 'playing';
  score = 0;
  elapsed = 0;
  spawnTimer = 0.35;
  meteors.length = 0;
  player = {
    x: width / 2,
    y: height - Math.max(65, height * 0.15),
    radius: Math.max(11, Math.min(15, width * 0.022)),
    speed: Math.max(260, width * 0.55)
  };
  scoreLabel.textContent = '0';
  screen.classList.add('is-hidden');
}

function endGame() {
  state = 'over';
  if (score > bestScore) {
    bestScore = score;
    bestLabel.textContent = bestScore;
    saveBestScore();
  }
  screenEyebrow.textContent = 'NICE RUN, PILOT';
  screenTitle.innerHTML = 'You lasted<br><span>' + score + ' seconds.</span>';
  screenCopy.textContent = 'The meteor shower got you. Ready to take another orbit?';
  playButton.innerHTML = 'PLAY AGAIN <span aria-hidden="true">→</span>';
  screen.classList.remove('is-hidden');
}

function drawBackground(time) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#11152b');
  gradient.addColorStop(0.55, '#0c1022');
  gradient.addColorStop(1, '#17112a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.72, height * 0.28, 0, width * 0.72, height * 0.28, width * 0.65);
  glow.addColorStop(0, 'rgba(95, 73, 164, 0.17)');
  glow.addColorStop(1, 'rgba(95, 73, 164, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  for (const star of stars) {
    const alpha = 0.3 + (Math.sin(time * 0.0015 + star.phase) + 1) * 0.28;
    ctx.fillStyle = 'rgba(222, 220, 255, ' + alpha + ')';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer() {
  if (!player) return;
  const { x, y, radius } = player;
  const flame = 5 + Math.sin(elapsed * 18) * 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = '#b7a4ff';
  ctx.shadowBlur = 20;

  ctx.fillStyle = '#f4c77c';
  ctx.beginPath();
  ctx.moveTo(-radius * 0.38, radius * 0.55);
  ctx.lineTo(0, radius + flame);
  ctx.lineTo(radius * 0.38, radius * 0.55);
  ctx.closePath();
  ctx.fill();

  const shipGradient = ctx.createLinearGradient(0, -radius, 0, radius);
  shipGradient.addColorStop(0, '#ffffff');
  shipGradient.addColorStop(1, '#9d86ff');
  ctx.fillStyle = shipGradient;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(radius * 0.9, -radius * 0.1, radius * 0.75, radius * 0.75);
  ctx.lineTo(0, radius * 0.48);
  ctx.lineTo(-radius * 0.75, radius * 0.75);
  ctx.quadraticCurveTo(-radius * 0.9, -radius * 0.1, 0, -radius);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#8474d8';
  ctx.beginPath();
  ctx.ellipse(0, -radius * 0.1, radius * 0.22, radius * 0.31, 0, 0, Math.PI * 2);
  ctx.fill();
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

function update(delta) {
  if (state !== 'playing') return;

  elapsed += delta;
  score = Math.floor(elapsed);
  scoreLabel.textContent = score;

  const left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A') || buttonDirection < 0;
  const right = keys.has('ArrowRight') || keys.has('d') || keys.has('D') || buttonDirection > 0;
  if (left !== right) {
    player.x += (right ? 1 : -1) * player.speed * delta;
  }
  if (pointerHeld && pointerX !== null) {
    player.x += (pointerX - player.x) * Math.min(1, delta * 12);
  }
  player.x = Math.max(player.radius + 3, Math.min(width - player.radius - 3, player.x));

  spawnTimer -= delta;
  if (spawnTimer <= 0) {
    spawnMeteor();
    spawnTimer = Math.max(0.22, 0.85 - elapsed * 0.012) * (0.72 + Math.random() * 0.55);
  }

  for (let i = meteors.length - 1; i >= 0; i--) {
    const meteor = meteors[i];
    meteor.y += meteor.speed * delta;
    meteor.x += meteor.drift * delta;
    meteor.rotation += delta * 0.3;

    const dx = meteor.x - player.x;
    const dy = meteor.y - player.y;
    const collisionDistance = meteor.radius * 0.78 + player.radius * 0.64;
    if (dx * dx + dy * dy < collisionDistance * collisionDistance) {
      endGame();
      return;
    }
    if (meteor.y - meteor.length > height + 10) meteors.splice(i, 1);
  }
}

function render(time) {
  drawBackground(time);
  for (const meteor of meteors) drawMeteor(meteor);
  drawPlayer();
}

function gameLoop(time) {
  const delta = Math.min((time - (lastFrame || time)) / 1000, 0.04);
  lastFrame = time;
  update(delta);
  render(time);
  requestAnimationFrame(gameLoop);
}

playButton.addEventListener('click', startGame);
window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  keys.add(event.key);
  if ((event.key === ' ' || event.key === 'Enter') && state !== 'playing') startGame();
});
window.addEventListener('keyup', (event) => keys.delete(event.key));
window.addEventListener('blur', () => {
  keys.clear();
  pointerHeld = false;
  buttonDirection = 0;
});

canvas.addEventListener('pointerdown', (event) => {
  if (state !== 'playing') return;
  pointerHeld = true;
  canvas.setPointerCapture(event.pointerId);
  pointerX = event.offsetX;
});
canvas.addEventListener('pointermove', (event) => {
  if (pointerHeld) pointerX = event.offsetX;
});
canvas.addEventListener('pointerup', () => {
  pointerHeld = false;
  pointerX = null;
});
canvas.addEventListener('pointercancel', () => {
  pointerHeld = false;
  pointerX = null;
});

document.querySelectorAll('.move-button').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    buttonDirection = Number(button.dataset.direction);
    button.setPointerCapture(event.pointerId);
  });
  const release = () => { buttonDirection = 0; };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});

resizeCanvas();
requestAnimationFrame(gameLoop);
