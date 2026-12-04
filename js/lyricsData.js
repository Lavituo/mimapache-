/**
 * lyricsData.js
 * Marcas de tiempo exactas al centésimo de segundo sincronizadas con el audio real de
 * «Amor» — Emmanuel Cortes (YouTube Official Video `TX-1dI8t6WM`, duración real: 03:20 / 200 s).
 *
 * - Calibrado contra las marcas LRC reales de la pista (eliminando el adelanto progresivo
 *   de 1–5.7 s que ocurría al usar intervalos estimados).
 * - Excluye saludos hablados («Ahí te va, chiquitita», «Puro Emmanuel Cortés», «¡Oí nomás!»)
 *   y silencios instrumentales para mantener una experiencia romántica limpia.
 * - Búsqueda binaria O(log n) por intervalo semiabierto [startTime, endTime).
 */
(() => {
  'use strict';

  const TRACK_META = Object.freeze({
    title: 'Amor',
    artist: 'Emmanuel Cortes',
    youtubeId: 'TX-1dI8t6WM',
    durationSeconds: 200.0,
  });

  const createVerse = ({
    id,
    block,
    startTime,
    endTime,
    text,
    dedication = '',
    variant = 'primary',
    choreography = 'warm-dawn',
    universeCue = 'warm-stars',
  }) =>
    Object.freeze({
      id,
      block,
      startTime,
      endTime,
      start: startTime,
      end: endTime,
      duration: Number((endTime - startTime).toFixed(2)),
      variant,
      choreography,
      universeCue,
      text,
      dedication,
    });

  /**
   * 28 versos románticos sincronizados al centésimo de segundo con la voz real (03:19–03:20).
   */
  const DEFAULT_LYRIC_MOMENTS = Object.freeze([
    // Bloque 1 — Primer verso romántico (00:35.02 – 00:45.74)
    createVerse({
      id: 'b1-mami',
      block: 1,
      startTime: 35.02,
      endTime: 37.85,
      choreography: 'warm-dawn',
      universeCue: 'warm-stars',
      text: 'Mami, eres lo que quiero',
      dedication: 'Para mi Mapache Malvado ❤️',
    }),
    createVerse({
      id: 'b1-sonrisa',
      block: 1,
      startTime: 37.85,
      endTime: 40.33,
      choreography: 'soft-sparkles',
      universeCue: 'soft-sparkles',
      text: 'Cuando veo tu sonrisa',
      dedication: 'Tu sonrisa es uno de mis lugares favoritos.',
    }),
    createVerse({
      id: 'b1-debilita',
      block: 1,
      startTime: 40.33,
      endTime: 43.02,
      choreography: 'warm-dawn',
      universeCue: 'warm-stars',
      text: 'Y es lo que me debilita',
      dedication: 'Cada gesto tuyo me enamora un poco más.',
    }),
    createVerse({
      id: 'b1-cita',
      block: 1,
      startTime: 43.02,
      endTime: 45.74,
      choreography: 'soft-sparkles',
      universeCue: 'soft-sparkles',
      text: 'Quiero llevarte a una cita',
      dedication: 'Cualquier momento es inolvidable si es con vos.',
    }),

    // Bloque 2 — Primer pre-coro y coro (00:45.74 – 01:18.20)
    createVerse({
      id: 'b2-ensenar-todo',
      block: 2,
      startTime: 45.74,
      endTime: 48.20,
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'Yo te quiero enseñar todo',
      dedication: 'Todo mi mundo tiene sentido a tu lado.',
    }),
    createVerse({
      id: 'b2-amor-tengo',
      block: 2,
      startTime: 48.20,
      endTime: 51.00,
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'El amor que yo te tengo',
      dedication: 'Un amor sincero que crece cada día.',
    }),
    createVerse({
      id: 'b2-sencilla',
      block: 2,
      startTime: 51.00,
      endTime: 53.71,
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'Tan sencilla que tú eres',
      dedication: 'Así de especial sos para mí.',
    }),
    createVerse({
      id: 'b2-perfecta',
      block: 2,
      startTime: 53.71,
      endTime: 56.12,
      choreography: 'galaxy-radiance',
      universeCue: 'galaxy-glow',
      text: 'Para mí tú eres perfecta',
      dedication: 'Porque así como sos, me encantas. ❤️',
    }),
    createVerse({
      id: 'b2-quiero-amar',
      block: 2,
      startTime: 56.12,
      endTime: 59.13,
      choreography: 'luminous-crescendo',
      universeCue: 'luminous-rise',
      text: 'Yo te quiero amar',
      dedication: 'Hoy, mañana y en cada capítulo que viene.',
    }),
    createVerse({
      id: 'b2-quiero-ensenar',
      block: 2,
      startTime: 59.13,
      endTime: 61.99,
      choreography: 'warm-dawn',
      universeCue: 'warm-stars',
      text: 'Te quiero enseñar',
      dedication: 'Todo lo bonito que merecés vivir.',
    }),
    createVerse({
      id: 'b2-amor-y-mas',
      block: 2,
      startTime: 61.99,
      endTime: 64.58,
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'El amor y más',
      dedication: 'Mucho más de lo que cabe en palabras.',
    }),
    createVerse({
      id: 'b2-eres-perfecta',
      block: 2,
      startTime: 64.58,
      endTime: 67.48,
      choreography: 'galaxy-radiance',
      universeCue: 'galaxy-glow',
      text: 'Y eres perfecta',
      dedication: 'Tal cual sos, sin cambiar nada.',
    }),
    createVerse({
      id: 'b2-cuerpo-bello',
      block: 2,
      startTime: 67.48,
      endTime: 72.50,
      choreography: 'intimate-hush',
      universeCue: 'intimate',
      text: 'Tu cuerpo hermoso que luce tan bello',
      dedication: 'Me fascinás en cada detalle.',
    }),
    createVerse({
      id: 'b2-ojitos',
      block: 2,
      startTime: 72.50,
      endTime: 78.20,
      choreography: 'soft-sparkles',
      universeCue: 'soft-sparkles',
      text: 'Y esos ojitos, ni se diga más',
      dedication: 'Me pierdo cada vez que me mirás.',
    }),

    // Bloque 3 — Segundo verso romántico (01:39.18 – 01:49.74)
    createVerse({
      id: 'b3-besos',
      block: 3,
      startTime: 99.18,
      endTime: 101.90,
      choreography: 'intimate-hush',
      universeCue: 'intimate',
      text: 'No quiero perder tus besos',
      dedication: 'Quiero seguir escribiendo nuestra historia.',
    }),
    createVerse({
      id: 'b3-cuento',
      block: 3,
      startTime: 101.90,
      endTime: 104.69,
      choreography: 'luminous-crescendo',
      universeCue: 'luminous-rise',
      text: 'Nuestra historia es un cuento',
      dedication: 'Y todavía nos quedan muchísimos capítulos.',
    }),
    createVerse({
      id: 'b3-mija',
      block: 3,
      startTime: 104.69,
      endTime: 107.16,
      choreography: 'warm-dawn',
      universeCue: 'warm-stars',
      text: 'Mija, eres la que quiero',
      dedication: 'Mi elección favorita todos los días.',
    }),
    createVerse({
      id: 'b3-deseo',
      block: 3,
      startTime: 107.16,
      endTime: 109.74,
      choreography: 'galaxy-radiance',
      universeCue: 'galaxy-glow',
      text: 'Tú eres mi gran deseo',
      dedication: 'El deseo más bonito que se hizo realidad. ❤️',
    }),

    // Bloque 4 — Cierre romántico final (01:49.74 – 02:22.50, variant: 'reprise')
    createVerse({
      id: 'b4-ensenar-todo',
      block: 4,
      startTime: 109.74,
      endTime: 112.59,
      variant: 'reprise',
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'Yo te quiero enseñar todo',
      dedication: 'Todo mi mundo tiene sentido a tu lado.',
    }),
    createVerse({
      id: 'b4-amor-tengo',
      block: 4,
      startTime: 112.59,
      endTime: 115.29,
      variant: 'reprise',
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'El amor que yo te tengo',
      dedication: 'Un amor sincero que crece cada día.',
    }),
    createVerse({
      id: 'b4-sencilla',
      block: 4,
      startTime: 115.29,
      endTime: 117.63,
      variant: 'reprise',
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'Tan sencilla que tú eres',
      dedication: 'Así de especial sos para mí.',
    }),
    createVerse({
      id: 'b4-perfecta',
      block: 4,
      startTime: 117.63,
      endTime: 120.10,
      variant: 'reprise',
      choreography: 'galaxy-radiance',
      universeCue: 'galaxy-glow',
      text: 'Para mí tú eres perfecta',
      dedication: 'Porque así como sos, me encantas. ❤️',
    }),
    createVerse({
      id: 'b4-quiero-amar',
      block: 4,
      startTime: 120.10,
      endTime: 123.36,
      variant: 'reprise',
      choreography: 'luminous-crescendo',
      universeCue: 'luminous-rise',
      text: 'Yo te quiero amar',
      dedication: 'Hoy, mañana y en cada capítulo que viene.',
    }),
    createVerse({
      id: 'b4-quiero-ensenar',
      block: 4,
      startTime: 123.36,
      endTime: 126.19,
      variant: 'reprise',
      choreography: 'warm-dawn',
      universeCue: 'warm-stars',
      text: 'Te quiero enseñar',
      dedication: 'Todo lo bonito que merecés vivir.',
    }),
    createVerse({
      id: 'b4-amor-y-mas',
      block: 4,
      startTime: 126.19,
      endTime: 128.81,
      variant: 'reprise',
      choreography: 'rose-violet',
      universeCue: 'rose-violet',
      text: 'El amor y más',
      dedication: 'Mucho más de lo que cabe en palabras.',
    }),
    createVerse({
      id: 'b4-eres-perfecta',
      block: 4,
      startTime: 128.81,
      endTime: 131.75,
      variant: 'reprise',
      choreography: 'galaxy-radiance',
      universeCue: 'galaxy-glow',
      text: 'Y eres perfecta',
      dedication: 'Tal cual sos, sin cambiar nada.',
    }),
    createVerse({
      id: 'b4-cuerpo-bello',
      block: 4,
      startTime: 131.75,
      endTime: 136.89,
      variant: 'reprise',
      choreography: 'intimate-hush',
      universeCue: 'intimate',
      text: 'Tu cuerpo hermoso que luce tan bello',
      dedication: 'Me fascinás en cada detalle.',
    }),
    createVerse({
      id: 'b4-ojitos',
      block: 4,
      startTime: 136.89,
      endTime: 142.50,
      variant: 'reprise',
      choreography: 'soft-sparkles',
      universeCue: 'soft-sparkles',
      text: 'Y esos ojitos, ni se diga más',
      dedication: 'Siempre vas a ser mi estrella favorita. ❤️',
    }),
  ]);

  const FINALE_MESSAGE = Object.freeze({
    title: 'Entre millones de estrellas, mi favorita siempre vas a ser vos',
    dedication: 'Te amo, mi Mapache Malvado. ❤️',
  });

  let currentMoments = DEFAULT_LYRIC_MOMENTS.map((item) => ({ ...item }));
  const listeners = new Set();

  const isConfiguredInterval = (moment) =>
    Boolean(
      moment &&
        typeof moment.startTime === 'number' &&
        typeof moment.endTime === 'number' &&
        Number.isFinite(moment.startTime) &&
        Number.isFinite(moment.endTime) &&
        moment.startTime >= 0 &&
        moment.endTime > moment.startTime
    );

  const getMoments = () => currentMoments.map((item) => ({ ...item }));

  const getConfiguredMoments = () => currentMoments.filter(isConfiguredInterval).map((item) => ({ ...item }));

  /**
   * Búsqueda binaria O(log n) por intervalo semiabierto [startTime, endTime).
   */
  const findIndexAtTime = (seconds) => {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
      return -1;
    }

    let low = 0;
    let high = currentMoments.length - 1;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const item = currentMoments[mid];

      if (seconds < item.startTime) {
        high = mid - 1;
      } else if (seconds >= item.endTime) {
        low = mid + 1;
      } else {
        return mid;
      }
    }

    return -1;
  };

  const findMomentAtTime = (seconds) => {
    const idx = findIndexAtTime(seconds);
    if (idx < 0) return null;
    const found = currentMoments[idx];
    return isConfiguredInterval(found) ? { ...found, index: idx } : null;
  };

  const updateTimings = (updates) => {
    if (!Array.isArray(updates)) return getMoments();
    const byId = new Map(updates.filter((u) => u && u.id).map((u) => [u.id, u]));

    currentMoments = currentMoments
      .map((item, idx) => {
        const patch = byId.get(item.id) || updates[idx];
        const nextStart = patch && (typeof patch.startTime === 'number' ? patch.startTime : patch.start);
        const nextEnd = patch && (typeof patch.endTime === 'number' ? patch.endTime : patch.end);
        if (typeof nextStart !== 'number' || typeof nextEnd !== 'number') {
          return item;
        }
        const safeStart = Math.max(0, nextStart);
        const safeEnd = Math.max(safeStart + 0.1, nextEnd);
        return {
          ...item,
          startTime: safeStart,
          endTime: safeEnd,
          start: safeStart,
          end: safeEnd,
          duration: Number((safeEnd - safeStart).toFixed(2)),
        };
      })
      .sort((a, b) => a.startTime - b.startTime);

    listeners.forEach((fn) => {
      try {
        fn(getMoments());
      } catch {
        // Aislar errores de suscriptores externos
      }
    });

    return getMoments();
  };

  const resetTimings = () => {
    currentMoments = DEFAULT_LYRIC_MOMENTS.map((item) => ({ ...item }));
    listeners.forEach((fn) => {
      try {
        fn(getMoments());
      } catch {
        // Sin acción adicional
      }
    });
    return getMoments();
  };

  const getCalibrationSummary = () => {
    const configured = currentMoments.filter(isConfiguredInterval).length;
    return {
      total: currentMoments.length,
      configured,
      pending: currentMoments.length - configured,
      durationSeconds: TRACK_META.durationSeconds,
      allCalibrated: configured === currentMoments.length,
    };
  };

  const onChange = (listener) => {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  window.lyricsData = Object.freeze({
    TRACK_META,
    FINALE_MESSAGE,
    DEFAULT_LYRIC_MOMENTS,
    getMoments,
    getConfiguredMoments,
    findIndexAtTime,
    findMomentAtTime,
    isConfiguredInterval,
    updateTimings,
    resetTimings,
    getCalibrationSummary,
    onChange,
  });

  window.NuestraHistoriaLyricsData = window.lyricsData;
})();
