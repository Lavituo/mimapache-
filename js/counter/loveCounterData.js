/**
 * loveCounterData.js
 * Configuración centralizada y editable para `LoveCounterExperience` (Fase 5).
 *
 * CÓMO MODIFICAR LA FECHA O ZONA HORARIA:
 * Editá `relationshipStart` (`year`, `month`, `day`, `hour`, `minute`, `second`) y `timeZone`.
 *
 * CÓMO EDITAR MENSAJES DINÁMICOS O HITOS:
 * Editá los arreglos `dynamicMessages` y `dayMilestones` directamente aquí.
 */
(() => {
  'use strict';

  const COUNTER_CONFIG = {
    timeZone: 'America/Asuncion',
    relationshipStart: {
      year: 2021,
      month: 12,
      day: 25,
      hour: 0,
      minute: 0,
      second: 0,
    },

    copy: {
      heading: 'Nuestro tiempo juntos',
      subtitle: 'Desde aquel 25 de diciembre de 2021, seguimos escribiendo nuestra historia',
      footerLine: 'Cada segundo a tu lado es un recuerdo que quiero conservar',
      anniversaryRomanticLine: 'Cada año a tu lado confirma que sos mi lugar favorito en el universo. ❤️',
      anniversaryTodayLine: 'Hoy celebramos otro año de elegirnos y seguir escribiendo nuestra historia. ❤️',
    },

    // Mensajes románticos rotativos (cambio lento y cómodo de leer)
    messageRotationMs: 9500,
    dynamicMessages: [
      'Cada día con vos tiene algo especial',
      'Mi parte favorita de cada día es compartirla con vos',
      'Nuestra historia todavía tiene muchísimos capítulos por escribir',
      'No importa cuánto tiempo pase, siempre quiero seguir eligiéndote',
      'Desde aquel 25 de diciembre, hay una fecha que siempre voy a llevar conmigo',
    ],

    // Hitos en días calendario exactos (evaluados automáticamente, nunca marcados antes de tiempo)
    dayMilestones: [
      { id: 'days-1000', days: 1000, label: '1.000 días', note: 'Mil amaneceres eligiéndonos' },
      { id: 'days-1500', days: 1500, label: '1.500 días', note: 'Construyendo recuerdos inolvidables' },
      { id: 'days-2000', days: 2000, label: '2.000 días', note: 'Muchísimo camino juntos por delante' },
      { id: 'days-3000', days: 3000, label: '3.000 días', note: 'Una historia que sigue creciendo' },
    ],

    // Hitos de aniversarios anuales que se muestran junto a los hitos de días
    featuredAnniversaryYears: [1, 3, 5, 10],
  };

  const cloneConfig = () => ({
    ...COUNTER_CONFIG,
    relationshipStart: { ...COUNTER_CONFIG.relationshipStart },
    copy: { ...COUNTER_CONFIG.copy },
    dynamicMessages: [...COUNTER_CONFIG.dynamicMessages],
    dayMilestones: COUNTER_CONFIG.dayMilestones.map((m) => ({ ...m })),
    featuredAnniversaryYears: [...COUNTER_CONFIG.featuredAnniversaryYears],
  });

  window.loveCounterData = Object.freeze({
    DEFAULT_CONFIG: Object.freeze(COUNTER_CONFIG),
    getConfig: cloneConfig,
  });
})();
