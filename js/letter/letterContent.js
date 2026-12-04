/**
 * letterContent.js
 * Componente `LetterContent`:
 * Gestiona el despliegue de la hoja de papel real, la coordinación con `TypingEffect`,
 * el brillo sutil de finalización y la revelación elegante de la fotografía personal final
 * respetando su proporción original (o mostrando un marco preparado si no se asignó imagen).
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const createLetterContent = (dom = {}) => {
    const typer = window.TypingEffect ? window.TypingEffect.create() : null;
    let completionTween = null;
    let photoTween = null;

    const killTweens = () => {
      if (completionTween && typeof completionTween.kill === 'function') completionTween.kill();
      if (photoTween && typeof photoTween.kill === 'function') photoTween.kill();
      completionTween = null;
      photoTween = null;
    };

    const buildBlocksFromConfig = (config) => {
      const blocks = [];
      if (config.salutation) {
        blocks.push({
          role: 'salutation',
          tag: 'p',
          className: 'paper-line--salutation',
          text: config.salutation,
        });
      }
      if (Array.isArray(config.paragraphs)) {
        config.paragraphs.forEach((text) => {
          blocks.push({
            role: 'paragraph',
            tag: 'p',
            className: 'paper-line--body',
            text,
          });
        });
      }
      if (config.closing) {
        blocks.push({
          role: 'closing',
          tag: 'p',
          className: 'paper-line--closing',
          text: config.closing,
        });
      }
      return blocks;
    };

    /**
     * Prepara el marco de fotografía personal con la imagen configurada en `loveLetterData.js`
     * conservando su proporción original o mostrando un espacio preparado si está vacía.
     */
    const configurePhotoFrame = (photoConfig = {}) => {
      const { photoWrap, photoImg, photoPlaceholder, photoCaption } = dom;
      if (!photoWrap) return;

      if (photoCaption) {
        photoCaption.textContent = photoConfig.caption || '';
      }

      const src = typeof photoConfig.src === 'string' ? photoConfig.src.trim() : '';

      if (!src) {
        if (photoImg) {
          photoImg.hidden = true;
          photoImg.removeAttribute('src');
        }
        if (photoPlaceholder) photoPlaceholder.hidden = false;
        return;
      }

      if (photoImg) {
        photoImg.hidden = false;
        photoImg.alt = photoConfig.alt || 'Recuerdo especial de nuestra historia';
        photoImg.onerror = () => {
          photoImg.hidden = true;
          if (photoPlaceholder) photoPlaceholder.hidden = false;
        };
        photoImg.onload = () => {
          photoImg.hidden = false;
          if (photoPlaceholder) photoPlaceholder.hidden = true;
        };
        if (photoImg.getAttribute('src') !== src) {
          photoImg.src = src;
        }
        if (photoImg.complete && photoImg.naturalWidth > 0 && photoPlaceholder) {
          photoPlaceholder.hidden = true;
        }
      }
    };

    const revealPhoto = ({ instant = false } = {}) => {
      const { photoWrap } = dom;
      if (!photoWrap) return;

      photoWrap.hidden = false;
      photoWrap.classList.add('is-revealed');

      if (instant || prefersReducedMotion() || typeof window.gsap === 'undefined') {
        photoWrap.style.opacity = '1';
        photoWrap.style.transform = 'none';
        return;
      }

      photoTween = window.gsap.fromTo(
        photoWrap,
        { opacity: 0, y: 26, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.92,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    };

    const hidePhoto = () => {
      const { photoWrap } = dom;
      if (!photoWrap) return;
      photoWrap.hidden = true;
      photoWrap.classList.remove('is-revealed');
      photoWrap.style.opacity = '';
      photoWrap.style.transform = '';
    };

    const triggerCompletionSheen = () => {
      const { paperEl } = dom;
      if (!paperEl) return;
      paperEl.classList.remove('is-completed');
      // Forzar reflow leve para permitir re-disparar el brillo al releer
      void paperEl.offsetWidth;
      paperEl.classList.add('is-completed');
    };

    /**
     * Muestra la hoja de papel real e inicia la escritura progresiva.
     */
    const openAndType = ({ config, onTypingComplete } = {}) => {
      killTweens();
      const { paperEl, bodyEl, dateEl, skipBtn, rereadBtn } = dom;
      if (!paperEl || !bodyEl || !config) return;

      if (dateEl && config.envelope && config.envelope.dateLabel) {
        dateEl.textContent = config.envelope.dateLabel;
      }

      configurePhotoFrame(config.photo);
      hidePhoto();
      paperEl.classList.remove('is-completed');
      paperEl.hidden = false;

      if (skipBtn) skipBtn.hidden = prefersReducedMotion();
      if (rereadBtn) rereadBtn.hidden = true;

      const handleFinish = ({ skipped } = {}) => {
        if (skipBtn) skipBtn.hidden = true;
        if (rereadBtn) rereadBtn.hidden = false;
        triggerCompletionSheen();
        revealPhoto({ instant: prefersReducedMotion() });
        if (typeof onTypingComplete === 'function') {
          onTypingComplete({ skipped: Boolean(skipped) });
        }
      };

      const startTypingFlow = () => {
        const blocks = buildBlocksFromConfig(config);
        if (typer) {
          typer.start({
            container: bodyEl,
            blocks,
            timing: config.typing,
            onComplete: handleFinish,
          });
        } else {
          bodyEl.innerHTML = '';
          blocks.forEach((b) => {
            const p = document.createElement('p');
            p.className = `paper-line ${b.className || ''} is-revealed`.trim();
            p.textContent = b.text;
            bodyEl.appendChild(p);
          });
          handleFinish({ skipped: true });
        }
      };

      if (prefersReducedMotion() || typeof window.gsap === 'undefined') {
        paperEl.style.opacity = '1';
        paperEl.style.transform = 'none';
        startTypingFlow();
        return;
      }

      completionTween = window.gsap.fromTo(
        paperEl,
        { opacity: 0, y: 38, scale: 0.94, rotateX: 6 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          rotateX: 0,
          duration: 0.82,
          ease: 'power3.out',
          clearProps: 'transform',
          onStart: startTypingFlow,
        }
      );
    };

    const skipTyping = () => {
      if (typer) {
        typer.completeImmediately();
      }
    };

    const replay = ({ config, onTypingComplete } = {}) => {
      killTweens();
      const { paperEl, bodyEl, skipBtn, rereadBtn } = dom;
      if (!paperEl || !bodyEl || !config) return;

      hidePhoto();
      paperEl.classList.remove('is-completed');
      if (skipBtn) skipBtn.hidden = prefersReducedMotion();
      if (rereadBtn) rereadBtn.hidden = true;

      const blocks = buildBlocksFromConfig(config);
      if (typer) {
        typer.start({
          container: bodyEl,
          blocks,
          timing: config.typing,
          onComplete: ({ skipped } = {}) => {
            if (skipBtn) skipBtn.hidden = true;
            if (rereadBtn) rereadBtn.hidden = false;
            triggerCompletionSheen();
            revealPhoto({ instant: prefersReducedMotion() });
            if (typeof onTypingComplete === 'function') {
              onTypingComplete({ skipped: Boolean(skipped) });
            }
          },
        });
      }
    };

    const close = ({ onClosed } = {}) => {
      killTweens();
      if (typer) typer.stop();
      const { paperEl, bodyEl, skipBtn, rereadBtn } = dom;
      if (!paperEl) {
        if (typeof onClosed === 'function') onClosed();
        return;
      }

      const finishClose = () => {
        paperEl.hidden = true;
        paperEl.classList.remove('is-completed');
        if (bodyEl) bodyEl.innerHTML = '';
        hidePhoto();
        if (skipBtn) skipBtn.hidden = true;
        if (rereadBtn) rereadBtn.hidden = true;
        if (typeof onClosed === 'function') onClosed();
      };

      if (prefersReducedMotion() || typeof window.gsap === 'undefined') {
        finishClose();
        return;
      }

      completionTween = window.gsap.to(paperEl, {
        opacity: 0,
        y: 22,
        scale: 0.96,
        duration: 0.36,
        ease: 'power2.in',
        onComplete: () => {
          paperEl.style.opacity = '';
          paperEl.style.transform = '';
          finishClose();
        },
      });
    };

    const getState = () => ({
      typing: typer ? typer.getStatus() : { isRunning: false, isCompleted: false },
      photoVisible: Boolean(dom.photoWrap && !dom.photoWrap.hidden),
    });

    const destroy = () => {
      killTweens();
      if (typer) typer.destroy();
    };

    return Object.freeze({
      openAndType,
      skipTyping,
      replay,
      close,
      getState,
      destroy,
    });
  };

  window.LetterContent = Object.freeze({
    create: createLetterContent,
  });
})();
