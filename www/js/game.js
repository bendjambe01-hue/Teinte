
const PALETTES = [
  ['#ef4444', '#f5c518', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'],
  ['#ff8a65', '#ffd54f', '#81c784', '#4dd0e1', '#7986cb', '#f06292'],
  ['#e76f51', '#e9c46a', '#2a9d8f', '#264653', '#9b5de5', '#f15bb5'],
  ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#f72585']
];

let COLORS = PALETTES[0];
const OBSTACLE = -1;
const SYM = ['●', '▲', '■', '◆', '★', '✚'];
const $ = id => document.getElementById(id);
// Système sonore de Teinte
let soundEnabled = true;
let audioContext = null;

function playTone(frequency, duration, type = 'sine') {
  if (!soundEnabled) return;

  try {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;

    if (!audioContext) {
      audioContext = new AudioEngine();
    }

    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.12, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (e) {}
}

function playVictorySound() {
  playTone(523, 0.2);
  setTimeout(() => playTone(659, 0.2), 180);
  setTimeout(() => playTone(784, 0.3), 360);
}

const DIFFICULTIES = {
  debutant: { name: 'Débutant', size: 0, colors: 0, margin: 4 },
  amateur: { name: 'Amateur', size: 1, colors: 0, margin: 3 },
  expert: { name: 'Expert', size: 1, colors: 1, margin: 2 },
  professionnel: { name: 'Professionnel', size: 2, colors: 1, margin: 1 }
};

const SEASONS = [
  { name: 'Découverte', start: 1, end: 20 },
  { name: 'Nouveaux horizons', start: 21, end: 40 },
  { name: 'Mystères', start: 41, end: 60 },
  { name: 'Maîtrise', start: 61, end: 80 }
];

const DIFFICULTY_KEYS = Object.keys(DIFFICULTIES);

let currentDifficulty = 'debutant';
let profiles = {};
let L = 1, daily = false, hint = -1;
let n = 5, k = 3, g = [], moves = 0, limit = 0, par = 0;
let over = false;
let currentScreen = 'home';

function newProfile() {
  return { max: 1, stars: {}, hints: 3, streak: 0, last: '' };
}

for (const key of DIFFICULTY_KEYS) profiles[key] = newProfile();

function readJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch (e) {
    return null;
  }
}

function saveProfiles() {
  try {
    localStorage.setItem('teinte_progression_v2', JSON.stringify(profiles));
  } catch (e) {}
}

function saveAllGames() {
  try {
    localStorage.setItem('teinte_parties_v2', JSON.stringify(savedGames));
  } catch (e) {}
}

let savedGames = readJSON('teinte_parties_v2') || {};

function migrateOldProgress() {
  const old = readJSON('teinte');
  if (!old) return;

  const p = profiles.debutant;
  p.max = Math.max(1, Math.min(81, Number(old.max) || 1));
  p.stars = old.stars && typeof old.stars === 'object' ? old.stars : {};
  p.hints = Number.isFinite(old.hints) ? old.hints : 3;
  p.streak = Number(old.streak) || 0;
  p.last = old.last || '';
}

const existingProfiles = readJSON('teinte_progression_v2');

if (existingProfiles) {
  for (const key of DIFFICULTY_KEYS) {
    if (existingProfiles[key]) {
      profiles[key] = Object.assign(newProfile(), existingProfiles[key]);
    }
  }
} else {
  migrateOldProgress();
  saveProfiles();
}

const oldGame = readJSON('teinte_partie');
if (!savedGames.debutant && oldGame && Array.isArray(oldGame.grid)) {
  savedGames.debutant = Object.assign({}, oldGame, { difficulty: 'debutant' });
  saveAllGames();
}

function profile() {
  return profiles[currentDifficulty];
}

function showScreen(name) {
  currentScreen = name;
  document.querySelectorAll('.screen').forEach(screen => {
    screen.hidden = screen.id !== name;
  });
}

function seasonOf(level) {
  return Math.min(3, Math.floor((level - 1) / 20));
}

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function done(a) {
  const playable = a.filter(v => v !== -1);

  return playable.length > 0 &&
    playable.every(v => v === playable[0]);
}

function rng(seed) {
  return function() {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function flood(a, color) {
  const old = a[0];
  if (old === color) return;

  const stack = [0];
  a[0] = color;

  while (stack.length) {
    const i = stack.pop();
    const x = i % n;
    const y = Math.floor(i / n);

    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const X = x + dx;
      const Y = y + dy;

      if (X < 0 || Y < 0 || X >= n || Y >= n) continue;

      const j = Y * n + X;
    if (a[j] === old && a[j] !== OBSTACLE) {
        a[j] = color;
        stack.push(j);
      }
    }
  }
}

function regionSize(a) {
  const color = a[0];
  const seen = new Set([0]);
  const stack = [0];

  while (stack.length) {
    const i = stack.pop();
    const x = i % n;
    const y = Math.floor(i / n);

    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const X = x + dx;
      const Y = y + dy;

      if (X < 0 || Y < 0 || X >= n || Y >= n) continue;

      const j = Y * n + X;
     if (!seen.has(j) && a[j] === color && a[j] !== OBSTACLE) {
        seen.add(j);
        stack.push(j);
      }
    }
  }

  return seen.size;
}

function boardIsConnected(a) {
  const playable = a.filter(v => v !== OBSTACLE).length;
  const seen = new Set([0]);
  const stack = [0];

  while (stack.length) {
    const i = stack.pop();
    const x = i % n;
    const y = Math.floor(i / n);

    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const X = x + dx;
      const Y = y + dy;

      if (X < 0 || Y < 0 || X >= n || Y >= n) continue;

      const j = Y * n + X;

      if (!seen.has(j) && a[j] !== OBSTACLE) {
        seen.add(j);
        stack.push(j);
      }
    }
  }

  return seen.size === playable;
}

function greedy(source) {
  const a = source.slice();
  let count = 0;

  while (!done(a) && count < 300) {
    let best = -1;
    let bestColor = 0;

    for (let c = 0; c < k; c++) {
      if (c === a[0]) continue;

      const test = a.slice();
      flood(test, c);
      const size = regionSize(test);

      if (size > best) {
        best = size;
        bestColor = c;
      }
    }

    flood(a, bestColor);
    count++;
  }

  return count;
}

function saveGame() {
  if (daily || over) return;

  savedGames[currentDifficulty] = {
    level: L,
    n,
    k,
    grid: g.slice(),
    moves,
    limit,
    par,
    daily: false,
    difficulty: currentDifficulty
  };

  saveAllGames();
}

function clearGame() {
  delete savedGames[currentDifficulty];
  saveAllGames();
}

function restoreGame(difficulty) {
  const s = savedGames[difficulty];
  if (!s || !Array.isArray(s.grid)) return false;

  if (!Number.isInteger(s.n) || s.n < 2 || s.n > 12) return false;
  if (s.grid.length !== s.n * s.n) return false;
  if (!Number.isInteger(s.level) || s.level < 1 || s.level > 80) return false;
  if (!Number.isInteger(s.moves) || s.moves < 0) return false;
  if (!Number.isInteger(s.k) || s.k < 2 || s.k > 6) return false;

  if (!s.grid.every(v =>
    Number.isInteger(v) &&
    (v === OBSTACLE || (v >= 0 && v < s.k))
  )) return false;

 L = s.level;
COLORS = PALETTES[Math.floor((L - 1) / 5) % PALETTES.length];
n = s.n;
  k = s.k;
  g = s.grid.slice();
  moves = s.moves;
  limit = Number(s.limit) || 20;
  par = Number(s.par) || 10;
  daily = false;
  hint = -1;
  over = false;

  return true;
}
function startLevel(level) {
  L = level;
  daily = false;
  hint = -1;
  over = false;

  const difficulty = DIFFICULTIES[currentDifficulty];
  const season = seasonOf(level);
  const withinSeason = (level - 1) % 20;
  // Changer de palette tous les 5 niveaux
COLORS = PALETTES[Math.floor((level - 1) / 5) % PALETTES.length];

// Taille du plateau : progression avec quelques variations
const sizePattern = [0, 0, 1, 0, 1, 2, 1, 0, 2, 1];

n = Math.min(
  12,
  5 + season + sizePattern[withinSeason % sizePattern.length] + difficulty.size
);

// Nombre de couleurs : alternance pour varier les défis
const colorPattern = [0, 1, 0, 1, 2, 1, 0, 2, 1, 0];

k = Math.min(
  6,
  3 + Math.floor(season / 2) + colorPattern[withinSeason % colorPattern.length] + difficulty.colors
);
g = Array.from(
  { length: n * n },
  () => Math.floor(Math.random() * k)
);

let obstacleCount = 0;

if (level >= 21 && level <= 30) obstacleCount = 1;
if (level >= 31 && level <= 40) obstacleCount = 2;
if (level >= 41 && level <= 60) obstacleCount = 3;
if (level >= 61) obstacleCount = 4 + Math.floor((level - 61) / 10);

if (obstacleCount > 0) {

  let placed = 0;
  let attempts = 0;

  while (placed < obstacleCount && attempts < 100) {
    attempts++;

    const index = Math.floor(Math.random() * g.length);

    if (index === 0 || g[index] === OBSTACLE) continue;

    const originalColor = g[index];
    g[index] = OBSTACLE;

    if (boardIsConnected(g)) {
      placed++;
    } else {
      g[index] = originalColor;
    }
  }
}

par = greedy(g);
limit = par + difficulty.margin;
moves = 0;

drawGame();
  $('board').classList.remove('level-transition');
void $('board').offsetWidth;
$('board').classList.add('level-transition');
saveGame();
showScreen('game');
}

function starsFor(level) {
  const count = profile().stars[level] || 0;

  const colors = [
    '☆',
    '<span class="star-bronze">★</span>',
    '<span class="star-silver">★</span>',
    '<span class="star-gold">★</span>'
  ];

  return Array.from({ length: 3 }, (_, i) =>
    i < count ? colors[count] : '☆'
  ).join('');
}

function drawGame() {
    $('msg').classList.remove('victory-message');
  const board = $('board');
  board.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
 board.innerHTML = g.map((v, index) =>
  v === OBSTACLE
    ? '<i class="obstacle" aria-label="Obstacle">⬟</i>'
    : '<i class="color-tile" style="background:' + COLORS[v] +
      ';animation-delay:' + (index * 12) + 'ms">' +
      SYM[v] + '</i>'
).join('');
  $('lvl').textContent = 'Niveau ' + L + ' · ' + DIFFICULTIES[currentDifficulty].name;
  $('mv').textContent = moves + ' / ' + limit;
  $('st').innerHTML = starsFor(L);
  $('prev').disabled = L <= 1;
  $('nextl').disabled = L >= profile().max || L >= 80;

  $('hint').textContent = '💡 Indice (' + profile().hints + ')';
  $('daily').textContent = '📅 Défi du jour';

  $('pal').innerHTML = Array.from({ length: k }, (_, c) =>
    '<button data-c="' + c + '"' +
    ' class="' +
    (c === hint ? 'hint ' : '') +
    (c === g[0] ? 'selected-color' : '') +
    '"' +
    ' style="background:' + COLORS[c] + '"' +
    ' aria-label="Couleur ' + (c + 1) + '"' +
    (c === g[0] || over ? ' disabled' : '') +
    '>' + SYM[c] + '</button>'
  ).join('');

  $('msg').innerHTML = '<p>Termine en ' + limit + ' coups ou moins.</p>' +
    '<button class="btn alt" id="restart">Recommencer</button>';

  $('restart').onclick = () => startLevel(L);
}

function play(color) {
  if (over || color === g[0]) return;

  playTone(420, 0.08);

  flood(g, color);
  moves++;
  hint = -1;

  const board = $('board');
  board.classList.remove('shake');
  void board.offsetWidth;
  board.classList.add('shake');
  if (done(g)) {
    over = true;
    clearGame();
    playVictorySound();
  
    const score = moves <= par ? 3 : moves <= par + 1 ? 2 : 1;
    const p = profile();

  if (score > (p.stars[L] || 0)) p.stars[L] = score;

const previousPosition = p.max;
p.max = Math.max(p.max, Math.min(81, L + 1));

sessionStorage.setItem(
  'teinte_pion_depart',
  String(previousPosition)
);

p.hints = Math.min(p.hints + 1, 9);
    saveProfiles();
    drawGame();

    $('msg').innerHTML =
      '<p><b>Bravo ! Niveau terminé !</b></p>' +
    '<p>' + starsFor(L) + '</p>' +
      '<button class="btn" id="continue">Continuer</button>' +
      '<button class="btn alt" id="again">Rejouer</button>';
    $('msg').classList.add('victory-message');

    const confettiColors = [
  '#ff595e',
  '#ffca3a',
  '#8ac926',
  '#1982c4',
  '#a855f7',
  '#f72585'
];

for (let i = 0; i < 35; i++) {
  const piece = document.createElement('span');
  piece.className = 'confetti';
  piece.style.left = Math.random() * 100 + '%';
  piece.style.backgroundColor =
    confettiColors[Math.floor(Math.random() * confettiColors.length)];
  piece.style.animationDelay = Math.random() * 0.8 + 's';

  $('msg').appendChild(piece);

  setTimeout(() => piece.remove(), 3500);
}

  $('again').onclick = () => startLevel(L);

$('continue').onclick = () => {
  if (L < 80) {
    const progress = profile().max;
    const nextSeason = seasonOf(Math.min(progress, 80));

    const savedPosition =
      sessionStorage.getItem('teinte_pion_depart');

    if (
      savedPosition !== null &&
      Number.isFinite(Number(savedPosition)) &&
      seasonOf(Math.min(Number(savedPosition), 80)) !== nextSeason
    ) {
      sessionStorage.setItem('teinte_pion_saison', 'true');
    }

    openLevels(nextSeason);
  } else {
    const index = DIFFICULTY_KEYS.indexOf(currentDifficulty);
    const nextDifficulty = DIFFICULTY_KEYS[index + 1];

    if (nextDifficulty) {
      alert(
        'Félicitations ! Tu as terminé les 80 niveaux de ' +
        DIFFICULTIES[currentDifficulty].name +
        ' ! La difficulté ' +
        DIFFICULTIES[nextDifficulty].name +
        ' est maintenant débloquée !'
      );

      currentDifficulty = nextDifficulty;

      sessionStorage.removeItem('teinte_pion_depart');
      sessionStorage.removeItem('teinte_pion_saison');

      saveProfiles();
      openLevels(0);
    } else {
      alert(
        'Félicitations ! Tu as terminé les 80 niveaux de Teinte ! ' +
        'Tu es un véritable maître des couleurs !'
      );

      showDifficulties();
    }
  }
};
    return;
  }

  if (moves >= limit) {
    over = true;
    clearGame();
    drawGame();

    $('msg').innerHTML =
      '<p>Plus de coups ! Essaie une autre stratégie.</p>' +
      '<button class="btn" id="retry">Réessayer</button>';

    $('retry').onclick = () => startLevel(L);
    return;
  }

  drawGame();
  saveGame();
}

function showSeasons() {
  const p = profile();
  const seasonList = $('season-list');
  seasonList.innerHTML = '';

  const seasonStyles = [
    { icon: '🌸', theme: 'spring', subtitle: 'Le début de l’aventure' },
    { icon: '☀️', theme: 'summer', subtitle: 'De nouveaux horizons' },
    { icon: '🍂', theme: 'autumn', subtitle: 'Explore les mystères' },
    { icon: '❄️', theme: 'winter', subtitle: 'Deviens maître des couleurs' }
  ];

  SEASONS.forEach((season, index) => {
    const unlocked = p.max >= season.start;
    const completed = p.max > season.end;
    const progress = Math.max(
      0,
      Math.min(20, p.max - season.start)
    );

    const style = seasonStyles[index];
    const button = document.createElement('button');

    button.className = 'btn choice season-card ' + style.theme;
    button.disabled = !unlocked;

    button.innerHTML = `
      <span class="season-icon">${style.icon}</span>
      <span class="season-content">
        <strong>Saison ${index + 1} – ${season.name}</strong>
        <small>${style.subtitle}</small>
        <small>Niveaux ${season.start} à ${season.end}</small>
        <span class="season-progress">
          <span style="width:${progress * 5}%"></span>
        </span>
        <small>${completed ? '✓ Saison terminée' :
          unlocked ? progress + ' / 20 niveaux terminés' :
          '🔒 Saison verrouillée'}</small>
      </span>
    `;

    button.onclick = () => openLevels(index);
    seasonList.appendChild(button);
  });

  showScreen('seasons');
}


function openLevels(seasonIndex) {
  const season = SEASONS[seasonIndex];
  const p = profile();
  const levelList = $('level-list');
  const pathLine = $('level-path-line');

  $('season-title').textContent =
    'Saison ' + (seasonIndex + 1) + ' – ' + season.name;

  levelList.innerHTML = '';
  pathLine.innerHTML = '';

  for (let level = season.start; level <= season.end; level++) {
    const unlocked = level <= p.max;
    const stars = p.stars[level] || 0;
    const completed = stars > 0;

    const button = document.createElement('button');
    button.className = 'btn choice level-card';

    const index = level - season.start;
    const row = Math.floor(index / 5);
    const position = index % 5;
    const column = row % 2 === 0 ? position : 4 - position;

    button.style.gridColumn = String(column + 1);
    button.style.gridRow = String(row + 1);

    if (!unlocked) {
      button.classList.add('level-locked');
      button.disabled = true;
      button.innerHTML =
        '<span class="level-number">🔒 Niveau ' + level + '</span>';
    } else {
      button.classList.add(
        completed ? 'level-completed' : 'level-available'
      );

      button.innerHTML =
        '<span class="level-number">' +
        (completed ? '🏆 ' : '🎨 ') +
        'Niveau ' + level +
        '</span>' +
        '<span class="level-stars">' + starsFor(level) + '</span>';

     button.onclick = () => {
  const saved = savedGames[currentDifficulty];

  if (saved && saved.level === level && restoreGame(currentDifficulty)) {
    drawGame();
    showScreen('game');
  } else {
    startLevel(level);
  }
};
    }

    levelList.appendChild(button);
  }

  showScreen('levels');

  requestAnimationFrame(() => {
    const buttons = Array.from(
      levelList.querySelectorAll('.level-card')
    );

    if (buttons.length < 2) return;

    const wrapper = $('level-path');
    const rect = wrapper.getBoundingClientRect();

    pathLine.setAttribute('viewBox', '0 0 ' + rect.width + ' ' + rect.height);
    pathLine.setAttribute('preserveAspectRatio', 'none');

    const points = buttons.map(button => {
      const r = button.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - rect.left,
        y: r.top + r.height / 2 - rect.top
      };
    });

    let d = 'M ' + points[0].x + ' ' + points[0].y;

 for (let i = 1; i < points.length; i++) {
  const previous = points[i - 1];
  const current = points[i];

  const middleX = (previous.x + current.x) / 2;
  const middleY = (previous.y + current.y) / 2;
  const bend = i % 2 === 0 ? 14 : -14;

  if (Math.abs(current.y - previous.y) < 1) {
    d += ' Q ' + middleX + ' ' + (middleY + bend) +
         ' ' + current.x + ' ' + current.y;
  } else {
    d += ' Q ' + (middleX + bend) + ' ' + middleY +
         ' ' + current.x + ' ' + current.y;
  }
}
    pathLine.innerHTML =
      '<path d="' + d + '" fill="none" ' +
      'stroke="#b9a7ed" stroke-width="5" ' +
      'stroke-linecap="round" stroke-linejoin="round"/>';

    const pawnIndex = Math.max(
      0,
      Math.min(points.length - 1, p.max - season.start)
    );

   const pawnPoint = points[pawnIndex];

const savedPosition = sessionStorage.getItem('teinte_pion_depart');

const previousPosition = savedPosition === null
  ? NaN
  : Number(savedPosition);

const seasonChange =
  sessionStorage.getItem('teinte_pion_saison') === 'true';

const canAnimate =
  Number.isFinite(previousPosition) &&
  (
    (previousPosition >= season.start &&
     previousPosition <= season.end) ||
    seasonChange
  );
let animation = '';

if (canAnimate) {
  const startIndex = Math.max(
    0,
    Math.min(points.length - 1, previousPosition - season.start)
  );
const startPoint = points[startIndex];

const dx = startPoint.x - pawnPoint.x;
const dy = startPoint.y - pawnPoint.y;

if (seasonChange) {
  animation =
    '<animateTransform attributeName="transform" ' +
    'type="translate" from="0 -35" to="0 0" ' +
    'dur="0.8s" fill="freeze"/>';
} else if (startIndex !== pawnIndex) {
  animation =
    '<animateTransform attributeName="transform" ' +
    'type="translate" ' +
    'from="' + dx + ' ' + dy + '" ' +
    'to="0 0" dur="1.5s" ' +
    'calcMode="spline" ' +
    'keyTimes="0;1" ' +
    'keySplines="0.4 0 0.2 1" ' +
    'fill="freeze"/>';
}
}

pathLine.innerHTML +=
  '<g class="player-pawn">' +
  animation +
 '<circle cx="' + pawnPoint.x + '" cy="' +
  (pawnPoint.y - 29) +
  '" r="10" fill="#ff9f1c" stroke="#fff" stroke-width="3"/>' +
  '<circle cx="' + pawnPoint.x + '" cy="' +
  (pawnPoint.y - 10) +
  '" r="14" fill="#ff9f1c" stroke="#fff" stroke-width="3"/>' +
  '</g>';

sessionStorage.removeItem('teinte_pion_depart');
sessionStorage.removeItem('teinte_pion_saison');
  });
}

function showDifficulties() {
  const buttons = $('difficulty').querySelectorAll('[data-difficulty]');

  buttons.forEach(button => {
    const index = DIFFICULTY_KEYS.indexOf(button.dataset.difficulty);
    const unlocked = index === 0 ||
      profiles[DIFFICULTY_KEYS[index - 1]].max >= 81;

    button.disabled = !unlocked;

    const name = DIFFICULTIES[button.dataset.difficulty].name;
    button.textContent = unlocked ? name : '🔒 ' + name;
  });

  showScreen('difficulty');
}

function chooseDifficulty(key) {
  const index = DIFFICULTY_KEYS.indexOf(key);

  if (index === -1) return;

  if (index > 0) {
    const previousDifficulty = DIFFICULTY_KEYS[index - 1];
    const previousProgress = profiles[previousDifficulty];

    if (!previousProgress || previousProgress.max < 81) {
      return;
    }
  }

 currentDifficulty = key;
saveProfiles();

showSeasons();
}

$('start').onclick = showWorldMap;
function showWorldMap() {
  const buttons = $('world-list').querySelectorAll('[data-world]');

  buttons.forEach(button => {
    const index = DIFFICULTY_KEYS.indexOf(button.dataset.world);
    const unlocked = index === 0 ||
      profiles[DIFFICULTY_KEYS[index - 1]].max >= 81;

    button.disabled = !unlocked;

    const name = DIFFICULTIES[button.dataset.world].name;
    button.innerHTML = `${unlocked ? '🌍' : '🔒'} Monde ${name}<small>80 niveaux</small>`;
  });

  showScreen('world-map');
}

$('world-map').querySelector('.back').onclick = () => showScreen('home');
$('world-list').querySelectorAll('[data-world]').forEach(button => {
  button.onclick = () => {
    if (button.disabled) return;
    chooseDifficulty(button.dataset.world);
  };
});
$('settings').onclick = () => showScreen('settings-screen');
$('sound-toggle').onclick = () => {
  soundEnabled = !soundEnabled;
  $('sound-toggle').textContent = soundEnabled
    ? '🔊 Son activé'
    : '🔇 Son désactivé';
};

$('difficulty').querySelectorAll('[data-difficulty]').forEach(button => {
  button.onclick = () => chooseDifficulty(button.dataset.difficulty);
});

$('difficulty').querySelector('.back').onclick = () => showScreen('home');
$('seasons').querySelector('.back').onclick = showDifficulties;
$('levels').querySelector('.back').onclick = showSeasons;
$('settings-screen').querySelector('.back').onclick = () => showScreen('home');

$('menu').onclick = () => {
  saveGame();
  showScreen('home');
};

$('pal').onclick = event => {
  const button = event.target.closest('button[data-c]');
  if (button) play(Number(button.dataset.c));
};

$('prev').onclick = () => {
  if (L > 1) startLevel(L - 1);
};

$('nextl').onclick = () => {
  if (L < profile().max && L < 80) startLevel(L + 1);
};

$('hint').onclick = () => {
  if (over) return;

  if (profile().hints <= 0) {
    $('msg').innerHTML = '<p>Tu n’as plus d’indices. Termine un niveau pour en gagner un autre !</p>';
    return;
  }

  let best = -1;
  let bestColor = -1;

  for (let c = 0; c < k; c++) {
   if (c === g[0]) continue;

    const test = g.slice();
    flood(test, c);
    const size = regionSize(test);

    if (size > best) {
      best = size;
      bestColor = c;
    }
  }

  if (bestColor >= 0) {
    profile().hints--;
    saveProfiles();
    hint = bestColor;
    drawGame();
    $('msg').innerHTML = '<p>Essaie la couleur entourée !</p>' +
      '<button class="btn alt" id="restart">Recommencer</button>';
    $('restart').onclick = () => startLevel(L);
  }
};

$('daily').onclick = () => {
  $('msg').innerHTML = '<p>Le défi du jour sera ajouté dans une prochaine mise à jour.</p>';
};

function boot() {
  const savedDifficulty = localStorage.getItem('teinte_difficulte');
  const savedIndex = DIFFICULTY_KEYS.indexOf(savedDifficulty);

  if (
    savedIndex >= 0 &&
    (savedIndex === 0 ||
      profiles[DIFFICULTY_KEYS[savedIndex - 1]].max >= 81)
  ) {
    currentDifficulty = savedDifficulty;
  } else {
    currentDifficulty = 'debutant';
  }

  openLevels(seasonOf(profile().max));
}

const originalSaveProfiles = saveProfiles;
saveProfiles = function() {
  try {
    localStorage.setItem('teinte_difficulte', currentDifficulty);
  } catch (e) {}
  originalSaveProfiles();
};

boot();

