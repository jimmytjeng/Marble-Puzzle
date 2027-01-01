const TILE_TYPES = {
  PURPLE: { name: 'PURPLE', color: '#9333ea', textCol: '#fff', nw: 'SE', ne: 'SW' },
  GREEN:  { name: 'GREEN',  color: '#16a34a', textCol: '#fff', nw: 'SW', ne: 'SE' },
  YELLOW: { name: 'YELLOW', color: '#ca8a04', textCol: '#fff', nw: 'SW', ne: 'SW' },
  ORANGE: { name: 'ORANGE', color: '#ea580c', textCol: '#fff', nw: 'SE', ne: 'SE' }
};


const TILE_COUNTS = { PURPLE: 3, GREEN: 3, YELLOW: 2, ORANGE: 2 };

const BOARD_COORDS = [
  {x: 200, y: 70,  row: 0, col: 0},
  {x: 155, y: 135, row: 1, col: 0},
  {x: 245, y: 135, row: 1, col: 1},
  {x: 110, y: 200, row: 2, col: 0},
  {x: 200, y: 200, row: 2, col: 1},
  {x: 290, y: 200, row: 2, col: 2},
  {x: 65,  y: 265, row: 3, col: 0},
  {x: 155, y: 265, row: 3, col: 1},
  {x: 245, y: 265, row: 3, col: 2},
  {x: 335, y: 265, row: 3, col: 3}
];

const TOP_LANES = [44, 88, 133, 178, 222, 267, 311, 356];
const BUCKET_X = [70, 135, 200, 265, 330];

let board = Array(10).fill(null);
let solution = Array(10).fill(null);
let locked = Array(10).fill(false);
let tray = [];
let selectedTrayIndex = null;
let selectedBoardIndex = null;
let showPathHint = false;
let showTileHint = false;
let currentLevel = 1;
let targetBuckets = [0, 0, 0, 0, 0];
let actualBuckets = [0, 0, 0, 0, 0];
let animatedMarbles = [];
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getTileSvgContent(t) {
  let paths = '';
  if (t === 'PURPLE') {
    paths = `
      <path d="M -16 -16 L 16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <path d="M 16 -16 L -16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="16" cy="16" r="2.5" fill="#0f172a"/>
      <circle cx="-16" cy="16" r="2.5" fill="#0f172a"/>
    `;
  } else if (t === 'GREEN') {
    paths = `
      <path d="M -16 -16 Q 0 0 -16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <path d="M 16 -16 Q 0 0 16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="-16" cy="16" r="2.5" fill="#0f172a"/>
      <circle cx="16" cy="16" r="2.5" fill="#0f172a"/>
    `;
  } else if (t === 'YELLOW') {
    paths = `
      <path d="M -16 -16 Q -16 0 -16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <path d="M 16 -16 Q 0 4 -16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="-16" cy="16" r="2.5" fill="#0f172a"/>
    `;
  } else if (t === 'ORANGE') {
    paths = `
      <path d="M 16 -16 Q 16 0 16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <path d="M -16 -16 Q 0 4 16 16" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="16" cy="16" r="2.5" fill="#0f172a"/>
    `;
  }
  return paths;
}

function initGame() {
  currentLevel = parseInt(document.getElementById('levelSelect').value) || 1;
  let pool = [];
  for (let [type, count] of Object.entries(TILE_COUNTS)) {
    for (let i = 0; i < count; i++) pool.push(type);
  }
  shuffle(pool);
  solution = [...pool];
  board = Array(10).fill(null);
  locked = Array(10).fill(false);

  let unlockedCount = Math.min(10, currentLevel + 1);
  let indices = Array.from({length: 10}, (_, i) => i);
  shuffle(indices);
  let unlockedIndices = indices.slice(0, unlockedCount);
  let lockedIndices = indices.slice(unlockedCount);

  tray = [];
  lockedIndices.forEach(i => {
    board[i] = solution[i];
    locked[i] = true;
  });
  unlockedIndices.forEach(i => {
    board[i] = null;
    locked[i] = false;
    tray.push(solution[i]);
  });
  shuffle(tray);

  selectedTrayIndex = null;
  showPathHint = false;
  showTileHint = false;
  document.getElementById('btnTogglePath').classList.remove('active');
  document.getElementById('btnToggleTile').classList.remove('active');
  actualBuckets = [0, 0, 0, 0, 0];
  
  let sim = runFullSimulation(solution);
  targetBuckets = [...sim.buckets];
  render();
  updateStatus(`Level ${currentLevel} loaded. Tap tray tile then board slot.`);
}

const TOP_LANE_MAP = [
  { laneIdx: 0, startX: TOP_LANES[0], targetSlot: 6, targetPort: 'NW' },
  { laneIdx: 1, startX: TOP_LANES[1], targetSlot: 3, targetPort: 'NW' },
  { laneIdx: 2, startX: TOP_LANES[2], targetSlot: 1, targetPort: 'NW' },
  { laneIdx: 3, startX: TOP_LANES[3], targetSlot: 0, targetPort: 'NW' },
  { laneIdx: 4, startX: TOP_LANES[4], targetSlot: 0, targetPort: 'NE' },
  { laneIdx: 5, startX: TOP_LANES[5], targetSlot: 2, targetPort: 'NE' },
  { laneIdx: 6, startX: TOP_LANES[6], targetSlot: 5, targetPort: 'NE' },
  { laneIdx: 7, startX: TOP_LANES[7], targetSlot: 9, targetPort: 'NE' }
];

function runFullSimulation(currentBoard) {
  let buckets = [0, 0, 0, 0, 0];
  let allPaths = [];
  let laneBuckets = [];

  TOP_LANE_MAP.forEach((lane) => {
    let startCoord = BOARD_COORDS[lane.targetSlot];
    let startPortX = lane.targetPort === 'NW' ? startCoord.x - 32 : startCoord.x + 32;
    let startPortY = startCoord.y;

    let pathPoints = [
      { x: lane.startX, y: 20 },
      { x: lane.startX, y: startPortY - 10 },
      { x: startPortX, y: startPortY }
    ];

    let currSlot = lane.targetSlot;
    let currPort = lane.targetPort;
    let assignedBucket = 0;

    while (currSlot !== null && currSlot !== undefined) {
      let tile = currentBoard[currSlot];
      let coord = BOARD_COORDS[currSlot];
      let exitPort = 'SW';
      let exitSlot = null;
      let exitPortSide = null;

      if (tile) {
        let def = TILE_TYPES[tile];
        exitPort = currPort === 'NW' ? def.nw : def.ne;
      } else {
        exitPort = currPort;
      }

      if (currSlot === 0) {
        if (exitPort === 'SW') { exitSlot = 1; exitPortSide = 'NE'; }
        else { exitSlot = 2; exitPortSide = 'NW'; }
      } else if (currSlot === 1) {
        if (exitPort === 'SW') { exitSlot = 3; exitPortSide = 'NE'; }
        else { exitSlot = 4; exitPortSide = 'NW'; }
      } else if (currSlot === 2) {
        if (exitPort === 'SW') { exitSlot = 4; exitPortSide = 'NE'; }
        else { exitSlot = 5; exitPortSide = 'NW'; }
      } else if (currSlot === 3) {
        if (exitPort === 'SW') { exitSlot = 6; exitPortSide = 'NE'; }
        else { exitSlot = 7; exitPortSide = 'NW'; }
      } else if (currSlot === 4) {
        if (exitPort === 'SW') { exitSlot = 7; exitPortSide = 'NE'; }
        else { exitSlot = 8; exitPortSide = 'NW'; }
      } else if (currSlot === 5) {
        if (exitPort === 'SW') { exitSlot = 8; exitPortSide = 'NE'; }
        else { exitSlot = 9; exitPortSide = 'NW'; }
      } else if (currSlot >= 6 && currSlot <= 9) {
        let bIdx = (currSlot === 6) ? (exitPort === 'SW' ? 0 : 1) :
                   (currSlot === 7) ? (exitPort === 'SW' ? 1 : 2) :
                   (currSlot === 8) ? (exitPort === 'SW' ? 2 : 3) :
                   (exitPort === 'SW' ? 3 : 4);
        assignedBucket = bIdx;
        buckets[bIdx]++;
        let finalX = BUCKET_X[bIdx];
        pathPoints.push({ x: finalX, y: 320 });
        break;
      }

      if (exitSlot !== null) {
        let nextCoord = BOARD_COORDS[exitSlot];
        let nextPortX = exitPortSide === 'NW' ? nextCoord.x - 32 : nextCoord.x + 32;
        let nextPortY = nextCoord.y;
        pathPoints.push({ x: nextPortX, y: nextPortY });
        currSlot = exitSlot;
        currPort = exitPortSide;
      } else {
        break;
      }
    }

    allPaths.push(pathPoints);
    laneBuckets.push(assignedBucket);
  });

  return { buckets, paths: allPaths, laneBuckets };
}


function render() {
  const svg = document.getElementById('svgBoard');
  let html = `
    <defs>
      <radialGradient id="marbleGrad" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#fff"/>
        <stop offset="40%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#0369a1"/>
      </radialGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="blur"/>
        <feComposite in="SourceGraphic" in2="blur" operator="over"/>
      </filter>
    </defs>
    <rect x="0" y="0" width="400" height="350" fill="#0f172a" rx="16"/>
  `;

  TOP_LANE_MAP.forEach((lane) => {
    let startCoord = BOARD_COORDS[lane.targetSlot];
    let px = lane.targetPort === 'NW' ? startCoord.x - 16 : startCoord.x + 16;
    let py = startCoord.y - 16;
    let dx = px - lane.startX;
    let dy = py - 28;
    html += `
      <path d="M ${lane.startX} 28 Q ${lane.startX} ${py - 10} ${px} ${py}" fill="none" stroke="#475569" stroke-width="3" stroke-dasharray="3,3"/>
      <circle cx="${px}" cy="${py}" r="3" fill="#38bdf8"/>
      <circle cx="${lane.startX}" cy="20" r="10" fill="#1e293b" stroke="#334155" stroke-width="2"/>
      <text x="${lane.startX}" y="23" font-size="9" fill="#94a3b8" text-anchor="middle" font-weight="bold">${lane.laneIdx + 1}</text>
    `;
  });

  const interRowConnectors = [
    { fromSlot: 0, fromPort: 'SW', toSlot: 1, toPort: 'NE' },
    { fromSlot: 0, fromPort: 'SE', toSlot: 2, toPort: 'NW' },
    { fromSlot: 1, fromPort: 'SW', toSlot: 3, toPort: 'NE' },
    { fromSlot: 1, fromPort: 'SE', toSlot: 4, toPort: 'NW' },
    { fromSlot: 2, fromPort: 'SW', toSlot: 4, toPort: 'NE' },
    { fromSlot: 2, fromPort: 'SE', toSlot: 5, toPort: 'NW' },
    { fromSlot: 3, fromPort: 'SW', toSlot: 6, toPort: 'NE' },
    { fromSlot: 3, fromPort: 'SE', toSlot: 7, toPort: 'NW' },
    { fromSlot: 4, fromPort: 'SW', toSlot: 7, toPort: 'NE' },
    { fromSlot: 4, fromPort: 'SE', toSlot: 8, toPort: 'NW' },
    { fromSlot: 5, fromPort: 'SW', toSlot: 8, toPort: 'NE' },
    { fromSlot: 5, fromPort: 'SE', toSlot: 9, toPort: 'NW' }
  ];

  interRowConnectors.forEach(conn => {
    let c1 = BOARD_COORDS[conn.fromSlot];
    let c2 = BOARD_COORDS[conn.toSlot];
    let x1 = conn.fromPort.includes('W') ? c1.x - 16 : c1.x + 16;
    let y1 = conn.fromPort.includes('S') ? c1.y + 16 : c1.y - 16;
    let x2 = conn.toPort.includes('W') ? c2.x - 16 : c2.x + 16;
    let y2 = conn.toPort.includes('N') ? c2.y - 16 : c2.y + 16;
    html += `<path d="M ${x1} ${y1} Q ${(x1+x2)/2} ${(y1+y2)/2 + 5} ${x2} ${y2}" fill="none" stroke="#334155" stroke-width="2.5" stroke-dasharray="2,2"/>`;
  });

  const bottomBucketLeads = [
    { slot: 6, port: 'SW', bucketIdx: 0 },
    { slot: 6, port: 'SE', bucketIdx: 1 },
    { slot: 7, port: 'SW', bucketIdx: 1 },
    { slot: 7, port: 'SE', bucketIdx: 2 },
    { slot: 8, port: 'SW', bucketIdx: 2 },
    { slot: 8, port: 'SE', bucketIdx: 3 },
    { slot: 9, port: 'SW', bucketIdx: 3 },
    { slot: 9, port: 'SE', bucketIdx: 4 }
  ];

  bottomBucketLeads.forEach(lead => {
    let c = BOARD_COORDS[lead.slot];
    let x1 = lead.port.includes('W') ? c.x - 16 : c.x + 16;
    let y1 = c.y + 16;
    let x2 = BUCKET_X[lead.bucketIdx];
    let y2 = 320;
    html += `<path d="M ${x1} ${y1} Q ${(x1+x2)/2} ${y1 + 10} ${x2} ${y2}" fill="none" stroke="#334155" stroke-width="2.5" stroke-dasharray="2,2"/>`;
  });
  if (showPathHint) {
    let sim = runFullSimulation(board);
    sim.paths.forEach((path) => {
      let d = `M ${path[0].x} ${path[0].y}`;
      for (let p = 1; p < path.length; p++) d += ` L ${path[p].x} ${path[p].y}`;
      html += `<path d="${d}" fill="none" stroke="#38bdf8" stroke-width="2.5" opacity="0.8" stroke-dasharray="4,2"/>`;
    });
  }

  BUCKET_X.forEach((bx, idx) => {
    let isMatch = actualBuckets[idx] === targetBuckets[idx];
    let strokeCol = isMatch ? '#4ade80' : '#475569';
    let textCol = isMatch ? '#4ade80' : '#cbd5e1';
    html += `
      <g transform="translate(${bx}, 320)">
        <rect x="-29" y="0" width="58" height="24" rx="5" fill="#1e293b" stroke="${strokeCol}" stroke-width="2"/>
        <text x="0" y="15.5" font-size="12" fill="${textCol}" text-anchor="middle" font-weight="bold">${actualBuckets[idx]}/${targetBuckets[idx]}</text>
      </g>
    `;
  });

  BOARD_COORDS.forEach((c, idx) => {
    let t = board[idx];
    let isLocked = locked[idx];
    let isCorrectTile = showTileHint && t && (t === solution[idx]);
    let isWrongTile = showTileHint && t && (t !== solution[idx]);
    
    let strokeCol = '#475569';
    let strokeWidth = 2;
    if (isCorrectTile) strokeCol = '#4ade80', strokeWidth = 3;
    else if (isWrongTile) strokeCol = '#f87171', strokeWidth = 3;
    else if (isLocked) strokeCol = '#e2e8f0', strokeWidth = 3;

    html += `<g class="board-slot" data-index="${idx}" style="cursor: ${isLocked ? 'not-allowed' : 'pointer'};" transform="translate(${c.x}, ${c.y})">`;
    if (t) {
      let tileDef = TILE_TYPES[t];
      let tilePaths = getTileSvgContent(t);
      html += `
        <polygon points="0,-32 32,0 0,32 -32,0" fill="${tileDef.color}" stroke="${strokeCol}" stroke-width="${strokeWidth}"/>
        ${tilePaths}
      `;
      if (isLocked) {
        html += `<text x="18" y="-12" font-size="10" fill="#e2e8f0" text-anchor="middle">🔒</text>`;
      }
    } else {
      html += `
        <polygon points="0,-30 30,0 0,30 -30,0" fill="#1e293b" stroke="${strokeCol}" stroke-width="${strokeWidth}" stroke-dasharray="4,2"/>
      `;
    }
    html += `</g>`;
  });

  animatedMarbles.forEach(m => {
    html += `<circle cx="${m.x}" cy="${m.y}" r="8" fill="url(#marbleGrad)" filter="url(#glow)"/>`;
  });

  svg.innerHTML = html;

  svg.querySelectorAll('.board-slot').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      handleBoardSlotClick(parseInt(el.getAttribute('data-index')));
    });
  });

  const trayEl = document.getElementById('tray');
  let trayHtml = '';
  if (tray.length === 0) {
    trayHtml = `<div class="text-xs text-slate-400">All tiles placed! Press Release Marbles.</div>`;
  } else {
    tray.forEach((t, idx) => {
      let tileDef = TILE_TYPES[t];
      let isSel = (selectedTrayIndex === idx);
      let tilePathsScaled = getTileSvgContent(t).replace(/-16/g, '-11').replace(/16/g, '11').replace(/5/g, '3.5');
      trayHtml += `
        <div class="tray-tile ${isSel ? 'selected' : ''}" style="background-color: ${tileDef.color}; color: ${tileDef.textCol}; width: 44px; height: 44px; position: relative;" data-tray-idx="${idx}">
          <svg width="44" height="44" viewBox="-22 -22 44 44" style="position: absolute; top: 0; left: 0;">
            <polygon points="0,-20 20,0 0,20 -20,0" fill="${tileDef.color}" stroke="${isSel ? '#38bdf8' : '#475569'}" stroke-width="${isSel ? '2.5' : '1.5'}"/>
            ${tilePathsScaled}
          </svg>
          <span style="position: absolute; top: 2px; left: 50%; transform: translateX(-50%); z-index: 2; font-weight: bold; font-size: 9px; color: ${tileDef.textCol}; text-shadow: 0 1px 2px rgba(0,0,0,0.6);">${t[0]}</span>
        </div>
      `;
    });
  }
  trayEl.innerHTML = trayHtml;

  trayEl.querySelectorAll('.tray-tile').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      handleTrayTileClick(parseInt(el.getAttribute('data-tray-idx')));
    });
  });
}

function handleTrayTileClick(trayIdx) {
  selectedTrayIndex = (selectedTrayIndex === trayIdx) ? null : trayIdx;
  updateStatus(selectedTrayIndex !== null ? `Selected ${tray[trayIdx]} from tray.` : 'Deselected tray tile.');
  render();
}

function handleBoardSlotClick(boardIdx) {
  if (locked[boardIdx]) return;
  if (selectedTrayIndex !== null) {
    let tileToPlace = tray[selectedTrayIndex];
    let existingTile = board[boardIdx];
    board[boardIdx] = tileToPlace;
    tray.splice(selectedTrayIndex, 1);
    if (existingTile) tray.push(existingTile);
    selectedTrayIndex = null;
    updateStatus(`Placed ${tileToPlace} at slot ${boardIdx}.`);
  } else if (board[boardIdx] !== null) {
    let tileToPick = board[boardIdx];
    board[boardIdx] = null;
    tray.push(tileToPick);
    updateStatus(`Removed ${tileToPick} from slot ${boardIdx}.`);
  }
  render();
}

function releaseMarbles() {
  updateStatus('Releasing marbles sequentially...');
  let sim = runFullSimulation(board);
  let paths = sim.paths;
  let laneBuckets = sim.laneBuckets;
  let currentStep = 0;
  let maxSteps = 80;
  let staggerSteps = 12;
  animatedMarbles = [];
  actualBuckets = [0, 0, 0, 0, 0];
  let landedLanes = new Set();
  
  let animInterval = setInterval(() => {
    currentStep++;
    animatedMarbles = [];
    
    paths.forEach((path, laneIdx) => {
      let laneStartStep = laneIdx * staggerSteps;
      if (currentStep > laneStartStep) {
        let laneCurrentStep = currentStep - laneStartStep;
        let progress = laneCurrentStep / maxSteps;
        if (progress <= 1.0) {
          let ptIdxFloat = progress * (path.length - 1);
          let ptIdx1 = Math.floor(ptIdxFloat);
          let ptIdx2 = Math.min(ptIdx1 + 1, path.length - 1);
          let frac = ptIdxFloat - ptIdx1;
          let p1 = path[ptIdx1];
          let p2 = path[ptIdx2];
          let x = p1.x + (p2.x - p1.x) * frac;
          let y = p1.y + (p2.y - p1.y) * frac;
          animatedMarbles.push({x, y});
        } else {
          if (!landedLanes.has(laneIdx)) {
            landedLanes.add(laneIdx);
            actualBuckets[laneBuckets[laneIdx]]++;
          }
        }
      }
    });
    
    render();
    
    let totalMaxSteps = maxSteps + (paths.length - 1) * staggerSteps;
    if (currentStep >= totalMaxSteps) {
      clearInterval(animInterval);
      animatedMarbles = [];
      actualBuckets = [...sim.buckets];
      render();
      let isWin = actualBuckets.every((val, idx) => val === targetBuckets[idx]);
      if (isWin) updateStatus(`🎉 Success! Level ${currentLevel} completed!`);
      else updateStatus(`Marbles landed. Check bucket counters.`);
    }
  }, 70);
}


function resetBoard() {
  board.forEach((t, i) => {
    if (t && !locked[i]) {
      tray.push(t);
      board[i] = null;
    }
  });
  selectedTrayIndex = null;
  actualBuckets = [0, 0, 0, 0, 0];
  render();
  updateStatus('Board cleared (locked clue tiles retained).');
}

function updateStatus(msg) {
  document.getElementById('status').textContent = msg;
}

document.getElementById('btnNew').addEventListener('click', initGame);
document.getElementById('levelSelect').addEventListener('change', initGame);
document.getElementById('btnRelease').addEventListener('click', releaseMarbles);
document.getElementById('btnReset').addEventListener('click', resetBoard);

document.getElementById('btnTogglePath').addEventListener('click', () => {
  showPathHint = !showPathHint;
  document.getElementById('btnTogglePath').classList.toggle('active', showPathHint);
  render();
  updateStatus(showPathHint ? 'Path Hint enabled.' : 'Path Hint disabled.');
});

document.getElementById('btnToggleTile').addEventListener('click', () => {
  showTileHint = !showTileHint;
  document.getElementById('btnToggleTile').classList.toggle('active', showTileHint);
  render();
  updateStatus(showTileHint ? 'Tile Hint enabled.' : 'Tile Hint disabled.');
});

const helpModal = document.getElementById('helpModal');
document.getElementById('btnHelp').addEventListener('click', () => {
  helpModal.classList.remove('hidden');
  helpModal.classList.add('flex');
});
document.getElementById('btnCloseHelp').addEventListener('click', () => {
  helpModal.classList.remove('flex');
  helpModal.classList.add('hidden');
});
helpModal.addEventListener('click', (e) => {
  if (e.target === helpModal) {
    helpModal.classList.remove('flex');
    helpModal.classList.add('hidden');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !helpModal.classList.contains('hidden')) {
    helpModal.classList.remove('flex');
    helpModal.classList.add('hidden');
  }
});

window.addEventListener('DOMContentLoaded', initGame);


