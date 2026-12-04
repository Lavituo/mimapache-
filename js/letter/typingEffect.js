/**
 * typingEffect.js
 * Componente `TypingEffect`:
 * Revelado progresivo elegante de la carta con pausas naturales en signos y
 * entre párrafos, cursor discreto de tinta, salto instantáneo («Leer carta completa»)
 * y respeto absoluto a `prefers-reduced-motion`.
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const createTypingEffect = () => {
    let timerId = null;
    let isRunning = false;
    let isCompleted = false;
    let currentContainer = null;
    let currentBlocks = [];
    let currentOnComplete = null;

    const clearTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const createBlockElement = (block) => {
      const el = document.createElement(block.tag || 'p');
      el.className = `paper-line ${block.className || ''}`.trim();
      return el;
    };

    const stop = () => {
      clearTimer();
      isRunning = false;
    };

    const completeImmediately = () => {
      clearTimer();
      isRunning = false;
      if (!currentContainer) return;

      currentContainer.innerHTML = '';
      currentBlocks.forEach((block) => {
        const el = createBlockElement(block);
        el.textContent = block.text;
        el.classList.add('is-revealed');
        currentContainer.appendChild(el);
      });

      if (!isCompleted) {
        isCompleted = true;
        if (typeof currentOnComplete === 'function') {
          currentOnComplete({ skipped: true });
        }
      }
    };

    const start = ({ container, blocks = [], timing = {}, onComplete } = {}) => {
      stop();
      if (!container) return;

      currentContainer = container;
      currentBlocks = blocks.filter((b) => b && typeof b.text === 'string' && b.text.length > 0);
      currentOnComplete = typeof onComplete === 'function' ? onComplete : null;
      isCompleted = false;
      container.innerHTML = '';

      if (!currentBlocks.length) {
        isCompleted = true;
        if (currentOnComplete) currentOnComplete({ skipped: false });
        return;
      }

      if (prefersReducedMotion()) {
        completeImmediately();
        return;
      }

      const charDelay = timing.charDelayMs || 22;
      const commaPause = timing.commaPauseMs || 85;
      const sentencePause = timing.sentencePauseMs || 175;
      const paragraphPause = timing.paragraphPauseMs || 290;
      const salutationPause = timing.salutationPauseMs || 360;

      const cursor = document.createElement('span');
      cursor.className = 'letter-ink-cursor';
      cursor.setAttribute('aria-hidden', 'true');

      isRunning = true;
      let blockIdx = 0;
      let charIdx = 0;
      let activeEl = null;

      // Usar Array.from para no partir emojis (como ❤️) a la mitad durante la escritura
      const blockChars = currentBlocks.map((b) => Array.from(b.text));

      const step = () => {
        if (!isRunning) return;

        if (blockIdx >= currentBlocks.length) {
          cursor.remove();
          isRunning = false;
          isCompleted = true;
          if (currentOnComplete) {
            currentOnComplete({ skipped: false });
          }
          return;
        }

        const block = currentBlocks[blockIdx];
        const chars = blockChars[blockIdx];

        if (charIdx === 0) {
          activeEl = createBlockElement(block);
          container.appendChild(activeEl);
          // Disparo suave de aparición del nuevo párrafo
          window.requestAnimationFrame(() => {
            if (activeEl) activeEl.classList.add('is-revealed');
          });
        }

        const ch = chars[charIdx];
        charIdx += 1;
        activeEl.textContent = chars.slice(0, charIdx).join('');
        activeEl.appendChild(cursor);

        let delay = charDelay;
        if (ch === '.' || ch === '!' || ch === '?' || ch === '…') {
          delay = sentencePause;
        } else if (ch === ',' || ch === ';' || ch === ':') {
          delay = commaPause;
        }

        if (charIdx >= chars.length) {
          const isSalutation = block.role === 'salutation';
          blockIdx += 1;
          charIdx = 0;
          delay = isSalutation ? salutationPause : paragraphPause;
        }

        timerId = window.setTimeout(step, delay);
      };

      step();
    };

    const getStatus = () => ({
      isRunning,
      isCompleted,
    });

    const destroy = () => {
      stop();
      currentContainer = null;
      currentBlocks = [];
      currentOnComplete = null;
    };

    return Object.freeze({
      start,
      completeImmediately,
      stop,
      getStatus,
      destroy,
    });
  };

  window.TypingEffect = Object.freeze({
    create: createTypingEffect,
  });
})();
