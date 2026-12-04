/**
 * envelopeAnimation.js
 * Componente `EnvelopeAnimation`:
 * Orquesta la apertura cinematográfica 3D del sobre romántico:
 * 1. Reacción táctil al clic + destellos cálidos
 * 2. Desvanecimiento suave del sello de corazón
 * 3. Apertura 3D real de la solapa superior (`rotateX(-178deg)`) revelando el forro rosado
 * 4. Deslizamiento lento de la hoja de papel crema saliendo del sobre
 * 5. Acercamiento sutil de cámara visual e iluminación cálida alrededor
 * 6. Transición limpia hacia la carta desplegada (y reinicio limpio al cerrar)
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const createEnvelopeAnimation = (dom = {}) => {
    let activeTimeline = null;
    let fallbackTimers = [];
    let isAnimating = false;

    const clearTimers = () => {
      fallbackTimers.forEach((id) => window.clearTimeout(id));
      fallbackTimers = [];
    };

    const killActive = () => {
      clearTimers();
      if (activeTimeline && typeof activeTimeline.kill === 'function') {
        activeTimeline.kill();
      }
      activeTimeline = null;
      isAnimating = false;
    };

    const resetEnvelopeVisuals = () => {
      killActive();
      const { envelopeWrap, envelopeEl, flapEl, sealEl, peekPaperEl, promptWrap, warmGlowEl } = dom;

      if (envelopeWrap) {
        envelopeWrap.hidden = false;
        envelopeWrap.classList.remove('is-opening', 'is-opened');
        envelopeWrap.style.opacity = '';
        envelopeWrap.style.transform = '';
      }
      if (envelopeEl) {
        envelopeEl.classList.remove('is-opening', 'is-pressed');
        envelopeEl.style.transform = '';
        envelopeEl.style.opacity = '';
      }
      if (flapEl) {
        flapEl.style.transform = '';
        flapEl.style.zIndex = '';
      }
      if (sealEl) {
        sealEl.style.opacity = '';
        sealEl.style.transform = '';
      }
      if (peekPaperEl) {
        peekPaperEl.style.transform = '';
        peekPaperEl.style.opacity = '';
      }
      if (promptWrap) {
        promptWrap.style.opacity = '';
        promptWrap.style.transform = '';
      }
      if (warmGlowEl) {
        warmGlowEl.classList.remove('is-warm-open');
        warmGlowEl.style.opacity = '';
        warmGlowEl.style.transform = '';
      }
    };

    /**
     * Ejecuta la secuencia 3D completa de apertura del sobre.
     */
    const playOpen = ({ onPaperEmerge, onComplete } = {}) => {
      if (isAnimating) return;
      killActive();

      const { stageEl, envelopeWrap, envelopeEl, flapEl, sealEl, peekPaperEl, promptWrap, warmGlowEl } = dom;
      if (!envelopeEl || !envelopeWrap) {
        if (typeof onComplete === 'function') onComplete();
        return;
      }

      isAnimating = true;
      envelopeWrap.classList.add('is-opening');
      envelopeEl.classList.add('is-opening');

      // Respeto estricto a prefers-reduced-motion o ausencia de GSAP
      if (prefersReducedMotion() || typeof window.gsap === 'undefined') {
        if (warmGlowEl) warmGlowEl.classList.add('is-warm-open');
        envelopeWrap.hidden = true;
        isAnimating = false;
        if (typeof onPaperEmerge === 'function') onPaperEmerge();
        if (typeof onComplete === 'function') onComplete();
        return;
      }

      const tl = window.gsap.timeline({
        onComplete: () => {
          envelopeWrap.hidden = true;
          envelopeWrap.classList.add('is-opened');
          isAnimating = false;
          if (stageEl) {
            window.gsap.set(stageEl, { clearProps: 'transform' });
          }
          if (typeof onComplete === 'function') onComplete();
        },
      });

      // 1. Reacción táctil inmediata al clic + ocultar texto/botón inferior suavemente
      tl.to(envelopeEl, {
        scale: 0.96,
        y: 4,
        duration: 0.14,
        ease: 'power2.out',
      }).to(envelopeEl, {
        scale: 1.02,
        y: -4,
        duration: 0.28,
        ease: 'back.out(1.7)',
      });

      if (promptWrap) {
        tl.to(promptWrap, { opacity: 0, y: 10, duration: 0.36, ease: 'power2.in' }, 0.08);
      }

      // 2. Iluminación cálida ambiental alrededor del sobre + sello de corazón se disuelve
      if (warmGlowEl) {
        warmGlowEl.classList.add('is-warm-open');
        tl.fromTo(
          warmGlowEl,
          { opacity: 0.5, scale: 0.9 },
          { opacity: 1, scale: 1.18, duration: 0.95, ease: 'power2.out' },
          0.1
        );
      }

      if (sealEl) {
        tl.to(
          sealEl,
          {
            scale: 1.28,
            opacity: 0,
            duration: 0.42,
            ease: 'power2.out',
          },
          0.16
        );
      }

      // 3. Apertura 3D real de la solapa superior (con profundidad y perspectiva)
      if (flapEl) {
        tl.to(
          flapEl,
          {
            rotateX: -176,
            duration: 0.78,
            ease: 'power3.inOut',
            onUpdate: function () {
              // Al superar los 90° la solapa pasa detrás de la hoja emergente para realismo físico
              if (this.progress() > 0.48) {
                flapEl.style.zIndex = '1';
              }
            },
          },
          0.34
        );
      }

      // 4. La carta de papel real empieza a salir lentamente del bolsillo del sobre
      if (peekPaperEl) {
        tl.to(
          peekPaperEl,
          {
            y: -92,
            scale: 1.03,
            duration: 0.82,
            ease: 'power3.out',
            onStart: () => {
              if (typeof onPaperEmerge === 'function') onPaperEmerge();
            },
          },
          0.74
        );
      } else if (typeof onPaperEmerge === 'function') {
        tl.call(onPaperEmerge, null, 0.74);
      }

      // 5. Acercamiento sutil de cámara visual mientras el sobre desciende cediendo el protagonismo
      if (stageEl) {
        tl.to(
          stageEl,
          {
            scale: 1.035,
            duration: 0.7,
            ease: 'power2.out',
          },
          0.8
        );
      }

      tl.to(
        envelopeWrap,
        {
          opacity: 0,
          y: 26,
          scale: 0.96,
          duration: 0.48,
          ease: 'power2.inOut',
        },
        1.32
      );

      activeTimeline = tl;
    };

    const getState = () => ({ isAnimating });

    const destroy = () => {
      killActive();
    };

    return Object.freeze({
      playOpen,
      reset: resetEnvelopeVisuals,
      getState,
      destroy,
    });
  };

  window.EnvelopeAnimation = Object.freeze({
    create: createEnvelopeAnimation,
  });
})();
