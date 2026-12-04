/**
 * memoryData.js
 * Configuración centralizada y fácilmente editable de los recuerdos fotográficos
 * para `MemoryGallery` (Fase 4).
 *
 * CÓMO AGREGAR UN NUEVO RECUERDO:
 * 1. Guardá la nueva foto en `assets/images/` (por ejemplo `foto4.jpg`).
 * 2. Agregá un nuevo objeto al arreglo `MEMORIES` con `id`, `order`, `image`, `title`,
 *    `date` (dejalo vacío `""` si no tiene fecha confirmada), `description` y `dedication`.
 *
 * IMPORTANTE:
 * - No se inventan fechas, lugares ni acontecimientos.
 * - Las fotografías personales existentes (`foto1.jpg`, `foto2.jpg`, `foto3.jpg`) se preservan intactas.
 */
(() => {
  'use strict';

  const RELATIONSHIP_REFERENCE = 'Desde el 25 de diciembre de 2021, seguimos creando recuerdos';
  const DEFAULT_DEDICATION = 'Un momento más de tantos que quiero seguir viviendo con vos. ❤️';

  const MEMORIES = [
    {
      id: 1,
      order: 1,
      image: 'assets/images/foto1.jpg',
      title: 'Un recuerdo especial',
      date: '',
      description: '',
      dedication: 'Un momento más de tantos que quiero seguir viviendo con vos. ❤️',
    },
    {
      id: 2,
      order: 2,
      image: 'assets/images/foto2.jpg',
      title: 'Mi felicidad a tu lado',
      date: '',
      description: '',
      dedication: 'Mi felicidad tiene mucho que ver con vos. ❤️',
    },
    {
      id: 3,
      order: 3,
      image: 'assets/images/foto3.jpg',
      title: 'Volvería a elegirte',
      date: '',
      description: '',
      dedication: 'Un recuerdo que siempre voy a guardar en mi corazón. ❤️',
    },
  ];

  let activeMemories = MEMORIES.map((item) => ({ ...item }));
  const listeners = new Set();

  const normalizeMemory = (item, fallbackIndex) => {
    const cleanDedication =
      typeof item.dedication === 'string' && item.dedication.trim()
        ? item.dedication.trim()
        : DEFAULT_DEDICATION;

    return {
      id: item.id ?? fallbackIndex + 1,
      order: typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : fallbackIndex + 1,
      image: typeof item.image === 'string' ? item.image.trim() : '',
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim()
          : `Recuerdo ${fallbackIndex + 1}`,
      date: typeof item.date === 'string' ? item.date.trim() : '',
      description: typeof item.description === 'string' ? item.description.trim() : '',
      dedication: cleanDedication,
    };
  };

  const getMemories = () =>
    activeMemories
      .map((item, idx) => normalizeMemory(item, idx))
      .sort((a, b) => a.order - b.order);

  const notify = () => {
    const snapshot = getMemories();
    listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // Aislar errores de suscriptores externos
      }
    });
  };

  /**
   * Agrega un nuevo recuerdo en caliente y notifica a la galería.
   */
  const addMemory = (memory) => {
    if (!memory || typeof memory !== 'object') return getMemories();
    const nextOrder = activeMemories.length + 1;
    activeMemories.push(
      normalizeMemory(
        {
          id: memory.id ?? nextOrder,
          order: memory.order ?? nextOrder,
          ...memory,
        },
        activeMemories.length
      )
    );
    notify();
    return getMemories();
  };

  /**
   * Permite actualizar título, fecha, descripción o dedicatoria de un recuerdo por `id`.
   */
  const updateMemory = (id, patch = {}) => {
    if (!patch || typeof patch !== 'object') return getMemories();
    activeMemories = activeMemories.map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    notify();
    return getMemories();
  };

  const onChange = (listener) => {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  window.memoryData = Object.freeze({
    RELATIONSHIP_REFERENCE,
    DEFAULT_DEDICATION,
    DEFAULT_MEMORIES: Object.freeze(MEMORIES.map((m) => Object.freeze({ ...m }))),
    getMemories,
    addMemory,
    updateMemory,
    onChange,
  });
})();
