/**
 * memoryAlbum.js
 * Presentación alternativa en modo «Álbum de recuerdos»:
 * Muestra cada recuerdo como una página de álbum fotográfico elegante con transición
 * suave tipo cambio de página (sin efectos 3D pesados), navegación por botones,
 * indicadores de página, swipe táctil en celulares y ampliación al tocar la foto.
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const createMemoryAlbum = (dom = {}, { onOpenViewer } = {}) => {
    let memories = [];
    let currentIndex = 0;
    let turnTimer = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let trackingSwipe = false;

    const renderDots = () => {
      const { dotsEl } = dom;
      if (!dotsEl) return;
      dotsEl.innerHTML = '';

      memories.forEach((item, idx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `album-dot${idx === currentIndex ? ' is-active' : ''}`;
        dot.setAttribute('aria-label', `Ir a la página ${idx + 1}: ${item.title}`);
        dot.setAttribute('aria-current', idx === currentIndex ? 'true' : 'false');
        dot.addEventListener('click', () => {
          if (idx !== currentIndex) {
            goTo(idx, idx > currentIndex ? 1 : -1);
          }
        });
        dotsEl.appendChild(dot);
      });
    };

    const syncActiveDot = () => {
      const { dotsEl } = dom;
      if (!dotsEl) return;
      const dots = dotsEl.querySelectorAll('.album-dot');
      dots.forEach((dot, idx) => {
        const active = idx === currentIndex;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-current', active ? 'true' : 'false');
      });
    };

    const populateSpread = (item, index) => {
      const {
        imgEl,
        missingEl,
        pageLabelEl,
        dateEl,
        titleEl,
        dedicationEl,
        descriptionEl,
        photoBtn,
      } = dom;

      if (pageLabelEl) {
        const num = String(index + 1).padStart(2, '0');
        const total = String(memories.length).padStart(2, '0');
        pageLabelEl.textContent = `Página ${num} de ${total}`;
      }

      if (dateEl) {
        if (item.date) {
          dateEl.textContent = item.date;
          dateEl.hidden = false;
        } else {
          dateEl.textContent = '';
          dateEl.hidden = true;
        }
      }

      if (titleEl) titleEl.textContent = item.title;
      if (dedicationEl) dedicationEl.textContent = item.dedication;

      if (descriptionEl) {
        if (item.description) {
          descriptionEl.textContent = item.description;
          descriptionEl.hidden = false;
        } else {
          descriptionEl.textContent = '';
          descriptionEl.hidden = true;
        }
      }

      if (photoBtn) {
        photoBtn.setAttribute('aria-label', `Ampliar recuerdo: ${item.title}`);
      }

      if (imgEl) {
        if (!item.image) {
          imgEl.hidden = true;
          imgEl.removeAttribute('src');
          if (missingEl) missingEl.hidden = false;
        } else {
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
      }

      syncActiveDot();
    };

    const goTo = (nextIndex, direction = 1, { animate = true } = {}) => {
      if (!memories.length) return;
      currentIndex = (nextIndex + memories.length) % memories.length;
      const item = memories[currentIndex];
      const { spreadEl } = dom;

      window.clearTimeout(turnTimer);

      if (!animate || !spreadEl || prefersReducedMotion()) {
        populateSpread(item, currentIndex);
        return;
      }

      const outClass = direction >= 0 ? 'is-page-leave-next' : 'is-page-leave-prev';
      const inClass = direction >= 0 ? 'is-page-enter-next' : 'is-page-enter-prev';

      spreadEl.classList.remove(
        'is-page-leave-next',
        'is-page-leave-prev',
        'is-page-enter-next',
        'is-page-enter-prev'
      );
      spreadEl.classList.add(outClass);

      turnTimer = window.setTimeout(() => {
        populateSpread(item, currentIndex);
        spreadEl.classList.remove(outClass);
        spreadEl.classList.add(inClass);

        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            spreadEl.classList.remove(inClass);
          });
        });
      }, 190);
    };

    const next = () => goTo(currentIndex + 1, 1);
    const prev = () => goTo(currentIndex - 1, -1);

    const handlePhotoClick = () => {
      if (typeof onOpenViewer === 'function') {
        onOpenViewer(currentIndex, dom.photoBtn);
      }
    };

    const handleTouchStart = (event) => {
      if (!event.touches || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      trackingSwipe = true;
    };

    const handleTouchEnd = (event) => {
      if (!trackingSwipe || !event.changedTouches || !event.changedTouches.length) return;
      trackingSwipe = false;
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx < 0) next();
        else prev();
      }
    };

    const setMemories = (list = []) => {
      memories = Array.isArray(list) ? list : [];
      if (currentIndex >= memories.length) currentIndex = 0;
      renderDots();
      if (memories.length) {
        populateSpread(memories[currentIndex], currentIndex);
      }
    };

    if (dom.prevBtn) dom.prevBtn.addEventListener('click', prev);
    if (dom.nextBtn) dom.nextBtn.addEventListener('click', next);
    if (dom.photoBtn) dom.photoBtn.addEventListener('click', handlePhotoClick);
    if (dom.enlargeBtn) dom.enlargeBtn.addEventListener('click', handlePhotoClick);
    if (dom.spreadEl) {
      dom.spreadEl.addEventListener('touchstart', handleTouchStart, { passive: true });
      dom.spreadEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    }

    const destroy = () => {
      window.clearTimeout(turnTimer);
      if (dom.prevBtn) dom.prevBtn.removeEventListener('click', prev);
      if (dom.nextBtn) dom.nextBtn.removeEventListener('click', next);
      if (dom.photoBtn) dom.photoBtn.removeEventListener('click', handlePhotoClick);
      if (dom.enlargeBtn) dom.enlargeBtn.removeEventListener('click', handlePhotoClick);
      if (dom.spreadEl) {
        dom.spreadEl.removeEventListener('touchstart', handleTouchStart);
        dom.spreadEl.removeEventListener('touchend', handleTouchEnd);
      }
    };

    return Object.freeze({
      setMemories,
      goTo,
      next,
      prev,
      getState: () => ({
        currentIndex,
        total: memories.length,
        activeMemory: memories[currentIndex] || null,
      }),
      destroy,
    });
  };

  window.MemoryAlbum = Object.freeze({
    create: createMemoryAlbum,
  });
})();
