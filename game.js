// STEALTH COURIER — ES6+ Phaser 3 Top-Down Stealth Game

const TILE_SIZE = 32;
const MAP_COLS = 25;
const MAP_ROWS = 17;
const GAME_WIDTH = MAP_COLS * TILE_SIZE;  // 800
const GAME_HEIGHT = MAP_ROWS * TILE_SIZE; // 544
const SAVE_KEY = 'stealth_courier_save_v1';

// Tile IDs matching assets/images/tiles.png
const TILES = {
  FLOOR: 0,
  FLOOR_ALT: 1,
  WALL: 2,
  PILLAR: 3,
  SHADOW: 4,
  LOCKER: 5,
  EXIT_LOCKED: 6,
  EXIT_OPEN: 7
};

// ==========================================
// 1. PERSISTENT STORAGE (LocalStorage)
// ==========================================
class SaveSystem {
  static defaultData() {
    return {
      unlockedLevel: 1,
      muted: false,
      touchMode: 'auto', // 'auto' | 'on' | 'off'
      levels: {
        1: { completed: false, bestScore: 0, bestTime: null, stars: 0 },
        2: { completed: false, bestScore: 0, bestTime: null, stars: 0 },
        3: { completed: false, bestScore: 0, bestTime: null, stars: 0 }
      }
    };
  }

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return SaveSystem.defaultData();
      const parsed = JSON.parse(raw);
      const base = SaveSystem.defaultData();
      return {
        ...base,
        ...parsed,
        levels: {
          1: { ...base.levels[1], ...(parsed.levels && parsed.levels[1]) },
          2: { ...base.levels[2], ...(parsed.levels && parsed.levels[2]) },
          3: { ...base.levels[3], ...(parsed.levels && parsed.levels[3]) }
        }
      };
    } catch {
      return SaveSystem.defaultData();
    }
  }

  static save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota or private mode failures gracefully
    }
  }

  static reset() {
    const fresh = SaveSystem.defaultData();
    SaveSystem.save(fresh);
    return fresh;
  }
}

// ==========================================
// 2. WEB AUDIO API ENGINE
// ==========================================
class AudioManager {
  constructor(saveData) {
    this.ctx = null;
    this.buffers = {};
    this.muted = Boolean(saveData.muted);
    this.loaded = false;
    this.lastStepAt = 0;
    this.soundFiles = {
      pickup: './assets/audio/pickup.wav',
      hide: './assets/audio/hide.wav',
      hack: './assets/audio/hack.wav',
      suspicion: './assets/audio/suspicion.wav',
      alert: './assets/audio/alert.wav',
      win: './assets/audio/win.wav',
      gameover: './assets/audio/gameover.wav',
      click: './assets/audio/click.wav'
    };
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loaded) {
      this.loaded = true;
      this.preloadBuffers();
    }
    return this.ctx;
  }

  async preloadBuffers() {
    if (!this.ctx) return;
    const entries = Object.entries(this.soundFiles);
    await Promise.all(entries.map(async ([key, url]) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        this.buffers[key] = await this.ctx.decodeAudioData(arr);
      } catch {
        // Fallback synth is used automatically if fetch/decode fails (e.g. file://)
      }
    }));
  }

  setMuted(muted) {
    this.muted = muted;
  }

  play(name, volume = 0.5) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const buffer = this.buffers[name];
    if (buffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return;
    }

    // Procedural Web Audio API fallback
    this.playSynth(name, volume);
  }

  playSynth(name, volume) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (name === 'pickup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(990, now + 0.08);
      gain.gain.setValueAtTime(volume * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (name === 'hide') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.18);
      gain.gain.setValueAtTime(volume * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (name === 'hack') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.1);
      osc.frequency.setValueAtTime(1040, now + 0.2);
      gain.gain.setValueAtTime(volume * 0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.37);
    } else if (name === 'suspicion') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      gain.gain.setValueAtTime(volume * 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (name === 'alert') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.linearRampToValueAtTime(780, now + 0.15);
      osc.frequency.linearRampToValueAtTime(520, now + 0.35);
      gain.gain.setValueAtTime(volume * 0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.43);
    } else if (name === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.12);
      osc.frequency.setValueAtTime(784, now + 0.24);
      osc.frequency.setValueAtTime(1046, now + 0.36);
      gain.gain.setValueAtTime(volume * 0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.start(now);
      osc.stop(now + 0.66);
    } else if (name === 'gameover') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.55);
      gain.gain.setValueAtTime(volume * 0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.start(now);
      osc.stop(now + 0.6);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(volume * 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  playFootstep(sneaking) {
    if (this.muted) return;
    const nowMs = performance.now();
    const interval = sneaking ? 390 : 250;
    if (nowMs - this.lastStepAt < interval) return;
    this.lastStepAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(sneaking ? 95 : 130, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.05);
    gain.gain.setValueAtTime(sneaking ? 0.04 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

// ==========================================
// 3. LEVEL DEFINITIONS (3 Complete Levels)
// ==========================================
const LEVELS = [
  {
    id: 1,
    code: 'SECTOR 01',
    name: 'Neon Alleyway',
    subtitle: 'Data Drop — Retrieve 2 encrypted packages and reach extraction.',
    parTime: 45,
    map: [
      '#########################',
      '#...~....#.......~.....X#',
      '#.P......#..===........##',
      '#...##.....,.....##.....#',
      '#...##..H..,..D..##..H..#',
      '#..........#............#',
      '#####..#####..#####..####',
      '#..........~............#',
      '#..===............===...#',
      '#..........#............#',
      '#..H..D....#....~.......#',
      '#..........#............#',
      '####..######..######..###',
      '#..........~............#',
      '#.....===.....===.......#',
      '#..~................~...#',
      '#########################'
    ],
    guards: [
      {
        speed: 74,
        chaseSpeed: 122,
        fovDeg: 66,
        range: 158,
        waypoints: [
          { tx: 14, ty: 7 },
          { tx: 21, ty: 7 },
          { tx: 21, ty: 11 },
          { tx: 14, ty: 11 }
        ]
      },
      {
        speed: 78,
        chaseSpeed: 124,
        fovDeg: 64,
        range: 154,
        waypoints: [
          { tx: 3, ty: 13 },
          { tx: 21, ty: 13 },
          { tx: 21, ty: 15 },
          { tx: 3, ty: 15 }
        ]
      }
    ],
    cameras: [
      { tx: 20, ty: 1, minDeg: 85, maxDeg: 170, speedDeg: 38, fovDeg: 46, range: 155 }
    ]
  },
  {
    id: 2,
    code: 'SECTOR 02',
    name: 'Vault Corridor',
    subtitle: 'Cipher Relay — Collect 3 packages, hack the node & extract.',
    parTime: 70,
    map: [
      '#########################',
      '#P....~....#......~....X#',
      '#..===.....#..===......##',
      '#..........#.....D......#',
      '#..H.......#..H.........#',
      '####..######..#####..####',
      '#..........~............#',
      '#..D...===....===....T..#',
      '#.......................#',
      '####..######..#####..####',
      '#.....#..........#......#',
      '#..~..#...====...#..~...#',
      '#.....#..........#......#',
      '#..H.......D............#',
      '#......~........~.......#',
      '#.......................#',
      '#########################'
    ],
    guards: [
      {
        speed: 82,
        chaseSpeed: 132,
        fovDeg: 68,
        range: 162,
        waypoints: [
          { tx: 13, ty: 1 },
          { tx: 21, ty: 1 },
          { tx: 21, ty: 4 },
          { tx: 13, ty: 4 }
        ]
      },
      {
        speed: 86,
        chaseSpeed: 136,
        fovDeg: 70,
        range: 168,
        waypoints: [
          { tx: 2, ty: 6 },
          { tx: 22, ty: 6 },
          { tx: 22, ty: 8 },
          { tx: 2, ty: 8 }
        ]
      },
      {
        speed: 80,
        chaseSpeed: 130,
        fovDeg: 66,
        range: 160,
        waypoints: [
          { tx: 7, ty: 10 },
          { tx: 16, ty: 10 },
          { tx: 16, ty: 13 },
          { tx: 7, ty: 13 }
        ]
      }
    ],
    cameras: [
      { tx: 10, ty: 6, minDeg: 45, maxDeg: 135, speedDeg: 44, fovDeg: 46, range: 162 },
      { tx: 22, ty: 6, minDeg: 70, maxDeg: 155, speedDeg: 48, fovDeg: 46, range: 162 }
    ]
  },
  {
    id: 3,
    code: 'SECTOR 03',
    name: 'Citadel Core',
    subtitle: 'Blackout Extraction — Grab 4 payloads, breach 2 nodes & escape.',
    parTime: 95,
    map: [
      '#########################',
      '#P....~....#.......~...X#',
      '#..===.....#..===......##',
      '#..T.......#.....D......#',
      '#.....H....#..H.........#',
      '####..######..#####..####',
      '#..........~............#',
      '#..D..====...====..D....#',
      '#.....#..........#......#',
      '#..~..#....T.....#..~...#',
      '#.....#..........#......#',
      '####..#####..######..####',
      '#..........~............#',
      '#..H...===....===...H...#',
      '#...........D...........#',
      '#..~................~...#',
      '#########################'
    ],
    guards: [
      {
        speed: 90,
        chaseSpeed: 142,
        fovDeg: 72,
        range: 170,
        waypoints: [
          { tx: 13, ty: 1 },
          { tx: 21, ty: 1 },
          { tx: 21, ty: 4 },
          { tx: 13, ty: 4 }
        ]
      },
      {
        speed: 94,
        chaseSpeed: 144,
        fovDeg: 72,
        range: 174,
        waypoints: [
          { tx: 2, ty: 6 },
          { tx: 22, ty: 6 }
        ]
      },
      {
        speed: 86,
        chaseSpeed: 140,
        fovDeg: 68,
        range: 166,
        waypoints: [
          { tx: 8, ty: 8 },
          { tx: 16, ty: 8 },
          { tx: 16, ty: 10 },
          { tx: 8, ty: 10 }
        ]
      },
      {
        speed: 92,
        chaseSpeed: 144,
        fovDeg: 72,
        range: 172,
        waypoints: [
          { tx: 2, ty: 12 },
          { tx: 22, ty: 12 },
          { tx: 22, ty: 15 },
          { tx: 2, ty: 15 }
        ]
      }
    ],
    cameras: [
      { tx: 6, ty: 1, minDeg: 55, maxDeg: 140, speedDeg: 48, fovDeg: 48, range: 164 },
      { tx: 22, ty: 6, minDeg: 75, maxDeg: 162, speedDeg: 54, fovDeg: 48, range: 166 },
      { tx: 14, ty: 12, minDeg: 45, maxDeg: 145, speedDeg: 50, fovDeg: 48, range: 164 }
    ]
  }
];

// ==========================================
// 4. SHARED UI & TOUCH CONTROLLER
// ==========================================
const TouchState = {
  vx: 0,
  vy: 0,
  sneak: false,
  actionPressed: false
};

class UIController {
  constructor(saveData, audio) {
    this.saveData = saveData;
    this.audio = audio;
    this.activeScene = null;
    this.currentLevelId = 1;

    this.els = {
      hudBar: document.getElementById('hud-bar'),
      hudLevel: document.getElementById('hud-level'),
      hudPackages: document.getElementById('hud-packages'),
      hudTerminalPill: document.getElementById('hud-terminal-pill'),
      hudTerminals: document.getElementById('hud-terminals'),
      hudStealthPill: document.getElementById('hud-stealth-pill'),
      hudStealthText: document.getElementById('hud-stealth-text'),
      hudObjective: document.getElementById('hud-objective'),
      hudTimer: document.getElementById('hud-timer'),
      hudScore: document.getElementById('hud-score'),
      prompt: document.getElementById('interaction-prompt'),

      screenMenu: document.getElementById('screen-menu'),
      screenLevels: document.getElementById('screen-levels'),
      screenHelp: document.getElementById('screen-help'),
      screenPause: document.getElementById('screen-pause'),
      screenGameOver: document.getElementById('screen-gameover'),
      screenVictory: document.getElementById('screen-victory'),

      levelsGrid: document.getElementById('levels-grid'),
      menuSaveSummary: document.getElementById('menu-save-summary'),
      pauseSectorName: document.getElementById('pause-sector-name'),
      gameoverReason: document.getElementById('gameover-reason'),
      gameoverTime: document.getElementById('gameover-time'),
      gameoverData: document.getElementById('gameover-data'),
      victoryTag: document.getElementById('victory-tag'),
      victoryTitle: document.getElementById('victory-title'),
      victoryStars: document.getElementById('victory-stars'),
      victoryBreakdown: document.getElementById('victory-breakdown'),
      btnVictoryNext: document.getElementById('btn-victory-next'),

      btnHudMute: document.getElementById('btn-hud-mute'),
      btnHudPause: document.getElementById('btn-hud-pause'),
      btnMenuSound: document.getElementById('btn-menu-sound'),
      btnPauseSound: document.getElementById('btn-pause-sound'),
      btnMenuTouch: document.getElementById('btn-menu-touch'),
      btnPauseTouch: document.getElementById('btn-pause-touch'),

      touchControls: document.getElementById('touch-controls'),
      joystick: document.getElementById('touch-joystick'),
      knob: document.getElementById('touch-knob'),
      btnTouchSneak: document.getElementById('btn-touch-sneak'),
      btnTouchAction: document.getElementById('btn-touch-action')
    };

    this.bindEvents();
    this.syncSettingsUI();
    this.renderMainMenuStats();
  }

  setGameInstance(game) {
    this.game = game;
  }

  bindEvents() {
    const click = (el, fn) => {
      el.addEventListener('click', () => {
        this.audio.ensureContext();
        this.audio.play('click', 0.4);
        fn();
      });
    };

    click(document.getElementById('btn-play-continue'), () => {
      const targetLevel = Math.min(LEVELS.length, this.saveData.unlockedLevel);
      this.startLevel(targetLevel);
    });

    click(document.getElementById('btn-level-select'), () => {
      this.renderLevelSelect();
      this.showScreen('levels');
    });

    click(document.getElementById('btn-how-to-play'), () => {
      this.showScreen('help');
    });

    click(document.getElementById('btn-levels-back'), () => this.showScreen('menu'));
    click(document.getElementById('btn-help-back'), () => this.showScreen('menu'));

    click(this.els.btnHudMute, () => this.toggleMute());
    click(this.els.btnMenuSound, () => this.toggleMute());
    click(this.els.btnPauseSound, () => this.toggleMute());

    click(this.els.btnMenuTouch, () => this.cycleTouchMode());
    click(this.els.btnPauseTouch, () => this.cycleTouchMode());

    click(document.getElementById('btn-menu-reset'), () => {
      this.saveData = SaveSystem.reset();
      this.audio.setMuted(this.saveData.muted);
      this.syncSettingsUI();
      this.renderMainMenuStats();
    });

    click(this.els.btnHudPause, () => this.togglePause());
    click(document.getElementById('btn-pause-resume'), () => this.resumeGame());
    click(document.getElementById('btn-pause-restart'), () => this.startLevel(this.currentLevelId));
    click(document.getElementById('btn-pause-menu'), () => this.returnToMenu());

    click(document.getElementById('btn-gameover-retry'), () => this.startLevel(this.currentLevelId));
    click(document.getElementById('btn-gameover-levels'), () => {
      this.returnToMenu();
      this.renderLevelSelect();
      this.showScreen('levels');
    });
    click(document.getElementById('btn-gameover-menu'), () => this.returnToMenu());

    click(this.els.btnVictoryNext, () => {
      const next = this.currentLevelId + 1;
      if (next <= LEVELS.length) {
        this.startLevel(next);
      } else {
        this.returnToMenu();
      }
    });
    click(document.getElementById('btn-victory-replay'), () => this.startLevel(this.currentLevelId));
    click(document.getElementById('btn-victory-menu'), () => this.returnToMenu());

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        this.toggleMute();
      } else if ((e.code === 'Escape' || e.code === 'KeyP') && this.activeScene && this.activeScene.scene.key === 'GameScene') {
        if (!this.activeScene.isEnded) {
          this.togglePause();
        }
      }
    });

    const onViewportChange = () => {
      const inGame = Boolean(this.activeScene && this.activeScene.scene.key === 'GameScene' && !this.activeScene.isPaused && !this.activeScene.isEnded);
      this.updateTouchVisibility(inGame);
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);

    this.setupTouchControls();
  }

  setupTouchControls() {
    const joy = this.els.joystick;
    const knob = this.els.knob;
    let activePointerId = null;

    const updateStick = (clientX, clientY) => {
      const rect = joy.getBoundingClientRect();
      const maxRadius = Math.max(24, rect.width * 0.34);
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      TouchState.vx = dist > 6 ? dx / maxRadius : 0;
      TouchState.vy = dist > 6 ? dy / maxRadius : 0;
    };

    const resetStick = () => {
      activePointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      TouchState.vx = 0;
      TouchState.vy = 0;
    };

    joy.addEventListener('pointerdown', (e) => {
      this.audio.ensureContext();
      activePointerId = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    joy.addEventListener('pointermove', (e) => {
      if (e.pointerId === activePointerId) {
        updateStick(e.clientX, e.clientY);
      }
    });

    joy.addEventListener('pointerup', (e) => {
      if (e.pointerId === activePointerId) resetStick();
    });
    joy.addEventListener('pointercancel', resetStick);

    this.els.btnTouchSneak.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.ensureContext();
      TouchState.sneak = !TouchState.sneak;
      this.els.btnTouchSneak.classList.toggle('active', TouchState.sneak);
    });

    this.els.btnTouchAction.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.ensureContext();
      TouchState.actionPressed = true;
      this.els.btnTouchAction.classList.add('active');
    });

    const releaseAct = () => this.els.btnTouchAction.classList.remove('active');
    this.els.btnTouchAction.addEventListener('pointerup', releaseAct);
    this.els.btnTouchAction.addEventListener('pointercancel', releaseAct);
  }

  isTouchEnabled() {
    if (this.saveData.touchMode === 'on') return true;
    if (this.saveData.touchMode === 'off') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      ((('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.innerWidth <= 1024)
    );
  }

  updateTouchVisibility(inGameplay) {
    const show = inGameplay && this.isTouchEnabled();
    this.els.touchControls.classList.toggle('hidden', !show);
    if (this.game && this.game.scale) {
      requestAnimationFrame(() => this.game && this.game.scale && this.game.scale.refresh());
    }
  }

  toggleMute() {
    this.saveData.muted = !this.saveData.muted;
    this.audio.setMuted(this.saveData.muted);
    SaveSystem.save(this.saveData);
    this.syncSettingsUI();
  }

  cycleTouchMode() {
    const modes = ['auto', 'on', 'off'];
    const idx = modes.indexOf(this.saveData.touchMode);
    this.saveData.touchMode = modes[(idx + 1) % modes.length];
    SaveSystem.save(this.saveData);
    this.syncSettingsUI();
    const inGame = Boolean(this.activeScene && this.activeScene.scene.key === 'GameScene' && !this.activeScene.isPaused && !this.activeScene.isEnded);
    this.updateTouchVisibility(inGame);
  }

  syncSettingsUI() {
    const soundLabel = `SOUND: ${this.saveData.muted ? 'OFF' : 'ON'}`;
    this.els.btnMenuSound.textContent = soundLabel;
    this.els.btnPauseSound.textContent = soundLabel;
    this.els.btnHudMute.textContent = this.saveData.muted ? '🔇' : '🔊';

    const touchLabel = `TOUCH HUD: ${this.saveData.touchMode.toUpperCase()}`;
    this.els.btnMenuTouch.textContent = touchLabel;
    this.els.btnPauseTouch.textContent = touchLabel;
  }

  renderMainMenuStats() {
    const totalScore = Object.values(this.saveData.levels).reduce((acc, l) => acc + (l.bestScore || 0), 0);
    const cleared = Object.values(this.saveData.levels).filter(l => l.completed).length;
    this.els.menuSaveSummary.textContent = `CAMPAIGN PROGRESS: ${cleared}/${LEVELS.length} SECTORS CLEARED  •  TOTAL BEST SCORE: ${totalScore}`;
  }

  renderLevelSelect() {
    this.els.levelsGrid.innerHTML = '';
    LEVELS.forEach((lvl) => {
      const unlocked = lvl.id <= this.saveData.unlockedLevel;
      const stats = this.saveData.levels[lvl.id];
      const card = document.createElement('div');
      card.className = `level-card ${unlocked ? '' : 'locked'}`;

      const starsStr = stats.stars > 0 ? '★'.repeat(stats.stars) + '☆'.repeat(3 - stats.stars) : '☆☆☆';
      const timeStr = stats.bestTime != null ? this.formatTime(stats.bestTime) : '--:--';

      card.innerHTML = `
        <div>
          <div class="level-num">${lvl.code} ${unlocked ? '• UNLOCKED' : '• LOCKED'}</div>
          <div class="level-name">${lvl.name}</div>
          <div class="level-desc">${lvl.subtitle}</div>
        </div>
        <div>
          <div class="level-stats">${starsStr} • BEST: ${stats.bestScore} • TIME: ${timeStr}</div>
          <button class="btn ${unlocked ? 'btn-primary' : 'btn-ghost'} btn-sm" style="width:100%;margin-top:8px;" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? 'INFILTRATE' : 'CLEAR PREVIOUS SECTOR'}
          </button>
        </div>
      `;

      if (unlocked) {
        card.querySelector('button').addEventListener('click', () => {
          this.audio.ensureContext();
          this.audio.play('click', 0.4);
          this.startLevel(lvl.id);
        });
      }
      this.els.levelsGrid.appendChild(card);
    });
  }

  showScreen(name) {
    const screens = {
      menu: this.els.screenMenu,
      levels: this.els.screenLevels,
      help: this.els.screenHelp,
      pause: this.els.screenPause,
      gameover: this.els.screenGameOver,
      victory: this.els.screenVictory
    };
    Object.values(screens).forEach(el => el.classList.add('hidden'));
    if (name && screens[name]) {
      screens[name].classList.remove('hidden');
    }
  }

  startLevel(levelId) {
    this.currentLevelId = levelId;
    TouchState.vx = 0;
    TouchState.vy = 0;
    TouchState.sneak = false;
    TouchState.actionPressed = false;
    this.els.btnTouchSneak.classList.remove('active');

    this.showScreen(null);
    this.els.hudBar.classList.remove('hidden');
    this.els.prompt.classList.add('hidden');
    this.updateTouchVisibility(true);

    if (this.game) {
      this.game.anims.resumeAll();
      this.game.scene.stop('MenuScene');
      this.game.scene.start('GameScene', { levelId });
    }
  }

  returnToMenu() {
    this.els.hudBar.classList.add('hidden');
    this.els.prompt.classList.add('hidden');
    this.updateTouchVisibility(false);
    if (this.game) {
      this.game.anims.resumeAll();
      this.game.scene.stop('GameScene');
      this.game.scene.start('MenuScene');
    }
    this.renderMainMenuStats();
    this.showScreen('menu');
  }

  togglePause() {
    if (!this.activeScene || this.activeScene.scene.key !== 'GameScene' || this.activeScene.isEnded) return;
    if (this.activeScene.isPaused) {
      this.resumeGame();
    } else {
      this.activeScene.setPaused(true);
      const lvl = LEVELS.find(l => l.id === this.currentLevelId);
      this.els.pauseSectorName.textContent = `${lvl.code}: ${lvl.name}`;
      this.updateTouchVisibility(false);
      this.showScreen('pause');
    }
  }

  resumeGame() {
    if (!this.activeScene || this.activeScene.scene.key !== 'GameScene') return;
    this.showScreen(null);
    this.activeScene.setPaused(false);
    this.updateTouchVisibility(true);
  }

  showGameOver({ reason, elapsedSec, collected, totalPackages }) {
    this.els.gameoverReason.textContent = reason;
    this.els.gameoverTime.textContent = this.formatTime(elapsedSec);
    this.els.gameoverData.textContent = `${collected}/${totalPackages}`;
    this.els.prompt.classList.add('hidden');
    this.updateTouchVisibility(false);
    this.showScreen('gameover');
  }

  showVictory(result) {
    this.els.prompt.classList.add('hidden');
    this.updateTouchVisibility(false);

    const isFinal = this.currentLevelId >= LEVELS.length;
    this.els.victoryTag.textContent = isFinal ? 'ALL SECTORS INFILTRATED' : 'EXTRACTION COMPLETE';
    this.els.victoryTitle.textContent = isFinal ? 'CAMPAIGN VICTORY' : 'SECTOR CLEARED';
    this.els.victoryStars.textContent = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
    this.els.btnVictoryNext.textContent = isFinal ? 'FINISH & RETURN' : 'NEXT SECTOR';

    this.els.victoryBreakdown.innerHTML = `
      <div class="score-row"><span>Mission Base</span><span>+${result.baseScore}</span></div>
      <div class="score-row"><span>Encrypted Data (${result.packages})</span><span>+${result.packageScore}</span></div>
      <div class="score-row"><span>Security Nodes (${result.terminals})</span><span>+${result.terminalScore}</span></div>
      <div class="score-row"><span>Time Bonus (${this.formatTime(result.elapsedSec)})</span><span>+${result.timeBonus}</span></div>
      <div class="score-row"><span>Stealth / Ghost Bonus</span><span>+${result.stealthBonus}</span></div>
      <div class="score-row score-total"><span>TOTAL SCORE ${result.isNewBest ? '(NEW BEST!)' : ''}</span><span>${result.totalScore}</span></div>
    `;
    this.showScreen('victory');
  }

  updateHUD(state) {
    this.els.hudLevel.textContent = String(state.levelId).padStart(2, '0');
    this.els.hudPackages.textContent = `${state.collected}/${state.totalPackages}`;

    if (state.totalTerminals > 0) {
      this.els.hudTerminalPill.classList.remove('hidden');
      this.els.hudTerminals.textContent = `${state.hackedTerminals}/${state.totalTerminals}`;
    } else {
      this.els.hudTerminalPill.classList.add('hidden');
    }

    this.els.hudTimer.textContent = this.formatTime(state.elapsedSec);
    this.els.hudScore.textContent = String(state.liveScore).padStart(4, '0');
    this.els.hudObjective.textContent = state.objectiveText;

    const pill = this.els.hudStealthPill;
    pill.classList.remove('is-hidden', 'is-sneak', 'is-suspicious', 'is-alert');
    if (state.alerted) {
      pill.classList.add('is-alert');
      this.els.hudStealthText.textContent = 'COMPROMISED';
    } else if (state.suspicious) {
      pill.classList.add('is-suspicious');
      this.els.hudStealthText.textContent = 'SUSPICIOUS';
    } else if (state.hidden) {
      pill.classList.add('is-hidden');
      this.els.hudStealthText.textContent = state.inLocker ? 'LOCKER HIDDEN' : 'SHADOW HIDDEN';
    } else if (state.sneaking) {
      pill.classList.add('is-sneak');
      this.els.hudStealthText.textContent = 'SNEAKING';
    } else {
      this.els.hudStealthText.textContent = 'EXPOSED';
    }

    if (state.promptText) {
      this.els.prompt.textContent = state.promptText;
      this.els.prompt.classList.remove('hidden');
    } else {
      this.els.prompt.classList.add('hidden');
    }
  }

  formatTime(sec) {
    const whole = Math.max(0, Math.floor(sec));
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}

// ==========================================
// 5. PHASER SCENES
// ==========================================
class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload() {
    this.load.spritesheet('courier', './assets/images/courier.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('guard', './assets/images/guard.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('camera', './assets/images/camera.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('items', './assets/images/items.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('tiles', './assets/images/tiles.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('fx', './assets/images/fx.png', { frameWidth: 32, frameHeight: 32 });
  }

  ensureFallbackSpritesheets() {
    const makeSheet = (key, w, h, cols, rows, drawFn) => {
      const expectedFrames = cols * rows;
      const existing = this.textures.exists(key) ? this.textures.get(key) : null;
      if (existing && existing.key !== '__MISSING' && existing.frameTotal >= expectedFrames) return;
      if (existing && existing.key !== '__MISSING') {
        this.textures.remove(key);
      }
      const tex = this.textures.createCanvas(key, w, h);
      const ctx = tex.getContext();
      drawFn(ctx);
      tex.refresh();
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          tex.add(idx, 0, c * 32, r * 32, 32, 32);
          idx++;
        }
      }
    };

    const rect = (ctx, x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    // Courier fallback (128x160: 4 cols x 5 rows)
    makeSheet('courier', 128, 160, 4, 5, (ctx) => {
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 4; col++) {
          const ox = col * 32;
          const oy = row * 32;
          const crouch = row === 4;
          const yOff = crouch ? 4 : (col % 2 === 1 ? -1 : 0);
          rect(ctx, ox + 8, oy + 4 + yOff, 16, 10, '#1b263b');
          rect(ctx, ox + 6, oy + 12 + yOff, 20, crouch ? 10 : 12, '#162033');
          // Visor by direction
          const dir = crouch ? col : row;
          if (dir === 0) rect(ctx, ox + 11, oy + 7 + yOff, 10, 4, '#00f5d4');
          else if (dir === 1) rect(ctx, ox + 11, oy + 15 + yOff, 10, 4, '#f59e0b');
          else if (dir === 2) rect(ctx, ox + 8, oy + 7 + yOff, 6, 4, '#00f5d4');
          else rect(ctx, ox + 18, oy + 7 + yOff, 6, 4, '#00f5d4');
          // Boots
          const step = col === 1 ? 2 : col === 3 ? -2 : 0;
          rect(ctx, ox + 9, oy + 24 + (step > 0 ? -2 : 0), 5, 5, '#334155');
          rect(ctx, ox + 18, oy + 24 + (step < 0 ? -2 : 0), 5, 5, '#334155');
        }
      }
    });

    // Guard fallback (128x128: 4 cols x 4 rows)
    makeSheet('guard', 128, 128, 4, 4, (ctx) => {
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const ox = col * 32;
          const oy = row * 32;
          const yOff = col % 2 === 1 ? -1 : 0;
          rect(ctx, ox + 8, oy + 3 + yOff, 16, 10, '#475569');
          rect(ctx, ox + 6, oy + 12 + yOff, 20, 12, '#1e293b');
          if (row === 0) rect(ctx, ox + 10, oy + 6 + yOff, 12, 4, '#ef4444');
          else if (row === 2) rect(ctx, ox + 8, oy + 6 + yOff, 6, 4, '#ef4444');
          else if (row === 3) rect(ctx, ox + 18, oy + 6 + yOff, 6, 4, '#ef4444');
          rect(ctx, ox + 9, oy + 24, 5, 5, '#0f172a');
          rect(ctx, ox + 18, oy + 24, 5, 5, '#0f172a');
        }
      }
    });

    // Camera fallback (128x32: 4 frames)
    makeSheet('camera', 128, 32, 4, 1, (ctx) => {
      const leds = ['#22d3ee', '#10b981', '#f59e0b', '#ef4444'];
      leds.forEach((led, f) => {
        const ox = f * 32;
        rect(ctx, ox + 8, 8, 16, 16, '#334155');
        rect(ctx, ox + 10, 10, 12, 12, '#0f172a');
        rect(ctx, ox + 14, 14, 5, 5, led);
      });
    });

    // Items fallback (256x32: 0-3 package, 4-7 terminal)
    makeSheet('items', 256, 32, 8, 1, (ctx) => {
      for (let f = 0; f < 4; f++) {
        const ox = f * 32;
        rect(ctx, ox + 7, 8, 18, 16, '#1e293b');
        rect(ctx, ox + 9, 10, 14, 12, f % 2 === 0 ? '#00f5d4' : '#38bdf8');
        rect(ctx, ox + 13, 14, 6, 4, '#fbbf24');
      }
      for (let f = 4; f < 8; f++) {
        const ox = f * 32;
        rect(ctx, ox + 6, 4, 20, 24, '#334155');
        rect(ctx, ox + 9, 7, 14, 14, f >= 6 ? '#10b981' : '#f59e0b');
      }
    });

    // Tiles fallback (256x32: 8 tiles)
    makeSheet('tiles', 256, 32, 8, 1, (ctx) => {
      rect(ctx, 0, 0, 32, 32, '#111827');
      ctx.strokeStyle = '#1e293b';
      ctx.strokeRect(0.5, 0.5, 31, 31);
      rect(ctx, 32, 0, 32, 32, '#141d2e');
      ctx.strokeStyle = '#243247';
      ctx.strokeRect(32.5, 0.5, 31, 31);
      rect(ctx, 64, 0, 32, 32, '#334155');
      rect(ctx, 64, 0, 32, 6, '#64748b');
      rect(ctx, 64, 24, 32, 8, '#0f172a');
      rect(ctx, 96, 0, 32, 32, '#1e293b');
      rect(ctx, 100, 4, 24, 18, '#0f172a');
      rect(ctx, 100, 22, 24, 3, '#0ea5e9');
      // Shadow zone
      rect(ctx, 128, 0, 32, 32, '#070a12');
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeRect(128.5, 0.5, 31, 31);
      // Locker
      rect(ctx, 160, 0, 32, 32, '#111827');
      rect(ctx, 164, 4, 24, 24, '#334155');
      rect(ctx, 166, 6, 20, 16, '#1e293b');
      rect(ctx, 172, 22, 8, 2, '#38bdf8');
      // Exit locked & open
      rect(ctx, 192, 0, 32, 32, '#334155');
      rect(ctx, 201, 9, 14, 14, '#f59e0b');
      rect(ctx, 224, 0, 32, 32, '#065f46');
      rect(ctx, 231, 7, 18, 18, '#10b981');
    });

    // FX fallback (128x32: 4 icons)
    makeSheet('fx', 128, 32, 4, 1, (ctx) => {
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#facc15';
      ctx.fillText('?', 16, 16);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('!', 48, 16);
      rect(ctx, 72, 10, 16, 12, '#38bdf8');
      rect(ctx, 104, 8, 16, 16, '#00f5d4');
    });
  }

  create() {
    this.ensureFallbackSpritesheets();
    // Courier animations (4 cols x 5 rows)
    const dirs = ['down', 'up', 'left', 'right'];
    dirs.forEach((dir, row) => {
      this.anims.create({
        key: `courier-walk-${dir}`,
        frames: this.anims.generateFrameNumbers('courier', { start: row * 4, end: row * 4 + 3 }),
        frameRate: 9,
        repeat: -1
      });
      this.anims.create({
        key: `courier-idle-${dir}`,
        frames: [{ key: 'courier', frame: row * 4 }],
        frameRate: 1
      });
      this.anims.create({
        key: `courier-crouch-${dir}`,
        frames: [{ key: 'courier', frame: 16 + row }],
        frameRate: 1
      });
    });

    // Guard animations (4 cols x 4 rows)
    dirs.forEach((dir, row) => {
      this.anims.create({
        key: `guard-walk-${dir}`,
        frames: this.anims.generateFrameNumbers('guard', { start: row * 4, end: row * 4 + 3 }),
        frameRate: 7,
        repeat: -1
      });
      this.anims.create({
        key: `guard-idle-${dir}`,
        frames: [{ key: 'guard', frame: row * 4 }],
        frameRate: 1
      });
    });

    // Item animations
    this.anims.create({
      key: 'package-pulse',
      frames: this.anims.generateFrameNumbers('items', { start: 0, end: 3 }),
      frameRate: 5,
      repeat: -1
    });
    this.anims.create({
      key: 'terminal-locked',
      frames: this.anims.generateFrameNumbers('items', { start: 4, end: 5 }),
      frameRate: 3,
      repeat: -1
    });
    this.anims.create({
      key: 'terminal-hacked',
      frames: this.anims.generateFrameNumbers('items', { start: 6, end: 7 }),
      frameRate: 3,
      repeat: -1
    });

    this.scene.start('MenuScene');
  }
}

class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    ui.activeScene = this;
    // Animated stealth diorama backdrop behind the main menu
    const lvl = LEVELS[0];
    for (let y = 0; y < MAP_ROWS; y++) {
      for (let x = 0; x < MAP_COLS; x++) {
        const ch = lvl.map[y][x];
        let tile = (x + y) % 2 === 0 ? TILES.FLOOR : TILES.FLOOR_ALT;
        if (ch === '#') tile = TILES.WALL;
        else if (ch === '=') tile = TILES.PILLAR;
        else if (ch === '~') tile = TILES.SHADOW;
        else if (ch === 'H') tile = TILES.LOCKER;
        else if (ch === 'X') tile = TILES.EXIT_OPEN;
        this.add.image(x * TILE_SIZE + 16, y * TILE_SIZE + 16, 'tiles', tile).setAlpha(0.75);
      }
    }

    this.demoCourier = this.add.sprite(2 * TILE_SIZE + 16, 2 * TILE_SIZE + 16, 'courier', 0);
    this.demoCourier.play('courier-walk-right');
    this.tweens.add({
      targets: this.demoCourier,
      x: 7 * TILE_SIZE + 16,
      duration: 2400,
      yoyo: true,
      repeat: -1,
      onYoyo: () => this.demoCourier.play('courier-walk-left'),
      onRepeat: () => this.demoCourier.play('courier-walk-right')
    });

    this.demoGuard = this.add.sprite(14 * TILE_SIZE + 16, 7 * TILE_SIZE + 16, 'guard', 0);
    this.demoGuard.play('guard-walk-right');
    this.tweens.add({
      targets: this.demoGuard,
      x: 21 * TILE_SIZE + 16,
      duration: 3200,
      yoyo: true,
      repeat: -1,
      onYoyo: () => this.demoGuard.play('guard-walk-left'),
      onRepeat: () => this.demoGuard.play('guard-walk-right')
    });

    const pkg = this.add.sprite(14 * TILE_SIZE + 16, 4 * TILE_SIZE + 16, 'items', 0);
    pkg.play('package-pulse');
  }
}

class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.levelId = (data && data.levelId) || 1;
    this.levelConfig = LEVELS.find(l => l.id === this.levelId) || LEVELS[0];
  }

  create() {
    ui.activeScene = this;
    this.anims.resumeAll();
    this.physics.world.resume();
    this.isPaused = false;
    this.isEnded = false;
    this.elapsedSec = 0;
    this.score = 0;
    this.timesSpotted = 0;
    this.camDisableTimer = 0;

    this.solidGrid = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false));
    this.shadowZones = [];
    this.lockers = [];
    this.packages = [];
    this.terminals = [];
    this.guards = [];
    this.camerasList = [];
    this.exitCoords = { tx: 23, ty: 1 };

    this.wallsGroup = this.physics.add.staticGroup();
    this.buildLevelMap();

    // Vision cone graphics layer (drawn below entities)
    this.coneGraphics = this.add.graphics().setDepth(4);
    this.hudGraphics = this.add.graphics().setDepth(18);

    this.createPlayer();
    this.createGuards();
    this.createCameras();
    this.setupInput();

    this.physics.add.collider(this.player, this.wallsGroup);
    this.guards.forEach(g => {
      this.physics.add.collider(g.sprite, this.wallsGroup);
    });

    this.syncObjectiveState();
  }

  buildLevelMap() {
    const rows = this.levelConfig.map;
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const ch = rows[ty][tx];
        const px = tx * TILE_SIZE + 16;
        const py = ty * TILE_SIZE + 16;

        // Base floor everywhere first
        const floorTile = (tx + ty) % 2 === 0 ? TILES.FLOOR : TILES.FLOOR_ALT;
        this.add.image(px, py, 'tiles', floorTile).setDepth(0);

        if (ch === '#' || ch === '=') {
          const wallTile = ch === '#' ? TILES.WALL : TILES.PILLAR;
          const wall = this.wallsGroup.create(px, py, 'tiles', wallTile);
          wall.setDepth(2);
          wall.refreshBody();
          this.solidGrid[ty][tx] = true;
        } else if (ch === '~') {
          this.add.image(px, py, 'tiles', TILES.SHADOW).setDepth(1);
          this.shadowZones.push({ tx, ty, x: px, y: py });
        } else if (ch === 'H') {
          const lockerImg = this.add.image(px, py, 'tiles', TILES.LOCKER).setDepth(2);
          this.lockers.push({ tx, ty, x: px, y: py, sprite: lockerImg });
        } else if (ch === 'P') {
          this.spawnCoords = { x: px, y: py };
        } else if (ch === 'D') {
          const pkg = this.add.sprite(px, py, 'items', 0).setDepth(6);
          pkg.play('package-pulse');
          this.packages.push({ x: px, y: py, sprite: pkg, collected: false });
        } else if (ch === 'T') {
          const term = this.add.sprite(px, py, 'items', 4).setDepth(6);
          term.play('terminal-locked');
          this.terminals.push({ x: px, y: py, sprite: term, hacked: false });
        } else if (ch === 'X') {
          this.exitCoords = { tx, ty, x: px, y: py };
          this.exitTile = this.add.image(px, py, 'tiles', TILES.EXIT_LOCKED).setDepth(2);
        }
      }
    }
  }

  createPlayer() {
    const start = this.spawnCoords || { x: 48, y: 80 };
    this.player = this.physics.add.sprite(start.x, start.y, 'courier', 0).setDepth(10);
    this.player.setCollideWorldBounds(true);
    this.player.body.setSize(18, 18);
    this.player.body.setOffset(7, 11);

    this.playerState = {
      dir: 'down',
      sneaking: false,
      inShadow: false,
      inLocker: false,
      activeLocker: null,
      hidden: false
    };

    this.stealthBadge = this.add.sprite(start.x, start.y - 24, 'fx', 2)
      .setDepth(16)
      .setScale(0.65)
      .setVisible(false);
  }

  createGuards() {
    this.levelConfig.guards.forEach((cfg) => {
      const startWp = cfg.waypoints[0];
      const sx = startWp.tx * TILE_SIZE + 16;
      const sy = startWp.ty * TILE_SIZE + 16;
      const sprite = this.physics.add.sprite(sx, sy, 'guard', 0).setDepth(10);
      sprite.body.setSize(18, 18);
      sprite.body.setOffset(7, 11);

      const icon = this.add.sprite(sx, sy - 24, 'fx', 0).setDepth(16).setScale(0.7).setVisible(false);

      this.guards.push({
        cfg,
        sprite,
        icon,
        wpIndex: 1 % cfg.waypoints.length,
        waitTimer: 0,
        angle: 0,
        state: 'PATROL', // PATROL | SUSPICIOUS | ALERT | SEARCH
        suspicion: 0,    // 0..100
        lastKnown: null,
        searchTimer: 0,
        dir: 'down'
      });
    });
  }

  createCameras() {
    this.levelConfig.cameras.forEach((cfg) => {
      const cx = cfg.tx * TILE_SIZE + 16;
      const cy = cfg.ty * TILE_SIZE + 16;
      const sprite = this.add.sprite(cx, cy, 'camera', 0).setDepth(11);
      const icon = this.add.sprite(cx, cy - 22, 'fx', 0).setDepth(16).setScale(0.65).setVisible(false);
      this.camerasList.push({
        cfg,
        x: cx,
        y: cy,
        sprite,
        icon,
        angleDeg: cfg.minDeg,
        dir: 1,
        pauseTimer: 0,
        suspicion: 0
      });
    });
  }

  setupInput() {
    this.keys = this.input.keyboard.addKeys({
      w: Phaser.Input.Keyboard.KeyCodes.W,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      e: Phaser.Input.Keyboard.KeyCodes.E,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE
    });
  }

  setPaused(paused) {
    this.isPaused = paused;
    if (paused) {
      this.physics.world.pause();
      this.anims.pauseAll();
    } else {
      this.physics.world.resume();
      this.anims.resumeAll();
    }
  }

  update(time, deltaMs) {
    if (this.isPaused || this.isEnded) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    this.elapsedSec += dt;

    if (this.camDisableTimer > 0) {
      this.camDisableTimer = Math.max(0, this.camDisableTimer - dt);
    }

    this.handlePlayerMovement(dt);
    this.handleInteractions();
    this.updateCameras(dt);
    this.updateGuards(dt);
    this.renderVisionCones();
    this.checkExitExtraction();
    this.syncObjectiveState();
  }

  handlePlayerMovement(dt) {
    const actionJustPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.e) ||
      Phaser.Input.Keyboard.JustDown(this.keys.space) ||
      TouchState.actionPressed;
    this.actionJustPressed = actionJustPressed;
    TouchState.actionPressed = false;

    if (this.playerState.inLocker) {
      this.player.setVelocity(0, 0);
      this.player.setVisible(false);
      this.stealthBadge.setPosition(this.playerState.activeLocker.x, this.playerState.activeLocker.y - 22);
      this.stealthBadge.setVisible(true);

      // Exit locker with action key or pressing movement
      if (this.actionJustPressed) {
        this.exitLocker();
        this.actionJustPressed = false;
      }
      return;
    }

    this.player.setVisible(true);

    let vx = 0;
    let vy = 0;
    if (this.keys.a.isDown || this.keys.left.isDown) vx -= 1;
    if (this.keys.d.isDown || this.keys.right.isDown) vx += 1;
    if (this.keys.w.isDown || this.keys.up.isDown) vy -= 1;
    if (this.keys.s.isDown || this.keys.down.isDown) vy += 1;

    if (Math.abs(TouchState.vx) > 0.1 || Math.abs(TouchState.vy) > 0.1) {
      vx = TouchState.vx;
      vy = TouchState.vy;
    }

    const len = Math.hypot(vx, vy);
    if (len > 1) {
      vx /= len;
      vy /= len;
    }

    this.playerState.sneaking = this.keys.shift.isDown || TouchState.sneak;
    const speed = this.playerState.sneaking ? 105 : 168;
    this.player.setVelocity(vx * speed, vy * speed);

    // Direction & animation
    if (len > 0.08) {
      if (Math.abs(vx) > Math.abs(vy)) {
        this.playerState.dir = vx < 0 ? 'left' : 'right';
      } else {
        this.playerState.dir = vy < 0 ? 'up' : 'down';
      }
      if (this.playerState.sneaking) {
        this.player.play(`courier-crouch-${this.playerState.dir}`, true);
      } else {
        this.player.play(`courier-walk-${this.playerState.dir}`, true);
      }
      audio.playFootstep(this.playerState.sneaking);
    } else {
      const animKey = this.playerState.sneaking
        ? `courier-crouch-${this.playerState.dir}`
        : `courier-idle-${this.playerState.dir}`;
      this.player.play(animKey, true);
    }

    // Shadow zone check
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    this.playerState.inShadow = this.shadowZones.some(z => z.tx === ptx && z.ty === pty);
    this.playerState.hidden = this.playerState.inShadow || this.playerState.inLocker;

    this.player.setAlpha(this.playerState.inShadow ? 0.52 : 1);
    if (this.playerState.inShadow) {
      this.stealthBadge.setPosition(this.player.x, this.player.y - 24);
      this.stealthBadge.setVisible(true);
    } else {
      this.stealthBadge.setVisible(false);
    }
  }

  enterLocker(locker) {
    this.playerState.inLocker = true;
    this.playerState.activeLocker = locker;
    this.playerState.hidden = true;
    this.player.setPosition(locker.x, locker.y);
    this.player.setVelocity(0, 0);
    locker.sprite.setTint(0x38bdf8);
    audio.play('hide', 0.45);
  }

  exitLocker() {
    if (this.playerState.activeLocker) {
      this.playerState.activeLocker.sprite.clearTint();
    }
    this.playerState.inLocker = false;
    this.playerState.activeLocker = null;
    this.playerState.hidden = this.playerState.inShadow;
    this.player.setVisible(true);
    audio.play('hide', 0.35);
  }

  handleInteractions() {
    // 1. Collect Data Packages automatically on touch
    for (const pkg of this.packages) {
      if (!pkg.collected && Phaser.Math.Distance.Between(this.player.x, this.player.y, pkg.x, pkg.y) < 26) {
        pkg.collected = true;
        pkg.sprite.setVisible(false);
        this.score += 300;
        audio.play('pickup', 0.55);
        this.spawnSpark(pkg.x, pkg.y);
      }
    }

    // 2. Nearby Terminal or Locker prompt
    this.currentPrompt = '';
    const actCue = ui.isTouchEnabled() ? 'TAP [HIDE / ACT]' : 'PRESS [E] / [SPACE]';
    const nearTerminal = this.terminals.find(
      t => !t.hacked && Phaser.Math.Distance.Between(this.player.x, this.player.y, t.x, t.y) < 38
    );

    if (nearTerminal && !this.playerState.inLocker) {
      this.currentPrompt = `${actCue} TO HACK SECURITY NODE`;
      if (this.actionJustPressed) {
        nearTerminal.hacked = true;
        nearTerminal.sprite.play('terminal-hacked');
        this.score += 250;
        this.camDisableTimer = 12; // Disables security cameras for 12s!
        audio.play('hack', 0.55);
        this.spawnSpark(nearTerminal.x, nearTerminal.y);
        return;
      }
    }

    if (this.playerState.inLocker) {
      this.currentPrompt = `HIDDEN IN LOCKER — ${actCue} TO EXIT`;
      return;
    }

    const nearLocker = this.lockers.find(
      l => Phaser.Math.Distance.Between(this.player.x, this.player.y, l.x, l.y) < 34
    );
    if (nearLocker) {
      this.currentPrompt = `${actCue} TO HIDE IN LOCKER`;
      if (this.actionJustPressed) {
        // Cannot conceal cleanly if an alerted guard is already right on top of player
        const guardPointBlank = this.guards.some(
          g => g.state === 'ALERT' && Phaser.Math.Distance.Between(g.sprite.x, g.sprite.y, this.player.x, this.player.y) < 52
        );
        if (!guardPointBlank) {
          this.enterLocker(nearLocker);
        }
      }
    }
  }

  spawnSpark(x, y) {
    const spk = this.add.sprite(x, y, 'fx', 3).setDepth(17).setScale(0.9);
    this.tweens.add({
      targets: spk,
      scale: 1.5,
      alpha: 0,
      duration: 320,
      onComplete: () => spk.destroy()
    });
  }

  // --- RAYCASTING FOR REALISTIC WALL-OCCLUDED CONES ---
  castRay(ox, oy, angleRad, maxDist) {
    const step = 6;
    const dx = Math.cos(angleRad);
    const dy = Math.sin(angleRad);
    for (let d = step; d <= maxDist; d += step) {
      const rx = ox + dx * d;
      const ry = oy + dy * d;
      const tx = Math.floor(rx / TILE_SIZE);
      const ty = Math.floor(ry / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS || this.solidGrid[ty][tx]) {
        return { x: rx, y: ry, dist: d };
      }
    }
    return { x: ox + dx * maxDist, y: oy + dy * maxDist, dist: maxDist };
  }

  hasLineOfSight(x1, y1, x2, y2) {
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const hit = this.castRay(x1, y1, angle, dist);
    return hit.dist >= dist - 8;
  }

  canDetectPlayer(ox, oy, facingRad, fovDeg, maxRange) {
    if (this.playerState.inLocker) return { visible: false, dist: 9999 };

    let effectiveRange = maxRange;
    if (this.playerState.inShadow) effectiveRange = 54;
    else if (this.playerState.sneaking) effectiveRange *= 0.74;

    const dist = Phaser.Math.Distance.Between(ox, oy, this.player.x, this.player.y);
    if (dist > effectiveRange) return { visible: false, dist };

    const angleToPlayer = Math.atan2(this.player.y - oy, this.player.x - ox);
    const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - facingRad));
    if (diff > Phaser.Math.DegToRad(fovDeg * 0.5)) return { visible: false, dist };

    if (!this.hasLineOfSight(ox, oy, this.player.x, this.player.y)) {
      return { visible: false, dist };
    }
    return { visible: true, dist };
  }

  updateCameras(dt) {
    for (const cam of this.camerasList) {
      if (this.camDisableTimer > 0) {
        cam.suspicion = 0;
        cam.sprite.setFrame(1);
        cam.icon.setVisible(false);
        continue;
      }

      if (cam.pauseTimer > 0) {
        cam.pauseTimer -= dt;
      } else {
        cam.angleDeg += cam.dir * cam.cfg.speedDeg * dt;
        if (cam.angleDeg >= cam.cfg.maxDeg) {
          cam.angleDeg = cam.cfg.maxDeg;
          cam.dir = -1;
          cam.pauseTimer = 0.55;
        } else if (cam.angleDeg <= cam.cfg.minDeg) {
          cam.angleDeg = cam.cfg.minDeg;
          cam.dir = 1;
          cam.pauseTimer = 0.55;
        }
      }

      const rad = Phaser.Math.DegToRad(cam.angleDeg);
      const det = this.canDetectPlayer(cam.x, cam.y, rad, cam.cfg.fovDeg, cam.cfg.range);
      if (det.visible) {
        const prev = cam.suspicion;
        cam.suspicion = Math.min(100, cam.suspicion + 135 * dt);
        if (prev < 20 && cam.suspicion >= 20) {
          audio.play('suspicion', 0.4);
        }
        cam.sprite.setFrame(cam.suspicion > 60 ? 3 : 2);
        cam.icon.setFrame(cam.suspicion > 65 ? 1 : 0).setVisible(true);

        if (cam.suspicion >= 100) {
          this.triggerGameOver('Detected by Security Camera lockdown beam.');
          return;
        }
      } else {
        cam.suspicion = Math.max(0, cam.suspicion - 65 * dt);
        cam.sprite.setFrame(cam.suspicion > 15 ? 2 : 0);
        cam.icon.setVisible(cam.suspicion > 15);
      }
    }
  }

  updateGuards(dt) {
    for (const g of this.guards) {
      const det = this.canDetectPlayer(g.sprite.x, g.sprite.y, g.angle, g.cfg.fovDeg, g.cfg.range);

      if (det.visible) {
        const rate = det.dist < 62 ? 260 : (this.playerState.sneaking ? 95 : 165);
        const wasAlert = g.state === 'ALERT';
        const wasSusp = g.state === 'SUSPICIOUS';
        g.suspicion = Math.min(100, g.suspicion + rate * dt);
        g.lastKnown = { x: this.player.x, y: this.player.y };

        if (g.suspicion >= 100) {
          if (!wasAlert) {
            this.timesSpotted += 1;
            audio.play('alert', 0.55);
          }
          g.state = 'ALERT';
          g.searchTimer = 4.0;
        } else if (g.suspicion >= 20) {
          if (!wasSusp && !wasAlert) audio.play('suspicion', 0.4);
          g.state = 'SUSPICIOUS';
        }
      } else {
        if (g.state === 'ALERT') {
          g.searchTimer -= dt;
          if (g.searchTimer <= 0) {
            g.state = 'SEARCH';
            g.searchTimer = 2.6;
          }
        } else if (g.state === 'SEARCH') {
          g.suspicion = Math.max(0, g.suspicion - 28 * dt);
          g.searchTimer -= dt;
          if (g.searchTimer <= 0) {
            g.state = 'PATROL';
          }
        } else {
          g.suspicion = Math.max(0, g.suspicion - 45 * dt);
          if (g.suspicion <= 5) {
            g.state = 'PATROL';
          }
        }
      }

      // Movement logic by AI state
      if (g.state === 'ALERT' && g.lastKnown) {
        this.moveGuardToward(g, g.lastKnown.x, g.lastKnown.y, g.cfg.chaseSpeed, dt);
        if (!this.playerState.inLocker &&
            Phaser.Math.Distance.Between(g.sprite.x, g.sprite.y, this.player.x, this.player.y) < 24) {
          this.triggerGameOver('Intercepted by Sector Sentinel patrol.');
          return;
        }
      } else if (g.state === 'SUSPICIOUS' && g.lastKnown) {
        g.sprite.setVelocity(0, 0);
        g.angle = Phaser.Math.Angle.RotateTo(
          g.angle,
          Math.atan2(g.lastKnown.y - g.sprite.y, g.lastKnown.x - g.sprite.x),
          3.5 * dt
        );
        this.updateGuardAnim(g, false);
      } else if (g.state === 'SEARCH' && g.lastKnown) {
        const d = Phaser.Math.Distance.Between(g.sprite.x, g.sprite.y, g.lastKnown.x, g.lastKnown.y);
        if (d > 14) {
          this.moveGuardToward(g, g.lastKnown.x, g.lastKnown.y, g.cfg.speed, dt);
        } else {
          g.sprite.setVelocity(0, 0);
          g.angle += 2.2 * dt; // look around
          this.updateGuardAnim(g, false);
        }
      } else {
        // PATROL
        const wp = g.cfg.waypoints[g.wpIndex];
        const tx = wp.tx * TILE_SIZE + 16;
        const ty = wp.ty * TILE_SIZE + 16;
        const dist = Phaser.Math.Distance.Between(g.sprite.x, g.sprite.y, tx, ty);
        if (dist < 6) {
          g.sprite.setVelocity(0, 0);
          this.updateGuardAnim(g, false);
          g.waitTimer += dt;
          if (g.waitTimer >= 0.45) {
            g.waitTimer = 0;
            g.wpIndex = (g.wpIndex + 1) % g.cfg.waypoints.length;
          }
        } else {
          this.moveGuardToward(g, tx, ty, g.cfg.speed, dt);
        }
      }

      // Update floating '?' or '!' icon
      g.icon.setPosition(g.sprite.x, g.sprite.y - 24);
      if (g.state === 'ALERT') {
        g.icon.setFrame(1).setVisible(true);
      } else if (g.state === 'SUSPICIOUS' || g.state === 'SEARCH') {
        g.icon.setFrame(0).setVisible(true);
      } else {
        g.icon.setVisible(false);
      }
    }
  }

  moveGuardToward(g, targetX, targetY, speed, dt) {
    const angle = Math.atan2(targetY - g.sprite.y, targetX - g.sprite.x);
    g.angle = Phaser.Math.Angle.RotateTo(g.angle, angle, 6 * dt);
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    g.sprite.setVelocity(vx, vy);

    if (Math.abs(vx) > Math.abs(vy)) {
      g.dir = vx < 0 ? 'left' : 'right';
    } else {
      g.dir = vy < 0 ? 'up' : 'down';
    }
    this.updateGuardAnim(g, true);
  }

  updateGuardAnim(g, moving) {
    const key = moving ? `guard-walk-${g.dir}` : `guard-idle-${g.dir}`;
    g.sprite.play(key, true);
  }

  renderVisionCones() {
    this.coneGraphics.clear();
    this.hudGraphics.clear();

    const drawCone = (ox, oy, centerRad, fovDeg, range, fillColor, fillAlpha) => {
      const rays = 20;
      const half = Phaser.Math.DegToRad(fovDeg * 0.5);
      this.coneGraphics.fillStyle(fillColor, fillAlpha);
      this.coneGraphics.beginPath();
      this.coneGraphics.moveTo(ox, oy);
      for (let i = 0; i <= rays; i++) {
        const a = centerRad - half + (i / rays) * (half * 2);
        const hit = this.castRay(ox, oy, a, range);
        this.coneGraphics.lineTo(hit.x, hit.y);
      }
      this.coneGraphics.closePath();
      this.coneGraphics.fillPath();
    };

    // Guard cones
    for (const g of this.guards) {
      let color = 0x38bdf8;
      let alpha = 0.2;
      if (g.state === 'ALERT') {
        color = 0xef4444;
        alpha = 0.34;
      } else if (g.state === 'SUSPICIOUS' || g.state === 'SEARCH') {
        color = 0xf59e0b;
        alpha = 0.28;
      }
      drawCone(g.sprite.x, g.sprite.y, g.angle, g.cfg.fovDeg, g.cfg.range, color, alpha);
    }

    // Camera cones
    for (const cam of this.camerasList) {
      if (this.camDisableTimer > 0) continue;
      let color = 0x00f5d4;
      let alpha = 0.17;
      if (cam.suspicion > 60) {
        color = 0xef4444;
        alpha = 0.32;
      } else if (cam.suspicion > 15) {
        color = 0xf59e0b;
        alpha = 0.26;
      }
      drawCone(cam.x, cam.y, Phaser.Math.DegToRad(cam.angleDeg), cam.cfg.fovDeg, cam.cfg.range, color, alpha);
    }

    // Camera stun timer bar above player or top indicator when cameras are disabled
    if (this.camDisableTimer > 0 && this.camerasList.length > 0) {
      const ratio = this.camDisableTimer / 12;
      this.hudGraphics.fillStyle(0x0f172a, 0.85);
      this.hudGraphics.fillRect(GAME_WIDTH / 2 - 70, 8, 140, 12);
      this.hudGraphics.fillStyle(0x10b981, 0.95);
      this.hudGraphics.fillRect(GAME_WIDTH / 2 - 68, 10, 136 * ratio, 8);
    }
  }

  areObjectivesComplete() {
    const allPkgs = this.packages.every(p => p.collected);
    const allTerms = this.terminals.every(t => t.hacked);
    return allPkgs && allTerms;
  }

  checkExitExtraction() {
    const ready = this.areObjectivesComplete();
    this.exitTile.setFrame(ready ? TILES.EXIT_OPEN : TILES.EXIT_LOCKED);
    if (!ready) return;

    const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.exitCoords.x, this.exitCoords.y);
    if (dist < 24) {
      this.triggerVictory();
    }
  }

  syncObjectiveState() {
    const collected = this.packages.filter(p => p.collected).length;
    const totalPackages = this.packages.length;
    const hackedTerminals = this.terminals.filter(t => t.hacked).length;
    const totalTerminals = this.terminals.length;

    let objectiveText = 'REACH EXTRACTION PAD (GREEN)';
    if (collected < totalPackages) {
      objectiveText = `COLLECT DATA PACKAGES (${collected}/${totalPackages})`;
    } else if (hackedTerminals < totalTerminals) {
      objectiveText = `HACK SECURITY NODES (${hackedTerminals}/${totalTerminals})`;
    }

    const alerted = this.guards.some(g => g.state === 'ALERT');
    const suspicious = !alerted && (
      this.guards.some(g => g.state === 'SUSPICIOUS' || g.state === 'SEARCH') ||
      this.camerasList.some(c => c.suspicion > 15)
    );

    ui.updateHUD({
      levelId: this.levelId,
      collected,
      totalPackages,
      hackedTerminals,
      totalTerminals,
      elapsedSec: this.elapsedSec,
      liveScore: this.score,
      objectiveText,
      alerted,
      suspicious,
      hidden: this.playerState.hidden,
      inLocker: this.playerState.inLocker,
      sneaking: this.playerState.sneaking,
      promptText: this.currentPrompt
    });
  }

  triggerGameOver(reason) {
    if (this.isEnded) return;
    this.isEnded = true;
    this.player.setVelocity(0, 0);
    this.guards.forEach(g => g.sprite.setVelocity(0, 0));
    audio.play('gameover', 0.55);

    const collected = this.packages.filter(p => p.collected).length;
    ui.showGameOver({
      reason,
      elapsedSec: this.elapsedSec,
      collected,
      totalPackages: this.packages.length
    });
  }

  triggerVictory() {
    if (this.isEnded) return;
    this.isEnded = true;
    this.player.setVelocity(0, 0);
    this.guards.forEach(g => g.sprite.setVelocity(0, 0));
    audio.play('win', 0.6);

    const baseScore = 500 * this.levelId;
    const packageScore = this.packages.length * 300;
    const terminalScore = this.terminals.length * 250;
    const timeBonus = Math.max(0, Math.round((this.levelConfig.parTime * 1.5 - this.elapsedSec) * 15));
    const stealthBonus = this.timesSpotted === 0 ? 500 : Math.max(100, 400 - this.timesSpotted * 150);
    const totalScore = baseScore + packageScore + terminalScore + timeBonus + stealthBonus;

    let stars = 1;
    if (this.elapsedSec <= this.levelConfig.parTime * 1.25) stars = 2;
    if (this.elapsedSec <= this.levelConfig.parTime && this.timesSpotted === 0) stars = 3;

    // Persist progress in LocalStorage
    const lvlSave = ui.saveData.levels[this.levelId];
    const isNewBest = totalScore > (lvlSave.bestScore || 0);
    lvlSave.completed = true;
    lvlSave.bestScore = Math.max(lvlSave.bestScore || 0, totalScore);
    lvlSave.bestTime = lvlSave.bestTime == null ? this.elapsedSec : Math.min(lvlSave.bestTime, this.elapsedSec);
    lvlSave.stars = Math.max(lvlSave.stars || 0, stars);

    if (this.levelId >= ui.saveData.unlockedLevel && this.levelId < LEVELS.length) {
      ui.saveData.unlockedLevel = this.levelId + 1;
    }
    SaveSystem.save(ui.saveData);

    ui.showVictory({
      baseScore,
      packageScore,
      terminalScore,
      timeBonus,
      stealthBonus,
      totalScore,
      stars,
      isNewBest,
      elapsedSec: this.elapsedSec,
      packages: this.packages.length,
      terminals: this.terminals.length
    });
  }
}

// ==========================================
// 6. BOOTSTRAP PHASER GAME (Canvas Renderer)
// ==========================================
const initialSave = SaveSystem.load();
const audio = new AudioManager(initialSave);
const ui = new UIController(initialSave, audio);

const phaserConfig = {
  type: Phaser.CANVAS,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#070b14',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },
  scene: [PreloadScene, MenuScene, GameScene]
};

const game = new Phaser.Game(phaserConfig);
ui.setGameInstance(game);
