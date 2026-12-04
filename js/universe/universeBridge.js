/**
 * universeBridge.js
 * Fachada síncrona reutilizable (`window.UniverseController` / `window.NuestraHistoriaUniverse`)
 * que desacopla el resto de la aplicación de la carga asíncrona del motor WebGL (Three.js).
 *
 * - Permite invocar `setState`, `setSongPlaying`, `onLyricEvent`, `triggerWave`,
 *   `triggerShootingStar`, `triggerStarShower` y `setFocusDim` desde cualquier módulo
 *   (actual o futuro: bienvenida, contador, música, carta, galería, cierre sorpresa).
 * - Si WebGL tarda unos milisegundos en inicializarse, reproduce el estado y eventos
 *   pendientes en cuanto el motor queda listo.
 * - Si WebGL no estuviera disponible, actualiza limpiamente los atributos de estado
 *   en `<body>` para que la capa Canvas2D/CSS responda como respaldo sin errores.
 */
(() => {
  'use strict';

  const VALID_STATES = Object.freeze(['welcome', 'story', 'song', 'finale']);

  let engine = null;
  let rendererMode = 'initializing'; // 'initializing' | 'webgl' | 'fallback-2d'
  let narrativeBaseState = 'welcome'; // 'welcome' | 'story'
  let activeState = 'welcome';
  let songPlaying = false;
  let finaleLocked = false;
  let focusDimmed = false;
  let memoryFocused = false;
  let counterFocused = false;
  let letterPhase = 'idle'; // 'idle' | 'opening' | 'reading' | 'completed'
  const pendingEvents = [];
  const stateListeners = new Set();

  const applyBodyStateAttribute = (stateName) => {
    if (document.body) {
      document.body.dataset.universeState = stateName;
    }
  };

  const notifyListeners = (nextState, prevState) => {
    stateListeners.forEach((fn) => {
      try {
        fn({ state: nextState, previousState: prevState, renderer: rendererMode });
      } catch {
        // Aislar errores de observadores externos
      }
    });
  };

  const resolveEffectiveState = () => {
    if (finaleLocked) return 'finale';
    if (songPlaying) return 'song';
    return narrativeBaseState;
  };

  const commitState = (nextState, { immediate = false } = {}) => {
    if (!VALID_STATES.includes(nextState)) return activeState;
    const prev = activeState;
    activeState = nextState;
    applyBodyStateAttribute(nextState);

    if (engine && typeof engine.setState === 'function') {
      engine.setState(nextState, { immediate });
    }

    if (prev !== nextState) {
      notifyListeners(nextState, prev);
    }
    return activeState;
  };

  const setState = (stateName, options = {}) => {
    if (!VALID_STATES.includes(stateName)) return false;

    if (stateName === 'welcome' || stateName === 'story') {
      narrativeBaseState = stateName;
      finaleLocked = false;
      // Si se solicita explícitamente un estado directo (ej. pruebas o navegación), respetarlo
      if (options.force || !songPlaying) {
        commitState(stateName, options);
      } else {
        commitState('song', options);
      }
      return true;
    }

    if (stateName === 'song') {
      finaleLocked = false;
      songPlaying = true;
      commitState('song', options);
      return true;
    }

    if (stateName === 'finale') {
      finaleLocked = true;
      commitState('finale', options);
      return true;
    }

    return false;
  };

  const setSongPlaying = (playing) => {
    songPlaying = Boolean(playing);
    if (songPlaying && finaleLocked && !document.body.classList.contains('is-finale-section-visible')) {
      finaleLocked = false;
    }
    commitState(resolveEffectiveState());
  };

  const setFinaleSectionVisible = (visible) => {
    const isVisible = Boolean(visible);
    if (document.body) {
      document.body.classList.toggle('is-finale-section-visible', isVisible);
    }
    if (isVisible) {
      finaleLocked = true;
      commitState('finale');
    } else if (finaleLocked) {
      // Mantener finale solo si el overlay de LyricsExperience sigue en modo 'finale'
      const lyricsFinaleActive = Boolean(
        window.LyricsExperience && window.LyricsExperience.getState().mode === 'finale'
      );
      if (!lyricsFinaleActive) {
        finaleLocked = false;
        commitState(resolveEffectiveState());
      }
    }
  };

  const releaseFinale = () => {
    finaleLocked = false;
    commitState(resolveEffectiveState());
  };

  const setFocusDim = (active) => {
    focusDimmed = Boolean(active);
    if (engine && typeof engine.setFocusDim === 'function') {
      engine.setFocusDim(focusDimmed);
    }
  };

  /**
   * Integración Fase 4 (MemoryGallery): al abrir una fotografía, calma el movimiento
   * del fondo espacial y genera una iluminación ambiental suave dando protagonismo a la foto.
   */
  const setMemoryFocus = (active) => {
    memoryFocused = Boolean(active);
    if (document.body) {
      document.body.classList.toggle('is-memory-viewer-open', memoryFocused);
    }
    if (engine && typeof engine.setMemoryFocus === 'function') {
      engine.setMemoryFocus(memoryFocused);
    } else if (rendererMode === 'initializing' && pendingEvents.length < 12) {
      pendingEvents.push({ method: 'setMemoryFocus', payload: memoryFocused });
    }
  };

  /**
   * Integración Fase 5 (LoveCounterExperience): al ingresar en Nuestro Reloj de Amor,
   * intensifica suavemente el brillo estelar y partículas sutiles manteniendo un fondo sereno.
   */
  const setCounterFocus = (active) => {
    counterFocused = Boolean(active);
    if (document.body) {
      document.body.classList.toggle('is-counter-focused', counterFocused);
    }
    if (engine && typeof engine.setCounterFocus === 'function') {
      engine.setCounterFocus(counterFocused);
    } else if (rendererMode === 'initializing' && pendingEvents.length < 12) {
      pendingEvents.push({ method: 'setCounterFocus', payload: counterFocused });
    }
  };

  const setLetterPhase = (phase = 'idle') => {
    const allowed = ['idle', 'opening', 'reading', 'completed'];
    const safePhase = allowed.includes(phase) ? phase : 'idle';
    letterPhase = safePhase;
    if (document.body) {
      if (safePhase === 'idle') {
        delete document.body.dataset.letterUniversePhase;
      } else {
        document.body.dataset.letterUniversePhase = safePhase;
      }
    }
    if (engine && typeof engine.setLetterPhase === 'function') {
      engine.setLetterPhase(safePhase);
    } else if (rendererMode === 'initializing' && pendingEvents.length < 12) {
      pendingEvents.push({ method: 'setLetterPhase', payload: safePhase });
    }
  };

  const dispatchOrQueue = (method, payload) => {
    if (engine && typeof engine[method] === 'function') {
      engine[method](payload);
    } else if (rendererMode === 'initializing' && pendingEvents.length < 12) {
      pendingEvents.push({ method, payload });
    }
  };

  const onLyricEvent = (detail = {}) => {
    dispatchOrQueue('onLyricEvent', detail);
  };

  const triggerWave = (options = {}) => {
    dispatchOrQueue('triggerWave', options);
  };

  const triggerShootingStar = () => {
    dispatchOrQueue('triggerShootingStar');
  };

  const triggerStarShower = (count = 4) => {
    dispatchOrQueue('triggerStarShower', count);
  };

  const attachEngine = (webglEngine) => {
    engine = webglEngine;
    rendererMode = webglEngine ? 'webgl' : 'fallback-2d';
    if (document.body) {
      document.body.classList.toggle('has-webgl-universe', Boolean(webglEngine));
      document.body.dataset.universeState = activeState;
    }

    if (engine) {
      engine.setState(activeState, { immediate: true });
      if (focusDimmed) engine.setFocusDim(true);
      if (memoryFocused && typeof engine.setMemoryFocus === 'function') {
        engine.setMemoryFocus(true);
      }
      if (counterFocused && typeof engine.setCounterFocus === 'function') {
        engine.setCounterFocus(true);
      }
      if (letterPhase !== 'idle' && typeof engine.setLetterPhase === 'function') {
        engine.setLetterPhase(letterPhase);
      }
      while (pendingEvents.length) {
        const evt = pendingEvents.shift();
        if (typeof engine[evt.method] === 'function') {
          engine[evt.method](evt.payload);
        }
      }
    }
    notifyListeners(activeState, activeState);
  };

  const markFallback = (reason = 'unavailable') => {
    engine = null;
    rendererMode = 'fallback-2d';
    pendingEvents.length = 0;
    if (document.body) {
      document.body.classList.remove('has-webgl-universe');
      document.body.dataset.universeFallbackReason = reason;
      document.body.dataset.universeState = activeState;
    }
  };

  const onStateChange = (listener) => {
    if (typeof listener !== 'function') return () => {};
    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
  };

  const getState = () => activeState;

  const isWebGLActive = () => rendererMode === 'webgl' && Boolean(engine);

  const getDiagnostics = () => {
    if (engine && typeof engine.getDiagnostics === 'function') {
      return {
        ...engine.getDiagnostics(),
        narrativeBaseState,
        songPlaying,
        finaleLocked,
        focusDimmed,
        memoryFocused,
        counterFocused,
        letterPhase,
      };
    }
    return {
      renderer: rendererMode,
      state: activeState,
      narrativeBaseState,
      songPlaying,
      finaleLocked,
      focusDimmed,
      memoryFocused,
      counterFocused,
      letterPhase,
      running: false,
    };
  };

  const destroy = () => {
    if (engine && typeof engine.destroy === 'function') {
      engine.destroy();
    }
    engine = null;
    stateListeners.clear();
  };

  const api = Object.freeze({
    STATES: Object.freeze({
      WELCOME: 'welcome',
      STORY: 'story',
      SONG: 'song',
      FINALE: 'finale',
    }),
    setState,
    setSongPlaying,
    setFinaleSectionVisible,
    releaseFinale,
    setFocusDim,
    setMemoryFocus,
    setCounterFocus,
    setLetterPhase,
    onLyricEvent,
    triggerWave,
    triggerShootingStar,
    triggerStarShower,
    onStateChange,
    getState,
    isWebGLActive,
    getDiagnostics,
    destroy,
    __attachEngine: attachEngine,
    __markFallback: markFallback,
  });

  window.UniverseController = api;
  window.NuestraHistoriaUniverse = api;

  if (document.readyState !== 'loading') {
    applyBodyStateAttribute(activeState);
  } else {
    document.addEventListener('DOMContentLoaded', () => applyBodyStateAttribute(activeState), { once: true });
  }
})();
