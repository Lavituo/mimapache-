/**
 * universeController.js
 * Punto de entrada ES Module que detecta soporte WebGL, importa Three.js de forma segura
 * (con respaldo automático silencioso a Canvas2D si el entorno no soporta WebGL o está sin red),
 * instancia `UniverseScene` y lo conecta con `window.UniverseController`.
 */

import { UniverseScene } from './universeScene.js';

const supportsWebGL = () => {
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      testCanvas.getContext('webgl') ||
      testCanvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
};

const isMobileDevice = () => {
  const width = window.innerWidth || 1280;
  const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  return width < 900 || (isCoarse && width < 1024);
};

const bootUniverse = async () => {
  const bridge = window.UniverseController;
  const canvas = document.getElementById('universe-canvas');

  if (!canvas || !bridge) return;

  // En móviles priorizar fluidez táctil y audio continuo: usar capas 100% compositor CSS sin WebGL
  if (isMobileDevice()) {
    if (document.body) {
      document.body.classList.add('is-mobile-compositor');
    }
    bridge.__markFallback('mobile-compositor');
    window.dispatchEvent(new CustomEvent('universe:ready', { detail: bridge.getDiagnostics() }));
    return;
  }

  if (!supportsWebGL()) {
    bridge.__markFallback('no-webgl');
    return;
  }

  let THREE = null;
  try {
    THREE = await import('three');
  } catch {
    // Entorno sin red o CDN inaccesible: activar respaldo Canvas2D sin ensuciar la consola
    bridge.__markFallback('three-import-unavailable');
    return;
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sceneInstance = null;

  try {
    sceneInstance = new UniverseScene(THREE, canvas, {
      initialState: bridge.getState(),
      reducedMotion: reducedMotionQuery.matches,
    });
  } catch {
    bridge.__markFallback('webgl-init-failed');
    return;
  }

  bridge.__attachEngine(sceneInstance);

  // Sincronizar cambios dinámicos de prefers-reduced-motion
  const handleReducedMotionChange = (event) => {
    if (sceneInstance) {
      sceneInstance.setReducedMotion(event.matches);
    }
  };

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
  }

  // Limpieza garantizada de GPU, buffers y eventos al cerrar o recargar la página
  window.addEventListener(
    'pagehide',
    () => {
      if (typeof reducedMotionQuery.removeEventListener === 'function') {
        reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
      }
      bridge.destroy();
    },
    { once: true }
  );

  window.dispatchEvent(new CustomEvent('universe:ready', { detail: bridge.getDiagnostics() }));
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    bootUniverse();
  }, { once: true });
} else {
  bootUniverse();
}
