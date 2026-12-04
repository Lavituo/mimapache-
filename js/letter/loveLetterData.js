/**
 * loveLetterData.js
 * Configuración centralizada y fácilmente editable de la Carta de Amor Interactiva.
 *
 * CÓMO EDITAR EL TEXTO:
 * Modificá directamente `salutation`, el arreglo `paragraphs` o `closing` dentro de `LETTER_CONFIG`.
 *
 * CÓMO CAMBIAR LA FOTOGRAFÍA FINAL:
 * Cambiá `photo.src` por cualquiera de las fotografías personales del proyecto:
 *   - 'assets/images/foto1.jpg'
 *   - 'assets/images/foto2.jpg'  (activa por defecto)
 *   - 'assets/images/foto3.jpg'
 * O dejá `photo.src: ''` si preferís mostrar el marco preparado para configurarla más adelante.
 */
(() => {
  'use strict';

  const LETTER_CONFIG = {
    envelope: {
      teaser: 'Tengo algo que quiero decirte...',
      openButtonLabel: 'Abrir mi carta ❤️',
      dateLabel: '25 de diciembre de 2021 · Para siempre',
    },

    salutation: 'Para mi Mapache Malvado ❤️',

    paragraphs: [
      'A veces me pongo a pensar en todo lo que vivimos y en lo bonito que es tenerte en mi vida.',
      'Desde aquel 25 de diciembre de 2021 comenzamos a escribir nuestra historia, y si hay algo que quiero es seguir sumando momentos, risas, abrazos y recuerdos a tu lado.',
      'No hace falta que todo sea perfecto. Para mí, lo importante es que podamos seguir eligiéndonos y construyendo algo lindo juntos.',
      'También quiero que sepas algo muy importante: te apoyo en cada paso y en cada decisión que tomes, incluso si eso significa dejar tu trabajo para buscar tu paz y algo mejor para vos. Sé que a veces puede que no lo parezca o que no sepa demostrarlo de la mejor manera, pero de verdad te apoyo con todo mi corazón en esas decisiones. Nunca estás sola; pase lo que pase, siempre voy a estar acá para vos, sosteniéndote la mano y creyendo en vos.',
      'Gracias por ser parte de mi vida, por tu sonrisa y por hacer que tantos momentos sean especiales.',
    ],

    closing: 'Te amo, mi Mapache Malvado. ❤️',

    photo: {
      src: 'assets/images/foto2.jpg',
      alt: 'Nosotros dos juntos en un momento especial de nuestra historia',
      caption: 'Y todavía quiero vivir muchísimos momentos más con vos. ❤️',
      availablePhotos: [
        'assets/images/foto1.jpg',
        'assets/images/foto2.jpg',
        'assets/images/foto3.jpg',
      ],
    },

    typing: {
      charDelayMs: 22,
      commaPauseMs: 85,
      sentencePauseMs: 175,
      paragraphPauseMs: 290,
      salutationPauseMs: 360,
    },
  };

  let activeConfig = {
    ...LETTER_CONFIG,
    envelope: { ...LETTER_CONFIG.envelope },
    paragraphs: [...LETTER_CONFIG.paragraphs],
    photo: { ...LETTER_CONFIG.photo, availablePhotos: [...LETTER_CONFIG.photo.availablePhotos] },
    typing: { ...LETTER_CONFIG.typing },
  };

  const getConfig = () => ({
    ...activeConfig,
    envelope: { ...activeConfig.envelope },
    paragraphs: [...activeConfig.paragraphs],
    photo: { ...activeConfig.photo, availablePhotos: [...activeConfig.photo.availablePhotos] },
    typing: { ...activeConfig.typing },
  });

  /**
   * Permite actualizar texto o fotografía en tiempo de ejecución si se desea probar variantes.
   */
  const updateConfig = (patch = {}) => {
    if (!patch || typeof patch !== 'object') return getConfig();
    if (typeof patch.salutation === 'string') activeConfig.salutation = patch.salutation;
    if (Array.isArray(patch.paragraphs)) activeConfig.paragraphs = patch.paragraphs.filter((p) => typeof p === 'string');
    if (typeof patch.closing === 'string') activeConfig.closing = patch.closing;
    if (patch.photo && typeof patch.photo === 'object') {
      activeConfig.photo = { ...activeConfig.photo, ...patch.photo };
    }
    return getConfig();
  };

  const setPhoto = (src, caption) => {
    activeConfig.photo.src = typeof src === 'string' ? src : '';
    if (typeof caption === 'string') {
      activeConfig.photo.caption = caption;
    }
    return getConfig();
  };

  window.loveLetterData = Object.freeze({
    DEFAULT_CONFIG: Object.freeze(LETTER_CONFIG),
    getConfig,
    updateConfig,
    setPhoto,
  });
})();
