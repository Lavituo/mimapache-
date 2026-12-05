/**
 * loveCounterExperience.js
 * Componente principal `LoveCounterExperience` (Fase 5 — Nuestro Reloj de Amor):
 * - Reloj calendario exacto en tiempo real (Años, Meses, Días, Horas, Minutos, Segundos)
 *   en zona horaria America/Asuncion desde el 25/12/2021 00:00:00
 * - Mensajes románticos dinámicos con transición lenta y legible
 * - Hitos automáticos (alcanzados y pendientes) con celebración discreta única sin repetición
 * - Bloque de próximo aniversario calculado automáticamente (nunca fecha pasada)
 * - Integración suave con el universo 3D de Fase 1 (`UniverseController.setCounterFocus`)
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'nh_celebrated_milestones_v1';
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const state = {
    initialized: false,
    isSectionVisible: true,
    tickTimer: null,
    messageTimer: null,
    celebrationTimer: null,
    sectionObserver: null,
    config: null,
    dom: null,
    lastElapsed: null,
    lastDayKey: '',
    currentMessageIdx: 0,
    knownReachedIds: new Set(),
  };

  const isMobileLite = () =>
    window.innerWidth < 900 || (document.body && document.body.classList.contains('is-mobile-compositor'));

  const padTwo = (n) => String(n).padStart(2, '0');
  const formatNumberEs = (n) => Number(n || 0).toLocaleString('es-PY');

  const loadCelebratedSet = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? new Set(arr) : new Set();
    } catch {
      return new Set();
    }
  };

  const saveCelebratedSet = (set) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch {
      // Modo privado o almacenamiento no disponible: ignorar silenciosamente
    }
  };

  const pulseUnit = (unitEl) => {
    if (!unitEl || prefersReducedMotion() || isMobileLite()) return;
    unitEl.classList.remove('is-ticking');
    window.requestAnimationFrame(() => {
      unitEl.classList.add('is-ticking');
      window.setTimeout(() => {
        unitEl.classList.remove('is-ticking');
      }, 320);
    });
  };

  const renderMilestones = (milestones, { celebrateNew = false } = {}) => {
    const { milestonesListEl, celebrationBannerEl, celebrationTextEl } = state.dom || {};
    if (!milestonesListEl) return;

    milestonesListEl.innerHTML = '';
    const celebrated = loadCelebratedSet();
    let newlyCrossed = null;

    milestones.forEach((m) => {
      const item = document.createElement('li');
      item.className = `milestone-node ${m.reached ? 'is-reached' : 'is-upcoming'}`;
      item.dataset.milestoneId = m.id;

      const statusText = m.reached
        ? 'Alcanzado'
        : m.daysRemaining === 1
        ? 'Falta 1 día'
        : `Faltan ${formatNumberEs(m.daysRemaining)} días`;

      item.innerHTML = `
        <span class="milestone-node__star" aria-hidden="true">${m.reached ? '✦' : '✧'}</span>
        <span class="milestone-node__label">${m.label}</span>
        <span class="milestone-node__status">${statusText}</span>
        <span class="milestone-node__date">${m.formattedDate}</span>
      `;
      milestonesListEl.appendChild(item);

      if (m.reached) {
        if (celebrateNew && !state.knownReachedIds.has(m.id) && !celebrated.has(m.id)) {
          newlyCrossed = m;
          celebrated.add(m.id);
        } else if (!celebrateNew) {
          // En la carga inicial, registrar hitos históricos ya alcanzados sin disparar banners repetitivos
          celebrated.add(m.id);
        }
        state.knownReachedIds.add(m.id);
      }
    });

    saveCelebratedSet(celebrated);

    if (newlyCrossed && celebrationBannerEl && celebrationTextEl) {
      celebrationTextEl.textContent = `¡Nuevo hito alcanzado! ${newlyCrossed.label} — ${newlyCrossed.note}`;
      celebrationBannerEl.hidden = false;
      celebrationBannerEl.classList.add('is-visible');

      if (window.UniverseController && typeof window.UniverseController.triggerWave === 'function') {
        window.UniverseController.triggerWave({ colorA: '#E8CE9B', colorB: '#D77AA9', opacity: 0.24, duration: 3.1 });
        window.UniverseController.triggerShootingStar();
      }

      window.clearTimeout(state.celebrationTimer);
      state.celebrationTimer = window.setTimeout(() => {
        celebrationBannerEl.classList.remove('is-visible');
        celebrationBannerEl.hidden = true;
      }, 9000);
    }
  };

  const renderAnniversary = (anniv) => {
    const {
      annivTitleEl,
      annivDateEl,
      annivRemainingEl,
      annivMessageEl,
    } = state.dom || {};

    if (annivTitleEl) {
      annivTitleEl.textContent = `${anniv.anniversaryNumber}.º Aniversario`;
    }
    if (annivDateEl) {
      annivDateEl.textContent = anniv.formattedDate;
    }
    if (annivRemainingEl) {
      if (anniv.isToday) {
        annivRemainingEl.textContent = '¡Es hoy! ❤️';
      } else if (anniv.daysRemaining === 1) {
        annivRemainingEl.textContent = 'Falta 1 día';
      } else {
        annivRemainingEl.textContent = `Faltan ${formatNumberEs(anniv.daysRemaining)} días`;
      }
    }
    if (annivMessageEl && state.config) {
      annivMessageEl.textContent = anniv.isToday
        ? state.config.copy.anniversaryTodayLine
        : state.config.copy.anniversaryRomanticLine;
    }
  };

  const renderClock = (nowMs = Date.now()) => {
    if (!state.dom || !state.config || !window.loveCounterEngine) return null;

    const snapshot = window.loveCounterEngine.computeSnapshot(state.config, nowMs);
    const { elapsed, nextAnniversary, milestones, nowZoned } = snapshot;
    const { values, units, totalDaysEl } = state.dom;

    const updates = [
      ['years', String(elapsed.years)],
      ['months', String(elapsed.months)],
      ['days', String(elapsed.days)],
      ['hours', padTwo(elapsed.hours)],
      ['minutes', padTwo(elapsed.minutes)],
      ['seconds', padTwo(elapsed.seconds)],
    ];

    updates.forEach(([key, text]) => {
      if (!values[key]) return;
      if (!state.lastElapsed || state.lastElapsed[key] !== elapsed[key]) {
        values[key].textContent = text;
        if (state.lastElapsed) {
          pulseUnit(units[key]);
        }
      }
    });

    if (totalDaysEl && (!state.lastElapsed || state.lastElapsed.totalDays !== elapsed.totalDays)) {
      totalDaysEl.textContent = `${formatNumberEs(elapsed.totalDays)} días juntos`;
    }

    const dayKey = `${nowZoned.year}-${nowZoned.month}-${nowZoned.day}`;
    if (dayKey !== state.lastDayKey) {
      const isLiveRollover = state.lastDayKey !== '';
      state.lastDayKey = dayKey;
      renderAnniversary(nextAnniversary);
      renderMilestones(milestones, { celebrateNew: isLiveRollover });
    }

    state.lastElapsed = elapsed;
    return snapshot;
  };

  const scheduleNextTick = () => {
    window.clearTimeout(state.tickTimer);
    if (isMobileLite() && !state.isSectionVisible) {
      return;
    }
    const now = Date.now();
    const delay = Math.max(120, 1000 - (now % 1000) + 15);
    state.tickTimer = window.setTimeout(() => {
      if (!document.hidden && (!isMobileLite() || state.isSectionVisible)) {
        renderClock(Date.now());
      }
      scheduleNextTick();
    }, delay);
  };

  /* =========================================================================
     SISTEMA DE MENSAJES ROMÁNTICOS DINÁMICOS (TRANSICIÓN LENTA Y LEGIBLE)
     ========================================================================= */

  const renderMessageDots = (total) => {
    const { msgDotsEl } = state.dom || {};
    if (!msgDotsEl) return;
    msgDotsEl.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const dot = document.createElement('span');
      dot.className = `counter-msg-dot${i === state.currentMessageIdx ? ' is-active' : ''}`;
      msgDotsEl.appendChild(dot);
    }
  };

  const syncMessageDots = () => {
    const { msgDotsEl } = state.dom || {};
    if (!msgDotsEl) return;
    msgDotsEl.querySelectorAll('.counter-msg-dot').forEach((dot, idx) => {
      dot.classList.toggle('is-active', idx === state.currentMessageIdx);
    });
  };

  const showMessageAt = (index, { immediate = false } = {}) => {
    const messages = state.config ? state.config.dynamicMessages : [];
    const { dynamicMsgEl } = state.dom || {};
    if (!dynamicMsgEl || !messages.length) return;

    state.currentMessageIdx = (index + messages.length) % messages.length;
    const nextText = messages[state.currentMessageIdx];

    if (immediate || prefersReducedMotion()) {
      dynamicMsgEl.textContent = `«${nextText}»`;
      dynamicMsgEl.classList.remove('is-switching');
      syncMessageDots();
      return;
    }

    dynamicMsgEl.classList.add('is-switching');
    window.setTimeout(() => {
      dynamicMsgEl.textContent = `«${nextText}»`;
      dynamicMsgEl.classList.remove('is-switching');
      syncMessageDots();
    }, 360);
  };

  const startMessageRotation = () => {
    stopMessageRotation();
    const messages = state.config ? state.config.dynamicMessages : [];
    if (messages.length <= 1) return;

    const intervalMs = Math.max(7000, state.config.messageRotationMs || 9500);
    state.messageTimer = window.setInterval(() => {
      if (!document.hidden) {
        showMessageAt(state.currentMessageIdx + 1);
      }
    }, intervalMs);
  };

  const stopMessageRotation = () => {
    if (state.messageTimer !== null) {
      window.clearInterval(state.messageTimer);
      state.messageTimer = null;
    }
  };

  /* =========================================================================
     INTEGRACIÓN CON EL UNIVERSO VISUAL (FASE 1)
     ========================================================================= */

  const setupUniverseObserver = () => {
    const { sectionEl } = state.dom || {};
    if (!sectionEl || !('IntersectionObserver' in window)) return;

    state.sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          state.isSectionVisible = entry.isIntersecting;
          if (window.UniverseController && typeof window.UniverseController.setCounterFocus === 'function') {
            window.UniverseController.setCounterFocus(entry.isIntersecting);
          }
          if (entry.isIntersecting) {
            sectionEl.classList.add('is-in-view');
            renderClock(Date.now());
            scheduleNextTick();
          } else if (isMobileLite()) {
            window.clearTimeout(state.tickTimer);
            state.tickTimer = null;
          }
        });
      },
      { rootMargin: '140px 0px 140px 0px', threshold: 0.05 }
    );

    state.sectionObserver.observe(sectionEl);
  };

  const init = () => {
    if (!window.loveCounterData || !window.loveCounterEngine) return false;
    const sectionEl = document.getElementById('contador');
    const yearsEl = document.getElementById('counter-years');
    const monthsEl = document.getElementById('counter-months');
    const daysEl = document.getElementById('counter-days');
    const hoursEl = document.getElementById('counter-hours');
    const minutesEl = document.getElementById('counter-minutes');
    const secondsEl = document.getElementById('counter-seconds');

    if (!sectionEl || !yearsEl || !monthsEl || !daysEl || !hoursEl || !minutesEl || !secondsEl) {
      return false;
    }

    destroy();

    state.config = window.loveCounterData.getConfig();
    state.dom = {
      sectionEl,
      values: {
        years: yearsEl,
        months: monthsEl,
        days: daysEl,
        hours: hoursEl,
        minutes: minutesEl,
        seconds: secondsEl,
      },
      units: {
        years: yearsEl.closest('.chrono-unit'),
        months: monthsEl.closest('.chrono-unit'),
        days: daysEl.closest('.chrono-unit'),
        hours: hoursEl.closest('.chrono-unit'),
        minutes: minutesEl.closest('.chrono-unit'),
        seconds: secondsEl.closest('.chrono-unit'),
      },
      totalDaysEl: document.getElementById('counter-total-days'),
      dynamicMsgEl: document.getElementById('counter-dynamic-message'),
      msgDotsEl: document.getElementById('counter-message-dots'),
      annivTitleEl: document.getElementById('anniversary-title'),
      annivDateEl: document.getElementById('anniversary-date'),
      annivRemainingEl: document.getElementById('anniversary-remaining'),
      annivMessageEl: document.getElementById('anniversary-message'),
      milestonesListEl: document.getElementById('counter-milestones-list'),
      celebrationBannerEl: document.getElementById('counter-milestone-celebration'),
      celebrationTextEl: document.getElementById('counter-celebration-text'),
    };

    state.lastElapsed = null;
    state.lastDayKey = '';
    state.currentMessageIdx = 0;

    renderMessageDots(state.config.dynamicMessages.length);
    showMessageAt(0, { immediate: true });
    renderClock(Date.now());
    scheduleNextTick();
    startMessageRotation();
    setupUniverseObserver();

    window.addEventListener('pagehide', destroy, { once: true });
    state.initialized = true;
    return true;
  };

  const destroy = () => {
    window.clearTimeout(state.tickTimer);
    state.tickTimer = null;
    stopMessageRotation();
    window.clearTimeout(state.celebrationTimer);
    state.celebrationTimer = null;
    if (state.sectionObserver) {
      state.sectionObserver.disconnect();
      state.sectionObserver = null;
    }
    state.initialized = false;
  };

  const getState = () => ({
    initialized: state.initialized,
    timeZone: state.config ? state.config.timeZone : 'America/Asuncion',
    elapsed: state.lastElapsed ? { ...state.lastElapsed } : null,
    currentMessageIndex: state.currentMessageIdx,
    currentMessageText:
      state.config && state.config.dynamicMessages[state.currentMessageIdx]
        ? state.config.dynamicMessages[state.currentMessageIdx]
        : '',
  });

  window.LoveCounterExperience = Object.freeze({
    init,
    destroy,
    nextMessage: () => showMessageAt(state.currentMessageIdx + 1),
    computeAt: (epochMs) =>
      state.config && window.loveCounterEngine
        ? window.loveCounterEngine.computeSnapshot(state.config, epochMs)
        : null,
    getState,
  });
})();
