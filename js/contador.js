/**
 * contador.js
 * Fachada retrocompatible de `window.NuestraHistoriaContador` que delega en
 * `LoveCounterExperience` + `loveCounterEngine` (Fase 5 — Nuestro Reloj de Amor).
 */
(() => {
  'use strict';

  const init = () => {
    if (window.LoveCounterExperience && typeof window.LoveCounterExperience.init === 'function') {
      return window.LoveCounterExperience.init();
    }
    return false;
  };

  const destroy = () => {
    if (window.LoveCounterExperience && typeof window.LoveCounterExperience.destroy === 'function') {
      window.LoveCounterExperience.destroy();
    }
  };

  const getElapsed = (nowMs = Date.now()) => {
    if (window.loveCounterData && window.loveCounterEngine) {
      return window.loveCounterEngine.computeSnapshot(window.loveCounterData.getConfig(), nowMs).elapsed;
    }
    return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0, totalDays: 0 };
  };

  window.NuestraHistoriaContador = Object.freeze({
    init,
    destroy,
    getElapsed,
    TIME_ZONE: 'America/Asuncion',
  });
})();
