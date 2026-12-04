/**
 * loveLetterExperience.js
 * Componente principal `LoveLetterExperience`:
 * Coordina la presentación del sobre romántico, la apertura 3D (`EnvelopeAnimation`),
 * la lectura progresiva en papel real (`LetterContent` + `TypingEffect`), la fotografía
 * final personal, las partículas sutiles de ambiente y la integración con el universo
 * visual de la Fase 1 a través de `window.UniverseController`.
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;
  const isCompactViewport = () => window.innerWidth < 768;

  const state = {
    initialized: false,
    phase: 'sealed', // 'sealed' | 'opening' | 'reading' | 'completed'
    dom: null,
    envelopeAnim: null,
    letterContent: null,
    ambientTimer: null,
  };

  const randomRange = (min, max) => min + Math.random() * (max - min);

  const setUniverseLetterPhase = (phase) => {
    if (window.UniverseController && typeof window.UniverseController.setLetterPhase === 'function') {
      window.UniverseController.setLetterPhase(phase);
    }
  };

  const stopAmbientParticles = () => {
    if (state.ambientTimer !== null) {
      window.clearInterval(state.ambientTimer);
      state.ambientTimer = null;
    }
  };

  const clearAmbientParticles = () => {
    stopAmbientParticles();
    if (state.dom && state.dom.ambientLayer) {
      state.dom.ambientLayer.innerHTML = '';
    }
  };

  /**
   * Emite corazones diminutos y motas cálidas únicamente en los bordes exteriores
   * para ambientar sin interferir jamás con la lectura de la carta.
   */
  const spawnLetterParticle = ({ roseBias = false } = {}) => {
    if (!state.dom || !state.dom.ambientLayer || prefersReducedMotion() || document.hidden) return;
    const layer = state.dom.ambientLayer;
    const cap = isCompactViewport() ? 5 : 10;
    if (layer.childElementCount >= cap) return;

    const node = document.createElement('span');
    const isHeart = Math.random() < (roseBias ? 0.52 : 0.34);
    node.className = `letter-ambient-particle ${isHeart ? 'letter-ambient-particle--heart' : 'letter-ambient-particle--mote'}`;

    // Distribuir en los márgenes laterales izquierdo/derecho para dejar libre el centro de lectura
    const onLeft = Math.random() < 0.5;
    const xPct = onLeft ? randomRange(3, 18) : randomRange(82, 97);
    const yPct = randomRange(18, 86);

    node.style.left = `${xPct.toFixed(1)}%`;
    node.style.top = `${yPct.toFixed(1)}%`;
    node.style.setProperty('--drift-x', `${randomRange(-14, 14).toFixed(1)}px`);
    node.style.setProperty('--drift-y', `${randomRange(-54, -24).toFixed(1)}px`);
    node.style.setProperty('--duration', `${randomRange(3.2, 5.2).toFixed(2)}s`);

    if (isHeart) {
      const size = randomRange(9, 13).toFixed(0);
      node.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    }

    layer.appendChild(node);
    node.addEventListener('animationend', () => node.remove(), { once: true });
  };

  const startAmbientParticles = ({ roseBias = false, intervalMs = 950 } = {}) => {
    stopAmbientParticles();
    if (prefersReducedMotion()) return;
    const burst = isCompactViewport() ? 2 : 4;
    for (let i = 0; i < burst; i += 1) {
      spawnLetterParticle({ roseBias });
    }
    state.ambientTimer = window.setInterval(() => {
      spawnLetterParticle({ roseBias });
    }, isCompactViewport() ? intervalMs + 350 : intervalMs);
  };

  const syncSectionDataset = (phase) => {
    state.phase = phase;
    if (state.dom && state.dom.sectionEl) {
      state.dom.sectionEl.dataset.letterPhase = phase;
    }
    const isOpen = phase === 'opening' || phase === 'reading' || phase === 'completed';
    document.body.classList.toggle('is-letter-reading', isOpen);
  };

  const openLetter = (event) => {
    if (!state.initialized || state.phase !== 'sealed') return;
    const config = window.loveLetterData ? window.loveLetterData.getConfig() : null;
    if (!config) return;

    syncSectionDataset('opening');

    // Evitar que una frase sincronizada tape la carta mientras se abre y se lee
    if (window.LyricsExperience && window.LyricsExperience.getState().mode === 'lyric') {
      window.LyricsExperience.hide({ immediate: true });
    }

    // Destellos de reacción al clic
    if (window.NuestraHistoriaAnimaciones && state.dom.openBtn) {
      const rect = state.dom.openBtn.getBoundingClientRect();
      const x = (event && event.clientX) || rect.left + rect.width / 2;
      const y = (event && event.clientY) || rect.top + rect.height / 2;
      window.NuestraHistoriaAnimaciones.burstSparklesAt(x, y, 22);
    }

    if (state.dom.openBtn) {
      state.dom.openBtn.setAttribute('aria-expanded', 'true');
      state.dom.openBtn.disabled = true;
    }
    if (state.dom.envelopeTrigger) {
      state.dom.envelopeTrigger.setAttribute('aria-expanded', 'true');
      state.dom.envelopeTrigger.disabled = true;
    }

    // Universo en fase de apertura: luminosidad cálida + partículas rosadas + onda suave
    setUniverseLetterPhase('opening');
    startAmbientParticles({ roseBias: true, intervalMs: 680 });

    state.envelopeAnim.playOpen({
      onPaperEmerge: () => {
        if (state.dom.hintEl) {
          state.dom.hintEl.textContent = 'Algunas palabras merecen ser escritas en una carta';
        }
      },
      onComplete: () => {
        syncSectionDataset('reading');
        // Universo en fase de lectura: fondo sereno, movimiento reducido y máxima legibilidad
        setUniverseLetterPhase('reading');
        startAmbientParticles({ roseBias: false, intervalMs: 1450 });

        state.letterContent.openAndType({
          config,
          onTypingComplete: () => {
            syncSectionDataset('completed');
            // Al terminar: estrellas fugaces en el universo + transición suave hacia la fotografía
            setUniverseLetterPhase('completed');
            startAmbientParticles({ roseBias: true, intervalMs: 920 });
          },
        });

        if (state.dom.paperEl) {
          state.dom.paperEl.focus({ preventScroll: true });
        }
      },
    });
  };

  const skipToFullLetter = () => {
    if (!state.initialized || state.phase !== 'reading') return;
    state.letterContent.skipTyping();
  };

  const rereadLetter = () => {
    if (!state.initialized || (state.phase !== 'completed' && state.phase !== 'reading')) return;
    const config = window.loveLetterData ? window.loveLetterData.getConfig() : null;
    if (!config) return;

    syncSectionDataset('reading');
    setUniverseLetterPhase('reading');
    startAmbientParticles({ roseBias: false, intervalMs: 1450 });

    state.letterContent.replay({
      config,
      onTypingComplete: () => {
        syncSectionDataset('completed');
        setUniverseLetterPhase('completed');
        startAmbientParticles({ roseBias: true, intervalMs: 920 });
      },
    });

    if (state.dom.paperEl) {
      state.dom.paperEl.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  };

  const closeLetter = () => {
    if (!state.initialized || state.phase === 'sealed') return;
    clearAmbientParticles();

    state.letterContent.close({
      onClosed: () => {
        state.envelopeAnim.reset();
        syncSectionDataset('sealed');
        setUniverseLetterPhase('idle');

        if (state.dom.openBtn) {
          state.dom.openBtn.disabled = false;
          state.dom.openBtn.setAttribute('aria-expanded', 'false');
        }
        if (state.dom.envelopeTrigger) {
          state.dom.envelopeTrigger.disabled = false;
          state.dom.envelopeTrigger.setAttribute('aria-expanded', 'false');
        }
        if (state.dom.hintEl) {
          state.dom.hintEl.textContent = 'Algunas palabras merecen ser escritas en una carta';
        }

        // Re-sincronizar LyricsExperience si la canción sigue reproduciéndose en segundo plano
        if (window.lyricsSync && window.NuestraHistoriaReproductor) {
          const diag = window.NuestraHistoriaReproductor.getPlaybackDiagnostics();
          if (diag.isPlaying) {
            window.lyricsSync.syncToTime(window.NuestraHistoriaReproductor.getCurrentTime(), { isPaused: false });
          }
        }

        if (state.dom.openBtn) {
          state.dom.openBtn.focus({ preventScroll: true });
        }
      },
    });
  };

  const init = () => {
    if (state.initialized) return true;
    const sectionEl = document.getElementById('carta');
    if (!sectionEl || !window.EnvelopeAnimation || !window.LetterContent || !window.loveLetterData) {
      return false;
    }

    const config = window.loveLetterData.getConfig();

    state.dom = {
      sectionEl,
      stageEl: document.getElementById('love-letter-stage'),
      ambientLayer: document.getElementById('letter-ambient-layer'),
      warmGlowEl: document.getElementById('letter-warm-glow'),
      hintEl: document.getElementById('letter-hint'),
      envelopeWrap: document.getElementById('love-envelope-wrap'),
      envelopeTrigger: document.getElementById('btn-envelope-card'),
      envelopeEl: document.getElementById('love-envelope'),
      flapEl: document.getElementById('love-envelope-flap'),
      sealEl: document.getElementById('love-envelope-seal'),
      peekPaperEl: document.getElementById('love-envelope-paper'),
      promptWrap: document.getElementById('love-envelope-prompt'),
      teaserEl: document.getElementById('love-envelope-teaser'),
      openBtn: document.getElementById('btn-abrir-sobre'),
      paperEl: document.getElementById('letter-sheet'),
      dateEl: document.getElementById('letter-paper-date'),
      bodyEl: document.getElementById('letter-body'),
      photoWrap: document.getElementById('letter-final-photo'),
      photoImg: document.getElementById('letter-photo-img'),
      photoPlaceholder: document.getElementById('letter-photo-placeholder'),
      photoCaption: document.getElementById('letter-photo-caption'),
      skipBtn: document.getElementById('btn-saltar-escritura'),
      rereadBtn: document.getElementById('btn-releer-carta'),
      closeBtn: document.getElementById('btn-cerrar-sobre'),
    };

    if (state.dom.teaserEl && config.envelope.teaser) {
      state.dom.teaserEl.textContent = config.envelope.teaser;
    }

    state.envelopeAnim = window.EnvelopeAnimation.create({
      stageEl: state.dom.stageEl,
      envelopeWrap: state.dom.envelopeWrap,
      envelopeEl: state.dom.envelopeEl,
      flapEl: state.dom.flapEl,
      sealEl: state.dom.sealEl,
      peekPaperEl: state.dom.peekPaperEl,
      promptWrap: state.dom.promptWrap,
      warmGlowEl: state.dom.warmGlowEl,
    });

    state.letterContent = window.LetterContent.create({
      paperEl: state.dom.paperEl,
      dateEl: state.dom.dateEl,
      bodyEl: state.dom.bodyEl,
      photoWrap: state.dom.photoWrap,
      photoImg: state.dom.photoImg,
      photoPlaceholder: state.dom.photoPlaceholder,
      photoCaption: state.dom.photoCaption,
      skipBtn: state.dom.skipBtn,
      rereadBtn: state.dom.rereadBtn,
    });

    if (state.dom.openBtn) {
      state.dom.openBtn.addEventListener('click', openLetter);
    }
    if (state.dom.envelopeTrigger) {
      state.dom.envelopeTrigger.addEventListener('click', openLetter);
    }
    if (state.dom.skipBtn) {
      state.dom.skipBtn.addEventListener('click', skipToFullLetter);
    }
    if (state.dom.rereadBtn) {
      state.dom.rereadBtn.addEventListener('click', rereadLetter);
    }
    if (state.dom.closeBtn) {
      state.dom.closeBtn.addEventListener('click', closeLetter);
    }

    // Accesibilidad por teclado: cerrar la carta abierta con Escape
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && (state.phase === 'reading' || state.phase === 'completed')) {
        if (!document.body.classList.contains('modal-open')) {
          event.preventDefault();
          closeLetter();
        }
      }
    });

    window.addEventListener('pagehide', destroy, { once: true });

    state.initialized = true;
    syncSectionDataset('sealed');
    return true;
  };

  const getState = () => ({
    initialized: state.initialized,
    phase: state.phase,
    content: state.letterContent ? state.letterContent.getState() : null,
  });

  const destroy = () => {
    clearAmbientParticles();
    if (state.envelopeAnim) state.envelopeAnim.destroy();
    if (state.letterContent) state.letterContent.destroy();
    document.body.classList.remove('is-letter-reading');
    state.initialized = false;
  };

  window.LoveLetterExperience = Object.freeze({
    init,
    open: openLetter,
    skip: skipToFullLetter,
    reread: rereadLetter,
    close: closeLetter,
    getState,
    destroy,
  });
})();
