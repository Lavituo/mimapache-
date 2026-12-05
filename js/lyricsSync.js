/**
 * lyricsSync.js
 * Motor de sincronización de precisión milimétrica entre el reproductor
 * (HTML5 <audio> nativo si existe o YouTube IFrame Player API) y LyricsExperience.
 *
 * Características:
 * - Constante configurable `LYRICS_OFFSET = 0.0` (en segundos) para compensar silencios
 *   iniciales entre un audio local en `assets/audio/` y el video original.
 * - Lectura directa de `audioElement.currentTime` mediante `timeupdate` combinado con
 *   `requestAnimationFrame` (cero retrasos visuales) o `getCurrentTime()` en modo YouTube.
 * - Búsqueda binaria O(log n) vía `lyricsData.findMomentAtTime()` para actualización
 *   instantánea al reproducir, pausar, adelantar o retroceder (SCRUB / SEEK).
 */
(() => {
  'use strict';

  /**
   * Compensación global en segundos (positivo adelanta la letra; negativo la retrasa).
   * Ajustar si un archivo local en `assets/audio/` tiene silencio extra al inicio.
   */
  const LYRICS_OFFSET = 0.0;
  let runtimeOffset = LYRICS_OFFSET;

  const state = {
    initialized: false,
    rafId: null,
    pollTimerId: null,
    lastEvalMs: 0,
    isPlaying: false,
    playbackState: 'IDLE',
    lastEvaluatedTime: 0,
    activeMomentId: null,
    seekGuardTarget: null,
    seekGuardUntil: 0,
    audioElement: null,
    audioListenersBound: false,
    unsubscribePlayer: null,
    unsubscribeData: null,
    visibilityHandler: null,
  };

  const applyOffset = (rawSeconds) => {
    const safeRaw = Number.isFinite(rawSeconds) ? rawSeconds : 0;
    return Math.max(0, safeRaw + runtimeOffset);
  };

  const stopSyncLoop = () => {
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.pollTimerId !== null) {
      window.clearInterval(state.pollTimerId);
      state.pollTimerId = null;
    }
  };

  /**
   * Lee el tiempo exacto actual priorizando `audioElement.currentTime` cuando existe
   * un elemento HTML5 Audio activo, o el tiempo real de `NuestraHistoriaReproductor`.
   */
  const readCurrentAudioTime = () => {
    if (state.audioElement && Number.isFinite(state.audioElement.currentTime)) {
      return Math.max(0, state.audioElement.currentTime);
    }
    if (window.NuestraHistoriaReproductor && typeof window.NuestraHistoriaReproductor.getCurrentTime === 'function') {
      return window.NuestraHistoriaReproductor.getCurrentTime();
    }
    return 0;
  };

  /**
   * Evalúa mediante búsqueda binaria qué línea corresponde exactamente al segundo indicado
   * y actualiza LyricsExperience al instante sin desfase.
   */
  const syncToTime = (seconds, { isPaused = !state.isPlaying, ignoreOffset = false } = {}) => {
    if (!window.lyricsData || !window.LyricsExperience) return null;

    // Respetar el Hero antes de iniciar y no tapar el visor de fotos, carta o último secreto
    if (
      document.body.classList.contains('is-pre-entry') ||
      document.body.classList.contains('modal-open') ||
      document.body.classList.contains('is-letter-reading') ||
      document.body.classList.contains('has-secret-modal')
    ) {
      return null;
    }

    const effectiveTime = ignoreOffset ? Math.max(0, Number(seconds) || 0) : applyOffset(seconds);
    state.lastEvaluatedTime = effectiveTime;

    const match = window.lyricsData.findMomentAtTime(effectiveTime);

    // Fuera de las 5 ventanas de tiempo configuradas: fade-out limpio sin dejar texto congelado
    if (!match) {
      if (state.activeMomentId !== null || window.LyricsExperience.getState().mode === 'lyric') {
        state.activeMomentId = null;
        window.LyricsExperience.hide();
      }
      return null;
    }

    if (state.activeMomentId !== match.id || isPaused !== window.LyricsExperience.getState().isPaused) {
      state.activeMomentId = match.id;
      window.LyricsExperience.showMoment(match, { paused: isPaused });
    }
    return match;
  };

  const evaluateFrame = (nowMs = performance.now()) => {
    if (!state.isPlaying || (state.audioElement && state.audioElement.paused)) {
      state.rafId = null;
      return;
    }

    // En modo YouTube móvil, limitar el sondeo del iframe a ~120 ms (8 fps) para liberar CPU al audio
    const isMobileYouTube = !state.audioElement && window.innerWidth < 768;
    if (isMobileYouTube && state.lastEvalMs && nowMs - state.lastEvalMs < 120) {
      state.rafId = window.requestAnimationFrame(evaluateFrame);
      return;
    }
    state.lastEvalMs = nowMs;

    const currentTime = readCurrentAudioTime();

    if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
      // Evitar lecturas rezagadas justo después de un seek manual en iframe
      if (state.seekGuardTarget !== null) {
        const now = performance.now();
        const caughtUp = Math.abs(currentTime - state.seekGuardTarget) <= 1.8;
        if (caughtUp || now >= state.seekGuardUntil) {
          state.seekGuardTarget = null;
          state.seekGuardUntil = 0;
        } else {
          state.rafId = window.requestAnimationFrame(evaluateFrame);
          return;
        }
      }

      syncToTime(currentTime, { isPaused: false });
    }

    state.rafId = window.requestAnimationFrame(evaluateFrame);
  };

  const startSyncLoop = () => {
    stopSyncLoop();
    const initialTime = readCurrentAudioTime();
    syncToTime(initialTime, { isPaused: false });

    // En YouTube móvil usar setInterval liviano (200 ms) sin rAF continuo para liberar 100% el compositor móvil
    const isMobileYouTube = !state.audioElement && (window.innerWidth < 900 || document.body.classList.contains('is-mobile-compositor'));
    if (isMobileYouTube) {
      state.pollTimerId = window.setInterval(() => {
        if (!state.isPlaying || document.hidden) return;
        const currentTime = readCurrentAudioTime();
        if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
          if (state.seekGuardTarget !== null) {
            const caughtUp = Math.abs(currentTime - state.seekGuardTarget) <= 1.8;
            if (caughtUp || performance.now() >= state.seekGuardUntil) {
              state.seekGuardTarget = null;
              state.seekGuardUntil = 0;
            } else {
              return;
            }
          }
          syncToTime(currentTime, { isPaused: false });
        }
      }, 260);
      return;
    }

    state.rafId = window.requestAnimationFrame(evaluateFrame);
  };

  /* =========================================================================
     CONEXIÓN DIRECTA CON HTML5 <audio> (timeupdate + seeked + rAF)
     ========================================================================= */
  const onAudioTimeUpdate = () => {
    if (!state.audioElement) return;
    syncToTime(state.audioElement.currentTime, { isPaused: state.audioElement.paused });
  };

  const onAudioSeeked = () => {
    if (!state.audioElement) return;
    state.seekGuardTarget = null;
    state.seekGuardUntil = 0;
    syncToTime(state.audioElement.currentTime, { isPaused: state.audioElement.paused });
  };

  const onAudioPlay = () => {
    state.isPlaying = true;
    state.playbackState = 'PLAYING';
    startSyncLoop();
  };

  const onAudioPause = () => {
    state.isPlaying = false;
    state.playbackState = 'PAUSED';
    stopSyncLoop();
    if (window.LyricsExperience) {
      window.LyricsExperience.pauseVisuals();
    }
  };

  const onAudioEnded = () => {
    state.isPlaying = false;
    state.playbackState = 'ENDED';
    stopSyncLoop();
    state.activeMomentId = null;
    if (window.LyricsExperience && window.lyricsData) {
      window.LyricsExperience.showFinale(window.lyricsData.FINALE_MESSAGE);
    }
  };

  const unbindAudioElement = () => {
    if (!state.audioElement || !state.audioListenersBound) return;
    state.audioElement.removeEventListener('timeupdate', onAudioTimeUpdate);
    state.audioElement.removeEventListener('seeked', onAudioSeeked);
    state.audioElement.removeEventListener('play', onAudioPlay);
    state.audioElement.removeEventListener('pause', onAudioPause);
    state.audioElement.removeEventListener('ended', onAudioEnded);
    state.audioListenersBound = false;
    state.audioElement = null;
  };

  const attachAudioElement = (audioEl) => {
    unbindAudioElement();
    if (!audioEl || typeof audioEl.addEventListener !== 'function') return false;
    state.audioElement = audioEl;
    audioEl.addEventListener('timeupdate', onAudioTimeUpdate);
    audioEl.addEventListener('seeked', onAudioSeeked);
    audioEl.addEventListener('play', onAudioPlay);
    audioEl.addEventListener('pause', onAudioPause);
    audioEl.addEventListener('ended', onAudioEnded);
    state.audioListenersBound = true;
    return true;
  };

  /* =========================================================================
     EVENTOS DEL REPRODUCTOR (PLAYING, PAUSED, ENDED, SCRUB, SEEK, TIME_UPDATE)
     ========================================================================= */
  const handlePlayerEvent = (event) => {
    if (!event || !window.LyricsExperience || !window.lyricsData) return;

    switch (event.type) {
      case 'STATE_CHANGE': {
        state.playbackState = event.state;
        state.isPlaying = Boolean(event.playing);

        if (event.state === 'PLAYING') {
          if (window.LyricsExperience.getState().mode === 'finale') {
            window.LyricsExperience.hide({ immediate: true });
          }
          startSyncLoop();
        } else if (event.state === 'PAUSED') {
          stopSyncLoop();
          state.seekGuardTarget = null;
          state.seekGuardUntil = 0;
          window.LyricsExperience.pauseVisuals();
        } else if (event.state === 'ENDED') {
          stopSyncLoop();
          state.seekGuardTarget = null;
          state.seekGuardUntil = 0;
          state.activeMomentId = null;
          window.LyricsExperience.showFinale(window.lyricsData.FINALE_MESSAGE);
        } else if (event.state === 'ERROR') {
          stopSyncLoop();
          state.seekGuardTarget = null;
          state.seekGuardUntil = 0;
          state.activeMomentId = null;
          window.LyricsExperience.hide();
        }
        break;
      }

      case 'SCRUB': {
        // Actualización instantánea mientras el usuario arrastra la barra de progreso
        if (window.LyricsExperience.getState().mode === 'finale') {
          window.LyricsExperience.hide({ immediate: true });
        }
        syncToTime(event.time, { isPaused: true });
        break;
      }

      case 'SEEK': {
        state.seekGuardTarget = event.time;
        state.seekGuardUntil = performance.now() + 900;
        if (window.LyricsExperience.getState().mode === 'finale') {
          window.LyricsExperience.hide({ immediate: true });
        }
        syncToTime(event.time, { isPaused: !state.isPlaying });
        break;
      }

      case 'TIME_UPDATE': {
        if (typeof event.time === 'number' && Number.isFinite(event.time)) {
          syncToTime(event.time, { isPaused: !state.isPlaying });
        }
        break;
      }

      default:
        break;
    }
  };

  const init = () => {
    if (state.initialized) return;
    if (!window.LyricsExperience || !window.lyricsData || !window.NuestraHistoriaReproductor) return;

    const mounted = window.LyricsExperience.init({
      onReplayRequest: () => {
        if (window.NuestraHistoriaReproductor) {
          window.NuestraHistoriaReproductor.seekTo(0);
          window.NuestraHistoriaReproductor.playFromUserGesture();
        }
      },
    });

    if (!mounted) return;

    state.initialized = true;

    // Si el reproductor expone un HTMLAudioElement local, vincular timeupdate + seeked
    if (typeof window.NuestraHistoriaReproductor.getAudioElement === 'function') {
      const localAudio = window.NuestraHistoriaReproductor.getAudioElement();
      if (localAudio) {
        attachAudioElement(localAudio);
      }
    }

    state.unsubscribePlayer = window.NuestraHistoriaReproductor.subscribe(handlePlayerEvent);
    state.unsubscribeData = window.lyricsData.onChange(() => {
      if (state.isPlaying || state.playbackState === 'PAUSED') {
        syncToTime(readCurrentAudioTime(), { isPaused: !state.isPlaying });
      }
    });

    const handleVisibility = () => {
      if (document.hidden) {
        stopSyncLoop();
      } else if (state.isPlaying) {
        startSyncLoop();
      }
    };
    state.visibilityHandler = handleVisibility;
    document.addEventListener('visibilitychange', handleVisibility);

    window.addEventListener('beforeunload', destroy, { once: true });
    window.addEventListener('pagehide', destroy, { once: true });
  };

  const getOffset = () => runtimeOffset;

  const setOffset = (seconds) => {
    const next = Number(seconds);
    if (!Number.isFinite(next)) return runtimeOffset;
    runtimeOffset = next;
    if (state.isPlaying || state.playbackState === 'PAUSED') {
      syncToTime(readCurrentAudioTime(), { isPaused: !state.isPlaying });
    }
    return runtimeOffset;
  };

  const getCurrentSongSecond = () => Number(readCurrentAudioTime().toFixed(2));

  const destroy = () => {
    stopSyncLoop();
    unbindAudioElement();
    if (state.visibilityHandler) {
      document.removeEventListener('visibilitychange', state.visibilityHandler);
      state.visibilityHandler = null;
    }
    if (state.unsubscribePlayer) {
      state.unsubscribePlayer();
      state.unsubscribePlayer = null;
    }
    if (state.unsubscribeData) {
      state.unsubscribeData();
      state.unsubscribeData = null;
    }
    if (window.LyricsExperience) {
      window.LyricsExperience.destroy();
    }
    state.initialized = false;
  };

  const getDiagnostics = () => ({
    initialized: state.initialized,
    rafActive: state.rafId !== null,
    hasNativeAudioElement: Boolean(state.audioElement),
    lyricsOffset: runtimeOffset,
    isPlaying: state.isPlaying,
    playbackState: state.playbackState,
    lastEvaluatedTime: Number(state.lastEvaluatedTime.toFixed(2)),
    activeMomentId: state.activeMomentId,
    experience: window.LyricsExperience ? window.LyricsExperience.getState() : null,
    calibration: window.lyricsData ? window.lyricsData.getCalibrationSummary() : null,
  });

  window.lyricsSync = Object.freeze({
    init,
    syncToTime,
    attachAudioElement,
    getOffset,
    setOffset,
    getCurrentSongSecond,
    getDiagnostics,
    destroy,
  });

  window.NuestraHistoriaLyricsSync = window.lyricsSync;
})();
