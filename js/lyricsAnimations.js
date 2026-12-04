/**
 * lyricsAnimations.js
 * Coreografías cinematográficas diferenciadas para LyricsExperience:
 * - 6 presentaciones únicas (una por cada fragmento autorizado, sin repetir la misma)
 *   incluyendo escritura elegante palabra por palabra, desenfoque óptico, resplandor
 *   tipográfico, partículas rosadas/violetas, destellos alrededor y crescendo luminoso.
 * - Dedicatorias con animaciones sutilmente diferenciadas debajo de cada frase.
 * - Presentación especial para las repeticiones (`variant: 'reprise'`) y cierre final.
 * - Respeto estricto a `prefers-reduced-motion` y limpieza segura de tweens y timers.
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;
  const isCompactViewport = () => window.innerWidth < 768;

  const state = {
    particleTimer: null,
    activeTweens: [],
    particleLayer: null,
    activeChoreography: 'warm-dawn',
    activeIsFinale: false,
  };

  const randomRange = (min, max) => min + Math.random() * (max - min);

  const killActiveTweens = () => {
    state.activeTweens.forEach((tween) => {
      if (tween && typeof tween.kill === 'function') {
        tween.kill();
      }
    });
    state.activeTweens = [];
  };

  const stopParticleSpawner = () => {
    if (state.particleTimer !== null) {
      window.clearInterval(state.particleTimer);
      state.particleTimer = null;
    }
  };

  const clearParticles = () => {
    stopParticleSpawner();
    if (state.particleLayer) {
      state.particleLayer.innerHTML = '';
    }
  };

  /**
   * Divide una frase en spans por palabra para permitir escritura progresiva elegante
   * sin fragmentar la lectura para lectores de pantalla (`aria-label` conserva el texto íntegro).
   */
  const renderLyricWords = (textEl, formattedText, splitIntoWords) => {
    if (!textEl) return [];
    textEl.setAttribute('aria-label', formattedText);

    if (!splitIntoWords || prefersReducedMotion() || typeof window.gsap === 'undefined') {
      textEl.textContent = formattedText;
      return [];
    }

    const words = formattedText.split(/\s+/).filter(Boolean);
    textEl.innerHTML = '';
    const spans = [];

    words.forEach((word, index) => {
      const span = document.createElement('span');
      span.className = 'lyric-word';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = word;
      textEl.appendChild(span);
      spans.push(span);

      if (index < words.length - 1) {
        textEl.appendChild(document.createTextNode(' '));
      }
    });

    return spans;
  };

  const pickParticleKind = (choreography, isFinale) => {
    const roll = Math.random();
    if (isFinale) {
      return roll < 0.44 ? 'star' : roll < 0.78 ? 'mote' : 'heart';
    }
    switch (choreography) {
      case 'warm-dawn':
        return roll < 0.62 ? 'star' : 'mote';
      case 'soft-sparkles':
        return roll < 0.68 ? 'glint' : 'star';
      case 'rose-violet':
        return roll < 0.52 ? 'rose' : 'violet';
      case 'galaxy-radiance':
        return roll < 0.52 ? 'star' : roll < 0.85 ? 'mote' : 'glint';
      case 'intimate-hush':
        return roll < 0.56 ? 'heart' : 'rose';
      case 'luminous-crescendo':
        return roll < 0.5 ? 'star' : roll < 0.86 ? 'mote' : 'glint';
      default:
        return roll < 0.56 ? 'mote' : roll < 0.86 ? 'star' : 'heart';
    }
  };

  const spawnAmbientParticle = (layer, choreography = 'warm-dawn', isFinale = false) => {
    if (!layer || prefersReducedMotion() || document.hidden) return;
    const cap = isCompactViewport() ? (isFinale ? 5 : 3) : (isFinale ? 18 : 12);
    if (layer.childElementCount >= cap) return;

    const kind = pickParticleKind(choreography, isFinale);
    const node = document.createElement('span');
    node.className = `lyrics-particle lyrics-particle--${kind}`;

    // Distribuir en un halo elíptico alrededor del texto sin invadir su legibilidad
    const tightRing = choreography === 'soft-sparkles' || choreography === 'intimate-hush';
    const angle = randomRange(0, Math.PI * 2);
    const radiusX = tightRing ? randomRange(22, 42) : randomRange(26, 47);
    const radiusY = tightRing ? randomRange(19, 39) : randomRange(22, 45);
    const xPct = Math.max(8, Math.min(92, 50 + Math.cos(angle) * radiusX));
    const yPct = Math.max(12, Math.min(84, 50 + Math.sin(angle) * radiusY));

    const riseY = choreography === 'luminous-crescendo' ? randomRange(-52, -26) : randomRange(-34, -12);
    node.style.left = `${xPct.toFixed(1)}%`;
    node.style.top = `${yPct.toFixed(1)}%`;
    node.style.setProperty('--drift-x', `${randomRange(-20, 20).toFixed(1)}px`);
    node.style.setProperty('--drift-y', `${riseY.toFixed(1)}px`);
    node.style.setProperty('--duration', `${randomRange(2.3, 3.8).toFixed(2)}s`);

    if (kind === 'star' || kind === 'glint') {
      const size = kind === 'glint' ? randomRange(10, 15).toFixed(0) : randomRange(8, 13).toFixed(0);
      node.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"/></svg>`;
    } else if (kind === 'heart') {
      const size = randomRange(9, 13).toFixed(0);
      node.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    }

    layer.appendChild(node);
    node.addEventListener('animationend', () => node.remove(), { once: true });
  };

  const startParticles = (layer, { choreography = 'warm-dawn', isFinale = false } = {}) => {
    state.particleLayer = layer;
    state.activeChoreography = choreography;
    state.activeIsFinale = isFinale;
    stopParticleSpawner();
    if (!layer || prefersReducedMotion()) return;

    const burst = isCompactViewport() ? (isFinale ? 5 : 3) : (isFinale ? 9 : 6);
    for (let i = 0; i < burst; i += 1) {
      spawnAmbientParticle(layer, choreography, isFinale);
    }

    const intervalMs = isCompactViewport() ? (isFinale ? 620 : 840) : (isFinale ? 380 : 480);
    state.particleTimer = window.setInterval(() => {
      spawnAmbientParticle(layer, choreography, isFinale);
    }, intervalMs);
  };

  /**
   * Coreografía diferenciada para cada uno de los 6 fragmentos autorizados + variante reprise.
   */
  const animateMomentIn = ({
    stageEl,
    ornamentEl,
    textEl,
    ruleEl,
    dedicationEl,
    particleLayer,
    formattedText = '',
    variant = 'primary',
    choreography = 'warm-dawn',
  }) => {
    killActiveTweens();
    if (!stageEl) return;

    const isReprise = variant === 'reprise';
    const compact = isCompactViewport();
    // En móviles usar entrada liviana solo con opacity/transform (sin blur ni spans por palabra) para que el audio no se trabe
    const usesWordReveal = !compact && (choreography === 'warm-dawn' || choreography === 'intimate-hush');
    const wordSpans = renderLyricWords(textEl, formattedText, usesWordReveal);

    stageEl.hidden = false;
    stageEl.classList.remove('is-exiting');
    stageEl.classList.add('is-active');
    stageEl.classList.toggle('is-reprise', isReprise);

    if (prefersReducedMotion() || typeof window.gsap === 'undefined') {
      [stageEl, ornamentEl, textEl, ruleEl, dedicationEl].filter(Boolean).forEach((el) => {
        el.style.opacity = '1';
        el.style.transform = 'none';
        el.style.filter = 'none';
      });
      return;
    }

    if (compact) {
      window.gsap.set([ornamentEl, textEl, ruleEl, dedicationEl].filter(Boolean), {
        clearProps: 'filter,clipPath,letterSpacing,transform,opacity',
      });
      const tlMobile = window.gsap.timeline({ defaults: { ease: 'power2.out' } });
      tlMobile.fromTo(stageEl, { opacity: 0 }, { opacity: 1, duration: 0.34 });
      if (textEl) {
        tlMobile.fromTo(textEl, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.38 }, '-=0.2');
      }
      if (ruleEl) {
        tlMobile.fromTo(ruleEl, { opacity: 0, scaleX: 0.25 }, { opacity: 1, scaleX: 1, duration: 0.32 }, '-=0.22');
      }
      if (dedicationEl) {
        tlMobile.fromTo(dedicationEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.36 }, '-=0.22');
      }
      state.activeTweens.push(tlMobile);
      startParticles(particleLayer, { choreography, isFinale: false });
      return;
    }

    // Restablecer propiedades previas para transiciones limpias entre fragmentos consecutivos
    window.gsap.set([textEl, ruleEl, dedicationEl].filter(Boolean), {
      clearProps: 'filter,clipPath,letterSpacing,transform,opacity',
    });

    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(stageEl, { opacity: 0 }, { opacity: 1, duration: isReprise ? 0.58 : 0.48 });

    if (isReprise && ornamentEl) {
      tl.fromTo(
        ornamentEl,
        { opacity: 0, scale: 0.45, rotate: -22 },
        { opacity: 1, scale: 1, rotate: 0, duration: 0.72 },
        '-=0.38'
      );
    }

    switch (choreography) {
      // 1. «Mami, eres lo que quiero» — Escritura cálida palabra por palabra + tracking dorado en dedicatoria
      case 'warm-dawn': {
        if (wordSpans.length) {
          tl.fromTo(
            wordSpans,
            { opacity: 0, y: 12, filter: 'blur(4px)' },
            { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.56, stagger: 0.11, ease: 'power2.out' },
            '-=0.3'
          );
        } else if (textEl) {
          tl.fromTo(textEl, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.72 }, '-=0.3');
        }
        if (ruleEl) {
          tl.fromTo(ruleEl, { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, duration: 0.55 }, '-=0.32');
        }
        if (dedicationEl) {
          tl.fromTo(
            dedicationEl,
            { opacity: 0, y: 10, letterSpacing: '0.06em' },
            { opacity: 1, y: 0, letterSpacing: '0.015em', duration: 0.72 },
            '-=0.34'
          );
        }
        break;
      }

      // 2. «Cuando veo tu sonrisa» — Revelado óptico suave desde desenfoque + clip horizontal en dedicatoria
      case 'soft-sparkles': {
        if (textEl) {
          tl.fromTo(
            textEl,
            { opacity: 0, scale: 0.96, filter: 'blur(8px)' },
            { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.84, ease: 'power2.out' },
            '-=0.32'
          );
        }
        if (ruleEl) {
          tl.fromTo(ruleEl, { opacity: 0, scaleX: 0.1 }, { opacity: 1, scaleX: 1, duration: 0.58 }, '-=0.45');
        }
        if (dedicationEl) {
          tl.fromTo(
            dedicationEl,
            { opacity: 0, clipPath: 'inset(0 18% 0 18%)', y: 6 },
            { opacity: 1, clipPath: 'inset(0 0% 0 0%)', y: 0, duration: 0.76, ease: 'power2.out' },
            '-=0.42'
          );
        }
        break;
      }

      // 3. «Tan sencilla que tú eres» — Flotación sedosa vertical + dedicatoria deslizándose con suavidad
      case 'rose-violet': {
        if (textEl) {
          tl.fromTo(
            textEl,
            { opacity: 0, y: 24, scale: 0.985 },
            { opacity: 1, y: 0, scale: 1, duration: 0.82, ease: 'power3.out' },
            '-=0.34'
          );
        }
        if (ruleEl) {
          tl.fromTo(ruleEl, { opacity: 0, scaleX: 0.2 }, { opacity: 1, scaleX: 1, duration: 0.56 }, '-=0.46');
        }
        if (dedicationEl) {
          tl.fromTo(
            dedicationEl,
            { opacity: 0, x: -12, y: 6 },
            { opacity: 1, x: 0, y: 0, duration: 0.72, ease: 'power2.out' },
            '-=0.38'
          );
        }
        break;
      }

      // 4. «Para mí tú eres perfecta» — Expansión galáctica con tracking luminoso + elevación dorada
      case 'galaxy-radiance': {
        if (textEl) {
          tl.fromTo(
            textEl,
            { opacity: 0, scale: 0.93, letterSpacing: '0.04em' },
            { opacity: 1, scale: 1, letterSpacing: isReprise ? '0.005em' : '-0.01em', duration: 0.92, ease: 'power3.out' },
            '-=0.36'
          );
        }
        if (ruleEl) {
          tl.fromTo(ruleEl, { opacity: 0, scaleX: 0.08 }, { opacity: 1, scaleX: 1, duration: 0.66 }, '-=0.5');
        }
        if (dedicationEl) {
          tl.fromTo(
            dedicationEl,
            { opacity: 0, y: 16, scale: 0.98 },
            { opacity: 1, y: 0, scale: 1, duration: 0.74 },
            '-=0.42'
          );
        }
        break;
      }

      // 5. «No quiero perder tus besos» — Escritura íntima pausada + dedicatoria en susurro casi estático
      case 'intimate-hush': {
        if (wordSpans.length) {
          tl.fromTo(
            wordSpans,
            { opacity: 0, y: 6, filter: 'blur(5px)' },
            { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.62, stagger: 0.12, ease: 'sine.out' },
            '-=0.28'
          );
        } else if (textEl) {
          tl.fromTo(textEl, { opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.85 }, '-=0.28');
        }
        if (ruleEl) {
          tl.fromTo(ruleEl, { opacity: 0, scaleX: 0.35 }, { opacity: 1, scaleX: 1, duration: 0.62 }, '-=0.35');
        }
        if (dedicationEl) {
          tl.fromTo(
            dedicationEl,
            { opacity: 0, filter: 'blur(3px)' },
            { opacity: 1, filter: 'blur(0px)', duration: 0.82, ease: 'sine.out' },
            '-=0.36'
          );
        }
        break;
      }

      // 6. «Nuestra historia es un cuento» — Crescendo luminoso ascendente + dedicatoria elevándose en luz
      case 'luminous-crescendo':
      default: {
        if (textEl) {
          tl.fromTo(
            textEl,
            { opacity: 0, y: 26, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, duration: 0.88, ease: 'power3.out' },
            '-=0.34'
          );
        }
        if (ruleEl) {
          tl.fromTo(ruleEl, { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, duration: 0.65 }, '-=0.48');
        }
        if (dedicationEl) {
          tl.fromTo(
            dedicationEl,
            { opacity: 0, y: 18, letterSpacing: '0.03em' },
            { opacity: 1, y: 0, letterSpacing: '0.01em', duration: 0.78 },
            '-=0.4'
          );
        }
        break;
      }
    }

    state.activeTweens.push(tl);
    startParticles(particleLayer, { choreography, isFinale: isReprise });
  };

  /**
   * Animación de desvanecimiento progresivo (fade-out) al terminar el intervalo.
   */
  const animateMomentOut = ({ stageEl, textEl, dedicationEl, onComplete }) => {
    killActiveTweens();
    stopParticleSpawner();
    if (!stageEl || stageEl.hidden) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    stageEl.classList.add('is-exiting');

    if (prefersReducedMotion() || typeof window.gsap === 'undefined') {
      stageEl.classList.remove('is-active', 'is-exiting');
      stageEl.hidden = true;
      clearParticles();
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const tl = window.gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onComplete: () => {
        stageEl.classList.remove('is-active', 'is-exiting');
        stageEl.hidden = true;
        clearParticles();
        if (typeof onComplete === 'function') onComplete();
      },
    });

    const targets = [textEl, dedicationEl].filter(Boolean);
    if (targets.length) {
      tl.to(targets, { opacity: 0, y: -12, duration: 0.44, stagger: 0.05 });
    }
    tl.to(stageEl, { opacity: 0, duration: 0.4 }, '-=0.26');
    state.activeTweens.push(tl);
  };

  /**
   * Animación cinematográfica especial cuando finaliza completamente la canción.
   * Detiene limpiamente cualquier animación previa de frases antes de iniciar el cierre.
   */
  const animateFinaleIn = ({ stageEl, crestEl, textEl, ruleEl, dedicationEl, actionsEl, particleLayer, formattedText = '' }) => {
    destroy();
    if (!stageEl) return;

    if (textEl && formattedText) {
      textEl.textContent = formattedText;
      textEl.setAttribute('aria-label', formattedText);
    }

    stageEl.hidden = false;
    stageEl.classList.remove('is-exiting');
    stageEl.classList.add('is-active', 'is-finale');

    if (window.NuestraHistoriaAnimaciones && typeof window.NuestraHistoriaAnimaciones.triggerStarShower === 'function') {
      window.NuestraHistoriaAnimaciones.triggerStarShower();
    }

    if (prefersReducedMotion() || typeof window.gsap === 'undefined') {
      [stageEl, crestEl, textEl, ruleEl, dedicationEl, actionsEl].filter(Boolean).forEach((el) => {
        el.style.opacity = '1';
        el.style.transform = 'none';
        el.style.filter = 'none';
      });
      return;
    }

    window.gsap.set([textEl, ruleEl, dedicationEl].filter(Boolean), {
      clearProps: 'filter,clipPath,letterSpacing,transform,opacity',
    });

    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(stageEl, { opacity: 0 }, { opacity: 1, duration: 0.85 });

    if (crestEl) {
      tl.fromTo(crestEl, { opacity: 0, scale: 0.82 }, { opacity: 1, scale: 1, duration: 0.82 }, '-=0.5');
    }
    if (textEl) {
      tl.fromTo(textEl, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.96 }, '-=0.52');
    }
    if (ruleEl) {
      tl.fromTo(ruleEl, { opacity: 0, scaleX: 0.2 }, { opacity: 1, scaleX: 1, duration: 0.68 }, '-=0.48');
    }
    if (dedicationEl) {
      tl.fromTo(dedicationEl, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.84 }, '-=0.42');
    }
    if (actionsEl) {
      tl.fromTo(actionsEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.68 }, '-=0.35');
    }

    state.activeTweens.push(tl);
    startParticles(particleLayer, { choreography: 'luminous-crescendo', isFinale: true });
  };

  /**
   * Pausa partículas completando la entrada visual para evitar texto o palabras a medio aparecer.
   */
  const pauseEffects = () => {
    stopParticleSpawner();
    state.activeTweens.forEach((tween) => {
      if (tween && typeof tween.progress === 'function') {
        tween.progress(1).pause();
      }
    });
  };

  const resumeEffects = (particleLayer, isFinale = false) => {
    state.activeTweens.forEach((tween) => {
      if (tween && typeof tween.resume === 'function') {
        tween.resume();
      }
    });
    if (particleLayer) {
      startParticles(particleLayer, {
        choreography: state.activeChoreography,
        isFinale: isFinale || state.activeIsFinale,
      });
    }
  };

  const destroy = () => {
    killActiveTweens();
    clearParticles();
  };

  window.lyricsAnimations = Object.freeze({
    animateMomentIn,
    animateMomentOut,
    animateFinaleIn,
    pauseEffects,
    resumeEffects,
    clearParticles,
    destroy,
  });

  window.NuestraHistoriaLyricsAnimations = window.lyricsAnimations;
})();
