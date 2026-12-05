/**
 * main.js
 * Orquestador principal de Nuestra Historia:
 * - Pantalla de bienvenida y transición hacia el universo principal
 * - Navegación suave y menú responsivo
 * - Galería de fotografías y visor modal accesible (Lightbox)
 * - Generador interactivo de frases de amor y motivación
 * - Sobre luminoso y animación de escritura progresiva de la carta
 * - Acciones de cierre cinematográfico
 */
(() => {
  'use strict';

  /* =========================================================================
     DATOS CURADOS: FRASES DE AMOR Y MOTIVACIÓN (10 TEMÁTICAS)
     ========================================================================= */
  const QUOTES_LIBRARY = Object.freeze([
    {
      topic: 'Crecimiento mutuo',
      text: 'No quiero una historia perfecta, quiero una historia real en la que podamos seguir creciendo juntos',
    },
    {
      topic: 'Felicidad',
      text: 'Que nunca nos falten motivos para sonreír, abrazarnos y recordar por qué nos elegimos',
    },
    {
      topic: 'Superación de dificultades',
      text: 'Los días difíciles también forman parte del amor. Lo importante es nunca olvidar que estamos del mismo lado',
    },
    {
      topic: 'Elegirse todos los días',
      text: 'No importa cuántos años pasen, siempre voy a encontrar nuevas razones para enamorarme de vos',
    },
    {
      topic: 'Sueños compartidos',
      text: 'Quiero que nuestros sueños sean más grandes que nuestros miedos',
    },
    {
      topic: 'Amor verdadero',
      text: 'El amor verdadero no busca impresionar al mundo, busca cuidar en silencio el corazón de quien amás',
    },
    {
      topic: 'Confianza',
      text: 'Con vos aprendí que el lugar más seguro no es un sitio en el mapa, sino la calma de tu abrazo',
    },
    {
      topic: 'Paciencia',
      text: 'Te prometo paciencia en los días nublados y ternura incluso cuando las palabras tarden en salir',
    },
    {
      topic: 'Respeto',
      text: 'Admiro quién sos, cuido tus tiempos y celebro cada paso que das para brillar con luz propia',
    },
    {
      topic: 'Compromiso',
      text: 'Elegirte aquel 25 de diciembre fue el inicio; seguir eligiéndote hoy es mi promesa favorita',
    },
    {
      topic: 'Amor verdadero',
      text: 'Si me preguntaran qué es el hogar, describiría tu risa al final de un día largo',
    },
    {
      topic: 'Sueños compartidos',
      text: 'Me ilusiona todo lo que ya vivimos, pero me emociona todavía más todo lo que nos falta construir juntos',
    },
    {
      topic: 'Confianza',
      text: 'Podés apoyarte en mí sin miedo: mi mano siempre va a estar abierta para sostener la tuya',
    },
    {
      topic: 'Felicidad',
      text: 'Incluso los días más simples se vuelven inolvidables cuando terminan escuchando tu voz',
    },
    {
      topic: 'Elegirse todos los días',
      text: 'No te quiero solo para los momentos fáciles; te quiero para toda la vida que estamos escribiendo',
    },
  ]);

  /* =========================================================================
     1. PANTALLA DE BIENVENIDA
     ========================================================================= */
  const initWelcome = () => {
    const discoverBtn = document.getElementById('btn-descubrir');
    if (!discoverBtn) return;

    let hasEntered = false;

    discoverBtn.addEventListener('click', (event) => {
      const rect = discoverBtn.getBoundingClientRect();
      const burstX = event.clientX || rect.left + rect.width / 2;
      const burstY = event.clientY || rect.top + rect.height / 2;

      if (window.NuestraHistoriaAnimaciones) {
        window.NuestraHistoriaAnimaciones.burstSparklesAt(burstX, burstY, 26);
      }

      if (!hasEntered) {
        hasEntered = true;
        // Iniciar experiencia musical inmediatamente dentro del gesto explícito del usuario
        if (window.NuestraHistoriaReproductor) {
          window.NuestraHistoriaReproductor.playFromUserGesture();
        }

        if (window.NuestraHistoriaAnimaciones) {
          window.NuestraHistoriaAnimaciones.playWelcomeTransition();
        }
      } else {
        const historia = document.getElementById('historia');
        if (historia) {
          historia.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  };

  /* =========================================================================
     2. NAVEGACIÓN CELESTIAL Y MENÚ MÓVIL
     ========================================================================= */
  const initNavigation = () => {
    const header = document.getElementById('site-header');
    const navToggle = document.getElementById('nav-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');
    const allLinks = document.querySelectorAll('.chapter-link, .mobile-chapter-link');

    if (header) {
      let lastScrolled = false;
      let scrollRafPending = false;
      window.addEventListener(
        'scroll',
        () => {
          if (scrollRafPending) return;
          scrollRafPending = true;
          window.requestAnimationFrame(() => {
            const isScrolled = window.scrollY > 40;
            if (isScrolled !== lastScrolled) {
              lastScrolled = isScrolled;
              header.classList.toggle('is-scrolled', isScrolled);
            }
            scrollRafPending = false;
          });
        },
        { passive: true }
      );
    }

    const closeDrawer = () => {
      if (!mobileDrawer || !navToggle) return;
      mobileDrawer.hidden = true;
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Abrir menú de secciones');
    };

    if (navToggle && mobileDrawer) {
      navToggle.addEventListener('click', () => {
        const willOpen = mobileDrawer.hidden;
        mobileDrawer.hidden = !willOpen;
        navToggle.setAttribute('aria-expanded', String(willOpen));
        navToggle.setAttribute('aria-label', willOpen ? 'Cerrar menú de secciones' : 'Abrir menú de secciones');
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !mobileDrawer.hidden) {
          closeDrawer();
          navToggle.focus();
        }
      });

      document.addEventListener('click', (event) => {
        if (!mobileDrawer.hidden && header && !header.contains(event.target)) {
          closeDrawer();
        }
      });
    }

    allLinks.forEach((link) => {
      link.addEventListener('click', () => {
        closeDrawer();
      });
    });

    // Seguimiento de sección activa
    const sectionIds = ['historia', 'contador', 'galeria', 'frases', 'carta', 'promesa', 'cierre'];
    const sections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if ('IntersectionObserver' in window && sections.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

          if (!visible) return;
          const activeHash = `#${visible.target.id}`;
          if (window.NuestraHistoriaReproductor && typeof window.NuestraHistoriaReproductor.recordSectionChange === 'function') {
            window.NuestraHistoriaReproductor.recordSectionChange(visible.target.id);
          }
          allLinks.forEach((link) => {
            const isMatch = link.getAttribute('href') === activeHash;
            link.classList.toggle('is-active', isMatch);
            if (isMatch) {
              link.setAttribute('aria-current', 'location');
            } else {
              link.removeAttribute('aria-current');
            }
          });
        },
        { rootMargin: '-28% 0px -52% 0px', threshold: [0.15, 0.4, 0.7] }
      );

      sections.forEach((sec) => observer.observe(sec));
    }
  };

  /* =========================================================================
     3. GALERÍA CINEMATOGRÁFICA DE RECUERDOS (DELEGADA AL MÓDULO MemoryGallery)
     ========================================================================= */
  const initGallery = () => {
    if (window.MemoryGallery && typeof window.MemoryGallery.init === 'function') {
      window.MemoryGallery.init();
    }
  };

  /* =========================================================================
     4. 15 RAZONES PARA ELEGIRNOS (UNA RAZÓN POR VEZ + ANTERIOR/SIGUIENTE + PROGRESO)
     ========================================================================= */
  const initQuotes = () => {
    const themeEl = document.getElementById('spotlight-theme');
    const textEl = document.getElementById('spotlight-text');
    const indexReadoutEl = document.getElementById('quote-index-readout');
    const progressFillEl = document.getElementById('reasons-progress-fill');
    const dotsWrapEl = document.getElementById('reasons-dots');
    const prevBtn = document.getElementById('btn-razon-prev');
    const nextBtn = document.getElementById('btn-razon-next');
    const randomBtn = document.getElementById('btn-nueva-frase');

    if (!themeEl || !textEl) return;

    const total = QUOTES_LIBRARY.length;
    let currentIndex = 0;
    let remainingPool = [];
    let switchTimer = null;

    const refillPool = (excludeIndex) => {
      remainingPool = QUOTES_LIBRARY.map((_, idx) => idx).filter((idx) => idx !== excludeIndex);
      for (let i = remainingPool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [remainingPool[i], remainingPool[j]] = [remainingPool[j], remainingPool[i]];
      }
    };

    const renderDots = () => {
      if (!dotsWrapEl) return;
      dotsWrapEl.innerHTML = '';
      for (let i = 0; i < total; i += 1) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `reason-dot${i === currentIndex ? ' is-active' : ''}`;
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-selected', String(i === currentIndex));
        dot.setAttribute('aria-label', `Ver razón ${i + 1} de ${total}`);
        dot.addEventListener('click', () => {
          if (i !== currentIndex) displayQuote(i);
        });
        dotsWrapEl.appendChild(dot);
      }
    };

    const syncProgress = (index) => {
      const num = String(index + 1).padStart(2, '0');
      const totalStr = String(total).padStart(2, '0');
      if (indexReadoutEl) {
        indexReadoutEl.textContent = `Razón ${num} de ${totalStr}`;
      }
      if (progressFillEl) {
        progressFillEl.style.transform = `scaleX(${((index + 1) / total).toFixed(4)})`;
      }
      if (dotsWrapEl) {
        dotsWrapEl.querySelectorAll('.reason-dot').forEach((dot, idx) => {
          const active = idx === index;
          dot.classList.toggle('is-active', active);
          dot.setAttribute('aria-selected', String(active));
        });
      }
    };

    const displayQuote = (index) => {
      const safeIndex = ((index % total) + total) % total;
      const item = QUOTES_LIBRARY[safeIndex];
      if (!item) return;
      currentIndex = safeIndex;

      window.clearTimeout(switchTimer);
      textEl.classList.add('is-switching');
      switchTimer = window.setTimeout(() => {
        themeEl.textContent = item.topic;
        textEl.textContent = `“${item.text}”`;
        textEl.classList.remove('is-switching');
        syncProgress(safeIndex);
      }, 180);
    };

    renderDots();
    refillPool(currentIndex);
    syncProgress(currentIndex);

    if (prevBtn) {
      prevBtn.addEventListener('click', () => displayQuote(currentIndex - 1));
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => displayQuote(currentIndex + 1));
    }

    if (randomBtn) {
      randomBtn.addEventListener('click', (event) => {
        if (!remainingPool.length) {
          refillPool(currentIndex);
        }
        const nextIndex = remainingPool.pop();
        displayQuote(nextIndex);

        const rect = randomBtn.getBoundingClientRect();
        const x = event.clientX || rect.left + rect.width / 2;
        const y = event.clientY || rect.top + rect.height / 2;
        if (window.NuestraHistoriaAnimaciones) {
          window.NuestraHistoriaAnimaciones.burstSparklesAt(x, y, 14);
        }
      });
    }
  };

  /* Control de animaciones fuera de pantalla + revelado fluido CSS en móviles */
  const initOffscreenAnimationControl = () => {
    if (!('IntersectionObserver' in window)) return;
    const sections = document.querySelectorAll('#hero, .section-chapter, #cierre');
    if (sections.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
          });
        },
        { rootMargin: '120px 0px 120px 0px', threshold: 0.01 }
      );
      sections.forEach((sec) => observer.observe(sec));
    }

    // En modo compositor móvil: revelado suave 100% GPU (opacity + translate3d) sin GSAP ScrollTrigger
    if (
      document.body.classList.contains('is-mobile-compositor') &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const revealBlocks = document.querySelectorAll('.reveal-block');
      if (revealBlocks.length) {
        const revealObserver = new IntersectionObserver(
          (entries, obs) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.remove('is-pending-reveal');
                entry.target.classList.add('is-revealed-mobile');
                obs.unobserve(entry.target);
              }
            });
          },
          { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }
        );
        revealBlocks.forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top > window.innerHeight * 0.96) {
            el.classList.add('is-pending-reveal');
            revealObserver.observe(el);
          } else {
            el.classList.add('is-revealed-mobile');
          }
        });
      }
    }
  };

  /* =========================================================================
     5. CARTA DE AMOR INTERACTIVA (DELEGADA AL MÓDULO LoveLetterExperience)
     ========================================================================= */
  const initLoveLetter = () => {
    if (window.LoveLetterExperience && typeof window.LoveLetterExperience.init === 'function') {
      window.LoveLetterExperience.init();
    }
  };

  /* =========================================================================
     6. CIERRE CINEMATOGRÁFICO (ÚLTIMO SECRETO + REINICIAR EXPERIENCIA)
     ========================================================================= */
  const initFinaleActions = () => {
    const backToTopBtn = document.getElementById('btn-volver-inicio');
    const secretOpenBtn = document.getElementById('btn-ultimo-secreto');
    const secretModal = document.getElementById('secret-modal');
    const secretCloseBtn = document.getElementById('secret-modal-close');
    const secretDoneBtn = document.getElementById('btn-cerrar-secreto');
    const secretDialog = secretModal ? secretModal.querySelector('.secret-modal__dialog') : null;
    let lastTriggerEl = null;

    const closeSecretModal = ({ restoreFocus = true } = {}) => {
      if (!secretModal || secretModal.hidden) return;
      secretModal.classList.remove('is-open');
      secretModal.hidden = true;
      document.body.classList.remove('has-secret-modal');
      if (window.UniverseController) {
        window.UniverseController.setFocusDim(false);
      }
      if (restoreFocus && lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      }
    };

    const openSecretModal = (triggerEl, event) => {
      if (!secretModal) return;
      lastTriggerEl = triggerEl || secretOpenBtn;
      if (event && window.NuestraHistoriaAnimaciones) {
        const rect = lastTriggerEl.getBoundingClientRect();
        window.NuestraHistoriaAnimaciones.burstSparklesAt(
          event.clientX || rect.left + rect.width / 2,
          event.clientY || rect.top + rect.height / 2,
          20
        );
      }
      secretModal.hidden = false;
      window.requestAnimationFrame(() => {
        secretModal.classList.add('is-open');
      });
      document.body.classList.add('has-secret-modal');
      if (window.UniverseController) {
        window.UniverseController.setFocusDim(true);
        window.UniverseController.triggerShootingStar();
      }
      if (secretDialog) {
        secretDialog.focus({ preventScroll: true });
      }
    };

    if (secretOpenBtn && secretModal) {
      secretOpenBtn.addEventListener('click', (event) => {
        openSecretModal(secretOpenBtn, event);
      });

      if (secretCloseBtn) {
        secretCloseBtn.addEventListener('click', () => closeSecretModal());
      }
      if (secretDoneBtn) {
        secretDoneBtn.addEventListener('click', () => closeSecretModal());
      }
      secretModal.addEventListener('click', (event) => {
        if (event.target && event.target.dataset && event.target.dataset.closeSecret === 'true') {
          closeSecretModal();
        }
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !secretModal.hidden) {
          closeSecretModal();
        }
      });
    }

    if (backToTopBtn) {
      backToTopBtn.addEventListener('click', (event) => {
        const rect = backToTopBtn.getBoundingClientRect();
        if (window.NuestraHistoriaAnimaciones) {
          window.NuestraHistoriaAnimaciones.burstSparklesAt(
            event.clientX || rect.left + rect.width / 2,
            event.clientY || rect.top + rect.height / 2,
            18
          );
        }

        // Reinicio coherente del estado sin recargar la página
        closeSecretModal({ restoreFocus: false });
        if (window.MemoryGallery && typeof window.MemoryGallery.closeViewer === 'function') {
          window.MemoryGallery.closeViewer();
        }
        if (window.LoveLetterExperience && typeof window.LoveLetterExperience.close === 'function') {
          window.LoveLetterExperience.close();
        }
        if (window.UniverseController) {
          window.UniverseController.releaseFinale();
          window.UniverseController.setState('story');
        }

        const hero = document.getElementById('hero');
        if (hero) {
          hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }
  };

  /* =========================================================================
     INICIALIZACIÓN GENERAL
     ========================================================================= */
  const bootstrap = () => {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }

    if (window.NuestraHistoriaContador) {
      window.NuestraHistoriaContador.init();
    }

    if (window.UniverseController) {
      window.UniverseController.setState('welcome', { immediate: true });
    }

    if (window.NuestraHistoriaAnimaciones) {
      window.NuestraHistoriaAnimaciones.initSky();
      window.NuestraHistoriaAnimaciones.animateWelcomeIntro();
    }

    if (window.NuestraHistoriaReproductor) {
      window.NuestraHistoriaReproductor.init({
        onFirstPlay: () => {
          if (window.NuestraHistoriaAnimaciones) {
            window.NuestraHistoriaAnimaciones.playMusicalIntro();
          }
        },
        onPlayStateChange: (isPlaying) => {
          if (window.NuestraHistoriaAnimaciones) {
            window.NuestraHistoriaAnimaciones.setMusicPlaying(isPlaying);
          }
        },
      });
    }

    if (window.lyricsSync) {
      window.lyricsSync.init();
    }

    initWelcome();
    initNavigation();
    initGallery();
    initQuotes();
    initLoveLetter();
    initFinaleActions();
    initOffscreenAnimationControl();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
