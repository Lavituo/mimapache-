/**
 * lyricsExperience.js
 * Componente visual `LyricsExperience`:
 * Presenta cada fragmento autorizado de la canción «Amor» como una escena
 * romántica cinematográfica con su dedicatoria independiente debajo,
 * además del cierre especial cuando la canción finaliza.
 */
(() => {
  'use strict';

  const state = {
    dom: null,
    activeMomentId: null,
    activeVariant: null,
    activeChoreography: null,
    activeCue: null,
    mode: 'idle', // 'idle' | 'lyric' | 'finale'
    isPaused: false,
    onReplayRequest: null,
    onCloseFinale: null,
  };

  const setBodyFocusFlag = (active) => {
    // En móviles no mutar clases de <body> durante el audio para evitar recálculo global de estilos
    if (window.innerWidth < 900 || document.body.classList.contains('is-mobile-compositor')) return;
    document.body.classList.toggle('is-lyrics-focus', Boolean(active));
  };

  const dismissCompetingIntro = () => {
    if (
      window.NuestraHistoriaAnimaciones &&
      typeof window.NuestraHistoriaAnimaciones.hideMusicalIntro === 'function'
    ) {
      window.NuestraHistoriaAnimaciones.hideMusicalIntro();
    }
  };

  const init = ({ onReplayRequest, onCloseFinale } = {}) => {
    const stageEl = document.getElementById('lyrics-experience');
    if (!stageEl) return false;

    state.onReplayRequest = typeof onReplayRequest === 'function' ? onReplayRequest : null;
    state.onCloseFinale = typeof onCloseFinale === 'function' ? onCloseFinale : null;

    state.dom = {
      stageEl,
      particleLayer: document.getElementById('lyrics-particles'),
      ornamentEl: document.getElementById('lyrics-reprise-ornament'),
      crestEl: document.getElementById('lyrics-finale-crest'),
      textEl: document.getElementById('lyrics-main-text'),
      ruleEl: document.getElementById('lyrics-divider'),
      dedicationEl: document.getElementById('lyrics-dedication-text'),
      actionsEl: document.getElementById('lyrics-finale-actions'),
      replayBtn: document.getElementById('btn-lyrics-replay'),
      dismissBtn: document.getElementById('btn-lyrics-dismiss'),
    };

    if (state.dom.replayBtn) {
      state.dom.replayBtn.addEventListener('click', () => {
        hide({ immediate: true });
        if (state.onReplayRequest) {
          state.onReplayRequest();
        }
      });
    }

    if (state.dom.dismissBtn) {
      state.dom.dismissBtn.addEventListener('click', () => {
        hide();
        if (state.onCloseFinale) {
          state.onCloseFinale();
        }
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.mode === 'finale') {
        hide();
        if (state.onCloseFinale) {
          state.onCloseFinale();
        }
      }
    });

    return true;
  };

  /**
   * Muestra un fragmento autorizado y su dedicatoria independiente.
   */
  const showMoment = (moment, { paused = false } = {}) => {
    if (!state.dom || !moment) return;

    // Evitar re-animación redundante si ya se muestra este mismo momento
    if (state.mode === 'lyric' && state.activeMomentId === moment.id) {
      if (paused && !state.isPaused) {
        pauseVisuals();
      } else if (!paused && state.isPaused) {
        resumeVisuals();
      }
      return;
    }

    dismissCompetingIntro();

    const { stageEl, ornamentEl, crestEl, textEl, ruleEl, dedicationEl, actionsEl, particleLayer } = state.dom;
    const variant = moment.variant || 'primary';
    const choreography = moment.choreography || 'warm-dawn';
    const cue = moment.universeCue || 'warm-stars';
    const isReprise = variant === 'reprise';
    const formattedText = `«${moment.text}»`;

    state.mode = 'lyric';
    state.activeMomentId = moment.id;
    state.activeVariant = variant;
    state.activeChoreography = choreography;
    state.activeCue = cue;
    state.isPaused = paused;

    stageEl.classList.remove('is-finale');
    stageEl.classList.toggle('is-reprise', isReprise);
    stageEl.classList.toggle('is-paused', paused);
    stageEl.dataset.choreography = choreography;
    stageEl.dataset.cue = cue;
    if (ornamentEl) ornamentEl.hidden = !isReprise;
    if (crestEl) crestEl.hidden = true;
    if (actionsEl) actionsEl.hidden = true;

    if (textEl) textEl.textContent = formattedText;
    if (dedicationEl) dedicationEl.textContent = moment.dedication || '';

    setBodyFocusFlag(true);

    // Sincronizar pulso visual del universo 3D mediante su API pública de controlador
    if (window.UniverseController) {
      window.UniverseController.setFocusDim(true);
      if (!paused) {
        window.UniverseController.onLyricEvent({
          id: moment.id,
          variant,
          cue,
          text: moment.text,
        });
      }
    }

    if (window.lyricsAnimations) {
      window.lyricsAnimations.animateMomentIn({
        stageEl,
        ornamentEl,
        textEl,
        ruleEl,
        dedicationEl,
        particleLayer,
        formattedText,
        variant,
        choreography,
      });
      if (paused) {
        window.lyricsAnimations.pauseEffects();
      }
    } else {
      stageEl.hidden = false;
      stageEl.classList.add('is-active');
    }
  };

  /**
   * Muestra la escena cinematográfica especial al finalizar completamente la canción.
   */
  const showFinale = (finaleData) => {
    if (!state.dom || !finaleData) return;
    dismissCompetingIntro();
    const { stageEl, ornamentEl, crestEl, textEl, ruleEl, dedicationEl, actionsEl, particleLayer } = state.dom;

    const formattedTitle = `«${finaleData.title}»`;

    state.mode = 'finale';
    state.activeMomentId = 'finale';
    state.activeVariant = 'finale';
    state.activeChoreography = 'finale';
    state.activeCue = 'finale';
    state.isPaused = false;

    stageEl.classList.remove('is-paused', 'is-reprise');
    stageEl.dataset.choreography = 'finale';
    stageEl.dataset.cue = 'finale';
    if (ornamentEl) ornamentEl.hidden = true;
    if (crestEl) crestEl.hidden = false;
    if (actionsEl) actionsEl.hidden = false;
    if (textEl) textEl.textContent = formattedTitle;
    if (dedicationEl) dedicationEl.textContent = finaleData.dedication;

    setBodyFocusFlag(true);

    // 1. Ocultar progresivamente el reproductor al finalizar realmente la canción
    if (window.NuestraHistoriaReproductor && typeof window.NuestraHistoriaReproductor.setFinaleHidden === 'function') {
      window.NuestraHistoriaReproductor.setFinaleHidden(true);
    }

    // 2. Intensificar suavemente la galaxia mediante el controlador de estados de Fase 1
    if (window.UniverseController) {
      window.UniverseController.setFocusDim(false);
      window.UniverseController.setState('finale');
    }

    // 3. Detener animaciones previas de frases y revelar el mensaje final
    if (window.lyricsAnimations) {
      window.lyricsAnimations.animateFinaleIn({
        stageEl,
        crestEl,
        textEl,
        ruleEl,
        dedicationEl,
        actionsEl,
        particleLayer,
        formattedText: formattedTitle,
      });
    } else {
      stageEl.hidden = false;
      stageEl.classList.add('is-active', 'is-finale');
    }
  };

  /**
   * Oculta progresivamente (o de inmediato) el componente visual.
   */
  const hide = ({ immediate = false } = {}) => {
    if (!state.dom) return;
    const { stageEl, textEl, dedicationEl } = state.dom;

    const wasFinale = state.mode === 'finale';
    state.mode = 'idle';
    state.activeMomentId = null;
    state.activeVariant = null;
    state.activeChoreography = null;
    state.activeCue = null;
    state.isPaused = false;
    stageEl.classList.remove('is-paused', 'is-reprise');
    delete stageEl.dataset.choreography;
    delete stageEl.dataset.cue;
    setBodyFocusFlag(false);

    if (wasFinale && window.NuestraHistoriaReproductor && typeof window.NuestraHistoriaReproductor.setFinaleHidden === 'function') {
      window.NuestraHistoriaReproductor.setFinaleHidden(false);
    }

    if (window.UniverseController) {
      window.UniverseController.setFocusDim(false);
      if (wasFinale) {
        window.UniverseController.releaseFinale();
      }
    }

    if (immediate || !window.lyricsAnimations) {
      if (window.lyricsAnimations) {
        window.lyricsAnimations.destroy();
      }
      stageEl.classList.remove('is-active', 'is-exiting', 'is-finale', 'is-reprise');
      stageEl.hidden = true;
      if (textEl) textEl.textContent = '';
      if (dedicationEl) dedicationEl.textContent = '';
      return;
    }

    window.lyricsAnimations.animateMomentOut({
      stageEl,
      textEl,
      dedicationEl,
      onComplete: () => {
        stageEl.classList.remove('is-finale', 'is-reprise');
        if (state.mode === 'idle') {
          if (textEl) textEl.textContent = '';
          if (dedicationEl) dedicationEl.textContent = '';
        }
      },
    });
  };

  const pauseVisuals = () => {
    if (!state.dom || state.mode !== 'lyric') return;
    state.isPaused = true;
    state.dom.stageEl.classList.add('is-paused');
    if (window.lyricsAnimations) {
      window.lyricsAnimations.pauseEffects();
    }
  };

  const resumeVisuals = () => {
    if (!state.dom || state.mode !== 'lyric') return;
    state.isPaused = false;
    state.dom.stageEl.classList.remove('is-paused');
    if (window.lyricsAnimations) {
      window.lyricsAnimations.resumeEffects(state.dom.particleLayer, false);
    }
  };

  const getState = () => ({
    mode: state.mode,
    activeMomentId: state.activeMomentId,
    activeVariant: state.activeVariant,
    activeChoreography: state.activeChoreography,
    activeCue: state.activeCue,
    isPaused: state.isPaused,
    isActive: state.mode !== 'idle',
    visibleText: state.dom && !state.dom.stageEl.hidden ? state.dom.textEl?.textContent || '' : '',
    visibleDedication: state.dom && !state.dom.stageEl.hidden ? state.dom.dedicationEl?.textContent || '' : '',
  });

  const destroy = () => {
    hide({ immediate: true });
  };

  window.LyricsExperience = Object.freeze({
    init,
    showMoment,
    showFinale,
    hide,
    pauseVisuals,
    resumeVisuals,
    getState,
    destroy,
  });

  window.NuestraHistoriaLyricsExperience = window.LyricsExperience;
})();
