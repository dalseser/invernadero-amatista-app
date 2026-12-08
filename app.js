**
 * ============================================================================
 * EL INVERNADERO AMATISTA — MOTOR INTERACTIVO PRINCIPAL (app.js)
 * - Carta #0 envuelta en sobre inicial (desbloqueable con el sello morado)
 * - Música del humo (ambiente-carta.mp3) precargada y continua durante todo el prólogo
 * - Reverso con nombre de flor, "Significado" y "Mensaje secreto"
 * - Crear Ramo interactivo con arrastre táctil aislado y flores PNG sin fondo
 * ============================================================================
 */

(() => {
  'use strict';

  /* --------------------------------------------------------------------------
   * 1. CLAVES DE ALMACENAMIENTO Y DATOS DE RESPALDO LOCAL (solo file://)
   * -------------------------------------------------------------------------- */
  const STORAGE_KEYS = {
    THEME: 'invernadero_theme',
    OPENED: 'invernadero_opened_ids',
    FAVORITES: 'invernadero_favorite_ids',
    LAST_MIST: 'invernadero_last_mist_ts',
    BOUQUET_POS: 'invernadero_bouquet_positions'
  };

  const FALLBACK_DATA = {
    config: { ultimoDia: 0, fechaInicio: '2026-12-07', nombreInvernadero: 'El Invernadero Amatista' },
    cartas: [
      {
        id: 'carta-000',
        dia: 0,
        fecha: '2026-12-07',
        tipo: 'bienvenida',
        esBienvenida: true,
        selloEmblema: 'sinsajo',
        flor: {
          nombre: 'Rosa Amatista',
          nombreCientifico: 'Rosa hybrida',
          significado: 'Un jardín eterno donde ninguna flor se marchita jamás',
          imagen: 'assets/flores/flor-000.png',
          colorAcento: '#C084FC'
        },
        carta: {
          descripcionFloral: 'Me dijiste una vez que no te gusta que las plantas se mueran; por eso construí este pequeño invernadero para ti, un lugar donde habitan todas las flores del mundo y ninguna se marchita jamás, para que cada día guarde un detalle especial pensado solo en ti. Confieso que dudé mucho sobre qué rosa elegir para empezar: sé que hay una que te encanta, pero también sé que te recuerda a tu película. Así que decidí no regalarte solo una, sino un jardín infinito que florecerá contigo, día tras día, siempre vivo y siempre tuyo.',
          mensajeSecreto: 'Que este jardín eterno te recuerde cuánto ilumina tu presencia cada día.',
          dedicatoria: 'Me dijiste una vez que no te gusta que las plantas se mueran; por eso construí este pequeño invernadero para ti, un lugar donde habitan todas las flores del mundo y ninguna se marchita jamás, para que cada día guarde un detalle especial pensado solo en ti. Confieso que dudé mucho sobre qué rosa elegir para empezar: sé que hay una que te encanta, pero también sé que te recuerda a tu película. Así que decidí no regalarte solo una, sino un jardín infinito que florecerá contigo, día tras día, siempre vivo y siempre tuyo.',
          notaSecreta: 'Que este jardín eterno te recuerde cuánto ilumina tu presencia cada día.',
          audioVoz: ''
        },
        estado: { abierta: false, favorita: true }
      }
    ]
  };

  /* --------------------------------------------------------------------------
   * 2. ESTADO GLOBAL DE LA APLICACIÓN
   * -------------------------------------------------------------------------- */
  const state = {
    cartas: [],
    openedIds: new Set(),
    favoriteIds: new Set(),
    bouquetPositions: {},
    currentCard: null,
    activeScene: 'scene-envelope',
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

  /* --------------------------------------------------------------------------
   * 3. REFERENCIAS AL DOM
   * -------------------------------------------------------------------------- */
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

    scenes: {
      status: $('scene-status'),
      welcome: $('scene-welcome'),
      envelope: $('scene-envelope'),
      card: $('scene-card'),
      greenhouse: $('scene-greenhouse')
    },

    // Estados de carga / vacío / error
    stateLoading: $('state-loading'),
    stateEmpty: $('state-empty'),
    stateError: $('state-error'),
    errorDetailMsg: $('error-detail-msg'),
    btnRetryLoad: $('btn-retry-load'),

    // Escena 0: Carta inicial (desbloqueada)
    welcomeFlowerImg: $('welcome-flower-img'),
    welcomeFlowerFallback: $('welcome-flower-fallback'),
    welcomeTitle: $('welcome-title'),
    welcomeSubtitle: $('welcome-subtitle'),
    welcomeText: $('welcome-text'),
    welcomeSecretBox: $('welcome-secret-box'),
    welcomeSecretText: $('welcome-secret-text'),
    btnWelcomeContinue: $('btn-welcome-continue'),

    // Escena 1B: Sobre y Sello morado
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

    // Escena 4: Invernadero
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
   * 4. UTILIDADES
   * -------------------------------------------------------------------------- */
  function isWelcomeCard(card) {
    if (!card) return false;
    return (
      card.esBienvenida === true ||
      card.tipo === 'bienvenida' ||
      card.id === 'carta-000' ||
      card.dia === 0
    );
  }

  function isPrologueMusicContext() {
    // Mantiene la canción del humo (ambiente-carta.mp3) durante el humo,
    // el sobre de la Carta #0 y mientras se lee la Carta #0 de bienvenida
    return (
      state.mistActive ||
      state.activeScene === 'scene-welcome' ||
      (state.activeScene === 'scene-envelope' && isWelcomeCard(state.currentCard))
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
    state.isMagicHour =
      (hh === 11 && mm === 11) ||
      (hh === 23 && mm === 11) ||
      (hh === 0 && mm === 0) ||
      state.isFullMoon;
  }

  /* --------------------------------------------------------------------------
   * 5. PERSISTENCIA LOCAL, ESTADOS DE CARGA/ERROR Y LECTURA DE historial.json
   * -------------------------------------------------------------------------- */
  function loadLocalState() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
      if (savedTheme === 'lumos' || savedTheme === 'nox') state.theme = savedTheme;
      const opened = JSON.parse(localStorage.getItem(STORAGE_KEYS.OPENED) || '[]');
      const favs = JSON.parse(localStorage.getItem(STORAGE_KEYS.FAVORITES) || '[]');
      const bPos = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOUQUET_POS) || '{}');
      state.openedIds = new Set(Array.isArray(opened) ? opened : []);
      state.favoriteIds = new Set(Array.isArray(favs) ? favs : []);
      state.bouquetPositions = bPos && typeof bPos === 'object' ? bPos : {};
    } catch (_) {}
    applyTheme(state.theme, false);
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
      localStorage.setItem(STORAGE_KEYS.OPENED, JSON.stringify([...state.openedIds]));
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify([...state.favoriteIds]));
      localStorage.setItem(STORAGE_KEYS.BOUQUET_POS, JSON.stringify(state.bouquetPositions));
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

  function showStatusState(mode, errorText = '') {
    switchScene('scene-status');
    if (dom.stateLoading) dom.stateLoading.hidden = mode !== 'loading';
    if (dom.stateEmpty) dom.stateEmpty.hidden = mode !== 'empty';
    if (dom.stateError) dom.stateError.hidden = mode !== 'error';
    if (errorText && dom.errorDetailMsg) dom.errorDetailMsg.textContent = errorText;
  }

  async function loadHistorial() {
    if (!state.mistActive) {
      showStatusState('loading');
    }

    let data = null;
    try {
      const res = await fetch('data/historial.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch (err) {
      if (location.protocol === 'file:') {
        data = FALLBACK_DATA;
      } else {
        showStatusState(
          'error',
          `No se pudo cargar data/historial.json (${err.message || 'sin conexión'}). Inténtalo de nuevo.`
        );
        return false;
      }
    }

    const lista = Array.isArray(data?.cartas) ? data.cartas : [];
    if (lista.length === 0) {
      showStatusState('empty');
      return false;
    }

    state.cartas = lista;
    state.cartas.forEach((c) => {
      if (c.estado?.abierta) state.openedIds.add(c.id);
      if (c.estado?.favorita) state.favoriteIds.add(c.id);
    });

    const dailyCards = state.cartas.filter((c) => !isWelcomeCard(c));
    const totalDays = typeof data.config?.ultimoDia === 'number'
      ? data.config.ultimoDia
      : dailyCards.length;
    if (dom.dayCounter) dom.dayCounter.textContent = `Día ${totalDays}`;

    // Siempre iniciamos en el sobre: si Carta #0 aún no fue abierta, aparecerá envuelta primero
    prepareEnvelopeScene();
    switchScene('scene-envelope');
    return true;
  }

  /* --------------------------------------------------------------------------
   * 6. GESTOR DE AUDIO DUAL (PRECARGA + INICIO ANTES DEL HUMO + CONTINUIDAD)
   * -------------------------------------------------------------------------- */
  const audioManager = {
    fadeIntervals: new Map(),
    gestureListenersBound: false,
    unlockHandlerRef: null,

    fadeVolume(audioEl, targetVol, durationMs = 1100, pauseAtZero = false) {
      if (!audioEl) return;
      clearInterval(this.fadeIntervals.get(audioEl));

      const startVol = Number.isFinite(audioEl.volume) ? audioEl.volume : 0;
      const steps = 22;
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
          if (pauseAtZero && targetVol === 0) {
            audioEl.pause();
          }
        }
      }, stepTime);

      this.fadeIntervals.set(audioEl, id);
    },

    safePlay(audioEl, initialVol = 0.5) {
      if (!audioEl || !audioEl.getAttribute('src')) return Promise.resolve(false);
    prewarmSecondaryTrack() {
      // Descarga la segunda pista solo cuando la principal ya arrancó para no competir por ancho de banda
      const url = dom.audioMusicShelf?.getAttribute('src');
      if (url) {
        fetch(url, { cache: 'force-cache' }).catch(() => {});
      }
    },

    async tryAutoplayNow() {
      if (state.audioUnlocked || !state.musicEnabled) return false;
      const track = isPrologueMusicContext() ? dom.audioMusicCard : dom.audioMusicShelf;
      if (!track) return false;

      const started = await this.safePlay(track, 0.08);
      if (started) {
        state.audioUnlocked = true;
        this.removeGestureUnlock();
        this.fadeVolume(track, 0.35, 1200, false);
        dom.btnMusic?.classList.add('playing');
        this.prewarmSecondaryTrack();
        return true;
      }
      return false;
    },

    async initAutoplay() {
      if (!state.musicEnabled) return;

      // 1. Intento inmediato al iniciar
      const started = await this.tryAutoplayNow();
      if (started) return;

      // 2. Reintentar en cuanto el MP3 tenga suficientes datos o termine de cargar la página
      const track = isPrologueMusicContext() ? dom.audioMusicCard : dom.audioMusicShelf;
      track?.addEventListener('canplay', () => { this.tryAutoplayNow(); }, { once: true });
      window.addEventListener('load', () => { this.tryAutoplayNow(); }, { once: true });

      // 3. Respaldo obligatorio si Chrome/Safari bloquean autoplay sin toque previo
      this.bindFirstGestureUnlock();
    },

    bindFirstGestureUnlock() {
      if (this.gestureListenersBound) return;
      this.gestureListenersBound = true;

      this.unlockHandlerRef = () => {
        this.unlockAndStart(false);
      };

      // Se escuchan varios eventos porque iOS Safari a veces solo desbloquea en touchend/click
      window.addEventListener('pointerdown', this.unlockHandlerRef, { capture: true, passive: true });
      window.addEventListener('touchend', this.unlockHandlerRef, { capture: true, passive: true });
      window.addEventListener('click', this.unlockHandlerRef, { capture: true, passive: true });
      window.addEventListener('keydown', this.unlockHandlerRef, { capture: true, passive: true });
    },

    removeGestureUnlock() {
      if (!this.gestureListenersBound || !this.unlockHandlerRef) return;
      window.removeEventListener('pointerdown', this.unlockHandlerRef, true);
      window.removeEventListener('touchend', this.unlockHandlerRef, true);
      window.removeEventListener('click', this.unlockHandlerRef, true);
      window.removeEventListener('keydown', this.unlockHandlerRef, true);
      this.gestureListenersBound = false;
      this.unlockHandlerRef = null;
    },

    unlockAndStart(withOwlSfx = false) {
      if (state.audioUnlocked) {
        if (state.musicEnabled) this.syncSceneMusic();
        return;
      }

      if (!state.musicEnabled) {
        state.audioUnlocked = true;
        this.removeGestureUnlock();
        return;
      }

      const activeTrack = isPrologueMusicContext() ? dom.audioMusicCard : dom.audioMusicShelf;
      // Llamada síncrona a .play() dentro del gesto del usuario para cumplir la política del navegador
      this.safePlay(activeTrack, 0.08).then((ok) => {
        if (!ok) return; // Si este evento fue bloqueado, los demás listeners siguen activos
        state.audioUnlocked = true;
        this.removeGestureUnlock();
        if (withOwlSfx) this.playSfx(dom.sfxOwl, 0.45);
        this.fadeVolume(activeTrack, 0.35, 1200, false);
        dom.btnMusic?.classList.add('playing');
      });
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

      const usePrologueTrack = isPrologueMusicContext();
      const activeTrack = usePrologueTrack ? dom.audioMusicCard : dom.audioMusicShelf;
      const inactiveTrack = usePrologueTrack ? dom.audioMusicShelf : dom.audioMusicCard;

      if (!state.musicEnabled) {
        this.fadeVolume(dom.audioMusicCard, 0, 450, true);
        this.fadeVolume(dom.audioMusicShelf, 0, 450, true);
        dom.btnMusic?.classList.remove('playing');
        return;
      }

      if (inactiveTrack && !inactiveTrack.paused) {
        this.fadeVolume(inactiveTrack, 0, 750, true);
      }

      if (activeTrack && activeTrack.paused) {
        this.safePlay(activeTrack, 0).then((ok) => {
          if (ok) {
            this.fadeVolume(activeTrack, 0.35, 1400, false);
            dom.btnMusic?.classList.add('playing');
          }
        });
      } else if (activeTrack) {
        // Ya está sonando la pista correcta (ej. humo -> sobre Carta #0 -> Carta #0 abierta)
        if (activeTrack.volume < 0.34) {
          this.fadeVolume(activeTrack, 0.35, 600, false);
        }
        dom.btnMusic?.classList.add('playing');
      }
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
      if (state.musicEnabled) {
        this.fadeVolume(dom.audioMusicShelf, 0.08, 400, false);
        this.fadeVolume(dom.audioMusicCard, 0.08, 400, false);
      }
      dom.btnVoiceNote?.classList.add('playing');
      this.safePlay(dom.audioVoice, 0.9);

      dom.audioVoice.onended = () => {
        dom.btnVoiceNote?.classList.remove('playing');
        if (state.musicEnabled) this.syncSceneMusic();
      };
    }
  };

  /* --------------------------------------------------------------------------
   * 7. MOTOR DE PARTÍCULAS Y LLUVIA VISUAL (60 FPS)
   * -------------------------------------------------------------------------- */
  const particleEngine = (() => {
    const canvas = dom.particlesCanvas;
    const ctx = canvas.getContext('2d');
    const isMobile = window.innerWidth < 768;
    const AMBIENT_COUNT = isMobile ? 22 : 36;
    const BURST_POOL = 28;
    const RAIN_COUNT = isMobile ? 32 : 52;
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
      if (document.hidden) {
        requestAnimationFrame(loop);
        return;
      }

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
        if (state.isMagicHour) {
          ctx.fillStyle = `rgba(226, 232, 240, ${glowAlpha})`;
        } else if (p.isGold) {
          ctx.fillStyle = `rgba(245, 199, 107, ${glowAlpha})`;
        } else {
          ctx.fillStyle = `rgba(192, 132, 252, ${glowAlpha})`;
        }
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
      requestAnimationFrame(loop);
    }

    return { init, spawnBurst };
  })();

  /* --------------------------------------------------------------------------
   * 8. ESCENA 1A: NEBLINA VIOLETA INTERACTIVA
   * -------------------------------------------------------------------------- */
  function initMistOverlay() {
    if (!dom.mistOverlay || !dom.mistCanvas) return;
    try {
      const lastTs = Number(localStorage.getItem(STORAGE_KEYS.LAST_MIST) || 0);
      const sixHours = 6 * 60 * 60 * 1000;
      if (lastTs && Date.now() - lastTs < sixHours) {
        dom.mistOverlay.remove();
        state.mistActive = false;
        return;
      }
    } catch (_) {}

    state.mistActive = true;

    const canvas = dom.mistCanvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const w = Math.max(1, Math.floor(window.innerWidth * 0.5));
    const h = Math.max(1, Math.floor(window.innerHeight * 0.5));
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
      if (strokeCount % 12 === 0) checkClearedPercentage();
    }

    function checkClearedPercentage() {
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

    function finishMist() {
      if (cleared) return;
      cleared = true;
      state.mistActive = false;
      // Si detrás está el sobre de la Carta #0, syncSceneMusic mantiene ambiente-carta.mp3 sin corte
      audioManager.syncSceneMusic();
      vibrate([15]);
      dom.mistOverlay.classList.add('cleared');
      try {
        localStorage.setItem(STORAGE_KEYS.LAST_MIST, String(Date.now()));
      } catch (_) {}

      setTimeout(() => {
        dom.mistOverlay?.remove();
        if (state.isMagicHour) {
          showToast('✦ Hora Mágica detectada: las luciérnagas brillan en plata ✦', 4200);
        }
      }, 460);
    }

    dom.mistOverlay.addEventListener('pointerdown', (e) => {
      isDrawing = true;
      audioManager.unlockAndStart(true);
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
   * 9. NAVEGACIÓN, CARTA #0 (DESBLOQUEADA) Y PREPARACIÓN DEL SOBRE
   * -------------------------------------------------------------------------- */
  function switchScene(sceneId) {
    state.activeScene = sceneId;
    Object.values(dom.scenes).forEach((el) => {
      if (!el) return;
      const isActive = el.id === sceneId;
      el.hidden = !isActive;
      el.classList.toggle('active', isActive);
    });

    const isTodaySection =
      sceneId === 'scene-envelope' ||
      (sceneId === 'scene-welcome' && !state.openedFromShelf) ||
      (sceneId === 'scene-card' && !state.openedFromShelf);

    dom.navToday?.classList.toggle('active', isTodaySection);
    dom.navGreenhouse?.classList.toggle('active', !isTodaySection && sceneId !== 'scene-status');

    audioManager.syncSceneMusic();

    if (sceneId === 'scene-greenhouse') {
      renderGreenhouse();
    }
  }

  function openWelcomeScene(welcomeCard, fromShelf = false) {
    state.currentCard = welcomeCard;
    state.openedFromShelf = fromShelf;

    if (dom.welcomeFlowerImg && dom.welcomeFlowerFallback) {
      dom.welcomeFlowerImg.hidden = false;
      dom.welcomeFlowerFallback.hidden = true;
      dom.welcomeFlowerImg.src = welcomeCard.flor?.imagen || 'assets/flores/flor-000.png';
      dom.welcomeFlowerImg.alt = welcomeCard.flor?.nombre || 'Rosa Amatista';
    }

    if (dom.welcomeTitle) dom.welcomeTitle.textContent = 'Para ti, en este jardín eterno';
    if (dom.welcomeSubtitle) {
      const nombre = welcomeCard.flor?.nombre || 'Rosa Amatista';
      dom.welcomeSubtitle.textContent = `${nombre} · Día 0`;
    }

    const textoLargo =
      welcomeCard.carta?.descripcionFloral ||
      welcomeCard.carta?.dedicatoria ||
      '';
    if (dom.welcomeText) dom.welcomeText.textContent = textoLargo;

    const secreto =
      welcomeCard.carta?.mensajeSecreto ||
      welcomeCard.carta?.notaSecreta ||
      '';
    if (dom.welcomeSecretBox && dom.welcomeSecretText) {
      if (secreto) {
        dom.welcomeSecretBox.hidden = false;
        dom.welcomeSecretText.textContent = secreto;
      } else {
        dom.welcomeSecretBox.hidden = true;
      }
    }

    const hasPendingDaily = state.cartas.some((c) => !isWelcomeCard(c) && !state.openedIds.has(c.id));
    if (dom.btnWelcomeContinue) {
      if (fromShelf) {
        dom.btnWelcomeContinue.textContent = '← Volver al Invernadero';
      } else if (hasPendingDaily) {
        dom.btnWelcomeContinue.textContent = 'Ver la flor de hoy ✦';
      } else {
        dom.btnWelcomeContinue.textContent = 'Entrar al Invernadero ✦';
      }
    }

    switchScene('scene-welcome');
  }

  function getNextUnopenedCard() {
    // Respeta el orden de data/historial.json: Carta #0 primero si no ha sido abierta
    const pending = state.cartas.filter((c) => !state.openedIds.has(c.id));
    if (pending.length > 0) {
      return {
        pendingCount: pending.length,
        nextCard: pending[0]
      };
    }

    // Si ya abrió todo, muestra la última flor diaria (o la Carta #0 si es la única)
    const dailyCards = state.cartas.filter((c) => !isWelcomeCard(c));
    const latest = dailyCards[dailyCards.length - 1] || state.cartas[0] || null;
    return { pendingCount: 0, nextCard: latest };
  }

  function prepareEnvelopeScene() {
    const { pendingCount, nextCard } = getNextUnopenedCard();
    if (!nextCard) return;

    state.currentCard = nextCard;
    state.openedFromShelf = false;

    const isPrologue = isWelcomeCard(nextCard);
    const isGolden = nextCard.tipo === 'sello_dorado';

    if (dom.pendingBadge && dom.pendingCount) {
      if (pendingCount > 1) {
        dom.pendingBadge.hidden = false;
        dom.pendingCount.textContent = String(pendingCount);
      } else {
        dom.pendingBadge.hidden = true;
      }
    }

    dom.envelopeCard?.classList.toggle('golden', isGolden);
    dom.sealBtn?.classList.remove('holding', 'broken');

    // Siempre el sello morado para todos los días
    if (dom.sealImg && dom.sealFallback) {
      dom.sealImg.hidden = false;
      dom.sealFallback.hidden = true;
      dom.sealImg.src = 'assets/ui/sello-morado.webp';
      dom.sealImg.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.78))';
      dom.sealFallback.textContent = '🪶';
    }

    if (dom.envelopeSubtitle && dom.sealHint) {
      if (isPrologue && pendingCount > 0) {
        dom.envelopeSubtitle.textContent = '✦ Carta Inicial — Un prólogo espera por ti ✦';
        dom.sealHint.textContent = 'Mantén presionado el sello para abrir tu carta inicial';
      } else if (pendingCount === 0) {
        dom.envelopeSubtitle.textContent = isPrologue
          ? 'Día 0 — Tu carta inicial ya está en el invernadero'
          : `Día ${nextCard.dia} — Tu flor de hoy ya está en el invernadero`;
        dom.sealHint.textContent = 'Mantén presionado el sello para volver a abrirla';
      } else if (isGolden) {
        dom.envelopeSubtitle.textContent = `✦ Día ${nextCard.dia} — Un correo especial ha llegado ✦`;
        dom.sealHint.textContent = 'Mantén presionado el sello por 1 segundo';
      } else {
        dom.envelopeSubtitle.textContent = `Día ${nextCard.dia} — Un correo mágico ha llegado para ti`;
        dom.sealHint.textContent = 'Mantén presionado el sello para romper el hechizo';
      }
    }
  }

  /* --------------------------------------------------------------------------
   * 10. HECHIZO DEL SELLO (MANTENER PRESIONADO 1 SEGUNDO)
   * -------------------------------------------------------------------------- */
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

      audioManager.unlockAndStart(false);
      requestGyroSilently();

      dom.sealBtn.classList.add('holding');
      vibrate([12]);

      let step = 0;
      hapticTimer = setInterval(() => {
        step++;
        if (step <= 3) vibrate([10 + step * 5]);
      }, 260);

      holdTimer = setTimeout(() => {
        completeSealBreak();
      }, 1000);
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
      const isSpecial = state.currentCard?.tipo === 'sello_dorado' || isWelcomeCard(state.currentCard);

      particleEngine.spawnBurst(cx, cy, 22, isSpecial);

      if (state.currentCard) {
        state.openedIds.add(state.currentCard.id);
        saveLocalState();
      }

      setTimeout(() => {
        dom.envelopeCard?.classList.remove('opening');
        if (isWelcomeCard(state.currentCard)) {
          openWelcomeScene(state.currentCard, false);
        } else {
          openCard(state.currentCard, false);
        }
      }, 920);
    }

    dom.sealBtn.addEventListener('pointerdown', startHold);
    dom.sealBtn.addEventListener('pointerup', cancelHold);
    dom.sealBtn.addEventListener('pointerleave', cancelHold);
    dom.sealBtn.addEventListener('pointercancel', cancelHold);
  }

  /* --------------------------------------------------------------------------
   * 11. ESCENA 2 y 3: CARTA 3D, PARALLAX Y REVERSO (NOMBRE + SIGNIFICADO + SECRETO)
   * -------------------------------------------------------------------------- */
  function openCard(cardData, fromShelf = false) {
    if (!cardData) return;

    if (isWelcomeCard(cardData)) {
      openWelcomeScene(cardData, fromShelf);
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
      dom.cardDayBadge.textContent = isGolden ? `✦ Día ${cardData.dia} ✦` : `Día ${cardData.dia}`;
    }

    if (dom.btnFavorite) {
      dom.btnFavorite.classList.toggle('is-fav', isFav);
      dom.btnFavorite.textContent = isFav ? '★' : '☆';
    }

    // Anverso: Flor PNG sin fondo
    if (dom.flowerImg && dom.flowerFallback) {
      dom.flowerImg.hidden = false;
      dom.flowerFallback.hidden = true;
      dom.flowerImg.src = cardData.flor?.imagen || '';
      dom.flowerImg.alt = cardData.flor?.nombre || 'Flor del día';
    }

    const accent = cardData.flor?.colorAcento || '#C084FC';
    if (dom.flowerGlow) {
      dom.flowerGlow.style.background = `radial-gradient(circle, ${accent}50 0%, transparent 70%)`;
    }

    if (dom.flowerName) dom.flowerName.textContent = cardData.flor?.nombre || '—';
    if (dom.flowerScientific) dom.flowerScientific.textContent = cardData.flor?.nombreCientifico || '';
    if (dom.flowerMeaning) dom.flowerMeaning.textContent = cardData.flor?.significado || '';

    // Reverso: Fecha, nombre de la flor arriba, significado y mensaje secreto abajo
    if (dom.letterDate) dom.letterDate.textContent = formatDateES(cardData.fecha);
    if (dom.backFlowerTitle) dom.backFlowerTitle.textContent = cardData.flor?.nombre || '—';

    const textoSignificado =
      cardData.carta?.descripcionFloral ||
      cardData.carta?.dedicatoria ||
      cardData.flor?.significado ||
      '';
    prepareEnchantedText(textoSignificado);

    if (dom.voiceNoteZone && dom.btnVoiceNote) {
      if (cardData.carta?.audioVoz) {
        dom.voiceNoteZone.hidden = false;
        dom.btnVoiceNote.classList.remove('playing');
      } else {
        dom.voiceNoteZone.hidden = true;
      }
    }

    const mensajeSecreto =
      cardData.carta?.mensajeSecreto ||
      cardData.carta?.notaSecreta ||
      '';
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
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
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

    if (nextFlipped) {
      dom.enchantedText?.classList.remove('revealed');
      setTimeout(() => {
        if (dom.magicCard.classList.contains('flipped')) {
          dom.enchantedText?.classList.add('revealed');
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
      const nx = Math.max(-1, Math.min(1, e.gamma / 30));
      const ny = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
      state.parallax.targetX = nx * 14;
      state.parallax.targetY = ny * 10;
    });
  }

  function initParallaxPointerFallback() {
    if (!dom.cardPerspective) return;
    dom.cardPerspective.addEventListener('pointermove', (e) => {
      if (state.parallax.gyroActive) return;
      const rect = dom.cardPerspective.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      state.parallax.targetX = nx * 12;
      state.parallax.targetY = ny * 8;
    });

    dom.cardPerspective.addEventListener('pointerleave', () => {
      if (state.parallax.gyroActive) return;
      state.parallax.targetX = 0;
      state.parallax.targetY = 0;
    });
  }

  function updateParallaxFrame() {
    if (state.activeScene !== 'scene-card' || dom.magicCard?.classList.contains('flipped')) return;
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

    const duration = 880;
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
   * 12. ESCENA 4: EL INVERNADERO (CARTAS Y CREAR RAMO INTERACTIVO)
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
    const unlocked = state.cartas.filter((c) => state.openedIds.has(c.id));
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
      btn.setAttribute('aria-label', `Abrir flor ${card.flor?.nombre || ''}, Día ${card.dia}`);

      const isFav = state.favoriteIds.has(card.id);
      btn.innerHTML = `
        ${isFav ? '<span class="dome-star" aria-hidden="true">★</span>' : ''}
        <div class="dome-flower">
          <img src="${card.flor?.imagen || ''}" alt="${card.flor?.nombre || ''}" loading="lazy" decoding="async" onerror="this.hidden=true; this.nextElementSibling.hidden=false;" />
          <span class="dome-emoji" hidden>🪻</span>
        </div>
        <div class="dome-tag">
          <span class="dome-name">${card.flor?.nombre || 'Flor'}</span>
          <span class="dome-day">${isWelcomeCard(card) ? 'Prólogo · Día 0' : `Día ${card.dia}`}</span>
        </div>
      `;

      btn.addEventListener('click', () => {
        vibrate([12]);
        openCard(card, true);
      });

      domeObserver.observe(btn);
      frag.appendChild(btn);
    });

    dom.domesGrid.appendChild(frag);
  }

  function renderFavoriteBouquet() {
    if (!dom.bouquetStage) return;
    const favorites = state.cartas.filter(
      (c) => state.favoriteIds.has(c.id) && state.openedIds.has(c.id)
    );
    dom.bouquetStage.innerHTML = '';

    if (favorites.length === 0) {
      if (dom.bouquetTitle) dom.bouquetTitle.textContent = 'Ramo en formación';
      if (dom.bouquetEmptyMsg) dom.bouquetEmptyMsg.hidden = false;
      if (dom.btnResetBouquet) dom.btnResetBouquet.hidden = true;
      return;
    }

    if (dom.bouquetEmptyMsg) dom.bouquetEmptyMsg.hidden = true;
    if (dom.btnResetBouquet) dom.btnResetBouquet.hidden = false;

    const titles = [
      'Ramo de la Luz Naciente',
      'Ramo de la Serenidad Violeta',
      'Ramo de la Devoción Encantada',
      'Ramo del Crepúsculo Eterno',
      'Ramo de la Belleza Indomable'
    ];
    const titleIdx = Math.min(favorites.length - 1, titles.length - 1);
    if (dom.bouquetTitle) dom.bouquetTitle.textContent = `✦ ${titles[titleIdx]} ✦`;

    const bouquetFlowers = favorites.slice(-7);
    const count = bouquetFlowers.length;
    const spreadAngle = Math.min(48, count * 11);

    // Envoltorio trasero del ramo
    const wrapBack = document.createElement('div');
    wrapBack.className = 'bouquet-wrap';
    wrapBack.setAttribute('aria-hidden', 'true');
    wrapBack.innerHTML = '<div class="bouquet-wrap-back"></div>';
    dom.bouquetStage.appendChild(wrapBack);

    bouquetFlowers.forEach((card, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'bouquet-flower';
      el.setAttribute('aria-label', `Arrastrar o ver ${card.flor?.nombre || 'flor'}`);

      const ratio = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const defaultAngle = ratio * (spreadAngle / 2);
      const defaultX = ratio * 38;
      const defaultY = Math.abs(ratio) * 14;

      const saved = state.bouquetPositions[card.id];
      let posX = typeof saved?.x === 'number' ? saved.x : defaultX;
      let posY = typeof saved?.y === 'number' ? saved.y : defaultY;
      const angle = typeof saved?.angle === 'number' ? saved.angle : defaultAngle;

      const applyTransform = () => {
        el.style.transform = `translate3d(${posX}px, ${posY}px, 0) rotate(${angle}deg)`;
      };
      applyTransform();
      el.style.zIndex = String(10 - Math.round(Math.abs(ratio) * 5));

      el.innerHTML = `
        <img src="${card.flor?.imagen || ''}" alt="${card.flor?.nombre || ''}" decoding="async" onerror="this.hidden=true; this.nextElementSibling.hidden=false;" />
        <span hidden>🪻</span>
      `;

      // Arrastre táctil aislado para acomodar las flores PNG sin mover la página
      let pointerId = null;
      let startX = 0;
      let startY = 0;
      let originX = posX;
      let originY = posY;
      let moved = false;

      el.addEventListener('pointerdown', (e) => {
        pointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        originX = posX;
        originY = posY;
        moved = false;
        el.classList.add('is-dragging');
        el.setPointerCapture?.(pointerId);
      });

      el.addEventListener('pointermove', (e) => {
        if (pointerId !== e.pointerId) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;

        const stageRect = dom.bouquetStage.getBoundingClientRect();
        const maxX = Math.max(80, stageRect.width * 0.36);
        const maxY = Math.max(70, stageRect.height * 0.28);

        posX = Math.max(-maxX, Math.min(maxX, originX + dx));
        posY = Math.max(-maxY, Math.min(maxY * 0.6, originY + dy));
        applyTransform();
      });

      const endDrag = (e) => {
        if (pointerId !== e.pointerId) return;
        el.classList.remove('is-dragging');
        el.releasePointerCapture?.(pointerId);
        pointerId = null;

        if (moved) {
          state.bouquetPositions[card.id] = { x: posX, y: posY, angle };
          saveLocalState();
        } else {
          vibrate([12]);
          openCard(card, true);
        }
      };

      el.addEventListener('pointerup', endDrag);
      el.addEventListener('pointercancel', endDrag);

      dom.bouquetStage.appendChild(el);
    });

    // Frente del envoltorio y lazo de satén amatista con nudo dorado
    const wrapFront = document.createElement('div');
    wrapFront.className = 'bouquet-wrap';
    wrapFront.style.zIndex = '16';
    wrapFront.setAttribute('aria-hidden', 'true');
    wrapFront.innerHTML = '<div class="bouquet-wrap-front"></div>';
    dom.bouquetStage.appendChild(wrapFront);

    const ribbon = document.createElement('div');
    ribbon.className = 'bouquet-ribbon';
    ribbon.setAttribute('aria-hidden', 'true');
    ribbon.innerHTML = '<span class="bouquet-ribbon-knot"></span>';
    dom.bouquetStage.appendChild(ribbon);
  }

  /* --------------------------------------------------------------------------
   * 13. EVENTOS DE INTERFAZ Y SERVICE WORKER
   * -------------------------------------------------------------------------- */
  function bindUIEvents() {
    dom.btnRetryLoad?.addEventListener('click', () => {
      vibrate([12]);
      loadHistorial();
    });

    dom.btnWelcomeContinue?.addEventListener('click', () => {
      vibrate([12]);
      if (state.openedFromShelf) {
        switchScene('scene-greenhouse');
        return;
      }
      const hasPendingDaily = state.cartas.some(
        (c) => !isWelcomeCard(c) && !state.openedIds.has(c.id)
      );
      if (hasPendingDaily) {
        prepareEnvelopeScene();
        switchScene('scene-envelope');
      } else {
        switchScene('scene-greenhouse');
      }
    });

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
      const willShow = dom.secretText.hidden;
      dom.secretText.hidden = !willShow;
      dom.btnSecret.setAttribute('aria-expanded', String(willShow));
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
      prepareEnvelopeScene();
      switchScene('scene-envelope');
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
      vibrate([12]);
      state.bouquetPositions = {};
      saveLocalState();
      renderFavoriteBouquet();
      showToast('Ramo ordenado ✦');
    });

    dom.btnPrevWing?.addEventListener('click', () => {
      if (state.currentWing > 0) {
        state.currentWing--;
        renderDomesShelf();
      }
    });

    dom.btnNextWing?.addEventListener('click', () => {
      const unlockedCount = state.cartas.filter((c) => state.openedIds.has(c.id)).length;
      const maxWing = Math.ceil(unlockedCount / state.wingsPerPage) - 1;
      if (state.currentWing < maxWing) {
        state.currentWing++;
        renderDomesShelf();
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  /* --------------------------------------------------------------------------
   * 14. INICIALIZACIÓN PRINCIPAL
   * -------------------------------------------------------------------------- */
  async function boot() {
    loadLocalState();
    updateLunarWidget();
    particleEngine.init();
    initMistOverlay();
    initSealInteraction();
    initParallaxPointerFallback();
    bindUIEvents();

    // Arrancar/precargar la música del humo de inmediato
    audioManager.initAutoplay();

    await loadHistorial();
    registerServiceWorker();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
