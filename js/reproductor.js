/**
 * reproductor.js
 * Integración personalizada con YouTube IFrame Player API para:
 * https://www.youtube.com/watch?v=TX-1dI8t6WM
 *
 * NOTA TÉCNICA IMPORTANTE:
 * La API oficial de YouTube IFrame Player expone el estado de reproducción
 * (PLAYING, PAUSED, ENDED, BUFFERING, CUED), el tiempo actual y los errores,
 * pero no proporciona acceso directo a datos de amplitud o frecuencias de audio.
 * Por ello, todas las animaciones visuales sincronizadas se basan honestamente
 * en los eventos reales del reproductor y en temporizadores visuales controlados.
 */
(() => {
  'use strict';

  const VIDEO_ID = 'TX-1dI8t6WM';
  const DEFAULT_DURATION_SEC = 200;
  const YT_API_SRC = 'https://www.youtube.com/iframe_api';
  const LOAD_TIMEOUT_MS = 12000;

  /**
   * Estructura preparada exclusivamente para fragmentos breves y autorizados de la letra.
   * No se incluyen letras no autorizadas ni inventadas.
   * Formato admitido si se proveen textos autorizados:
   *   [{ start: 12, end: 18, text: 'Fragmento breve autorizado' }]
   */
  const AUTHORIZED_LYRIC_FRAGMENTS = Object.freeze([]);

  const ERROR_MESSAGES = Object.freeze({
    2: 'No pudimos reconocer el enlace de la canción. Podés reintentar o abrirla en YouTube.',
    5: 'Tu navegador tuvo un inconveniente al reproducir el audio. Probá reintentar o abrirla en YouTube.',
    100: 'La canción no está disponible en este momento. Podés abrir el enlace directo en YouTube.',
    101: 'El propietario del video restringió la reproducción integrada. Podés escucharla directamente en YouTube.',
    150: 'El video restringe reproducción integrada en este entorno. Podés escucharla directamente en YouTube.',
    timeout: 'La conexión con YouTube tardó demasiado. Verificá tu internet y reintentá, o abrila en YouTube.',
    generic: 'No pudimos iniciar la música aquí. Podés reintentar o abrir nuestra canción en YouTube.',
  });

  const state = {
    initialized: false,
    player: null,
    isReady: false,
    isApiLoading: false,
    isBuildingPlayer: false,
    apiReadyHooked: false,
    instanceCount: 0,
    isPlaying: false,
    hasEnded: false,
    hasTriggeredFirstPlay: false,
    pendingPlay: false,
    userPaused: false,
    hasUserInteracted: false,
    hasError: false,
    lastErrorCode: null,
    autoplayBlocked: false,
    playbackState: 'IDLE',
    lastEmittedPlaying: null,
    lastEmittedState: null,
    duplicateEventsSuppressed: 0,
    lastSection: 'hero',
    volume: 70,
    cachedDuration: DEFAULT_DURATION_SEC,
    isMuted: false,
    progressTimer: null,
    heartTimer: null,
    loadTimeoutId: null,
    autoplayCheckTimer: null,
    spontaneousRecoveryTimer: null,
    spontaneousRecoveries: [],
    authorizedLyrics: [...AUTHORIZED_LYRIC_FRAGMENTS],
    lastLyricText: '',
    isScrubbing: false,
    seekGuardTarget: null,
    seekGuardUntil: 0,
    subscribers: new Set(),
    debugLog: [],
    callbacks: {
      onPlayStateChange: null,
      onFirstPlay: null,
      onEnded: null,
      onError: null,
    },
    dom: {},
  };

  const MAX_DEBUG_ENTRIES = 60;

  const logEvent = (type, detail = {}) => {
    const entry = {
      at: new Date().toISOString(),
      type,
      state: state.playbackState,
      isReady: state.isReady,
      isPlaying: state.isPlaying,
      ...detail,
    };
    state.debugLog.push(entry);
    if (state.debugLog.length > MAX_DEBUG_ENTRIES) {
      state.debugLog.shift();
    }
  };

  const notifySubscribers = (payload) => {
    state.subscribers.forEach((listener) => {
      try {
        listener(payload);
      } catch {
        // Aislar errores de suscriptores para no afectar la reproducción
      }
    });
  };

  const subscribe = (listener) => {
    if (typeof listener !== 'function') return () => {};
    state.subscribers.add(listener);
    return () => state.subscribers.delete(listener);
  };

  const getAudioElement = () => {
    const el = document.getElementById('local-audio-player');
    return el && typeof el.currentTime === 'number' ? el : null;
  };

  const getCurrentTime = () => {
    const audioEl = getAudioElement();
    if (audioEl && Number.isFinite(audioEl.currentTime) && !audioEl.paused) {
      return Math.max(0, audioEl.currentTime);
    }
    if (!state.player || !state.isReady || typeof state.player.getCurrentTime !== 'function') return 0;
    try {
      const value = state.player.getCurrentTime();
      return Number.isFinite(value) ? Math.max(0, value) : 0;
    } catch {
      return 0;
    }
  };

  const getDuration = () => {
    const audioEl = getAudioElement();
    if (audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      return audioEl.duration;
    }
    if (state.cachedDuration && state.cachedDuration !== DEFAULT_DURATION_SEC) {
      return state.cachedDuration;
    }
    if (!state.player || !state.isReady || typeof state.player.getDuration !== 'function') return DEFAULT_DURATION_SEC;
    try {
      const value = state.player.getDuration();
      if (Number.isFinite(value) && value > 0) {
        state.cachedDuration = value;
        return value;
      }
      return DEFAULT_DURATION_SEC;
    } catch {
      return DEFAULT_DURATION_SEC;
    }
  };

  const seekTo = (targetSeconds) => {
    const duration = getDuration();
    const clamped = Math.max(0, Math.min(duration, Number(targetSeconds) || 0));

    if (state.player && state.isReady && typeof state.player.seekTo === 'function') {
      try {
        state.player.seekTo(clamped, true);
        if (clamped < duration - 0.5) {
          state.hasEnded = false;
        }
      } catch {
        // Ignorar si el iframe aún está inicializando
      }
    }

    // Proteger brevemente el reloj y la barra contra lecturas rezagadas de getCurrentTime()
    state.seekGuardTarget = clamped;
    state.seekGuardUntil = performance.now() + 950;

    if (state.dom.timeEl) {
      state.dom.timeEl.textContent = `${formatClock(clamped)} / ${formatClock(duration)}`;
    }
    syncProgressVisuals(clamped, duration);

    notifySubscribers({ type: 'SEEK', time: clamped, duration });
    return clamped;
  };

  const syncProgressVisuals = (current, duration) => {
    const safeDur = Number.isFinite(duration) && duration > 0 ? duration : DEFAULT_DURATION_SEC;
    const safeCur = Number.isFinite(current) && current >= 0 ? Math.min(current, safeDur) : 0;
    const ratio = Math.min(1, Math.max(0, safeCur / safeDur));
    const pct = ratio * 100;

    // Barra compacta siempre en compositor GPU puro (transform: scaleX, cero layout reflow)
    if (state.dom.barFill) {
      state.dom.barFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    // Evitar escrituras DOM innecesarias en controles ocultos mientras la bandeja está colapsada
    const isCollapsed = Boolean(state.dom.root && state.dom.root.classList.contains('is-collapsed'));
    if (isCollapsed) return;

    if (state.dom.progressBar) {
      state.dom.progressBar.style.width = `${pct.toFixed(2)}%`;
    }
    if (state.dom.progressThumb) {
      state.dom.progressThumb.style.left = `${pct.toFixed(2)}%`;
    }
    if (state.dom.elapsedClock) {
      state.dom.elapsedClock.textContent = formatClock(safeCur);
    }
    if (state.dom.durationClock) {
      state.dom.durationClock.textContent = formatClock(safeDur);
    }
    if (state.dom.seekSlider) {
      state.dom.seekSlider.max = String(Math.round(safeDur));
      state.dom.seekSlider.value = String(safeCur);
      state.dom.seekSlider.setAttribute('aria-valuetext', `${formatClock(safeCur)} de ${formatClock(safeDur)}`);
    }
  };

  const formatClock = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const setStatus = (text) => {
    if (state.dom.statusText) {
      state.dom.statusText.textContent = text;
    }
    if (state.dom.trayStateBadge) {
      state.dom.trayStateBadge.textContent = text;
    }
  };

  /**
   * Oculta o muestra progresivamente el reproductor durante el cierre musical real (ENDED).
   * Nunca se llama en pausa simple.
   */
  const setFinaleHidden = (hidden) => {
    const { root } = state.dom;
    if (!root) return;
    const shouldHide = Boolean(hidden);
    if (shouldHide) {
      setCollapsed(true);
    }
    root.classList.toggle('is-finale-hidden', shouldHide);
    root.setAttribute('aria-hidden', shouldHide ? 'true' : 'false');
  };

  const renderAuthorizedLyric = (currentTimeSec) => {
    const { lyricStage, lyricText } = state.dom;
    if (!lyricStage || !lyricText) return;

    if (!state.isPlaying || !state.authorizedLyrics.length) {
      lyricStage.hidden = true;
      state.lastLyricText = '';
      return;
    }

    const activeFragment = state.authorizedLyrics.find(
      (item) => currentTimeSec >= item.start && currentTimeSec < item.end
    );

    if (!activeFragment) {
      lyricStage.hidden = true;
      state.lastLyricText = '';
      return;
    }

    if (state.lastLyricText !== activeFragment.text) {
      state.lastLyricText = activeFragment.text;
      lyricText.textContent = activeFragment.text;
    }
    lyricStage.hidden = false;
  };

  const setAuthorizedLyrics = (fragments) => {
    if (!Array.isArray(fragments)) {
      state.authorizedLyrics = [];
      renderAuthorizedLyric(0);
      return;
    }

    state.authorizedLyrics = fragments
      .filter(
        (item) =>
          item &&
          typeof item.start === 'number' &&
          typeof item.end === 'number' &&
          item.end > item.start &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
      )
      .map((item) => ({
        start: item.start,
        end: item.end,
        text: item.text.trim(),
      }))
      .sort((a, b) => a.start - b.start);

    if (state.isPlaying && state.player && state.isReady) {
      try {
        renderAuthorizedLyric(state.player.getCurrentTime());
      } catch {
        renderAuthorizedLyric(0);
      }
    } else {
      renderAuthorizedLyric(0);
    }
  };

  const showAutoplayHint = () => {
    state.autoplayBlocked = true;
    if (state.dom.autoplayHint) {
      state.dom.autoplayHint.hidden = false;
    }
    setStatus('Tocá para iniciar');
    logEvent('AUTOPLAY_BLOCKED_HINT');
  };

  const hideAutoplayHint = () => {
    state.autoplayBlocked = false;
    if (state.dom.autoplayHint) {
      state.dom.autoplayHint.hidden = true;
    }
  };

  const showError = (code) => {
    state.hasError = true;
    state.lastErrorCode = code;
    state.isBuildingPlayer = false;
    state.isApiLoading = false;
    state.pendingPlay = false;
    window.clearTimeout(state.autoplayCheckTimer);
    hideAutoplayHint();

    let message = ERROR_MESSAGES[code] || ERROR_MESSAGES.generic;
    if ((code === 101 || code === 150) && window.location.hostname === '127.0.0.1') {
      message =
        'YouTube bloquea algunos videos oficiales en 127.0.0.1. Abrí esta página usando http://localhost o escuchala en YouTube.';
    }
    if (state.dom.errorMsg) {
      state.dom.errorMsg.textContent = message;
    }
    if (state.dom.errorBox) {
      state.dom.errorBox.hidden = false;
    }
    logEvent('PLAYER_ERROR', { code });
    setPlayingUI(false, 'ERROR');
    setStatus('Sin audio integrado');

    if (typeof state.callbacks.onError === 'function') {
      state.callbacks.onError(code);
    }
  };

  const hideError = () => {
    state.hasError = false;
    state.lastErrorCode = null;
    if (state.dom.errorBox) {
      state.dom.errorBox.hidden = true;
    }
  };

  const updateVolumeUI = () => {
    const effective = state.isMuted ? 0 : state.volume;
    if (state.dom.volumeSlider) {
      state.dom.volumeSlider.value = String(effective);
      state.dom.volumeSlider.style.setProperty('--vol-pct', `${effective}%`);
      state.dom.volumeSlider.setAttribute('aria-valuetext', `${effective}%`);
    }
    if (state.dom.volumeReadout) {
      state.dom.volumeReadout.textContent = `${effective}%`;
    }
    if (state.dom.muteBtn) {
      const iconName = effective === 0 ? 'volume-x' : effective < 45 ? 'volume-1' : 'volume-2';
      state.dom.muteBtn.innerHTML = `<i data-lucide="${iconName}" aria-hidden="true"></i>`;
      state.dom.muteBtn.setAttribute('aria-label', effective === 0 ? 'Activar sonido' : 'Silenciar sonido');
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ nodes: [state.dom.muteBtn] });
      }
    }
  };

  const emitPlayerHeart = () => {
    if (!state.dom.heartsEmitter || !state.isPlaying) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (state.dom.heartsEmitter.childElementCount >= 5) return;

    const heart = document.createElement('span');
    heart.className = 'player-heart-particle';
    const leftPct = 12 + Math.random() * 76;
    const drift = (Math.random() - 0.5) * 34;
    const size = 10 + Math.random() * 6;
    heart.style.left = `${leftPct}%`;
    heart.style.setProperty('--heart-drift', `${drift.toFixed(1)}px`);
    heart.innerHTML = `<svg width="${size.toFixed(0)}" height="${size.toFixed(0)}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

    state.dom.heartsEmitter.appendChild(heart);
    heart.addEventListener('animationend', () => heart.remove(), { once: true });
  };

  const isCompactMobile = () => window.innerWidth < 900;

  const startActiveLoops = () => {
    stopActiveLoops();
    const compact = isCompactMobile();
    // En móvil refrescar la cápsula cada 1.2s con transform puro para cero contención con audio YouTube
    state.progressTimer = window.setInterval(updateProgressUI, compact ? 1200 : 450);
    if (!compact) {
      emitPlayerHeart();
      state.heartTimer = window.setInterval(emitPlayerHeart, 1150);
    }
  };

  const stopActiveLoops = () => {
    if (state.progressTimer) {
      window.clearInterval(state.progressTimer);
      state.progressTimer = null;
    }
    if (state.heartTimer) {
      window.clearInterval(state.heartTimer);
      state.heartTimer = null;
    }
  };

  const updateProgressUI = () => {
    if (!state.player || !state.isReady || state.isScrubbing) return;
    try {
      const current = state.player.getCurrentTime();
      const safeDur = getDuration();

      if (state.seekGuardTarget !== null) {
        const caughtUp = Math.abs(current - state.seekGuardTarget) <= 2.2;
        if (caughtUp || performance.now() >= state.seekGuardUntil) {
          state.seekGuardTarget = null;
          state.seekGuardUntil = 0;
        } else {
          return;
        }
      }

      if (state.dom.timeEl) {
        state.dom.timeEl.textContent = `${formatClock(current)} / ${formatClock(safeDur)}`;
      }
      syncProgressVisuals(current, safeDur);
      renderAuthorizedLyric(current);
      notifySubscribers({ type: 'TIME_UPDATE', time: current, duration: safeDur });
    } catch {
      // Ignorar lecturas transitorias mientras el iframe cambia de estado
    }
  };

  const setPlayingUI = (playing, stateName = playing ? 'PLAYING' : 'PAUSED') => {
    const isDuplicate = state.lastEmittedPlaying === playing && state.lastEmittedState === stateName;
    if (isDuplicate) {
      state.duplicateEventsSuppressed += 1;
      logEvent('DUPLICATE_STATE_SUPPRESSED', { playing, stateName });
      return;
    }

    state.lastEmittedPlaying = playing;
    state.lastEmittedState = stateName;
    state.isPlaying = playing;
    state.playbackState = stateName;
    logEvent('STATE_CHANGE', { playing, stateName });

    if (state.dom.root) {
      state.dom.root.classList.toggle('is-playing', playing);
    }
    if (state.dom.playBtn) {
      state.dom.playBtn.disabled = playing;
    }
    if (state.dom.pauseBtn) {
      state.dom.pauseBtn.disabled = !playing;
    }
    if (state.dom.quickToggleBtn) {
      const iconName = playing ? 'pause' : 'play';
      state.dom.quickToggleBtn.innerHTML = `<i data-lucide="${iconName}" aria-hidden="true"></i>`;
      state.dom.quickToggleBtn.setAttribute('aria-label', playing ? 'Pausar música' : 'Reproducir música');
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ nodes: [state.dom.quickToggleBtn] });
      }
    }

    if (playing) {
      startActiveLoops();
    } else {
      stopActiveLoops();
      renderAuthorizedLyric(0);
    }

    if (typeof state.callbacks.onPlayStateChange === 'function') {
      state.callbacks.onPlayStateChange(playing, stateName);
    }

    notifySubscribers({
      type: 'STATE_CHANGE',
      playing,
      state: stateName,
      currentTime: getCurrentTime(),
      duration: getDuration(),
    });
  };

  const triggerFirstPlayIntroIfNeeded = () => {
    if (state.hasTriggeredFirstPlay) return;
    state.hasTriggeredFirstPlay = true;
    if (typeof state.callbacks.onFirstPlay === 'function') {
      state.callbacks.onFirstPlay();
    }
  };

  const applyIframePermissions = () => {
    if (!state.player || typeof state.player.getIframe !== 'function') return;
    try {
      const iframe = state.player.getIframe();
      if (!iframe) return;
      iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute('title', 'Reproductor musical de Nuestra Historia');
    } catch {
      // Ignorar si el iframe aún no está accesible
    }
  };

  const handlePlayerReady = () => {
    window.clearTimeout(state.loadTimeoutId);
    state.isReady = true;
    state.isBuildingPlayer = false;
    state.isApiLoading = false;
    hideError();
    applyIframePermissions();
    logEvent('PLAYER_READY', { origin: window.location.origin, pendingPlay: state.pendingPlay });

    try {
      if (isCompactMobile() && typeof state.player.setPlaybackQuality === 'function') {
        state.player.setPlaybackQuality('small');
      }
      state.player.setVolume(state.volume);
      if (state.isMuted) {
        state.player.mute();
      } else {
        state.player.unMute();
      }
      updateProgressUI();
    } catch {
      // Sin acción adicional
    }

    if (state.pendingPlay && state.hasUserInteracted && !state.userPaused) {
      state.pendingPlay = false;
      tryPlay();
    } else {
      setStatus('Nuestra canción');
    }
  };

  const handleStateChange = (event) => {
    if (!window.YT || !window.YT.PlayerState) return;
    const { PLAYING, PAUSED, ENDED, BUFFERING, CUED } = window.YT.PlayerState;

    switch (event.data) {
      case PLAYING:
        if (state.userPaused) {
          // Evitar que un evento PLAYING rezagado tras un seek anule una pausa explícita del usuario
          try {
            state.player.pauseVideo();
          } catch {
            // Sin acción adicional
          }
          break;
        }
        window.clearTimeout(state.autoplayCheckTimer);
        hideError();
        hideAutoplayHint();
        state.hasEnded = false;
        setFinaleHidden(false);
        triggerFirstPlayIntroIfNeeded();
        setPlayingUI(true, 'PLAYING');
        setStatus('Reproduciendo');
        updateProgressUI();
        break;
      case PAUSED:
        setPlayingUI(false, 'PAUSED');
        setStatus('En pausa');
        updateProgressUI();
        // Si Android/YouTube emite una pausa espontánea sin que el usuario pausara ni ocultara la pestaña, reanudar una vez (máx 2/min)
        if (!state.userPaused && !document.hidden && !state.hasError && state.hasUserInteracted && state.isReady && state.player) {
          const now = Date.now();
          state.spontaneousRecoveries = state.spontaneousRecoveries.filter((t) => now - t < 60000);
          if (state.spontaneousRecoveries.length < 2) {
            state.spontaneousRecoveries.push(now);
            window.clearTimeout(state.spontaneousRecoveryTimer);
            state.spontaneousRecoveryTimer = window.setTimeout(() => {
              if (!state.userPaused && !document.hidden && !state.hasError && state.player && state.isReady) {
                try {
                  logEvent('SPONTANEOUS_PAUSE_RECOVERED');
                  state.player.playVideo();
                } catch {
                  // Ignorar si no es recuperable
                }
              }
            }, 420);
          }
        }
        break;
      case BUFFERING:
        state.playbackState = 'BUFFERING';
        state.lastEmittedState = 'BUFFERING';
        setStatus('Cargando...');
        break;
      case ENDED:
        state.hasEnded = true;
        setPlayingUI(false, 'ENDED');
        setStatus('Finalizada');
        syncProgressVisuals(getDuration(), getDuration());
        // Secuencia de cierre musical real: ocultar progresivamente el reproductor
        setFinaleHidden(true);
        if (typeof state.callbacks.onEnded === 'function') {
          state.callbacks.onEnded();
        }
        break;
      case CUED:
        setPlayingUI(false, 'CUED');
        setStatus('Nuestra canción');
        break;
      default:
        break;
    }
  };

  const handlePlayerError = (event) => {
    window.clearTimeout(state.loadTimeoutId);
    const code = event && typeof event.data !== 'undefined' ? event.data : 'generic';
    showError(code);
  };

  const buildYouTubePlayer = ({ forceRecreate = false } = {}) => {
    const hostEl = document.getElementById('yt-player-host');
    if (!hostEl || !window.YT || !window.YT.Player) return;

    // Singleton estricto: nunca destruir ni duplicar un reproductor vivo o en carga
    if (!forceRecreate && (state.player || state.isBuildingPlayer)) {
      logEvent('BUILD_SKIPPED_SINGLETON');
      return;
    }

    if (forceRecreate && state.player && typeof state.player.destroy === 'function') {
      try {
        state.player.destroy();
      } catch {
        // Ignorar si ya fue desmontado
      }
      state.player = null;
      state.isReady = false;
    }

    state.isBuildingPlayer = true;
    state.instanceCount += 1;

    const playerVars = {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      enablejsapi: 1,
      fs: 0,
      iv_load_policy: 3,
      cc_load_policy: 0,
      modestbranding: 1,
      playsinline: 1,
      rel: 0,
      vq: 'small',
    };

    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      playerVars.origin = window.location.origin;
      playerVars.widget_referrer = window.location.href;
    }

    logEvent('BUILD_PLAYER', {
      instanceCount: state.instanceCount,
      origin: playerVars.origin || 'local-file',
    });

    try {
      state.player = new window.YT.Player('yt-player-host', {
        height: '113',
        width: '200',
        videoId: VIDEO_ID,
        playerVars,
        events: {
          onReady: handlePlayerReady,
          onStateChange: handleStateChange,
          onError: handlePlayerError,
        },
      });
      applyIframePermissions();
    } catch {
      state.isBuildingPlayer = false;
      showError('generic');
    }
  };

  const loadYouTubeApi = ({ forceRecreate = false } = {}) => {
    // Nunca re-inicializar si ya existe un reproductor listo o construyéndose (salvo reintento explícito)
    if (!forceRecreate && (state.isReady || state.isBuildingPlayer || state.player)) {
      logEvent('LOAD_API_SKIPPED_ACTIVE');
      return;
    }

    window.clearTimeout(state.loadTimeoutId);
    state.loadTimeoutId = window.setTimeout(() => {
      if (!state.isReady) {
        showError('timeout');
      }
    }, LOAD_TIMEOUT_MS);

    if (window.YT && window.YT.Player) {
      buildYouTubePlayer({ forceRecreate });
      return;
    }

    if (state.isApiLoading) {
      logEvent('LOAD_API_ALREADY_PENDING');
      return;
    }

    state.isApiLoading = true;
    logEvent('LOAD_API_SCRIPT');

    if (!state.apiReadyHooked) {
      state.apiReadyHooked = true;
      const previousReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        state.isApiLoading = false;
        if (typeof previousReady === 'function') previousReady();
        buildYouTubePlayer();
      };
    }

    const existingScript = document.querySelector(`script[src="${YT_API_SRC}"]`);
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = YT_API_SRC;
      script.async = true;
      script.onerror = () => {
        state.isApiLoading = false;
        window.clearTimeout(state.loadTimeoutId);
        showError('timeout');
      };
      document.head.appendChild(script);
    }
  };

  const retryConnection = () => {
    logEvent('MANUAL_RETRY');
    hideError();
    hideAutoplayHint();
    state.isReady = false;
    state.userPaused = false;
    state.hasUserInteracted = true;
    state.pendingPlay = true;
    setStatus('Reconectando con YouTube...');
    loadYouTubeApi({ forceRecreate: true });
  };

  const tryPlay = () => {
    state.hasUserInteracted = true;
    state.userPaused = false;
    hideAutoplayHint();

    // No reiniciar automáticamente si hay un error activo: esperar acción explícita en "Reintentar"
    if (state.hasError) {
      logEvent('PLAY_IGNORED_ERROR_STATE', { lastErrorCode: state.lastErrorCode });
      return;
    }

    if (!state.isReady || !state.player) {
      state.pendingPlay = true;
      setStatus('Preparando nuestra canción...');
      logEvent('PLAY_QUEUED_UNTIL_READY');
      if (!state.isApiLoading && !state.isBuildingPlayer && !state.player) {
        loadYouTubeApi();
      }
      return;
    }

    try {
      if (state.isMuted) {
        state.isMuted = false;
        state.player.unMute();
        updateVolumeUI();
      }
      state.player.setVolume(state.volume);

      if (state.hasEnded) {
        state.player.seekTo(0, true);
        state.hasEnded = false;
      }

      logEvent('PLAY_REQUESTED', { currentTime: getCurrentTime() });
      state.player.playVideo();
      setStatus('Iniciando canción...');

      window.clearTimeout(state.autoplayCheckTimer);
      state.autoplayCheckTimer = window.setTimeout(() => {
        if (!state.userPaused && !state.isPlaying && !state.hasError && state.isReady && state.player) {
          try {
            const ytState = state.player.getPlayerState();
            if (ytState !== window.YT.PlayerState.PLAYING && ytState !== window.YT.PlayerState.BUFFERING) {
              showAutoplayHint();
            }
          } catch {
            showAutoplayHint();
          }
        }
      }, 2200);
    } catch {
      showError('generic');
    }
  };

  const pause = () => {
    state.pendingPlay = false;
    state.userPaused = true;
    setPlayingUI(false, 'PAUSED');
    setStatus('En pausa');

    if (state.player && state.isReady) {
      try {
        state.player.pauseVideo();
      } catch {
        // Estado visual ya sincronizado en pausa
      }
    }
  };

  const setVolume = (nextVolume) => {
    const clamped = Math.max(0, Math.min(100, Number(nextVolume)));
    state.volume = clamped;
    state.isMuted = clamped === 0;

    if (state.player && state.isReady) {
      try {
        state.player.setVolume(clamped);
        if (clamped === 0) {
          state.player.mute();
        } else {
          state.player.unMute();
        }
      } catch {
        // Sin acción adicional
      }
    }

    updateVolumeUI();
  };

  const toggleMute = () => {
    if (state.isMuted || state.volume === 0) {
      state.isMuted = false;
      if (state.volume === 0) state.volume = 60;
      if (state.player && state.isReady) {
        try {
          state.player.unMute();
          state.player.setVolume(state.volume);
        } catch {
          // Sin acción adicional
        }
      }
    } else {
      state.isMuted = true;
      if (state.player && state.isReady) {
        try {
          state.player.mute();
        } catch {
          // Sin acción adicional
        }
      }
    }
    updateVolumeUI();
  };

  const setCollapsed = (collapsed) => {
    const { root, collapseBtn } = state.dom;
    if (!root || !collapseBtn) return;
    root.classList.toggle('is-collapsed', collapsed);
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    collapseBtn.setAttribute(
      'aria-label',
      collapsed ? 'Expandir reproductor musical' : 'Minimizar reproductor musical'
    );
    if (!collapsed && state.isReady) {
      updateProgressUI();
    }
  };

  const bindControls = () => {
    const {
      playBtn,
      pauseBtn,
      quickToggleBtn,
      seekBackBtn,
      seekForwardBtn,
      seekSlider,
      volumeSlider,
      muteBtn,
      retryBtn,
      collapseBtn,
      root,
    } = state.dom;

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        tryPlay();
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        pause();
      });
    }

    if (seekBackBtn) {
      seekBackBtn.addEventListener('click', () => {
        seekTo(getCurrentTime() - 10);
      });
    }

    if (seekForwardBtn) {
      seekForwardBtn.addEventListener('click', () => {
        seekTo(getCurrentTime() + 10);
      });
    }

    if (seekSlider) {
      seekSlider.addEventListener('pointerdown', () => {
        state.isScrubbing = true;
      });
      seekSlider.addEventListener('input', (event) => {
        const val = Number(event.target.value);
        const dur = getDuration();
        if (state.dom.timeEl) {
          state.dom.timeEl.textContent = `${formatClock(val)} / ${formatClock(dur)}`;
        }
        syncProgressVisuals(val, dur);
        notifySubscribers({ type: 'SCRUB', time: val, duration: dur });
      });
      seekSlider.addEventListener('change', (event) => {
        state.isScrubbing = false;
        seekTo(Number(event.target.value));
      });
    }

    if (quickToggleBtn) {
      quickToggleBtn.addEventListener('click', () => {
        if (state.isPlaying) {
          pause();
        } else {
          tryPlay();
        }
      });
    }

    if (volumeSlider) {
      volumeSlider.addEventListener('input', (event) => {
        setVolume(event.target.value);
      });
    }

    if (muteBtn) {
      muteBtn.addEventListener('click', toggleMute);
    }

    if (retryBtn) {
      retryBtn.addEventListener('click', retryConnection);
    }

    if (state.dom.manualStartBtn) {
      state.dom.manualStartBtn.addEventListener('click', () => {
        hideAutoplayHint();
        tryPlay();
      });
    }

    if (collapseBtn && root) {
      collapseBtn.addEventListener('click', () => {
        setCollapsed(!root.classList.contains('is-collapsed'));
      });
    }

    const localAudio = getAudioElement();
    if (localAudio) {
      const emitLocalTime = (type) => {
        const cur = localAudio.currentTime || 0;
        const dur = Number.isFinite(localAudio.duration) && localAudio.duration > 0 ? localAudio.duration : DEFAULT_DURATION_SEC;
        if (!state.isScrubbing) {
          if (state.dom.timeEl) {
            state.dom.timeEl.textContent = `${formatClock(cur)} / ${formatClock(dur)}`;
          }
          syncProgressVisuals(cur, dur);
        }
        notifySubscribers({ type, time: cur, duration: dur });
      };
      localAudio.addEventListener('timeupdate', () => emitLocalTime('TIME_UPDATE'));
      localAudio.addEventListener('seeked', () => emitLocalTime('SEEK'));
      localAudio.addEventListener('play', () => {
        setPlayingUI(true, 'PLAYING');
        emitLocalTime('TIME_UPDATE');
      });
    }
  };

  const init = (callbacks = {}) => {
    if (state.initialized) {
      logEvent('INIT_SKIPPED_DUPLICATE');
      return;
    }
    state.initialized = true;
    state.callbacks = { ...state.callbacks, ...callbacks };
    state.dom = {
      root: document.getElementById('music-player'),
      playBtn: document.getElementById('btn-play'),
      pauseBtn: document.getElementById('btn-pause'),
      quickToggleBtn: document.getElementById('btn-quick-toggle'),
      seekBackBtn: document.getElementById('btn-seek-back'),
      seekForwardBtn: document.getElementById('btn-seek-forward'),
      seekSlider: document.getElementById('music-seek-slider'),
      volumeSlider: document.getElementById('volume-slider'),
      volumeReadout: document.getElementById('volume-readout'),
      muteBtn: document.getElementById('btn-mute'),
      statusText: document.getElementById('music-status-text'),
      trayStateBadge: document.getElementById('music-tray-state'),
      timeEl: document.getElementById('music-time'),
      elapsedClock: document.getElementById('music-elapsed-clock'),
      durationClock: document.getElementById('music-duration-clock'),
      progressBar: document.getElementById('music-progress-bar'),
      progressThumb: document.getElementById('music-progress-thumb'),
      barFill: document.getElementById('music-bar-fill'),
      heartsEmitter: document.getElementById('music-hearts-emitter'),
      lyricStage: document.getElementById('lyric-fragment-stage'),
      lyricText: document.getElementById('lyric-fragment-text'),
      autoplayHint: document.getElementById('music-autoplay-hint'),
      manualStartBtn: document.getElementById('btn-manual-start-music'),
      errorBox: document.getElementById('music-error'),
      errorMsg: document.getElementById('music-error-msg'),
      retryBtn: document.getElementById('btn-retry-music'),
      collapseBtn: document.getElementById('btn-player-collapse'),
    };

    logEvent('PLAYER_INIT', {
      protocol: window.location.protocol,
      origin: window.location.origin,
    });

    bindControls();
    updateVolumeUI();
    syncProgressVisuals(0, DEFAULT_DURATION_SEC);
    setPlayingUI(false, 'IDLE');
    // Iniciar siempre en modo cápsula compacta para no obstaculizar el paisaje visual
    setCollapsed(true);

    // Precargar API de YouTube sin iniciar reproducción hasta acción explícita del usuario
    loadYouTubeApi();
    window.addEventListener(
      'pagehide',
      () => {
        window.clearTimeout(state.loadTimeoutId);
        window.clearTimeout(state.autoplayCheckTimer);
        stopActiveLoops();
      },
      { once: true }
    );
  };

  const recordSectionChange = (sectionId) => {
    if (!sectionId || sectionId === state.lastSection) return;
    state.lastSection = sectionId;
    logEvent('SECTION_CHANGE', {
      section: sectionId,
      currentTime: Number(getCurrentTime().toFixed(2)),
      volume: state.volume,
    });
  };

  const getDebugLog = () => state.debugLog.map((item) => ({ ...item }));

  const getPlaybackDiagnostics = () => {
    let iframeMounted = false;
    let iframeAllow = '';
    let iframeReferrerPolicy = '';
    if (state.player && typeof state.player.getIframe === 'function') {
      try {
        const iframe = state.player.getIframe();
        iframeMounted = Boolean(iframe && document.body.contains(iframe));
        iframeAllow = iframe ? iframe.getAttribute('allow') || '' : '';
        iframeReferrerPolicy = iframe ? iframe.getAttribute('referrerpolicy') || '' : '';
      } catch {
        // Sin acción
      }
    }

    return {
      videoId: VIDEO_ID,
      origin: window.location.origin,
      protocol: window.location.protocol,
      initialized: state.initialized,
      instanceCount: state.instanceCount,
      iframeMounted,
      iframeAllow,
      iframeReferrerPolicy,
      isReady: state.isReady,
      isPlaying: state.isPlaying,
      playbackState: state.playbackState,
      currentTime: Number(getCurrentTime().toFixed(2)),
      duration: Number(getDuration().toFixed(2)),
      volume: state.volume,
      isMuted: state.isMuted,
      autoplayBlocked: state.autoplayBlocked,
      duplicateEventsSuppressed: state.duplicateEventsSuppressed,
      lastSection: state.lastSection,
      isFinaleHidden: Boolean(state.dom.root && state.dom.root.classList.contains('is-finale-hidden')),
      hasTriggeredFirstPlay: state.hasTriggeredFirstPlay,
      authorizedLyricsCount: state.authorizedLyrics.length,
      hasError: state.hasError,
      lastErrorCode: state.lastErrorCode,
    };
  };

  window.NuestraHistoriaReproductor = Object.freeze({
    init,
    playFromUserGesture: tryPlay,
    retryConnection,
    pause,
    seekTo,
    getCurrentTime,
    getDuration,
    getAudioElement,
    subscribe,
    setVolume,
    toggleMute,
    setCollapsed,
    setFinaleHidden,
    setAuthorizedLyrics,
    recordSectionChange,
    getVideoId: () => VIDEO_ID,
    getPlaybackDiagnostics,
    getDebugLog,
  });
})();
