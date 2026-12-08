/**
 * ============================================================================
 * EL INVERNADERO AMATISTA — MOTOR INTERACTIVO PRINCIPAL (app.js)
 * Incluye: Carta #0 de bienvenida, estados de carga/vacío/error con reintento,
 * sello morado siempre visible, giro 3D con floriografía + mensaje secreto,
 * y apartado interactivo "Crear Ramo" con arrastre táctil aislado.
 * ============================================================================
 */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    THEME: 'invernadero_theme',
    OPENED: 'invernadero_opened_ids',
    FAVORITES: 'invernadero_favorite_ids',
    LAST_MIST: 'invernadero_last_mist_ts',
    WELCOME_SEEN: 'invernadero_welcome_seen',
    BOUQUET_POS: 'invernadero_bouquet_positions'
  };

  const state = {
    cartas: [],
    welcomeCard: null,
    dailyCards: [],
    openedIds: new Set(),
    favoriteIds: new Set(),
    welcomeSeen: false,
    bouquetPositions: {},
    currentCard: null,
    activeScene: 'scene-status',
    openedFromShelf: false,
    currentWing: 0,
    wingsPerPage: 12,
    theme: 'nox',
    mistActive: false,
    audioUnlocked: false,
    musicEnabled: true,
    rainEnabled: false,
    isMagicHour: false,
    isFullMoon: false,
    parallax: {
      targetX: 0,
      targetY: 0,
      currentX: 0,
      currentY: 0,
      gyroActive: false
    }
  };

  const $ = (id) => document.getElementById(id);

  const dom = {
    html: document.documentElement,
    particlesCanvas: $('particles-canvas'),
    mistOverlay: $('mist-overlay'),
    mistCanvas: $('mist-canvas'),
    moonIcon: $('moon-phase-icon'),
    dayCounter: $('day-counter'),
    moonName: $('moon-phase-name'),
    btnRain: $('btn-rain'),
    btnMusic: $('btn-music'),
    btnTheme: $('btn-theme'),
    toast: $('magic-toast'),

    // Escenas
    scenes: {
      status: $('scene-status'),
      welcome: $('scene-welcome'),
      envelope: $('scene-envelope'),
      card: $('scene-card'),
      greenhouse: $('scene-greenhouse')
    },

    // Estados globales
    stateLoading: $('state-loading'),
    stateEmpty: $('state-empty'),
    stateError: $('state-error'),
    errorDetailMsg: $('error-detail-msg'),
    btnRetryLoad: $('btn-retry-load'),

    // Escena 0: Bienvenida
    welcomeFlowerImg: $('welcome-flower-img'),
    welcomeFlowerFallback: $('welcome-flower-fallback'),
    welcomeTitle: $('welcome-title'),
    welcomeSubtitle: $('welcome-subtitle'),
    welcomeText: $('welcome-text'),
    welcomeSecretBox: $('welcome-secret-box'),
    welcomeSecretText: $('welcome-secret-text'),
    btnWelcomeContinue: $('btn-welcome-continue'),

    // Escena 1B: Sobre y Sello
    pendingBadge: $('pending-mail-badge'),
    pendingCount: $('pending-count'),
    envelopeSubtitle: $('envelope-subtitle'),
    envelopeCard: $('envelope-card'),
    sealBtn: $('seal-btn'),
    sealImg: $('seal-img'),
    sealFallback: $('seal-emblem-fallback'),
    sealHint: $('seal-hint'),

    // Escena 2 & 3: Carta 3D
    btnBackToShelf: $('btn-back-to-shelf'),
    cardDayBadge: $('card-day-badge'),
    btnFavorite: $('btn-favorite'),
    cardPerspective: $('card-perspective'),
    magicCard: $('magic-card'),
    flowerStage: $('flower-stage'),
    flowerGlow: $('flower-glow'),
    flowerImg: $('flower-img'),
    flowerFallback: $('flower-fallback'),
    flowerName: $('flower-name'),
    flowerScientific: $('flower-scientific'),
    flowerMeaning: $('flower-meaning'),
    btnFlipFront: $('btn-flip-front'),
    letterDate: $('letter-date'),
    backFlowerTitle: $('back-flower-title'),
    btnFlipBack: $('btn-flip-back'),
    enchantedText: $('enchanted-text'),
    voiceNoteZone: $('voice-note-zone'),
    btnVoiceNote: $('btn-voice-note'),
    secretZone: $('secret-zone'),
    btnSecret: $('btn-secret'),
    secretText: $('secret-text'),
    btnSaveDome: $('btn-save-dome'),

    // Escena 4: Invernadero y Crear Ramo
    tabShelves: $('tab-shelves'),
    tabBouquet: $('tab-bouquet'),
    viewShelves: $('view-shelves'),
    viewBouquet: $('view-bouquet'),
    wingPagination: $('wing-pagination'),
    btnPrevWing: $('btn-prev-wing'),
    btnNextWing: $('btn-next-wing'),
    wingLabel: $('wing-label'),
    domesGrid: $('domes-grid'),
    bouquetTitle: $('bouquet-alchemy-title'),
    btnResetBouquet: $('btn-reset-bouquet'),
    bouquetStage: $('bouquet-stage'),
    bouquetEmptyMsg: $('bouquet-empty-msg'),

    // Navegación y Orbe
    lightOrb: $('light-orb'),
    navToday: $('nav-today'),
    navGreenhouse: $('nav-greenhouse'),

    // Audios
    audioMusicCard: $('audio-music-card'),
    audioMusicShelf: $('audio-music-shelf'),
    audioRain: $('audio-rain'),
    sfxOwl: $('sfx-owl'),
    sfxPaper: $('sfx-paper'),
    sfxChime: $('sfx-chime'),
    audioVoice: $('audio-voice')
  };

  /* --------------------------------------------------------------------------
   * UTILIDADES
   * -------------------------------------------------------------------------- */
  function isWelcomeCard(card) {
    return Boolean(
      card && (card.esBienvenida === true || card.tipo === 'bienvenida' || card.id === 'carta-000' || card.dia === 0)
    );
  }

  function vibrate(pattern) {
    try {
      if ('vibrate' in navigator) navigator.vibrate(pattern);
    } catch (_) {}
  }

  let toastTimeout = null;
  function showToast(message, duration = 3200) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      dom.toast.hidden = true;
    }, duration);
  }

  function toRoman(num) {
    const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let n = Math.max(1, num);
    let result = '';
    for (const [val, sym] of map) {
      while (n >= val) {
        result += sym;
        n -= val;
      }
    }
    return result;
  }

  function formatDateES(isoDate) {
    if (!isoDate) return '';
    try {
      const [y, m, d] = isoDate.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      return dateObj.toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch (_) {
      return isoDate;
    }
  }

  function updateLunarWidget() {
    const now = new Date();
    const synodicMonth = 29.53058867;
    const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
    const daysSince = (now.getTime() - knownNewMoon) / 86400000;
    const phase = ((daysSince % synodicMonth) + synodicMonth) % synodicMonth;
    const ratio = phase / synodicMonth;

    let icon = '🌙';
    let name = 'Luna Creciente';
    state.isFullMoon = false;

    if (ratio < 0.03 || ratio >= 0.97) {
      icon = '🌑'; name = 'Luna Nueva';
    } else if (ratio < 0.22) {
      icon = '🌒'; name = 'Creciente Iluminada';
    } else if (ratio < 0.28) {
      icon = '🌓'; name = 'Cuarto Creciente';
    } else if (ratio < 0.47) {
      icon = '🌔'; name = 'Gibosa Creciente';
    } else if (ratio < 0.53) {
      icon = '🌕'; name = 'Luna Llena';
      state.isFullMoon = true;
    } else if (ratio < 0.72) {
      icon = '🌖'; name = 'Gibosa Menguante';
    } else if (ratio < 0.78) {
      icon = '🌗'; name = 'Cuarto Menguante';
    } else {
      icon = '🌘'; name = 'Luna Menguante';
    }

    if (dom.moonIcon) dom.moonIcon.textContent = icon;
    if (dom.moonName) dom.moonName.textContent = name;

    const hh = now.getHours();
    const mm = now.getMinutes();
    state.isMagicHour = (hh === 11 && mm === 11) || (hh === 23 && mm === 11) || (hh === 0 && mm === 0) || state.isFullMoon;
  }

  /* --------------------------------------------------------------------------
   * PERSISTENCIA LOCAL Y TEMA
   * -------------------------------------------------------------------------- */
  function loadLocalState() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
      if (savedTheme === 'lumos' || savedTheme === 'nox') state.theme = savedTheme;

      const opened = JSON.parse(localStorage.getItem(STORAGE_KEYS.OPENED) || '[]');
      const favs = JSON.parse(localStorage.getItem(STORAGE_KEYS.FAVORITES) || '[]');
      const pos = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOUQUET_POS) || '{}');

      state.openedIds = new Set(Array.isArray(opened) ? opened : []);
      state.favoriteIds = new Set(Array.isArray(favs) ? favs : []);
      state.bouquetPositions = pos && typeof pos === 'object' ? pos : {};
      state.welcomeSeen = localStorage.getItem(STORAGE_KEYS.WELCOME_SEEN) === '1';
    } catch (_) {}
    applyTheme(state.theme, false);
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
      localStorage.setItem(STORAGE_KEYS.OPENED, JSON.stringify([...state.openedIds]));
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify([...state.favoriteIds]));
      localStorage.setItem(STORAGE_KEYS.BOUQUET_POS, JSON.stringify(state.bouquetPositions));
      if (state.welcomeSeen) localStorage.setItem(STORAGE_KEYS.WELCOME_SEEN, '1');
    } catch (_) {}
  }

  function applyTheme(theme, persist = true) {
    state.theme = theme;
    dom.html.setAttribute('data-theme', theme);
    if (dom.btnTheme) {
      dom.btnTheme.title = theme === 'nox' ? 'Modo Nox activo (cambiar a Lumos)' : 'Modo Lumos activo (cambiar a Nox)';
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'nox' ? '#0D0716' : '#231936');
    }
    if (persist) saveLocalState();
  }

  /* --------------------------------------------------------------------------
   * ESTADOS GLOBALES (CARGA, VACÍO, ERROR) Y CARGA DE historial.json
   * -------------------------------------------------------------------------- */
  function showStatusState(mode, errorText = '') {
    switchScene('scene-status');
    if (dom.stateLoading) dom.stateLoading.hidden = mode !== 'loading';
    if (dom.stateEmpty) dom.stateEmpty.hidden = mode !== 'empty';
    if (dom.stateError) dom.stateError.hidden = mode !== 'error';
    if (mode === 'error' && errorText && dom.errorDetailMsg) {
      dom.errorDetailMsg.textContent = errorText;
    }
  }

  async function loadHistorial() {
    showStatusState('loading');
    try {
      const res = await fetch('data/historial.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (!data || !Array.isArray(data.cartas)) {
        throw new Error('Formato de historial inválido');
      }

      state.cartas = data.cartas;
      state.welcomeCard = state.cartas.find(isWelcomeCard) || null;
      state.dailyCards = state.cartas.filter((c) => !isWelcomeCard(c));

      state.cartas.forEach((c) => {
        if (c.estado?.abierta) state.openedIds.add(c.id);
        if (c.estado?.favorita) state.favoriteIds.add(c.id);
      });

      const totalDays = data.config?.ultimoDia ?? state.dailyCards.length;
      if (dom.dayCounter) {
        dom.dayCounter.textContent = totalDays > 0 ? `Día ${totalDays}` : 'Prólogo';
      }

      if (state.cartas.length === 0) {
        showStatusState('empty');
        return false;
      }

      return true;
    } catch (err) {
      showStatusState(
        'error',
        'No se pudo cargar data/historial.json. Verifica tu conexión o recarga el herbario.'
      );
      return false;
    }
  }

  /* --------------------------------------------------------------------------
   * GESTOR DE AUDIO DUAL
   * -------------------------------------------------------------------------- */
  const audioManager = {
    fadeIntervals: new Map(),

    fadeVolume(audioEl, targetVol, durationMs = 1200, pauseAtZero = false) {
      if (!audioEl) return;
      clearInterval(this.fadeIntervals.get(audioEl));

      const startVol = audioEl.volume;
      const steps = 24;
      const stepTime = durationMs / steps;
      const delta = (targetVol - startVol) / steps;
      let count = 0;

      const id = setInterval(() => {
        count++;
        const next = Math.max(0, Math.min(1, startVol + delta * count));
        audioEl.volume = next;
        if (count >= steps) {
          clearInterval(id);
          this.fadeIntervals.delete(audioEl);
          audioEl.volume = targetVol;
          if (pauseAtZero && targetVol === 0) audioEl.pause();
        }
      }, stepTime);

      this.fadeIntervals.set(audioEl, id);
    },

    safePlay(audioEl, initialVol = 0.5) {
      if (!audioEl || !audioEl.getAttribute('src')) return;
      try {
        audioEl.volume = initialVol;
        const promise = audioEl.play();
        if (promise && typeof promise.catch === 'function') promise.catch(() => {});
      } catch (_) {}
    },

    unlockAndStart() {
      if (state.audioUnlocked) return;
      state.audioUnlocked = true;
      this.playSfx(dom.sfxOwl, 0.5);
      if (state.musicEnabled) this.syncSceneMusic();
    },

    playSfx(audioEl, volume = 0.55) {
      if (!audioEl) return;
      try {
        audioEl.currentTime = 0;
        this.safePlay(audioEl, volume);
      } catch (_) {}
    },

    syncSceneMusic() {
      if (!state.audioUnlocked) return;
      const activeTrack = state.mistActive ? dom.audioMusicCard : dom.audioMusicShelf;
      const inactiveTrack = state.mistActive ? dom.audioMusicShelf : dom.audioMusicCard;

      if (!state.musicEnabled) {
        this.fadeVolume(dom.audioMusicCard, 0, 500, true);
        this.fadeVolume(dom.audioMusicShelf, 0, 500, true);
        dom.btnMusic?.classList.remove('playing');
        return;
      }

      this.fadeVolume(inactiveTrack, 0, 700, true);
      if (activeTrack && activeTrack.paused) this.safePlay(activeTrack, 0);
      this.fadeVolume(activeTrack, 0.35, 1600, false);
      dom.btnMusic?.classList.add('playing');
    },

    toggleMusic() {
      if (!state.audioUnlocked) {
        state.audioUnlocked = true;
        state.musicEnabled = true;
      } else {
        state.musicEnabled = !state.musicEnabled;
      }
      this.syncSceneMusic();
      showToast(state.musicEnabled ? 'Melodía del invernadero activada 🪶' : 'Música en silencio');
    },

    toggleRain() {
      state.audioUnlocked = true;
      state.rainEnabled = !state.rainEnabled;
      dom.btnRain?.classList.toggle('active', state.rainEnabled);
      if (state.rainEnabled) {
        this.safePlay(dom.audioRain, 0);
        this.fadeVolume(dom.audioRain, 0.3, 1000, false);
        showToast('Lluvia suave sobre el cristal 🌧️');
      } else {
        this.fadeVolume(dom.audioRain, 0, 600, true);
      }
    },

    playVoiceNote(src) {
      if (!src || !dom.audioVoice) return;
      if (!dom.audioVoice.paused) {
        dom.audioVoice.pause();
        dom.btnVoiceNote?.classList.remove('playing');
        if (state.musicEnabled) this.syncSceneMusic();
        return;
      }

      dom.audioVoice.src = src;
      if (state.musicEnabled) this.fadeVolume(dom.audioMusicShelf, 0.08, 400, false);
      dom.btnVoiceNote?.classList.add('playing');
      this.safePlay(dom.audioVoice, 0.9);

      dom.audioVoice.onended = () => {
        dom.btnVoiceNote?.classList.remove('playing');
        if (state.musicEnabled) this.syncSceneMusic();
      };
    }
  };

  /* --------------------------------------------------------------------------
   * MOTOR DE PARTÍCULAS Y LLUVIA VISUAL (60 FPS)
   * -------------------------------------------------------------------------- */
  const particleEngine = (() => {
    const canvas = dom.particlesCanvas;
    if (!canvas) return { init() {}, spawnBurst() {} };
    const ctx = canvas.getContext('2d');
    const isMobile = window.innerWidth < 768;
    const AMBIENT_COUNT = isMobile ? 22 : 36;
    const BURST_POOL = 28;
    const RAIN_COUNT = isMobile ? 34 : 52;
    const particles = [];
    const burstParticles = [];
    const raindrops = [];
    let width = 0;
    let height = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createAmbient(randomY = true) {
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 10,
        r: Math.random() * 2.2 + 1.1,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -(Math.random() * 0.45 + 0.18),
        alpha: Math.random() * 0.55 + 0.25,
        pulse: Math.random() * Math.PI * 2,
        isGold: Math.random() < 0.32
      };
    }

    function init() {
      resize();
      window.addEventListener('resize', resize);
      for (let i = 0; i < AMBIENT_COUNT; i++) particles.push(createAmbient(true));
      for (let i = 0; i < BURST_POOL; i++) {
        burstParticles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 2, life: 0, maxLife: 1, color: '#E9D5FF' });
      }
      for (let i = 0; i < RAIN_COUNT; i++) {
        raindrops.push({
          x: Math.random() * width,
          y: Math.random() * height,
          len: Math.random() * 14 + 10,
          vy: Math.random() * 6 + 7,
          vx: -1.2,
          alpha: Math.random() * 0.22 + 0.08
        });
      }
      loop();
    }

    function spawnBurst(x, y, count = 14, golden = false) {
      let spawned = 0;
      for (let i = 0; i < burstParticles.length && spawned < count; i++) {
        const p = burstParticles[i];
        if (!p.active) {
          const angle = Math.random() * Math.PI * 2;
          const speed = Math.random() * 2.6 + 0.8;
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = Math.cos(angle) * speed;
          p.vy = Math.sin(angle) * speed - 0.6;
          p.r = Math.random() * 2.6 + 1.4;
          p.life = 0;
          p.maxLife = 45 + Math.random() * 25;
          p.color = golden
            ? (Math.random() > 0.4 ? '#F5C76B' : '#FEF08A')
            : (Math.random() > 0.35 ? '#D8B4FE' : '#F5C76B');
          spawned++;
        }
      }
    }

    function loop() {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        if (state.rainEnabled) {
          ctx.save();
          ctx.lineWidth = 1.1;
          ctx.lineCap = 'round';
          for (let i = 0; i < raindrops.length; i++) {
            const d = raindrops[i];
            d.x += d.vx;
            d.y += d.vy;
            if (d.y > height + 20) {
              d.y = -20;
              d.x = Math.random() * (width + 60);
            }
            ctx.strokeStyle = `rgba(216, 180, 254, ${d.alpha})`;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + d.vx * 1.6, d.y + d.len);
            ctx.stroke();
          }
          ctx.restore();
        }

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x += p.vx + Math.sin(p.pulse) * 0.15;
          p.y += p.vy;
          p.pulse += 0.025;
          if (p.y < -12) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          const glowAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.pulse));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = state.isMagicHour
            ? `rgba(226, 232, 240, ${glowAlpha})`
            : p.isGold
              ? `rgba(245, 199, 107, ${glowAlpha})`
              : `rgba(192, 132, 252, ${glowAlpha})`;
          ctx.fill();
        }

        for (let i = 0; i < burstParticles.length; i++) {
          const p = burstParticles[i];
          if (!p.active) continue;
          p.life++;
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.03;
          const progress = p.life / p.maxLife;
          if (progress >= 1 || p.y > height + 30) {
            p.active = false;
            continue;
          }
          ctx.save();
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        updateParallaxFrame();
      }
      requestAnimationFrame(loop);
    }

    return { init, spawnBurst };
  })();

  /* --------------------------------------------------------------------------
   * NEBLINA VIOLETA INTERACTIVA
   * -------------------------------------------------------------------------- */
  function initMistOverlay() {
    if (!dom.mistOverlay || !dom.mistCanvas) return;
    try {
      const lastTs = Number(localStorage.getItem(STORAGE_KEYS.LAST_MIST) || 0);
      if (lastTs && Date.now() - lastTs < 6 * 60 * 60 * 1000) {
        dom.mistOverlay.remove();
        return;
      }
    } catch (_) {}

    state.mistActive = true;
    const canvas = dom.mistCanvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const w = Math.floor(window.innerWidth * 0.5);
    const h = Math.floor(window.innerHeight * 0.5);
    canvas.width = w;
    canvas.height = h;

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    grad.addColorStop(0, 'rgba(67, 37, 108, 0.94)');
    grad.addColorStop(0.55, 'rgba(34, 17, 58, 0.96)');
    grad.addColorStop(1, 'rgba(13, 7, 22, 0.98)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    let isDrawing = false;
    let cleared = false;
    let strokeCount = 0;

    function finishMist() {
      if (cleared) return;
      cleared = true;
      state.mistActive = false;
      audioManager.syncSceneMusic();
      vibrate([15]);
      dom.mistOverlay.classList.add('cleared');
      try {
        localStorage.setItem(STORAGE_KEYS.LAST_MIST, String(Date.now()));
      } catch (_) {}
      setTimeout(() => {
        dom.mistOverlay.remove();
        if (state.isMagicHour) {
          showToast('✦ Hora Mágica detectada: las luciérnagas brillan en plata ✦', 4200);
        }
      }, 460);
    }

    function eraseAt(clientX, clientY) {
      if (cleared) return;
      const x = clientX * 0.5;
      const y = clientY * 0.5;
      const radius = Math.max(36, Math.min(w, h) * 0.14);

      ctx.globalCompositeOperation = 'destination-out';
      const brush = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
      brush.addColorStop(0, 'rgba(0, 0, 0, 1)');
      brush.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = brush;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();

      strokeCount++;
      if (strokeCount % 12 === 0) {
        try {
          const imgData = ctx.getImageData(0, 0, w, h).data;
          let transparent = 0;
          let total = 0;
          for (let i = 3; i < imgData.length; i += 64) {
            total++;
            if (imgData[i] < 120) transparent++;
          }
          if (transparent / total >= 0.45) finishMist();
        } catch (_) {
          if (strokeCount > 35) finishMist();
        }
      }
    }

    dom.mistOverlay.addEventListener('pointerdown', (e) => {
      isDrawing = true;
      audioManager.unlockAndStart();
      eraseAt(e.clientX, e.clientY);
    });

    dom.mistOverlay.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      eraseAt(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', () => {
      isDrawing = false;
    });
  }

  /* --------------------------------------------------------------------------
   * NAVEGACIÓN ENTRE ESCENAS Y CARTA #0 DE BIENVENIDA
   * -------------------------------------------------------------------------- */
  function switchScene(sceneId) {
    state.activeScene = sceneId;
    Object.values(dom.scenes).forEach((el) => {
      if (!el) return;
      const isActive = el.id === sceneId;
      el.hidden = !isActive;
      el.classList.toggle('active', isActive);
    });

    const isTodayFlow =
      sceneId === 'scene-envelope' ||
      sceneId === 'scene-welcome' ||
      (sceneId === 'scene-card' && !state.openedFromShelf);

    dom.navToday?.classList.toggle('active', isTodayFlow);
    dom.navGreenhouse?.classList.toggle(
      'active',
      sceneId === 'scene-greenhouse' || (sceneId === 'scene-card' && state.openedFromShelf)
    );

    audioManager.syncSceneMusic();
    if (sceneId === 'scene-greenhouse') renderGreenhouse();
  }

  function showWelcomeScene() {
    const wc = state.welcomeCard;
    if (!wc) {
      prepareEnvelopeScene();
      switchScene('scene-envelope');
      return;
    }

    const imgSrc = wc.flor?.imagen || 'assets/flores/flor-000.png';
    if (dom.welcomeFlowerImg && dom.welcomeFlowerFallback) {
      dom.welcomeFlowerImg.hidden = false;
      dom.welcomeFlowerFallback.hidden = true;
      dom.welcomeFlowerImg.src = imgSrc;
      dom.welcomeFlowerImg.alt = wc.flor?.nombre || 'Rosa Amatista';
    }

    if (dom.welcomeTitle) dom.welcomeTitle.textContent = 'Para ti, en este jardín eterno';
    if (dom.welcomeSubtitle) {
      const florNombre = wc.flor?.nombre || 'Rosa Amatista';
      dom.welcomeSubtitle.textContent = `${florNombre} · Día 0`;
    }

    const bodyText = wc.carta?.descripcionFloral || wc.carta?.dedicatoria || '';
    if (dom.welcomeText) dom.welcomeText.textContent = bodyText;

    const secret = wc.carta?.mensajeSecreto || wc.carta?.notaSecreta || '';
    if (dom.welcomeSecretBox && dom.welcomeSecretText) {
      dom.welcomeSecretBox.hidden = !secret;
      dom.welcomeSecretText.textContent = secret;
    }

    if (dom.btnWelcomeContinue) {
      dom.btnWelcomeContinue.textContent =
        state.dailyCards.length > 0 ? 'Ver la flor de hoy ✦' : 'Entrar al Invernadero ✦';
    }

    switchScene('scene-welcome');
  }

  /* --------------------------------------------------------------------------
   * ESCENA 1B: EL SOBRE Y EL SELLO MORADO (SIEMPRE VISIBLE)
   * -------------------------------------------------------------------------- */
  function getNextUnopenedCard() {
    const pool = state.dailyCards.length > 0 ? state.dailyCards : state.cartas;
    const pending = pool.filter((c) => !state.openedIds.has(c.id));
    return {
      pendingCount: pending.length,
      nextCard: pending[0] || pool[pool.length - 1]
    };
  }

  function prepareEnvelopeScene() {
    const { pendingCount, nextCard } = getNextUnopenedCard();
    if (!nextCard) {
      showStatusState('empty');
      return;
    }

    state.currentCard = nextCard;
    state.openedFromShelf = false;

    const isGolden = nextCard.tipo === 'sello_dorado';

    if (dom.pendingBadge && dom.pendingCount) {
      dom.pendingBadge.hidden = pendingCount <= 1;
      dom.pendingCount.textContent = String(pendingCount);
    }

    dom.envelopeCard?.classList.toggle('golden', isGolden);
    dom.sealBtn?.classList.toggle('golden', isGolden);
    dom.sealBtn?.classList.remove('holding', 'broken');

    // Usar siempre el sello morado real que existe en assets/ui/sello-morado.webp
    if (dom.sealImg && dom.sealFallback) {
      dom.sealImg.hidden = false;
      dom.sealFallback.hidden = true;
      dom.sealImg.src = 'assets/ui/sello-morado.webp';
      dom.sealImg.style.filter = isGolden
        ? 'drop-shadow(0 0 12px rgba(245, 199, 107, 0.78)) drop-shadow(0 8px 14px rgba(0, 0, 0, 0.78))'
        : 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.78))';
      dom.sealFallback.textContent = '🪶';
    }

    if (dom.envelopeSubtitle) {
      if (isWelcomeCard(nextCard)) {
        dom.envelopeSubtitle.textContent = 'Día 0 — Una carta especial de bienvenida te espera';
      } else if (pendingCount === 0) {
        dom.envelopeSubtitle.textContent = `Día ${nextCard.dia} — Tu flor de hoy ya está en el invernadero`;
      } else if (isGolden) {
        dom.envelopeSubtitle.textContent = `✦ Día ${nextCard.dia} — ¡Una flor especial ha llegado! ✦`;
      } else {
        dom.envelopeSubtitle.textContent = `Día ${nextCard.dia} — Un correo mágico ha llegado para ti`;
      }
    }
  }

  function initSealInteraction() {
    if (!dom.sealBtn) return;
    let holdTimer = null;
    let hapticTimer = null;
    let isHolding = false;

    async function requestGyroSilently() {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm === 'granted') enableGyroscope();
        } else {
          enableGyroscope();
        }
      } catch (_) {}
    }

    function startHold(e) {
      e.preventDefault();
      if (isHolding) return;
      isHolding = true;

      audioManager.unlockAndStart();
      requestGyroSilently();

      dom.sealBtn.classList.add('holding');
      vibrate([12]);

      let step = 0;
      hapticTimer = setInterval(() => {
        step++;
        if (step <= 3) vibrate([10 + step * 5]);
      }, 260);

      holdTimer = setTimeout(completeSealBreak, 1000);
    }

    function cancelHold() {
      if (!isHolding) return;
      isHolding = false;
      clearTimeout(holdTimer);
      clearInterval(hapticTimer);
      dom.sealBtn.classList.remove('holding');
    }

    function completeSealBreak() {
      isHolding = false;
      clearInterval(hapticTimer);

      dom.sealBtn.classList.remove('holding');
      dom.sealBtn.classList.add('broken');
      dom.envelopeCard?.classList.add('opening');
      vibrate([40, 30, 20]);
      audioManager.playSfx(dom.sfxPaper, 0.65);

      const rect = dom.sealBtn.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const isGolden = state.currentCard?.tipo === 'sello_dorado';

      particleEngine.spawnBurst(cx, cy, 22, isGolden);

      if (state.currentCard) {
        state.openedIds.add(state.currentCard.id);
        saveLocalState();
      }

      setTimeout(() => {
        dom.envelopeCard?.classList.remove('opening');
        if (isWelcomeCard(state.currentCard)) {
          showWelcomeScene();
        } else {
          openCard(state.currentCard, false);
        }
      }, 900);
    }

    dom.sealBtn.addEventListener('pointerdown', startHold);
    dom.sealBtn.addEventListener('pointerup', cancelHold);
    dom.sealBtn.addEventListener('pointerleave', cancelHold);
    dom.sealBtn.addEventListener('pointercancel', cancelHold);
  }

  /* --------------------------------------------------------------------------
   * ESCENA 2 y 3: LA CARTA 3D (ANVERSO FLOR PNG + REVERSO FLORIOGRAFÍA + SECRETO)
   * -------------------------------------------------------------------------- */
  function openCard(cardData, fromShelf = false) {
    if (!cardData) return;
    if (isWelcomeCard(cardData) && !fromShelf) {
      showWelcomeScene();
      return;
    }

    state.currentCard = cardData;
    state.openedFromShelf = fromShelf;

    const isGolden = cardData.tipo === 'sello_dorado';
    const isFav = state.favoriteIds.has(cardData.id);

    dom.magicCard?.classList.remove('flipped');
    dom.magicCard?.classList.toggle('is-golden', isGolden);
    if (dom.btnBackToShelf) dom.btnBackToShelf.hidden = !fromShelf;
    if (dom.cardDayBadge) {
      dom.cardDayBadge.textContent = isWelcomeCard(cardData)
        ? '✦ Prólogo · Día 0 ✦'
        : isGolden
          ? `✦ Día ${cardData.dia} ✦`
          : `Día ${cardData.dia}`;
    }

    if (dom.btnFavorite) {
      dom.btnFavorite.classList.toggle('is-fav', isFav);
      dom.btnFavorite.textContent = isFav ? '★' : '☆';
    }

    // Anverso: flor PNG sin fondo y nombre
    if (dom.flowerImg && dom.flowerFallback) {
      dom.flowerImg.hidden = false;
      dom.flowerFallback.hidden = true;
      dom.flowerImg.src = cardData.flor?.imagen || '';
      dom.flowerImg.alt = cardData.flor?.nombre || 'Flor del día';
    }

    const accent = cardData.flor?.colorAcento || '#C084FC';
    if (dom.flowerGlow) {
      dom.flowerGlow.style.background = `radial-gradient(circle, ${accent}44 0%, transparent 70%)`;
    }

    if (dom.flowerName) dom.flowerName.textContent = cardData.flor?.nombre || '—';
    if (dom.flowerScientific) dom.flowerScientific.textContent = cardData.flor?.nombreCientifico || '';
    if (dom.flowerMeaning) dom.flowerMeaning.textContent = cardData.flor?.significado || '';

    // Reverso: Fecha, título, descripción en lenguaje de las flores y mensaje secreto
    if (dom.letterDate) dom.letterDate.textContent = formatDateES(cardData.fecha);
    if (dom.backFlowerTitle) dom.backFlowerTitle.textContent = cardData.flor?.nombre || 'Lenguaje de las flores';

    const floriografia = cardData.carta?.descripcionFloral || cardData.carta?.dedicatoria || '';
    prepareEnchantedText(floriografia);

    if (dom.voiceNoteZone && dom.btnVoiceNote) {
      if (cardData.carta?.audioVoz) {
        dom.voiceNoteZone.hidden = false;
        dom.btnVoiceNote.classList.remove('playing');
      } else {
        dom.voiceNoteZone.hidden = true;
      }
    }

    const mensajeSecreto = cardData.carta?.mensajeSecreto || cardData.carta?.notaSecreta || '';
    if (dom.secretZone && dom.secretText && dom.btnSecret) {
      if (mensajeSecreto) {
        dom.secretZone.hidden = false;
        dom.secretText.hidden = false;
        dom.secretText.textContent = mensajeSecreto;
        dom.btnSecret.setAttribute('aria-expanded', 'true');
      } else {
        dom.secretZone.hidden = true;
      }
    }

    if (dom.btnSaveDome) {
      dom.btnSaveDome.textContent = fromShelf ? 'Volver al Invernadero ✦' : 'Guardar en mi Invernadero ✦';
    }

    switchScene('scene-card');
  }

  function prepareEnchantedText(text) {
    if (!dom.enchantedText) return;
    dom.enchantedText.classList.remove('revealed');
    dom.enchantedText.innerHTML = '';
    const words = text.trim().split(/\s+/).filter(Boolean);
    const frag = document.createDocumentFragment();
    words.forEach((word, idx) => {
      const span = document.createElement('span');
      span.className = 'ink-word';
      span.style.setProperty('--i', idx);
      span.textContent = word;
      frag.appendChild(span);
    });
    dom.enchantedText.appendChild(frag);
  }

  function flipCard(toBack) {
    if (!dom.magicCard) return;
    const currentlyFlipped = dom.magicCard.classList.contains('flipped');
    const nextFlipped = typeof toBack === 'boolean' ? toBack : !currentlyFlipped;
    if (nextFlipped === currentlyFlipped) return;

    dom.magicCard.classList.toggle('flipped', nextFlipped);
    audioManager.playSfx(dom.sfxPaper, 0.55);
    setTimeout(() => vibrate([18]), 360);

    if (nextFlipped && dom.enchantedText) {
      dom.enchantedText.classList.remove('revealed');
      setTimeout(() => {
        if (dom.magicCard.classList.contains('flipped')) {
          dom.enchantedText.classList.add('revealed');
        }
      }, 420);
    } else if (dom.audioVoice && !dom.audioVoice.paused) {
      dom.audioVoice.pause();
      dom.btnVoiceNote?.classList.remove('playing');
      if (state.musicEnabled) audioManager.syncSceneMusic();
    }
  }

  function enableGyroscope() {
    if (state.parallax.gyroActive) return;
    state.parallax.gyroActive = true;
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma === null || e.beta === null) return;
      state.parallax.targetX = Math.max(-1, Math.min(1, e.gamma / 30)) * 12;
      state.parallax.targetY = Math.max(-1, Math.min(1, (e.beta - 45) / 30)) * 8;
    });
  }

  function initParallaxPointerFallback() {
    if (!dom.cardPerspective) return;
    dom.cardPerspective.addEventListener('pointermove', (e) => {
      if (state.parallax.gyroActive) return;
      const rect = dom.cardPerspective.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      state.parallax.targetX = nx * 10;
      state.parallax.targetY = ny * 7;
    });

    dom.cardPerspective.addEventListener('pointerleave', () => {
      if (state.parallax.gyroActive) return;
      state.parallax.targetX = 0;
      state.parallax.targetY = 0;
    });
  }

  function updateParallaxFrame() {
    if (state.activeScene !== 'scene-card' || !dom.magicCard || dom.magicCard.classList.contains('flipped')) return;
    const p = state.parallax;
    p.currentX += (p.targetX - p.currentX) * 0.08;
    p.currentY += (p.targetY - p.currentY) * 0.08;
    if (dom.flowerStage) {
      dom.flowerStage.style.transform = `translate3d(${p.currentX.toFixed(2)}px, ${p.currentY.toFixed(2)}px, 0)`;
    }
  }

  function launchOrbToGreenhouse() {
    if (state.openedFromShelf || !dom.lightOrb || !dom.magicCard || !dom.navGreenhouse) {
      switchScene('scene-greenhouse');
      return;
    }

    audioManager.playSfx(dom.sfxChime, 0.65);
    const startRect = dom.magicCard.getBoundingClientRect();
    const endRect = dom.navGreenhouse.getBoundingClientRect();

    const startX = startRect.left + startRect.width / 2 - 12;
    const startY = startRect.top + startRect.height / 2 - 12;
    const endX = endRect.left + endRect.width / 2 - 12;
    const endY = endRect.top + endRect.height / 2 - 12;

    const orb = dom.lightOrb;
    orb.hidden = false;

    const duration = 850;
    const startTime = performance.now();

    function animateOrb(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const ctrlX = (startX + endX) / 2 + 80;
      const ctrlY = Math.min(startY, endY) - 90;

      const inv = 1 - t;
      const x = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
      const y = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;
      const scale = 1.2 - t * 0.65;

      orb.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      orb.style.opacity = t > 0.85 ? String((1 - t) / 0.15) : '1';

      if (t < 1) {
        requestAnimationFrame(animateOrb);
      } else {
        orb.hidden = true;
        vibrate([15, 50, 30]);
        particleEngine.spawnBurst(endX + 12, endY + 12, 16, false);
        showToast('Flor guardada en tu Invernadero Amatista ✦');
        switchScene('scene-greenhouse');
      }
    }

    requestAnimationFrame(animateOrb);
  }

  /* --------------------------------------------------------------------------
   * ESCENA 4: EL INVERNADERO (CÚPULAS Y CREAR RAMO CON ARRASTRE TÁCTIL)
   * -------------------------------------------------------------------------- */
  const domeObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle('is-paused', !entry.isIntersecting);
      });
    },
    { threshold: 0.1 }
  );

  function renderGreenhouse() {
    renderDomesShelf();
    renderFavoriteBouquet();
  }

  function renderDomesShelf() {
    if (!dom.domesGrid) return;
    const unlocked = state.cartas.filter((c) => state.openedIds.has(c.id) || isWelcomeCard(c));
    dom.domesGrid.innerHTML = '';

    if (unlocked.length === 0) {
      if (dom.wingPagination) dom.wingPagination.hidden = true;
      dom.domesGrid.innerHTML = `<p style="grid-column: 1 / -1; text-align:center; color: var(--text-muted); padding: 36px 12px; font-family: var(--font-literary); font-size: 1.1rem;">Aún no has abierto tu primera carta. El búho te espera en el umbral 🦉</p>`;
      return;
    }

    const totalWings = Math.ceil(unlocked.length / state.wingsPerPage);
    if (state.currentWing >= totalWings) state.currentWing = totalWings - 1;

    if (dom.wingPagination) dom.wingPagination.hidden = totalWings <= 1;
    if (dom.wingLabel) dom.wingLabel.textContent = `Ala de Amatista ${toRoman(state.currentWing + 1)}`;

    const start = state.currentWing * state.wingsPerPage;
    const slice = unlocked.slice(start, start + state.wingsPerPage);

    const frag = document.createDocumentFragment();
    slice.forEach((card) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dome-card${card.tipo === 'sello_dorado' ? ' is-golden' : ''}`;
      btn.setAttribute('aria-label', `Abrir ${card.flor.nombre}, Día ${card.dia}`);

      const isFav = state.favoriteIds.has(card.id);
      const dayLabel = isWelcomeCard(card) ? 'Prólogo' : `Día ${card.dia}`;
      btn.innerHTML = `
        ${isFav ? '<span class="dome-star" aria-hidden="true">★</span>' : ''}
        <div class="dome-flower">
          <img src="${card.flor.imagen}" alt="${card.flor.nombre}" loading="lazy" decoding="async" onerror="this.hidden=true; this.nextElementSibling.hidden=false;" />
          <span class="dome-emoji" hidden>🪻</span>
        </div>
        <div class="dome-tag">
          <span class="dome-name">${card.flor.nombre}</span>
          <span class="dome-day">${dayLabel}</span>
        </div>
      `;

      btn.addEventListener('click', () => {
        vibrate([12]);
        if (isWelcomeCard(card)) {
          showWelcomeScene();
        } else {
          openCard(card, true);
        }
      });

      domeObserver.observe(btn);
      frag.appendChild(btn);
    });

    dom.domesGrid.appendChild(frag);
  }

  function renderFavoriteBouquet() {
    if (!dom.bouquetStage) return;
    const favorites = state.cartas.filter((c) => state.favoriteIds.has(c.id));
    dom.bouquetStage.innerHTML = '';

    if (favorites.length === 0) {
      if (dom.bouquetTitle) dom.bouquetTitle.textContent = 'Ramo en formación';
      if (dom.bouquetEmptyMsg) dom.bouquetEmptyMsg.hidden = false;
      if (dom.btnResetBouquet) dom.btnResetBouquet.hidden = true;
      return;
    }

    if (dom.bouquetEmptyMsg) {
      dom.bouquetEmptyMsg.hidden = false;
      dom.bouquetEmptyMsg.textContent = 'Arrastra las flores para acomodar tu ramo o tócalas para leer su carta.';
    }
    if (dom.btnResetBouquet) dom.btnResetBouquet.hidden = false;

    const titles = [
      'Ramo de la Luz Naciente',
      'Ramo de la Serenidad Violeta',
      'Ramo de la Devoción Encantada',
      'Ramo del Crepúsculo Eterno',
      'Ramo de la Belleza Indomable'
    ];
    if (dom.bouquetTitle) {
      dom.bouquetTitle.textContent = `✦ ${titles[Math.min(favorites.length - 1, titles.length - 1)]} ✦`;
    }

    const bouquetFlowers = favorites.slice(-7);
    const count = bouquetFlowers.length;
    const spreadAngle = Math.min(48, count * 11);

    bouquetFlowers.forEach((card, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'bouquet-flower';

      const ratio = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const defaultX = ratio * 38;
      const defaultY = Math.abs(ratio) * 14;
      const defaultAngle = ratio * (spreadAngle / 2);

      const saved = state.bouquetPositions[card.id];
      let posX = saved ? saved.x : defaultX;
      let posY = saved ? saved.y : defaultY;
      const angle = saved ? saved.angle : defaultAngle;

      el.style.transform = `translate3d(${posX}px, ${posY}px, 0) rotate(${angle}deg)`;
      el.style.zIndex = String(10 - Math.round(Math.abs(ratio) * 5));
      el.innerHTML = `
        <img src="${card.flor.imagen}" alt="${card.flor.nombre}" draggable="false" onerror="this.hidden=true; this.nextElementSibling.hidden=false;" />
        <span hidden>🪻</span>
      `;

      // Arrastre táctil delimitado dentro de #bouquet-stage
      let dragging = false;
      let moved = false;
      let startPointerX = 0;
      let startPointerY = 0;
      let originX = posX;
      let originY = posY;

      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragging = true;
        moved = false;
        startPointerX = e.clientX;
        startPointerY = e.clientY;
        originX = posX;
        originY = posY;
        el.classList.add('is-dragging');
        el.setPointerCapture(e.pointerId);
      });

      el.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startPointerX;
        const dy = e.clientY - startPointerY;
        if (Math.hypot(dx, dy) > 6) moved = true;

        const stageRect = dom.bouquetStage.getBoundingClientRect();
        const maxX = stageRect.width * 0.36;
        const maxY = stageRect.height * 0.28;

        posX = Math.max(-maxX, Math.min(maxX, originX + dx));
        posY = Math.max(-maxY, Math.min(maxY * 0.5, originY + dy));
        el.style.transform = `translate3d(${posX}px, ${posY}px, 0) rotate(${angle}deg)`;
      });

      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        el.classList.remove('is-dragging');
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}

        if (moved) {
          state.bouquetPositions[card.id] = { x: posX, y: posY, angle };
          saveLocalState();
        } else {
          vibrate([12]);
          if (isWelcomeCard(card)) {
            showWelcomeScene();
          } else {
            openCard(card, true);
          }
        }
      };

      el.addEventListener('pointerup', endDrag);
      el.addEventListener('pointercancel', endDrag);

      dom.bouquetStage.appendChild(el);
    });

    const ribbon = document.createElement('div');
    ribbon.className = 'bouquet-ribbon';
    ribbon.setAttribute('aria-hidden', 'true');
    dom.bouquetStage.appendChild(ribbon);
  }

  /* --------------------------------------------------------------------------
   * EVENTOS DE INTERFAZ Y ARRANQUE
   * -------------------------------------------------------------------------- */
  function bindUIEvents() {
    dom.btnTheme?.addEventListener('click', () => {
      vibrate([10]);
      applyTheme(state.theme === 'nox' ? 'lumos' : 'nox');
    });

    dom.btnMusic?.addEventListener('click', () => {
      vibrate([10]);
      audioManager.toggleMusic();
    });

    dom.btnRain?.addEventListener('click', () => {
      vibrate([10]);
      audioManager.toggleRain();
    });

    dom.btnRetryLoad?.addEventListener('click', async () => {
      vibrate([12]);
      const ok = await loadHistorial();
      if (ok) startInitialScene();
    });

    dom.btnWelcomeContinue?.addEventListener('click', () => {
      vibrate([15]);
      state.welcomeSeen = true;
      if (state.welcomeCard) state.openedIds.add(state.welcomeCard.id);
      saveLocalState();

      if (state.dailyCards.length > 0) {
        prepareEnvelopeScene();
        switchScene('scene-envelope');
      } else {
        switchScene('scene-greenhouse');
      }
    });

    // Tocar los pétalos o girar carta
    dom.flowerStage?.addEventListener('click', (e) => {
      vibrate([12]);
      if (dom.flowerImg) {
        dom.flowerImg.classList.remove('petal-tap');
        void dom.flowerImg.offsetWidth;
        dom.flowerImg.classList.add('petal-tap');
      }
      particleEngine.spawnBurst(e.clientX, e.clientY, 12, state.currentCard?.tipo === 'sello_dorado');
    });

    dom.btnFlipFront?.addEventListener('click', () => flipCard(true));
    dom.btnFlipBack?.addEventListener('click', () => flipCard(false));

    dom.btnFavorite?.addEventListener('click', () => {
      if (!state.currentCard) return;
      const id = state.currentCard.id;
      const willBeFav = !state.favoriteIds.has(id);
      if (willBeFav) {
        state.favoriteIds.add(id);
        showToast('Añadida a Crear Ramo ★');
      } else {
        state.favoriteIds.delete(id);
      }
      dom.btnFavorite.classList.toggle('is-fav', willBeFav);
      dom.btnFavorite.textContent = willBeFav ? '★' : '☆';
      vibrate([15]);
      saveLocalState();
    });

    dom.btnSecret?.addEventListener('click', () => {
      if (!dom.secretText || !dom.btnSecret) return;
      const isHidden = dom.secretText.hidden;
      dom.secretText.hidden = !isHidden;
      dom.btnSecret.setAttribute('aria-expanded', String(isHidden));
      vibrate([10]);
    });

    dom.btnVoiceNote?.addEventListener('click', () => {
      if (state.currentCard?.carta?.audioVoz) {
        audioManager.playVoiceNote(state.currentCard.carta.audioVoz);
      }
    });

    dom.btnSaveDome?.addEventListener('click', launchOrbToGreenhouse);
    dom.btnBackToShelf?.addEventListener('click', () => switchScene('scene-greenhouse'));

    dom.navToday?.addEventListener('click', () => {
      vibrate([10]);
      if (state.dailyCards.length === 0 && state.welcomeCard) {
        showWelcomeScene();
      } else {
        prepareEnvelopeScene();
        switchScene('scene-envelope');
      }
    });

    dom.navGreenhouse?.addEventListener('click', () => {
      vibrate([10]);
      switchScene('scene-greenhouse');
    });

    dom.tabShelves?.addEventListener('click', () => {
      dom.tabShelves.classList.add('active');
      dom.tabBouquet?.classList.remove('active');
      dom.tabShelves.setAttribute('aria-selected', 'true');
      dom.tabBouquet?.setAttribute('aria-selected', 'false');
      if (dom.viewShelves) dom.viewShelves.hidden = false;
      if (dom.viewBouquet) dom.viewBouquet.hidden = true;
    });

    dom.tabBouquet?.addEventListener('click', () => {
      dom.tabBouquet.classList.add('active');
      dom.tabShelves?.classList.remove('active');
      dom.tabBouquet.setAttribute('aria-selected', 'true');
      dom.tabShelves?.setAttribute('aria-selected', 'false');
      if (dom.viewBouquet) dom.viewBouquet.hidden = false;
      if (dom.viewShelves) dom.viewShelves.hidden = true;
      renderFavoriteBouquet();
    });

    dom.btnResetBouquet?.addEventListener('click', () => {
      vibrate([10]);
      state.bouquetPositions = {};
      saveLocalState();
      renderFavoriteBouquet();
      showToast('Ramo ordenado en abanico ✦');
    });

    dom.btnPrevWing?.addEventListener('click', () => {
      if (state.currentWing > 0) {
        state.currentWing--;
        renderDomesShelf();
      }
    });

    dom.btnNextWing?.addEventListener('click', () => {
      const unlockedCount = state.cartas.filter((c) => state.openedIds.has(c.id) || isWelcomeCard(c)).length;
      const maxWing = Math.ceil(unlockedCount / state.wingsPerPage) - 1;
      if (state.currentWing < maxWing) {
        state.currentWing++;
        renderDomesShelf();
      }
    });
  }

  function startInitialScene() {
    if (state.welcomeCard && !state.welcomeSeen) {
      showWelcomeScene();
    } else if (state.dailyCards.length > 0) {
      prepareEnvelopeScene();
      switchScene('scene-envelope');
    } else if (state.welcomeCard) {
      showWelcomeScene();
    } else {
      showStatusState('empty');
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  async function boot() {
    loadLocalState();
    updateLunarWidget();
    particleEngine.init();
    initMistOverlay();
    initSealInteraction();
    initParallaxPointerFallback();
    bindUIEvents();

    const ok = await loadHistorial();
    if (ok) startInitialScene();
    registerServiceWorker();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
