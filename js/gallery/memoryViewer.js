/**
 * memoryViewer.js
 * Visor fotográfico cinematográfico accesible (Lightbox de `MemoryGallery`):
 * - Amplía cada fotografía conservando estrictamente su proporción original
 * - Muestra título, fecha (solo si existe), dedicatoria y descripción opcional
 * - Navegación anterior/siguiente, teclado (ArrowLeft, ArrowRight, Escape, Tab trap)
 * - Navegación táctil por deslizamiento (swipe) en dispositivos móviles
 * - Integración limpia con el universo 3D de Fase 1 (calma el fondo y resalta la foto)
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const createMemoryViewer = (dom = {}) => {
    let memories = [];
    let activeIndex = 0;
    let isOpen = false;
    let lastFocusedEl = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let swipeTracked = false;
    let transitionTimer = null;

    const setUniverseMemoryFocus = (active) => {
      if (window.UniverseController) {
        if (typeof window.UniverseController.setMemoryFocus === 'function') {
          window.UniverseController.setMemoryFocus(active);
        } else if (typeof window.UniverseController.setFocusDim === 'function') {
          window.UniverseController.setFocusDim(active);
        }
      }
    };

    const setMemories = (list = []) => {
      memories = Array.isArray(list) ? list : [];
      if (isOpen && memories.length) {
        renderPhoto(Math.min(activeIndex, memories.length - 1), { animate: false });
      }
    };

    const applyPhotoContent = (item, index) => {
      const {
        imgEl,
        missingEl,
        titleEl,
        dateEl,
        captionEl,
        descriptionEl,
        counterEl,
      } = dom;

      if (titleEl) titleEl.textContent = item.title;

      if (dateEl) {
        if (item.date) {
          dateEl.textContent = item.date;
          dateEl.hidden = false;
        } else {
          dateEl.textContent = '';
          dateEl.hidden = true;
        }
      }

      if (captionEl) captionEl.textContent = item.dedication;

      if (descriptionEl) {
        if (item.description) {
          descriptionEl.textContent = item.description;
          descriptionEl.hidden = false;
        } else {
          descriptionEl.textContent = '';
          descriptionEl.hidden = true;
        }
      }

      if (counterEl) {
        const num = String(index + 1).padStart(2, '0');
        const total = String(memories.length).padStart(2, '0');
        counterEl.textContent = `${num} / ${total}`;
      }

      if (imgEl) {
        if (!item.image) {
          imgEl.hidden = true;
          imgEl.removeAttribute('src');
          if (missingEl) missingEl.hidden = false;
          return;
        }

        imgEl.hidden = false;
        if (missingEl) missingEl.hidden = true;
        imgEl.alt = `${item.title} — ${item.dedication}`;
        imgEl.onerror = () => {
          imgEl.hidden = true;
          if (missingEl) missingEl.hidden = false;
        };
        imgEl.onload = () => {
          imgEl.hidden = false;
          if (missingEl) missingEl.hidden = true;
        };
        imgEl.src = item.image;
      }
    };

    const renderPhoto = (nextIndex, { animate = true, direction = 1 } = {}) => {
      if (!memories.length) return;
      activeIndex = (nextIndex + memories.length) % memories.length;
      const item = memories[activeIndex];
      const { figureEl } = dom;

      window.clearTimeout(transitionTimer);

      if (!animate || !figureEl || prefersReducedMotion()) {
        applyPhotoContent(item, activeIndex);
        return;
      }

      figureEl.classList.remove('is-turning-next', 'is-turning-prev');
      figureEl.classList.add(direction >= 0 ? 'is-turning-next' : 'is-turning-prev');

      transitionTimer = window.setTimeout(() => {
        applyPhotoContent(item, activeIndex);
        figureEl.classList.remove('is-turning-next', 'is-turning-prev');
      }, 150);
    };

    const open = (index = 0, triggeringEl = null) => {
      const { modalEl, closeBtn } = dom;
      if (!modalEl || !memories.length) return;

      lastFocusedEl = triggeringEl || document.activeElement;
      isOpen = true;
      renderPhoto(index, { animate: false });

      modalEl.hidden = false;
      document.body.classList.add('modal-open');
      setUniverseMemoryFocus(true);

      // Evitar que una frase sincronizada cubra el visor fotográfico mientras se contempla el recuerdo
      if (window.LyricsExperience && window.LyricsExperience.getState().mode === 'lyric') {
        window.LyricsExperience.hide({ immediate: true });
      }

      if (closeBtn) {
        window.requestAnimationFrame(() => closeBtn.focus());
      }
    };

    const close = () => {
      const { modalEl } = dom;
      if (!modalEl || !isOpen) return;

      window.clearTimeout(transitionTimer);
      isOpen = false;
      modalEl.hidden = true;
      document.body.classList.remove('modal-open');
      setUniverseMemoryFocus(false);

      // Re-sincronizar LyricsExperience si la canción sigue reproduciéndose
      if (window.lyricsSync && window.NuestraHistoriaReproductor) {
        const diag = window.NuestraHistoriaReproductor.getPlaybackDiagnostics();
        if (diag.isPlaying) {
          window.lyricsSync.syncToTime(window.NuestraHistoriaReproductor.getCurrentTime(), { isPaused: false });
        }
      }

      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
    };

    const next = () => renderPhoto(activeIndex + 1, { animate: true, direction: 1 });
    const prev = () => renderPhoto(activeIndex - 1, { animate: true, direction: -1 });

    // Manejadores de eventos con limpieza explícita en destroy()
    const handleBackdropClick = (event) => {
      if (event.target && event.target.dataset && event.target.dataset.closeModal === 'true') {
        close();
      }
    };

    const handleKeyDown = (event) => {
      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        next();
      } else if (event.key === 'Tab') {
        const focusables = [dom.closeBtn, dom.prevBtn, dom.nextBtn].filter(Boolean);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const handleTouchStart = (event) => {
      if (!isOpen || !event.touches || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      swipeTracked = true;
    };

    const handleTouchEnd = (event) => {
      if (!isOpen || !swipeTracked || !event.changedTouches || !event.changedTouches.length) return;
      swipeTracked = false;
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx < 0) next();
        else prev();
      }
    };

    const bind = () => {
      if (dom.closeBtn) dom.closeBtn.addEventListener('click', close);
      if (dom.prevBtn) dom.prevBtn.addEventListener('click', prev);
      if (dom.nextBtn) dom.nextBtn.addEventListener('click', next);
      if (dom.modalEl) {
        dom.modalEl.addEventListener('click', handleBackdropClick);
        dom.modalEl.addEventListener('touchstart', handleTouchStart, { passive: true });
        dom.modalEl.addEventListener('touchend', handleTouchEnd, { passive: true });
      }
      document.addEventListener('keydown', handleKeyDown);
    };

    const destroy = () => {
      window.clearTimeout(transitionTimer);
      if (dom.closeBtn) dom.closeBtn.removeEventListener('click', close);
      if (dom.prevBtn) dom.prevBtn.removeEventListener('click', prev);
      if (dom.nextBtn) dom.nextBtn.removeEventListener('click', next);
      if (dom.modalEl) {
        dom.modalEl.removeEventListener('click', handleBackdropClick);
        dom.modalEl.removeEventListener('touchstart', handleTouchStart);
        dom.modalEl.removeEventListener('touchend', handleTouchEnd);
      }
      document.removeEventListener('keydown', handleKeyDown);
    };

    bind();

    return Object.freeze({
      setMemories,
      open,
      close,
      next,
      prev,
      getState: () => ({
        isOpen,
        activeIndex,
        total: memories.length,
        activeMemory: memories[activeIndex] || null,
      }),
      destroy,
    });
  };

  window.MemoryViewer = Object.freeze({
    create: createMemoryViewer,
  });
})();
