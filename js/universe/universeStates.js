/**
 * universeStates.js
 * Definición centralizada de los cuatro estados visuales evolutivos del universo
 * para "Nuestra Historia" y motor de interpolación progresiva (sin cortes bruscos).
 */

export const UNIVERSE_STATE_NAMES = Object.freeze({
  WELCOME: 'welcome',
  STORY: 'story',
  SONG: 'song',
  FINALE: 'finale',
});

export const VALID_STATES = Object.freeze(Object.values(UNIVERSE_STATE_NAMES));

/**
 * Parámetros numéricos interpolables para cada estado de la experiencia.
 * Cada valor modula shaders, iluminación 3D, partículas y cadencia de cometas.
 */
export const UNIVERSE_PRESETS = Object.freeze({
  // ESTADO 1 — BIENVENIDA: cielo rosa-ciruela sedoso, galaxia luminosa, luna perlada
  [UNIVERSE_STATE_NAMES.WELCOME]: Object.freeze({
    nebulaIntensity: 0.66,
    nebulaSpeed: 0.58,
    roseWarmth: 0.62,
    galaxyIntensity: 0.84,
    galaxyRotationSpeed: 0.58,
    starIntensity: 0.98,
    starTwinkleSpeed: 0.78,
    heroGlint: 0.72,
    dustOpacity: 0.44,
    dustSpeed: 0.66,
    moonGlow: 0.82,
    moonBrightness: 1.0,
    moonScale: 0.95,
    moonCoronaBoost: 0.74,
    waveIntensity: 0.0,
    shootingCadence: 8.5,
    cameraZ: 41.8,
    cameraFovOffset: 0.0,
    ambientScrim: 0.42,
  }),

  // ESTADO 2 — DESCUBRIENDO NUESTRA HISTORIA: rosas peonía, polvo estelar y orquídea viva
  [UNIVERSE_STATE_NAMES.STORY]: Object.freeze({
    nebulaIntensity: 0.78,
    nebulaSpeed: 0.82,
    roseWarmth: 0.76,
    galaxyIntensity: 0.98,
    galaxyRotationSpeed: 0.82,
    starIntensity: 1.12,
    starTwinkleSpeed: 0.94,
    heroGlint: 0.94,
    dustOpacity: 0.62,
    dustSpeed: 0.9,
    moonGlow: 0.92,
    moonBrightness: 1.04,
    moonScale: 0.99,
    moonCoronaBoost: 0.86,
    waveIntensity: 0.0,
    shootingCadence: 6.2,
    cameraZ: 40.0,
    cameraFovOffset: -0.5,
    ambientScrim: 0.38,
  }),

  // ESTADO 3 — NUESTRA CANCIÓN: destellos rosa-oro, ondas luminosas y atmósfera romántica vibrante
  [UNIVERSE_STATE_NAMES.SONG]: Object.freeze({
    nebulaIntensity: 0.9,
    nebulaSpeed: 1.04,
    roseWarmth: 0.92,
    galaxyIntensity: 1.12,
    galaxyRotationSpeed: 1.08,
    starIntensity: 1.28,
    starTwinkleSpeed: 1.18,
    heroGlint: 1.16,
    dustOpacity: 0.82,
    dustSpeed: 1.18,
    moonGlow: 1.04,
    moonBrightness: 1.06,
    moonScale: 1.03,
    moonCoronaBoost: 0.98,
    waveIntensity: 0.95,
    shootingCadence: 4.0,
    cameraZ: 38.8,
    cameraFovOffset: -0.9,
    ambientScrim: 0.36,
  }),

  // ESTADO 4 — FINAL: terciopelo ciruela profundo, galaxia rosa-perla y estrellas fugaces
  [UNIVERSE_STATE_NAMES.FINALE]: Object.freeze({
    nebulaIntensity: 0.82,
    nebulaSpeed: 0.86,
    roseWarmth: 0.84,
    galaxyIntensity: 1.24,
    galaxyRotationSpeed: 0.95,
    starIntensity: 1.36,
    starTwinkleSpeed: 1.05,
    heroGlint: 1.32,
    dustOpacity: 0.85,
    dustSpeed: 0.96,
    moonGlow: 1.18,
    moonBrightness: 1.08,
    moonScale: 1.06,
    moonCoronaBoost: 1.12,
    waveIntensity: 0.68,
    shootingCadence: 2.6,
    cameraZ: 37.8,
    cameraFovOffset: -1.2,
    ambientScrim: 0.44,
  }),
});

export const cloneStateValues = (stateName) => {
  const key = VALID_STATES.includes(stateName) ? stateName : UNIVERSE_STATE_NAMES.WELCOME;
  return { ...UNIVERSE_PRESETS[key] };
};

/**
 * Interpolación exponencial independiente de la tasa de refresco (frame-rate independent damping).
 * Garantiza transiciones suaves de ~1.8s – 2.5s sin cambios bruscos.
 */
export const dampStateValues = (current, target, dt, rate = 1.45) => {
  const factor = 1 - Math.exp(-Math.max(0.001, dt) * rate);
  const keys = Object.keys(target);
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    current[k] += (target[k] - current[k]) * factor;
  }
  return current;
};
