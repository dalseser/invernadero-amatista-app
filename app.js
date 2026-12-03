/**
 * ============================================================================
 * EL INVERNADERO AMATISTA — MOTOR INTERACTIVO PRINCIPAL (app.js)
 * Arquitectura 60 FPS: Neblina Canvas, Partículas con Object Pooling,
 * Hechizo de Sello (1s), Giro 3D, Parallax, Tinta Encantada y Colección.
 * ============================================================================
 */

(() => {
  'use strict';

  /* --------------------------------------------------------------------------
   * 1. CLAVES DE ALMACENAMIENTO Y DATOS DE RESPALDO LOCAL
   * (El respaldo permite probar abriendo index.html directo sin servidor local)
   * -------------------------------------------------------------------------- */
  const STORAGE_KEYS = {
    THEME: 'invernadero_theme',
    OPENED: 'invernadero_opened_ids',
    FAVORITES: 'invernadero_favorite_ids',
    LAST_MIST: 'invernadero_last_mist_ts'
  };

  const FALLBACK_DATA = {
    config: { ultimoDia: 3, fechaInicio: '2026-12-01', nombreInvernadero: 'El Invernadero Amatista' },
    cartas: [
      {
        id: 'flor-001',
        dia: 1,
        fecha: '2026-12-01',
        tipo: 'normal',
        selloEmblema: 'pluma',
        flor: {
          nombre: 'Prímula',
          nombreCientifico: 'Primula vulgaris',
          significado: 'Ternura infinita, protección y luz en los comienzos',
          imagen: 'assets/flores/flor-001.webp',
          colorAcento: '#C084FC'
        },
        carta: {
          dedicatoria: 'Como la prímula que se atreve a abrir sus pétalos antes que cualquier otra flor, tu sola presencia vuelve más cálido y luminoso cualquier lugar al que llegas.',
          notaSecreta: 'P.D. Esta es apenas la primera de muchas flores pensadas solo para ti.',
          audioVoz: ''
        },
        estado: { abierta: false, favorita: false }
      },
      {
        id: 'flor-002',
        dia: 2,
        fecha: '2026-12-02',
        tipo: 'normal',
        selloEmblema: 'pluma',
        flor: {
          nombre: 'Lavanda Real',
          nombreCientifico: 'Lavandula angustifolia',
          significado: 'Calma profunda, devoción y serenidad',
          imagen: 'assets/flores/flor-002.webp',
          colorAcento: '#A855F7'
        },
        carta: {
          dedicatoria: 'La lavanda guarda el tono exacto de los atardeceres tranquilos y posee la virtud silenciosa de calmar el ruido del mundo con solo existir.',
          notaSecreta: '',
          audioVoz: ''
        },
        estado: { abierta: false, favorita: false }
      },
      {
        id: 'flor-003',
        dia: 3,
        fecha: '2026-12-03',
        tipo: 'normal',
        selloEmblema: 'pluma',
        flor: {
          nombre: 'Asfódelo',
          nombreCientifico: 'Asphodelus albus',
          significado: 'Devoción eterna que trasciende el tiempo y la distancia',
          imagen: 'assets/flores/flor-003.webp',
          colorAcento: '#C084FC'
        },
        carta: {
          dedicatoria: 'En la botánica antigua el asfódelo custodia los recuerdos que nunca se apagan. Sus pétalos firmes y etéreos bajo la luz nocturna me recuerdan lo extraordinaria que eres.',
          notaSecreta: 'P.D. Gracias por existir y por ser mi persona favorita.',
          audioVoz: ''
        },
        estado: { abierta: false, favorita: false }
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

    // Escenas
    scenes: {
      envelope: $('scene-envelope'),
      card: $('scene-card'),
      greenhouse: $('scene-greenhouse')
    },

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
   * 4. UTILIDADES (HÁPTICA, TOASTS, LUNAS, ROMANOS)
   * -------------------------------------------------------------------------- */
  function vibrate(pattern) {
    try {
      if ('vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch (_) {
      // Silencioso en navegadores sin soporte háptico
    }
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
    const map = [
      [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];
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

  /**
   * Calcula la fase lunar astronómica aproximada para la fecha actual.
   */
  function updateLunarWidget() {
    const now = new Date();
    const synodicMonth = 29.53058867;
    // Luna nueva de referencia: 6 de enero de 2000 18:14 UTC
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

    dom.moonIcon.textContent = icon;
    dom.moonName.textContent = name;

    // Easter Egg: Eco de la Hora Mágica (11:11, 00:00 o Luna Llena)
    const hh = now.getHours();
    const mm = now.getMinutes();
    state.isMagicHour = (hh === 11 && mm === 11) || (hh === 23 && mm === 11) || (hh === 0 && mm === 0) || state.isFullMoon;
  }

  /* --------------------------------------------------------------------------
   * 5. PERSISTENCIA LOCAL (localStorage) Y CARGA DE historial.json
   * -------------------------------------------------------------------------- */
  function loadLocalState() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
      if (savedTheme === 'lumos' || savedTheme === 'nox') {
        state.theme = savedTheme;
      }
      const opened = JSON.parse(localStorage.getItem(STORAGE_KEYS.OPENED) || '[]');
      const favs = JSON.parse(localStorage.getItem(STORAGE_KEYS.FAVORITES) || '[]');
      state.openedIds = new Set(Array.isArray(opened) ? opened : []);
      state.favoriteIds = new Set(Array.isArray(favs) ? favs : []);
    } catch (_) {
      // Continuar con estado limpio si localStorage está restringido
    }
    applyTheme(state.theme, false);
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
      localStorage.setItem(STORAGE_KEYS.OPENED, JSON.stringify([...state.openedIds]));
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify([...state.favoriteIds]));
    } catch (_) {
      // Ignorar si está en modo privado estricto
    }
  }

  function applyTheme(theme, persist = true) {
    state.theme = theme;
    dom.html.setAttribute('data-theme', theme);
    dom.btnTheme.title = theme === 'nox' ? 'Modo Nox activo (cambiar a Lumos)' : 'Modo Lumos activo (cambiar a Nox)';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'nox' ? '#0D0716' : '#231936');
    }
    if (persist) saveLocalState();
  }

  async function loadHistorial() {
    let data = null;
    try {
      const res = await fetch('data/historial.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (_) {
      // Si se abre en local sin servidor (file://), usamos el respaldo elegante
      data = FALLBACK_DATA;
    }

    state.cartas = Array.isArray(data.cartas) ? data.cartas : FALLBACK_DATA.cartas;
    // Sincronizar banderas iniciales del JSON si existen
    state.cartas.forEach((c) => {
      if (c.estado?.abierta) state.openedIds.add(c.id);
      if (c.estado?.favorita) state.favoriteIds.add(c.id);
    });

    const totalDays = data.config?.ultimoDia || state.cartas.length;
    dom.dayCounter.textContent = `Día ${totalDays}`;
  }

  /* --------------------------------------------------------------------------
   * 6. GESTOR DE AUDIO DUAL (HUMO VS. RESTO DE LA APP CON FADE SUAVE)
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
          if (pauseAtZero && targetVol === 0) {
            audioEl.pause();
          }
        }
      }, stepTime);

      this.fadeIntervals.set(audioEl, id);
    },

    safePlay(audioEl, initialVol = 0.5) {
      if (!audioEl || !audioEl.getAttribute('src')) return;
      try {
        audioEl.volume = initialVol;
        const promise = audioEl.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            // El archivo .mp3 puede no existir aún en assets/audio/
          });
        }
      } catch (_) {
        // Silencioso
      }
    },

    unlockAndStart() {
      if (state.audioUnlocked) return;
      state.audioUnlocked = true;
      this.playSfx(dom.sfxOwl, 0.5);
      if (state.musicEnabled) {
        this.syncSceneMusic();
      }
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
      // Mientras el humo está activo suena ambiente-carta.mp3; en todo lo demás suena ambiente-invernadero.mp3
      const activeTrack = state.mistActive ? dom.audioMusicCard : dom.audioMusicShelf;
      const inactiveTrack = state.mistActive ? dom.audioMusicShelf : dom.audioMusicCard;

      if (!state.musicEnabled) {
        this.fadeVolume(dom.audioMusicCard, 0, 500, true);
        this.fadeVolume(dom.audioMusicShelf, 0, 500, true);
        dom.btnMusic.classList.remove('playing');
        return;
      }

      this.fadeVolume(inactiveTrack, 0, 700, true);
      if (activeTrack.paused) {
        this.safePlay(activeTrack, 0);
      }
      this.fadeVolume(activeTrack, 0.35, 1600, false);
      dom.btnMusic.classList.add('playing');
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
      dom.btnRain.classList.toggle('active', state.rainEnabled);
      if (state.rainEnabled) {
        this.safePlay(dom.audioRain, 0);
        this.fadeVolume(dom.audioRain, 0.3, 1000, false);
        showToast('Lluvia suave sobre el cristal 🌧️');
      } else {
        this.fadeVolume(dom.audioRain, 0, 600, true);
      }
    },

    playVoiceNote(src) {
      if (!src) return;
      if (!dom.audioVoice.paused) {
        dom.audioVoice.pause();
        dom.btnVoiceNote.classList.remove('playing');
        if (state.musicEnabled) this.syncSceneMusic();
        return;
      }

      dom.audioVoice.src = src;
      // Atenuar música ambiental mientras se escucha la nota de voz
      if (state.musicEnabled) {
        this.fadeVolume(dom.audioMusicShelf, 0.08, 400, false);
      }
      dom.btnVoiceNote.classList.add('playing');
      this.safePlay(dom.audioVoice, 0.9);

      dom.audioVoice.onended = () => {
        dom.btnVoiceNote.classList.remove('playing');
        if (state.musicEnabled) this.syncSceneMusic();
      };
    }
  };

  /* --------------------------------------------------------------------------
   * 7. MOTOR DE PARTÍCULAS Y LLUVIA VISUAL (OBJECT POOLING A 60 FPS)
   * -------------------------------------------------------------------------- */
  const particleEngine = (() => {
    const canvas = dom.particlesCanvas;
    const ctx = canvas.getContext('2d');
    const isMobile = window.innerWidth < 768;
    const AMBIENT_COUNT = isMobile ? 24 : 38;
    const BURST_POOL = 28;
    const RAIN_COUNT = isMobile ? 35 : 55;
    const particles = [];
    const burstParticles = [];
    const raindrops = [];
    let width = 0;
    let height = 0;
    let rafId = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createAmbient(randomY = true) {
      const isGold = Math.random() < 0.32;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 10,
        r: Math.random() * 2.2 + 1.1,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -(Math.random() * 0.45 + 0.18),
        alpha: Math.random() * 0.55 + 0.25,
        pulse: Math.random() * Math.PI * 2,
        isGold
      };
    }

    function init() {
      resize();
      window.addEventListener('resize', resize);
      for (let i = 0; i < AMBIENT_COUNT; i++) {
        particles.push(createAmbient(true));
      }
      for (let i = 0; i < BURST_POOL; i++) {
        burstParticles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 2, life: 0, maxLife: 1, color: '#E9D5FF', isPetal: false, rot: 0, vrot: 0 });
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
          p.isPetal = false;
          spawned++;
        }
      }
    }

    function spawnPetalRain() {
      let spawned = 0;
      for (let i = 0; i < burstParticles.length && spawned < 22; i++) {
        const p = burstParticles[i];
        p.active = true;
        p.x = Math.random() * width;
        p.y = -15 - Math.random() * 140;
        p.vx = (Math.random() - 0.5) * 1.1;
        p.vy = Math.random() * 1.6 + 1.1;
        p.r = Math.random() * 4 + 4;
        p.life = 0;
        p.maxLife = 170 + Math.random() * 60;
        p.color = Math.random() > 0.3 ? '#C084FC' : '#F5C76B';
        p.isPetal = true;
        p.rot = Math.random() * Math.PI * 2;
        p.vrot = (Math.random() - 0.5) * 0.08;
        spawned++;
      }
    }

    function loop() {
      if (document.hidden) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Lluvia visual suave sobre el cristal cuando el botón 🌧️ está activo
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

      // Partículas ambientales (luciérnagas y polvo mágico)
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

      // Ráfagas de polen y lluvia de pétalos
      for (let i = 0; i < burstParticles.length; i++) {
        const p = burstParticles[i];
        if (!p.active) continue;

        p.life++;
        p.x += p.vx;
        p.y += p.vy;
        if (!p.isPetal) {
          p.vy += 0.03; // Gravedad suave para polen
        } else {
          p.x += Math.sin(p.life * 0.06) * 0.6;
          p.rot += p.vrot;
        }

        const progress = p.life / p.maxLife;
        if (progress >= 1 || p.y > height + 30) {
          p.active = false;
          continue;
        }

        ctx.save();
        ctx.globalAlpha = 1 - progress;
        ctx.fillStyle = p.color;
        if (p.isPetal) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Actualizar suavizado del parallax en el mismo RAF
      updateParallaxFrame();

      rafId = requestAnimationFrame(loop);
    }

    return { init, spawnBurst, spawnPetalRain };
  })();

  /* --------------------------------------------------------------------------
   * 8. ESCENA 1A: NEBLINA VIOLETA INTERACTIVA (CANVAS A MEDIA RESOLUCIÓN)
   * -------------------------------------------------------------------------- */
  function initMistOverlay() {
    // Memoria de sesión: si ya despejó la neblina hace menos de 6 horas, omitir
    try {
      const lastTs = Number(localStorage.getItem(STORAGE_KEYS.LAST_MIST) || 0);
      const sixHours = 6 * 60 * 60 * 1000;
      if (lastTs && Date.now() - lastTs < sixHours) {
        dom.mistOverlay.remove();
        return;
      }
    } catch (_) {}

    state.mistActive = true;

    const canvas = dom.mistCanvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let w = Math.floor(window.innerWidth * 0.5);
    let h = Math.floor(window.innerHeight * 0.5);
    canvas.width = w;
    canvas.height = h;

    // Pintar neblina amatista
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
      if (strokeCount % 12 === 0) {
        checkClearedPercentage();
      }
    }

    function checkClearedPercentage() {
      try {
        const imgData = ctx.getImageData(0, 0, w, h).data;
        let transparent = 0;
        const step = 16; // Muestreo rápido para no perder FPS
        let total = 0;
        for (let i = 3; i < imgData.length; i += 4 * step) {
          total++;
          if (imgData[i] < 120) transparent++;
        }
        if (transparent / total >= 0.45) {
          finishMist();
        }
      } catch (_) {
        if (strokeCount > 35) finishMist();
      }
    }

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
   * 9. NAVEGACIÓN ENTRE ESCENAS Y PREPARACIÓN DEL SOBRE DEL DÍA
   * -------------------------------------------------------------------------- */
  function switchScene(sceneId) {
    state.activeScene = sceneId;
    Object.values(dom.scenes).forEach((el) => {
      el.classList.toggle('active', el.id === sceneId);
    });

    dom.navToday.classList.toggle('active', sceneId === 'scene-envelope' || (sceneId === 'scene-card' && !state.openedFromShelf));
    dom.navGreenhouse.classList.toggle('active', sceneId === 'scene-greenhouse' || (sceneId === 'scene-card' && state.openedFromShelf));

    audioManager.syncSceneMusic();

    if (sceneId === 'scene-greenhouse') {
      renderGreenhouse();
    }
  }

  function getNextUnopenedCard() {
    // Devuelve la carta más antigua aún no abierta (Pila de Correspondencia)
    const pending = state.cartas.filter((c) => !state.openedIds.has(c.id));
    return {
      pendingCount: pending.length,
      nextCard: pending[0] || state.cartas[state.cartas.length - 1]
    };
  }

  function prepareEnvelopeScene() {
    const { pendingCount, nextCard } = getNextUnopenedCard();
    if (!nextCard) return;

    state.currentCard = nextCard;
    state.openedFromShelf = false;

    const isGolden = nextCard.tipo === 'sello_dorado';

    // Pila de correspondencia del búho si hay más de 1 carta pendiente
    if (pendingCount > 1) {
      dom.pendingBadge.hidden = false;
      dom.pendingCount.textContent = pendingCount;
    } else {
      dom.pendingBadge.hidden = true;
    }

    // Estética de Día Normal vs Día de Sello Dorado
    dom.envelopeCard.classList.toggle('golden', isGolden);
    dom.sealBtn.classList.toggle('golden', isGolden);
    dom.sealBtn.classList.remove('holding', 'broken');

    dom.sealImg.hidden = false;
    dom.sealFallback.hidden = true;
    dom.sealImg.src = isGolden ? 'assets/ui/sello-dorado.webp' : 'assets/ui/sello-morado.webp';
    dom.sealFallback.textContent = isGolden ? '🐦‍🔥' : '🪶';

    if (pendingCount === 0) {
      dom.envelopeSubtitle.textContent = `Día ${nextCard.dia} — Tu flor de hoy ya está en el invernadero`;
      dom.sealHint.textContent = 'Mantén presionado el sello para volver a abrirla';
    } else if (isGolden) {
      dom.envelopeSubtitle.textContent = `✦ Día ${nextCard.dia} — ¡Un Sello Dorado ha llegado! ✦`;
      dom.sealHint.textContent = 'Mantén presionado el sello dorado por 1 segundo';
    } else {
      dom.envelopeSubtitle.textContent = `Día ${nextCard.dia} — Un correo mágico ha llegado para ti`;
      dom.sealHint.textContent = 'Mantén presionado el sello para romper el hechizo';
    }
  }

  /* --------------------------------------------------------------------------
   * 10. ESCENA 1B: HECHIZO DEL SELLO (MANTENER PRESIONADO 1 SEGUNDO)
   * -------------------------------------------------------------------------- */
  function initSealInteraction() {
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
      } catch (_) {
        // Fallback automático al cursor/dedo
      }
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
      dom.envelopeCard.classList.add('opening');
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
        dom.envelopeCard.classList.remove('opening');
        openCard(state.currentCard, false);
      }, 950);
    }

    dom.sealBtn.addEventListener('pointerdown', startHold);
    dom.sealBtn.addEventListener('pointerup', cancelHold);
    dom.sealBtn.addEventListener('pointerleave', cancelHold);
    dom.sealBtn.addEventListener('pointercancel', cancelHold);
  }

  /* --------------------------------------------------------------------------
   * 11. ESCENA 2 y 3: CARTA 3D, PÉTALOS REACTIVOS, PARALLAX Y TINTA ENCANTADA
   * -------------------------------------------------------------------------- */
  function openCard(cardData, fromShelf = false) {
    if (!cardData) return;
    state.currentCard = cardData;
    state.openedFromShelf = fromShelf;

    const isGolden = cardData.tipo === 'sello_dorado';
    const isFav = state.favoriteIds.has(cardData.id);

    // Reiniciar estado visual de la carta
    dom.magicCard.classList.remove('flipped');
    dom.magicCard.classList.toggle('is-golden', isGolden);
    dom.btnBackToShelf.hidden = !fromShelf;
    dom.cardDayBadge.textContent = isGolden ? `✦ Día ${cardData.dia} ✦` : `Día ${cardData.dia}`;

    // Estrella favorita
    dom.btnFavorite.classList.toggle('is-fav', isFav);
    dom.btnFavorite.textContent = isFav ? '★' : '☆';

    // Anverso: Flor viva
    dom.flowerImg.hidden = false;
    dom.flowerFallback.hidden = true;
    dom.flowerImg.src = cardData.flor.imagen || '';
    dom.flowerImg.alt = cardData.flor.nombre;

    const accent = cardData.flor.colorAcento || '#C084FC';
    dom.flowerGlow.style.background = `radial-gradient(circle, ${accent}55 0%, transparent 70%)`;

    dom.flowerName.textContent = cardData.flor.nombre;
    dom.flowerScientific.textContent = cardData.flor.nombreCientifico || '';
    dom.flowerMeaning.textContent = cardData.flor.significado || '';

    // Reverso: Fecha y Tinta Encantada (palabras separadas en spans)
    dom.letterDate.textContent = formatDateES(cardData.fecha);
    prepareEnchantedText(cardData.carta.dedicatoria || '');

    // Sello de Voz (solo en cartas con audioVoz)
    if (cardData.carta.audioVoz) {
      dom.voiceNoteZone.hidden = false;
      dom.btnVoiceNote.classList.remove('playing');
    } else {
      dom.voiceNoteZone.hidden = true;
    }

    // Nota Secreta (P.D. Oculta)
    if (cardData.carta.notaSecreta) {
      dom.secretZone.hidden = false;
      dom.secretText.hidden = true;
      dom.secretText.textContent = cardData.carta.notaSecreta;
      dom.btnSecret.setAttribute('aria-expanded', 'false');
    } else {
      dom.secretZone.hidden = true;
    }

    dom.btnSaveDome.textContent = fromShelf ? 'Volver al Invernadero ✦' : 'Guardar en mi Invernadero ✦';

    switchScene('scene-card');
  }

  function prepareEnchantedText(text) {
    dom.enchantedText.classList.remove('revealed');
    dom.enchantedText.innerHTML = '';
    const words = text.trim().split(/\s+/);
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
    const currentlyFlipped = dom.magicCard.classList.contains('flipped');
    const nextFlipped = typeof toBack === 'boolean' ? toBack : !currentlyFlipped;
    if (nextFlipped === currentlyFlipped) return;

    dom.magicCard.classList.toggle('flipped', nextFlipped);
    audioManager.playSfx(dom.sfxPaper, 0.55);
    setTimeout(() => vibrate([18]), 380);

    if (nextFlipped) {
      // Pausa literaria de 500ms antes de revelar la tinta encantada
      dom.enchantedText.classList.remove('revealed');
      setTimeout(() => {
        if (dom.magicCard.classList.contains('flipped')) {
          dom.enchantedText.classList.add('revealed');
        }
      }, 500);
    } else if (!dom.audioVoice.paused) {
      dom.audioVoice.pause();
      dom.btnVoiceNote.classList.remove('playing');
      if (state.musicEnabled) audioManager.syncSceneMusic();
    }
  }

  /* Parallax 3D suave (Giroscopio + Fallback puntero) */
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
    if (state.activeScene !== 'scene-card' || dom.magicCard.classList.contains('flipped')) return;
    const p = state.parallax;
    p.currentX += (p.targetX - p.currentX) * 0.08;
    p.currentY += (p.targetY - p.currentY) * 0.08;
    dom.flowerStage.style.transform = `translate3d(${p.currentX.toFixed(2)}px, ${p.currentY.toFixed(2)}px, 0)`;
  }

  /* Viaje del Orbe de Luz Violeta (FLIP parabólico hacia el Invernadero) */
  function launchOrbToGreenhouse() {
    if (state.openedFromShelf) {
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

    const duration = 900;
    const startTime = performance.now();

    function animateOrb(now) {
      const t = Math.min(1, (now - startTime) / duration);
      // Curva cuadrática de Bézier para arco elegante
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
   * 12. ESCENA 4: EL INVERNADERO (CÚPULAS PAGINADAS Y MI RAMO FAVORITO)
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
    const unlocked = state.cartas.filter((c) => state.openedIds.has(c.id));
    dom.domesGrid.innerHTML = '';

    if (unlocked.length === 0) {
      dom.wingPagination.hidden = true;
      dom.domesGrid.innerHTML = `<p style="grid-column: 1 / -1; text-align:center; color: var(--text-muted); padding: 36px 12px; font-family: var(--font-literary); font-size: 1.1rem;">Aún no has abierto tu primera carta. El búho te espera en el umbral 🦉</p>`;
      return;
    }

    const totalWings = Math.ceil(unlocked.length / state.wingsPerPage);
    if (state.currentWing >= totalWings) state.currentWing = totalWings - 1;

    dom.wingPagination.hidden = totalWings <= 1;
    dom.wingLabel.textContent = `Ala de Amatista ${toRoman(state.currentWing + 1)}`;

    const start = state.currentWing * state.wingsPerPage;
    const slice = unlocked.slice(start, start + state.wingsPerPage);

    const frag = document.createDocumentFragment();
    slice.forEach((card) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dome-card${card.tipo === 'sello_dorado' ? ' is-golden' : ''}`;
      btn.setAttribute('aria-label', `Abrir flor ${card.flor.nombre}, Día ${card.dia}`);

      const isFav = state.favoriteIds.has(card.id);
      btn.innerHTML = `
        ${isFav ? '<span class="dome-star" aria-hidden="true">★</span>' : ''}
        <div class="dome-flower">
          <img src="${card.flor.imagen}" alt="${card.flor.nombre}" loading="lazy" onerror="this.hidden=true; this.nextElementSibling.hidden=false;" />
          <span class="dome-emoji" hidden>🪻</span>
        </div>
        <div class="dome-tag">
          <span class="dome-name">${card.flor.nombre}</span>
          <span class="dome-day">Día ${card.dia}</span>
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
    const favorites = state.cartas.filter((c) => state.favoriteIds.has(c.id));
    dom.bouquetStage.innerHTML = '';

    if (favorites.length === 0) {
      dom.bouquetTitle.textContent = 'Ramo en formación';
      dom.bouquetEmptyMsg.hidden = false;
      return;
    }

    dom.bouquetEmptyMsg.hidden = true;

    // Alquimia de Favoritas: genera un título poético según la cantidad/flores
    const titles = [
      'Ramo de la Luz Naciente',
      'Ramo de la Serenidad Violeta',
      'Ramo de la Devoción Encantada',
      'Ramo del Crepúsculo Eterno',
      'Ramo de la Belleza Indomable'
    ];
    const titleIdx = Math.min(favorites.length - 1, titles.length - 1);
    dom.bouquetTitle.textContent = `✦ ${titles[titleIdx]} ✦`;

    // Mostrar hasta 7 flores en abanico elegante
    const bouquetFlowers = favorites.slice(-7);
    const count = bouquetFlowers.length;
    const spreadAngle = Math.min(48, count * 11);

    bouquetFlowers.forEach((card, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'bouquet-flower';
      const ratio = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 a 1
      const angle = ratio * (spreadAngle / 2);
      const offsetX = ratio * 38;
      const offsetY = Math.abs(ratio) * 14;

      el.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) rotate(${angle}deg)`;
      el.style.zIndex = String(10 - Math.round(Math.abs(ratio) * 5));
      el.innerHTML = `
        <img src="${card.flor.imagen}" alt="${card.flor.nombre}" onerror="this.hidden=true; this.nextElementSibling.hidden=false;" />
        <span hidden>🪻</span>
      `;
      el.addEventListener('click', () => {
        vibrate([12]);
        openCard(card, true);
      });
      dom.bouquetStage.appendChild(el);
    });

    // Cinta morada y dorada atando el ramo
    const ribbon = document.createElement('div');
    ribbon.className = 'bouquet-ribbon';
    ribbon.setAttribute('aria-hidden', 'true');
    dom.bouquetStage.appendChild(ribbon);
  }

  /* --------------------------------------------------------------------------
   * 13. EVENTOS DE INTERFAZ Y REGISTRO DE SERVICE WORKER
   * -------------------------------------------------------------------------- */
  function bindUIEvents() {
    // Barra superior
    dom.btnTheme.addEventListener('click', () => {
      vibrate([10]);
      applyTheme(state.theme === 'nox' ? 'lumos' : 'nox');
    });

    dom.btnMusic.addEventListener('click', () => {
      vibrate([10]);
      audioManager.toggleMusic();
    });

    dom.btnRain.addEventListener('click', () => {
      vibrate([10]);
      audioManager.toggleRain();
    });

    // Pétalos reactivos al tacto
    dom.flowerStage.addEventListener('click', (e) => {
      vibrate([12]);
      dom.flowerImg.classList.remove('petal-tap');
      void dom.flowerImg.offsetWidth; // Reiniciar animación CSS
      dom.flowerImg.classList.add('petal-tap');
      particleEngine.spawnBurst(e.clientX, e.clientY, 12, state.currentCard?.tipo === 'sello_dorado');
    });

    // Giro 3D de la carta
    dom.btnFlipFront.addEventListener('click', () => flipCard(true));
    dom.btnFlipBack.addEventListener('click', () => flipCard(false));

    // Favorita (Estrella Amatista)
    dom.btnFavorite.addEventListener('click', () => {
      if (!state.currentCard) return;
      const id = state.currentCard.id;
      const willBeFav = !state.favoriteIds.has(id);
      if (willBeFav) {
        state.favoriteIds.add(id);
        showToast('Añadida a Mi Ramo Favorito ★');
      } else {
        state.favoriteIds.delete(id);
      }
      dom.btnFavorite.classList.toggle('is-fav', willBeFav);
      dom.btnFavorite.textContent = willBeFav ? '★' : '☆';
      vibrate([15]);
      saveLocalState();
    });

    // Nota Secreta (P.D.)
    dom.btnSecret.addEventListener('click', () => {
      const isHidden = dom.secretText.hidden;
      dom.secretText.hidden = !isHidden;
      dom.btnSecret.setAttribute('aria-expanded', String(isHidden));
      vibrate([10]);
    });

    // Nota de Voz Dorada
    dom.btnVoiceNote.addEventListener('click', () => {
      if (state.currentCard?.carta?.audioVoz) {
        audioManager.playVoiceNote(state.currentCard.carta.audioVoz);
      }
    });

    // Guardar en Invernadero (Orbe de luz) y Volver
    dom.btnSaveDome.addEventListener('click', launchOrbToGreenhouse);
    dom.btnBackToShelf.addEventListener('click', () => switchScene('scene-greenhouse'));

    // Navegación inferior
    dom.navToday.addEventListener('click', () => {
      vibrate([10]);
      prepareEnvelopeScene();
      switchScene('scene-envelope');
    });

    dom.navGreenhouse.addEventListener('click', () => {
      vibrate([10]);
      switchScene('scene-greenhouse');
    });

    // Pestañas internas del Invernadero (Cúpulas vs Mi Ramo Favorito)
    dom.tabShelves.addEventListener('click', () => {
      dom.tabShelves.classList.add('active');
      dom.tabBouquet.classList.remove('active');
      dom.tabShelves.setAttribute('aria-selected', 'true');
      dom.tabBouquet.setAttribute('aria-selected', 'false');
      dom.viewShelves.hidden = false;
      dom.viewBouquet.hidden = true;
    });

    dom.tabBouquet.addEventListener('click', () => {
      dom.tabBouquet.classList.add('active');
      dom.tabShelves.classList.remove('active');
      dom.tabBouquet.setAttribute('aria-selected', 'true');
      dom.tabShelves.setAttribute('aria-selected', 'false');
      dom.viewBouquet.hidden = false;
      dom.viewShelves.hidden = true;
      renderFavoriteBouquet();
    });

    // Paginación de Alas del Invernadero
    dom.btnPrevWing.addEventListener('click', () => {
      if (state.currentWing > 0) {
        state.currentWing--;
        renderDomesShelf();
      }
    });

    dom.btnNextWing.addEventListener('click', () => {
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
      navigator.serviceWorker.register('sw.js').catch(() => {
        // Silencioso si sw.js aún está vacío
      });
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

    await loadHistorial();
    prepareEnvelopeScene();
    registerServiceWorker();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();