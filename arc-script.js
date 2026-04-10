let rows, cols, minesCount;
let field = [];
let flagsLeft;
let gameContainer = document.getElementById('game');
let mineCounter = document.getElementById('mine-count');
let flagCounter = document.getElementById('flag-count');
let difficulty = document.getElementById('difficulty');
let themeToggle = document.getElementById('theme-toggle');
let gameTitle = document.querySelector('.game-title');

let gameEndInterval = null;

const isTouchDevice = () => ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
const isMobilePortrait = () => window.innerWidth <= 600 && window.innerHeight > window.innerWidth;

function getGridConfig() {
  const w = window.innerWidth;
  const portrait = isMobilePortrait();
  const diff = difficulty.value;

  // Portrait mobile: swap so field is taller than wide
  if (portrait) {
    if (diff === 'easy')   return { rows: 14, cols: 9,  mines: 18 };
    if (diff === 'medium') return { rows: 20, cols: 11, mines: 36 };
    return                        { rows: 26, cols: 13, mines: 60 };
  }

  // Landscape / tablet / desktop
  if (diff === 'easy') {
    if (w <= 600)  return { rows: 9,  cols: 14, mines: 18 };
    if (w <= 900)  return { rows: 10, cols: 14, mines: 18 };
    return                { rows: 10, cols: 15, mines: 20 };
  } else if (diff === 'medium') {
    if (w <= 600)  return { rows: 11, cols: 18, mines: 30 };
    if (w <= 900)  return { rows: 13, cols: 19, mines: 35 };
    return                { rows: 14, cols: 22, mines: 40 };
  } else {
    if (w <= 600)  return { rows: 13, cols: 22, mines: 50 };
    if (w <= 900)  return { rows: 16, cols: 25, mines: 65 };
    return                { rows: 18, cols: 30, mines: 80 };
  }
}

function startGame() {
  if (gameEndInterval) {
    clearInterval(gameEndInterval);
    gameEndInterval = null;
  }
  gameTitle.classList.remove('game-ended');
  gameTitle.textContent = 'Minesweeper';

  const cfg = getGridConfig();
  rows = cfg.rows;
  cols = cfg.cols;
  minesCount = cfg.mines;

  flagsLeft = minesCount;
  mineCounter.innerHTML = `${minesCount}  <span class="emoji-icon">💣</span>`;
  flagCounter.innerHTML = `<span class="emoji-icon">🚩</span>  ${flagsLeft}`;

  createField();
  drawField();
}

function createField() {
  field = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      mine: false, open: false, count: 0, flag: false
    }))
  );

  let placed = 0;
  while (placed < minesCount) {
    let x = Math.floor(Math.random() * cols);
    let y = Math.floor(Math.random() * rows);
    if (!field[y][x].mine) {
      field[y][x].mine = true;
      placed++;
    }
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!field[y][x].mine) {
        field[y][x].count = getMineCount(x, y);
      }
    }
  }
}

function getMineCount(x, y) {
  let count = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      let nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && field[ny][nx].mine) {
        count++;
      }
    }
  }
  return count;
}

function drawField() {
  gameContainer.innerHTML = '';
  let board = document.createElement('div');
  board.classList.add('board');
  // Temporarily append so we can measure after styles apply
  gameContainer.appendChild(board);

  // Measure the actual available space inside #game using the real container rect
  const gameRect = gameContainer.getBoundingClientRect();
  const availableWidth  = gameRect.width  - 20;  // small safety margin
  const availableHeight = gameRect.height - 20;

  const boardPadding = window.innerWidth <= 600 ? 8 : 10;
  const boardGap     = window.innerWidth <= 600 ? 3 : 4;
  const boardBorder  = window.innerWidth <= 600 ? 3 : 5; // matches CSS border-width

  const innerW = availableWidth  - boardPadding * 2 - boardBorder * 2 - (cols - 1) * boardGap;
  const innerH = availableHeight - boardPadding * 2 - boardBorder * 2 - (rows - 1) * boardGap;

  let cellSize = Math.min(Math.floor(innerW / cols), Math.floor(innerH / rows));

  const minCell = window.innerWidth <= 380 ? 20 : window.innerWidth <= 600 ? 24 : 25;
  cellSize = Math.max(cellSize, minCell);

  board.style.gridTemplateColumns = `repeat(${cols}, ${cellSize}px)`;
  board.style.gridTemplateRows    = `repeat(${rows}, ${cellSize}px)`;
  board.style.gap     = `${boardGap}px`;
  board.style.padding = `${boardPadding}px`;

  // Font sizes derived from actual cell pixel size
  const numFontSize   = Math.round(cellSize * 0.55) + 'px'; // digits
  const emojiFontSize = Math.round(cellSize * 0.62) + 'px'; // 💣 🚩
  // Store on board so openCell/toggleFlag can read them
  board.dataset.numFont   = numFontSize;
  board.dataset.emojiFont = emojiFontSize;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let cell = document.createElement('div');
      cell.classList.add('cell');
      cell.setAttribute('data-x', x);
      cell.setAttribute('data-y', y);
      cell.style.fontSize = numFontSize;

      let data = field[y][x];
      if (data.open) {
        cell.classList.add('open');
        if (data.mine) {
          cell.style.fontSize = emojiFontSize;
          cell.innerHTML = '<span class="cell-emoji-icon-mine">💣</span>';
          cell.classList.add('mine');
        } else if (data.count > 0) {
          cell.textContent = data.count;
          cell.setAttribute('data-count', data.count);
        }
      } else if (data.flag) {
        cell.style.fontSize = emojiFontSize;
        cell.classList.add('flag', 'flagged-bg');
        cell.innerHTML = '<span class="cell-emoji-icon">🚩</span>';
      }

      cell.addEventListener('click', () => openCell(x, y));
      cell.addEventListener('contextmenu', e => { e.preventDefault(); toggleFlag(x, y); });

      if (isTouchDevice()) addTouchHandlers(cell, x, y);

      board.appendChild(cell);
    }
  }
}

const LONG_PRESS_DURATION = 400;

function getBoardFonts() {
  const board = gameContainer.querySelector('.board');
  return board ? { num: board.dataset.numFont, emoji: board.dataset.emojiFont } : { num: '14px', emoji: '16px' };
}



function addTouchHandlers(cell, x, y) {
  let pressTimer = null;
  let didLongPress = false;

  cell.addEventListener('touchstart', () => {
    didLongPress = false;
    cell.classList.add('long-press-active');
    pressTimer = setTimeout(() => {
      didLongPress = true;
      cell.classList.remove('long-press-active');
      if (navigator.vibrate) navigator.vibrate(40);
      toggleFlag(x, y);
    }, LONG_PRESS_DURATION);
  }, { passive: true });

  cell.addEventListener('touchend', () => {
    clearTimeout(pressTimer);
    cell.classList.remove('long-press-active');
    if (!didLongPress) openCell(x, y);
    didLongPress = false;
  });

  cell.addEventListener('touchmove', () => {
    clearTimeout(pressTimer);
    cell.classList.remove('long-press-active');
    didLongPress = true;
  }, { passive: true });

  cell.addEventListener('touchcancel', () => {
    clearTimeout(pressTimer);
    cell.classList.remove('long-press-active');
    didLongPress = true;
  });
}

function openCell(x, y) {
  let cell = field[y][x];
  if (cell.open || cell.flag) return;
  cell.open = true;

  const cellElement = gameContainer.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
  if (!cellElement) return;

  if (cell.mine) {
    const { emoji } = getBoardFonts();
    cellElement.style.fontSize = emoji;
    cellElement.innerHTML = '<span class="cell-emoji-icon-mine">💣</span>';
    cellElement.classList.add('mine', 'open');
    revealAll();
    endGame("lose");
    return;
  }

  cellElement.classList.add('open');
  if (cell.count > 0) {
    cellElement.textContent = cell.count;
    cellElement.setAttribute('data-count', cell.count);
  } else {
    cellElement.textContent = '';
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        let nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !field[ny][nx].open && !field[ny][nx].flag) {
          openCell(nx, ny);
        }
      }
    }
  }
  checkWin();
}

function toggleFlag(x, y) {
  let cell = field[y][x];
  if (cell.open) return;

  const cellElement = gameContainer.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
  if (!cellElement) return;

  if (cell.flag) {
    cell.flag = false;
    flagsLeft++;
    const { num } = getBoardFonts();
    cellElement.style.fontSize = num;
    cellElement.classList.remove('flag', 'flagged-bg');
    cellElement.textContent = '';
  } else if (flagsLeft > 0) {
    cell.flag = true;
    flagsLeft--;
    const { emoji } = getBoardFonts();
    cellElement.style.fontSize = emoji;
    cellElement.classList.add('flag-pop-animate');
    cellElement.innerHTML = '<span class="cell-emoji-icon">🚩</span>';
    cellElement.addEventListener('animationend', function handler() {
      cellElement.classList.remove('flag-pop-animate');
      cellElement.classList.add('flagged-bg');
      cellElement.removeEventListener('animationend', handler);
    }, { once: true });
  }
  flagCounter.innerHTML = `<span class="emoji-icon">🚩</span> ${flagsLeft}`;
}

function revealAll() {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let cell = field[y][x];
      cell.open = true;
      const el = gameContainer.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
      if (el) {
        el.classList.add('open');
        el.classList.remove('flagged-bg', 'flag');
        if (cell.mine) {
          const { emoji } = getBoardFonts();
          el.style.fontSize = emoji;
          el.innerHTML = '<span class="cell-emoji-icon-mine">💣</span>';
          el.classList.add('mine');
        } else if (cell.count > 0) {
          el.textContent = cell.count;
          el.setAttribute('data-count', cell.count);
        } else {
          el.textContent = '';
        }
      }
    }
  }
}

function checkWin() {
  if (field.flat().every(c => c.mine || c.open)) endGame("win");
}

function endGame(outcome) {
  gameTitle.classList.add('game-ended');
  const msgs = {
    win:  ["You Win!",   "Tap to Play"],
    lose: ["Game Over!", "Tap to Play"]
  };
  const list = msgs[outcome];
  let i = 0;
  gameTitle.textContent = list[i];
  if (gameEndInterval) clearInterval(gameEndInterval);
  gameEndInterval = setInterval(() => {
    i = (i + 1) % list.length;
    gameTitle.textContent = list[i];
  }, 1500);
}

gameTitle.addEventListener('click', () => {
  if (gameTitle.classList.contains('game-ended')) startGame();
});

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  themeToggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
});

difficulty.addEventListener('change', startGame);

let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(startGame, 150);
});

startGame();
