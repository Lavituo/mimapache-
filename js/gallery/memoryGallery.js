/**
 * memoryGallery.js
 * Componente principal `MemoryGallery` (Fase 4):
 * - Renderiza dinámicamente los recuerdos configurados en `memoryData.js`
 * - Ofrece dos vistas complementarias: «Galería» cinematográfica y «Álbum de recuerdos»
 * - Aplica entrada progresiva con profundidad y pequeñas partículas luminosas sutiles
 * - Conecta cada fotografía con `MemoryViewer` (visor ampliado) y con `UniverseController` (Fase 1)
 * - Maneja imágenes faltantes con elegancia y limpia todos sus observadores/eventos
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;
  const isCompactViewport = () => window.innerWidth < 768;

  const state = {
    initialized: false,
    mode: 'gallery', // 'gallery' | 'album'
    activePolaroidIndex: 0,
    totalMemories: 0,
    hasRevealed: false,
    dom: null,
    viewer: null,
    album: null,
    revealObserver: null,
    sparkleTimer: null,
    unsubscribeData: null,
  };

  const randomRange = (min, max) => min + Math.random() * (max - min);

  const stopAmbientSparks = () => {
    if (state.sparkleTimer !== null) {
      window.clearInterval(state.sparkleTimer);
      state.sparkleTimer = null;
    }
  };

  const spawnGallerySpark = () => {
    if (!state.dom || !state.dom.sparksLayer || prefersReducedMotion() || document.hidden) return;
    const layer = state.dom.sparksLayer;
    const cap = isCompactViewport() ? 4 : 8;
    if (layer.childElementCount >= cap) return;

    const node = document.createElement('span');
    node.className = `memory-spark ${Math.random() < 0.45 ? 'memory-spark--rose' : 'memory-spark--gold'}`;
    node.style.left = `${randomRange(4, 96).toFixed(1)}%`;
    node.style.top = `${randomRange(10, 90).toFixed(1)}%`;
    node.style.setProperty('--spark-dx', `${randomRange(-14, 14).toFixed(1)}px`);
    node.style.setProperty('--spark-dy', `${randomRange(-36, -14).toFixed(1)}px`);
    node.style.setProperty('--spark-dur', `${randomRange(3.2, 5.0).toFixed(2)}s`);

    layer.appendChild(node);
    node.addEventListener('animationend', () => node.remove(), { once: true });
  };

  const startAmbientSparks = () => {
    stopAmbientSparks();
    if (prefersReducedMotion() || window.innerWidth < 900 || document.body.classList.contains('is-mobile-compositor')) return;
    for (let i = 0; i < (isCompactViewport() ? 2 : 4); i += 1) {
      spawnGallerySpark();
    }
    state.sparkleTimer = window.setInterval(spawnGallerySpark, isCompactViewport() ? 1700 : 1150);
  };

  const buildMemoryCard = (memory, index) => {
    const figure = document.createElement('figure');
    const plateMod = (index % 3) + 1;
    const parallaxSpeeds = [-16, 20, -12];
    const isActive = index === state.activePolaroidIndex;
    figure.className = `memory-card polaroid-card cinema-plate cinema-plate--${plateMod}${state.hasRevealed ? ' is-revealed' : ''}${isActive ? ' is-active-polaroid' : ''}`;
    figure.dataset.photoIndex = String(index);
    figure.dataset.memoryId = String(memory.id);
    figure.dataset.parallaxSpeed = String(parallaxSpeeds[index % parallaxSpeeds.length]);
    figure.style.setProperty('--reveal-delay', `${index * 165}ms`);

    const numLabel = String(index + 1).padStart(2, '0');
    const roseBacklight = index % 2 === 1 ? ' plate-backlight--rose' : '';

    const sheet = document.createElement('div');
    sheet.className = 'polaroid-sheet';

    const tape = document.createElement('span');
    tape.className = 'polaroid-tape';
    tape.setAttribute('aria-hidden', 'true');
    sheet.appendChild(tape);

    const triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'memory-trigger';
    triggerBtn.dataset.src = memory.image;
    triggerBtn.dataset.caption = memory.dedication;
    triggerBtn.setAttribute('aria-label', `Ampliar recuerdo ${index + 1}: ${memory.title}`);

    triggerBtn.innerHTML = `
      <span class="plate-backlight${roseBacklight}" aria-hidden="true"></span>
      <span class="memory-frame-inner">
        <span class="memory-media">
          <img
            src="${memory.image}"
            width="462"
            height="1024"
            alt="${memory.title} — ${memory.dedication}"
            loading="lazy"
            decoding="async"
          >
          <span class="memory-index-badge" aria-hidden="true">${numLabel}</span>
          <span class="plate-zoom-cue" aria-hidden="true">
            <i data-lucide="maximize-2"></i>
          </span>
        </span>
      </span>
    `;

    // Prevención limpia de errores por imágenes inexistentes sin romper el diseño
    const imgEl = triggerBtn.querySelector('img');
    const mediaEl = triggerBtn.querySelector('.memory-media');
    if (imgEl && mediaEl) {
      const renderFallback = () => {
        if (mediaEl.querySelector('.memory-missing')) return;
        imgEl.hidden = true;
        const placeholder = document.createElement('div');
        placeholder.className = 'memory-missing';
        placeholder.innerHTML = `
          <span>Espacio reservado para este recuerdo</span>
          <code>${memory.image || 'Sin ruta configurada'}</code>
        `;
        mediaEl.appendChild(placeholder);
      };

      if (!memory.image) {
        renderFallback();
      } else {
        imgEl.addEventListener('error', renderFallback, { once: true });
      }
    }

    triggerBtn.addEventListener('click', () => {
      setActivePolaroid(index);
      if (state.viewer) {
        state.viewer.open(index, triggerBtn);
      }
    });

    const figcaption = document.createElement('figcaption');
    figcaption.className = 'memory-meta';

    if (memory.date) {
      const dateEl = document.createElement('span');
      dateEl.className = 'memory-meta__date';
      dateEl.textContent = memory.date;
      figcaption.appendChild(dateEl);
    }

    const titleEl = document.createElement('h3');
    titleEl.className = 'memory-meta__title';
    titleEl.textContent = memory.title;
    figcaption.appendChild(titleEl);

    const dedicationEl = document.createElement('p');
    dedicationEl.className = 'memory-meta__dedication plate-caption';
    dedicationEl.textContent = memory.dedication;
    figcaption.appendChild(dedicationEl);

    if (memory.description) {
      const descEl = document.createElement('p');
      descEl.className = 'memory-meta__description';
      descEl.textContent = memory.description;
      figcaption.appendChild(descEl);
    }

    const flower = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    flower.setAttribute('class', 'polaroid-flower');
    flower.setAttribute('viewBox', '0 0 24 24');
    flower.setAttribute('aria-hidden', 'true');
    flower.innerHTML = '<circle cx="12" cy="7" r="3.2" fill="currentColor" opacity="0.72"/><circle cx="16.8" cy="10.5" r="3.2" fill="currentColor" opacity="0.72"/><circle cx="14.9" cy="16" r="3.2" fill="currentColor" opacity="0.72"/><circle cx="9.1" cy="16" r="3.2" fill="currentColor" opacity="0.72"/><circle cx="7.2" cy="10.5" r="3.2" fill="currentColor" opacity="0.72"/><circle cx="12" cy="12" r="2.2" fill="#FFF8FC"/>';

    sheet.appendChild(triggerBtn);
    sheet.appendChild(figcaption);
    sheet.appendChild(flower);
    figure.appendChild(sheet);
    return figure;
  };

  const setActivePolaroid = (nextIndex) => {
    const total = state.totalMemories;
    if (!total) return;
    state.activePolaroidIndex = (nextIndex + total) % total;

    if (state.dom && state.dom.gridEl) {
      state.dom.gridEl.querySelectorAll('.polaroid-card').forEach((card, idx) => {
        card.classList.toggle('is-active-polaroid', idx === state.activePolaroidIndex);
      });
    }
    if (state.dom && state.dom.polaroidDotsEl) {
      state.dom.polaroidDotsEl.querySelectorAll('.polaroid-dot').forEach((dot, idx) => {
        const active = idx === state.activePolaroidIndex;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-selected', String(active));
      });
    }
  };

  const renderPolaroidDots = (total) => {
    const dotsEl = state.dom && state.dom.polaroidDotsEl;
    if (!dotsEl) return;
    dotsEl.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `polaroid-dot${i === state.activePolaroidIndex ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(i === state.activePolaroidIndex));
      btn.setAttribute('aria-label', `Ver recuerdo ${i + 1} de ${total}`);
      btn.addEventListener('click', () => setActivePolaroid(i));
      dotsEl.appendChild(btn);
    }
  };

  const renderMemories = (memories) => {
    if (!state.dom || !state.dom.gridEl) return;
    const grid = state.dom.gridEl;
    grid.innerHTML = '';
    state.totalMemories = memories.length;
    if (state.activePolaroidIndex >= memories.length) {
      state.activePolaroidIndex = 0;
    }

    memories.forEach((memory, index) => {
      grid.appendChild(buildMemoryCard(memory, index));
    });

    renderPolaroidDots(memories.length);

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ nodes: [grid] });
    }

    if (state.viewer) state.viewer.setMemories(memories);
    if (state.album) state.album.setMemories(memories);
  };

  const revealCardsProgressively = () => {
    if (state.hasRevealed || !state.dom || !state.dom.gridEl) return;
    state.hasRevealed = true;
    const cards = Array.from(state.dom.gridEl.querySelectorAll('.memory-card'));
    cards.forEach((card) => card.classList.add('is-revealed'));
  };

  const setViewMode = (nextMode) => {
    const targetMode = nextMode === 'album' ? 'album' : 'gallery';
    state.mode = targetMode;

    const { sectionEl, gridEl, polaroidControlsEl, albumWrapEl, galleryModeBtn, albumModeBtn } = state.dom || {};
    if (sectionEl) sectionEl.dataset.galleryMode = targetMode;
    if (gridEl) gridEl.hidden = targetMode !== 'gallery';
    if (polaroidControlsEl) polaroidControlsEl.hidden = targetMode !== 'gallery';
    if (albumWrapEl) albumWrapEl.hidden = targetMode !== 'album';

    if (galleryModeBtn) {
      galleryModeBtn.classList.toggle('is-active', targetMode === 'gallery');
      galleryModeBtn.setAttribute('aria-pressed', String(targetMode === 'gallery'));
    }
    if (albumModeBtn) {
      albumModeBtn.classList.toggle('is-active', targetMode === 'album');
      albumModeBtn.setAttribute('aria-pressed', String(targetMode === 'album'));
    }

    if (targetMode === 'gallery') {
      revealCardsProgressively();
    }
  };

  const setupSectionObserver = () => {
    const { sectionEl } = state.dom;
    if (!sectionEl) return;

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      revealCardsProgressively();
      return;
    }

    state.revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealCardsProgressively();
            startAmbientSparks();
          } else {
            stopAmbientSparks();
          }
        });
      },
      { threshold: 0.14 }
    );

    state.revealObserver.observe(sectionEl);
  };

  const init = () => {
    if (state.initialized) return true;
    const sectionEl = document.getElementById('galeria');
    const gridEl = document.getElementById('memory-gallery-grid');
    if (!sectionEl || !gridEl || !window.memoryData || !window.MemoryViewer || !window.MemoryAlbum) {
      return false;
    }

    state.dom = {
      sectionEl,
      gridEl,
      polaroidControlsEl: document.getElementById('polaroid-controls'),
      polaroidPrevBtn: document.getElementById('btn-polaroid-prev'),
      polaroidNextBtn: document.getElementById('btn-polaroid-next'),
      polaroidDotsEl: document.getElementById('polaroid-dots'),
      sparksLayer: document.getElementById('memory-sparks-layer'),
      milestoneEl: document.getElementById('memory-milestone-note'),
      galleryModeBtn: document.getElementById('btn-mode-gallery'),
      albumModeBtn: document.getElementById('btn-mode-album'),
      albumWrapEl: document.getElementById('memory-album-view'),
    };

    if (state.dom.milestoneEl) {
      state.dom.milestoneEl.textContent = window.memoryData.RELATIONSHIP_REFERENCE;
    }

    state.viewer = window.MemoryViewer.create({
      modalEl: document.getElementById('photo-modal'),
      figureEl: document.getElementById('modal-figure'),
      imgEl: document.getElementById('modal-image'),
      missingEl: document.getElementById('modal-missing'),
      titleEl: document.getElementById('modal-title'),
      dateEl: document.getElementById('modal-date'),
      captionEl: document.getElementById('modal-caption'),
      descriptionEl: document.getElementById('modal-description'),
      counterEl: document.getElementById('modal-counter'),
      closeBtn: document.getElementById('modal-close'),
      prevBtn: document.getElementById('modal-prev'),
      nextBtn: document.getElementById('modal-next'),
    });

    state.album = window.MemoryAlbum.create(
      {
        spreadEl: document.getElementById('memory-album-spread'),
        photoBtn: document.getElementById('album-photo-trigger'),
        enlargeBtn: document.getElementById('btn-album-enlarge'),
        imgEl: document.getElementById('album-photo-img'),
        missingEl: document.getElementById('album-photo-missing'),
        pageLabelEl: document.getElementById('album-page-label'),
        dateEl: document.getElementById('album-memory-date'),
        titleEl: document.getElementById('album-memory-title'),
        dedicationEl: document.getElementById('album-memory-dedication'),
        descriptionEl: document.getElementById('album-memory-description'),
        prevBtn: document.getElementById('btn-album-prev'),
        nextBtn: document.getElementById('btn-album-next'),
        dotsEl: document.getElementById('album-page-dots'),
      },
      {
        onOpenViewer: (index, trigger) => {
          if (state.viewer) state.viewer.open(index, trigger);
        },
      }
    );

    if (state.dom.galleryModeBtn) {
      state.dom.galleryModeBtn.addEventListener('click', () => setViewMode('gallery'));
    }
    if (state.dom.albumModeBtn) {
      state.dom.albumModeBtn.addEventListener('click', () => setViewMode('album'));
    }
    if (state.dom.polaroidPrevBtn) {
      state.dom.polaroidPrevBtn.addEventListener('click', () => setActivePolaroid(state.activePolaroidIndex - 1));
    }
    if (state.dom.polaroidNextBtn) {
      state.dom.polaroidNextBtn.addEventListener('click', () => setActivePolaroid(state.activePolaroidIndex + 1));
    }

    // Gesto táctil swipe horizontal para Polaroids en móviles
    let touchStartX = 0;
    gridEl.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    gridEl.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 42) {
        setActivePolaroid(state.activePolaroidIndex + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });

    renderMemories(window.memoryData.getMemories());
    state.unsubscribeData = window.memoryData.onChange(renderMemories);
    setViewMode('gallery');
    setupSectionObserver();

    window.addEventListener('pagehide', destroy, { once: true });
    state.initialized = true;
    return true;
  };

  const getState = () => ({
    initialized: state.initialized,
    mode: state.mode,
    hasRevealed: state.hasRevealed,
    memoriesCount: window.memoryData ? window.memoryData.getMemories().length : 0,
    viewer: state.viewer ? state.viewer.getState() : null,
    album: state.album ? state.album.getState() : null,
  });

  const destroy = () => {
    stopAmbientSparks();
    if (state.revealObserver) {
      state.revealObserver.disconnect();
      state.revealObserver = null;
    }
    if (state.unsubscribeData) {
      state.unsubscribeData();
      state.unsubscribeData = null;
    }
    if (state.viewer) state.viewer.destroy();
    if (state.album) state.album.destroy();
    state.initialized = false;
  };

  window.MemoryGallery = Object.freeze({
    init,
    setViewMode,
    openViewer: (index = 0) => state.viewer && state.viewer.open(index),
    closeViewer: () => state.viewer && state.viewer.close(),
    nextAlbumPage: () => state.album && state.album.next(),
    prevAlbumPage: () => state.album && state.album.prev(),
    getState,
    destroy,
  });
})();
