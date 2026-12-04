/**
 * universeShaders.js
 * Shaders GLSL cinematográficos del universo de "Nuestra Historia":
 * - Nebulosas volumétricas orgánicas violetas, azules y rosadas con polvo oscuro
 * - Galaxia espiral realista con núcleo cálido, brazos polvorientos y halo difuso
 * - Halo atmosférico Fresnel lunar sin contorno duro
 * - Campo estelar multicapa con parpadeo orgánico, bloom y profundidad de campo
 * - Polvo cósmico bokeh y ondas luminosas sincronizadas
 */

/* ============================================================================
   1. NEBULOSA VOLUMÉTRICA PROFUNDA (FBM + DOMAIN WARPING + POLVO OSCURO)
   ============================================================================ */

export const createNebulaShader = (octaves = 4) => ({
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.9999, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec2 vUv;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uParallax;
    uniform float uScroll;
    uniform float uNebulaIntensity;
    uniform float uRoseWarmth;
    uniform float uAmbientScrim;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.52;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < ${octaves}; i++) {
        v += amp * noise(p);
        p = rot * p * 2.02 + vec2(1.7, 9.2);
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
      vec2 uv = (vUv - 0.5) * aspect;

      vec2 p = uv * 1.38 + uParallax * 0.075 + vec2(0.0, uScroll * 0.045);
      float t = uTime * 0.016;

      // Domain warping en dos niveles para nubes cósmicas fluidas y tridimensionales
      vec2 q = vec2(
        fbm(p + vec2(t * 0.65, -t * 0.35)),
        fbm(p + vec2(-t * 0.45 + 3.4, t * 0.55 + 1.8))
      );

      float nebulaA = fbm(p + q * 1.7 + vec2(t * 0.28, 0.0));
      float nebulaB = fbm(p * 1.55 - q * 1.35 + vec2(2.4, -t * 0.25));
      float wisps = fbm(p * 2.6 + q * 1.9);

      // Corriente galáctica diagonal (izquierda superior -> derecha inferior)
      vec2 diagUv = mat2(0.82, 0.57, -0.57, 0.82) * uv;
      float ribbon = exp(-pow((diagUv.y + 0.06) * 2.45, 2.0));

      // Nubes secundarias en el cuadrante inferior izquierdo y superior derecho
      float leftCloud = exp(-dot(uv - vec2(-0.42 * aspect.x, -0.14), uv - vec2(-0.42 * aspect.x, -0.14)) * 1.65);
      float upperRightMist = exp(-dot(uv - vec2(0.36 * aspect.x, 0.26), uv - vec2(0.36 * aspect.x, 0.26)) * 1.9);

      float blueVeil = smoothstep(0.22, 0.84, nebulaA) * (0.45 + 0.72 * ribbon + 0.35 * leftCloud);
      float violetCloud = smoothstep(0.26, 0.82, nebulaA * 0.62 + nebulaB * 0.48) * (0.48 + 0.75 * ribbon + 0.3 * upperRightMist);
      float roseRibbon = smoothstep(0.40, 0.86, nebulaB) * (0.38 + 0.88 * ribbon + 0.25 * leftCloud);
      float darkDustLane = smoothstep(0.56, 0.84, wisps) * (0.35 + 0.65 * ribbon);

      // Paleta Maison Rosée: ciruela aterciopelado, rosa peonía, frambuesa suave y orquídea lavanda
      vec3 midnight = vec3(0.085, 0.032, 0.118);
      vec3 deepSapphire = vec3(0.245, 0.095, 0.345);
      vec3 cosmicPurple = vec3(0.465, 0.165, 0.515);
      vec3 deepPlum = vec3(0.625, 0.185, 0.435);
      vec3 roseGlow = vec3(0.985, 0.495, 0.715);
      vec3 champagneMist = vec3(0.975, 0.835, 0.785);

      vec3 col = mix(midnight, deepSapphire * 0.62, smoothstep(-0.65, 0.75, uv.y) * 0.36 + 0.18);

      // Volúmenes nebulosos rosa seda, ciruela y orquídea con profundidad cinematográfica
      col += deepSapphire * blueVeil * 0.44 * uNebulaIntensity;
      col += cosmicPurple * violetCloud * 0.54 * uNebulaIntensity;
      col += deepPlum * roseRibbon * 0.58 * uNebulaIntensity;

      float warmFactor = 0.42 + uRoseWarmth * 0.48;
      col += roseGlow * pow(roseRibbon, 1.55) * warmFactor * uNebulaIntensity * 0.54;
      col += champagneMist * pow(violetCloud * roseRibbon, 2.0) * (0.18 + uRoseWarmth * 0.22) * uNebulaIntensity;

      // Vetas oscuras de polvo interestelar para dar sensación real de volumen
      col *= (1.0 - darkDustLane * 0.32);

      // Iluminación ambiental rosada suave alrededor de la Luna en el cuadrante superior derecho
      col += mix(roseGlow, champagneMist, 0.38) * upperRightMist * 0.18 * uNebulaIntensity;

      // Viñeta suave y calma central para que la tipografía siempre sea impecable
      float radial = length(vUv - 0.5);
      col *= (1.0 - smoothstep(0.44, 0.98, radial) * 0.34);
      float centerCalm = 1.0 - exp(-radial * radial * 4.8) * (uAmbientScrim * 0.28);
      col *= centerCalm;

      // Compresión fílmica suave interna: preserva rosas luminosos y terciopelo sin clipping
      col = vec3(1.0) - exp(-col * 1.18);
      col = min(col, vec3(0.88, 0.62, 0.82));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

/* ============================================================================
   2. DISCO VOLUMÉTRICO ESPIRAL DE LA GALAXIA (ESTILO ANDRÓMEDA)
   ============================================================================ */

export const GALAXY_DISC_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec2 vUv;

    uniform float uTime;
    uniform float uGalaxyIntensity;
    uniform float uRoseWarmth;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 2.06;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;

      float angle = atan(p.y, p.x);
      float swirl = angle + log(max(r, 0.04)) * 2.45 - uTime * 0.035;

      // Brazos suaves y anchos con nubes interestelares orgánicas
      float cloud = fbm(p * 3.4 + vec2(cos(uTime * 0.025), sin(uTime * 0.025)));
      float dustFilament = smoothstep(0.48, 0.82, fbm(p * 5.2 - vec2(swirl * 0.15, r * 2.4)));

      float armsWide = pow(0.5 + 0.5 * cos(swirl * 2.0 + cloud * 1.05), 1.95);
      float armsFine = pow(0.5 + 0.5 * cos(swirl * 4.0 + 1.4 - cloud * 0.85), 2.5) * 0.42;

      float radialEnv = pow(1.0 - smoothstep(0.0, 1.0, r), 1.75);
      float coreGlow = exp(-r * r * 24.0);
      float bulgeGlow = exp(-r * r * 6.8);

      float armField = (armsWide * 0.88 + armsFine + 0.1) * (0.45 + 0.72 * cloud) * radialEnv;
      armField *= (1.0 - dustFilament * 0.54 * smoothstep(0.06, 0.68, r));

      vec3 coreColor = vec3(1.0, 0.91, 0.90);
      vec3 roseColor = vec3(0.98, 0.50, 0.72);
      vec3 violetColor = vec3(0.76, 0.42, 0.92);
      vec3 sapphireOuter = vec3(0.54, 0.24, 0.68);

      vec3 armColor = mix(roseColor, violetColor, smoothstep(0.14, 0.56, r));
      armColor = mix(armColor, sapphireOuter, smoothstep(0.50, 0.92, r));
      armColor = mix(armColor, roseColor, (0.32 + uRoseWarmth * 0.28) * (1.0 - r));

      // Preservar definición nítida de los brazos espirales sin saturación blanca en Estados 2-4
      float lumBoost = 0.58 + 0.36 * min(uGalaxyIntensity, 1.35);
      vec3 rawCol = coreColor * coreGlow * 0.78
                  + mix(coreColor, roseColor, 0.55) * bulgeGlow * 0.24
                  + armColor * armField * 0.52;

      vec3 finalCol = (vec3(1.0) - exp(-rawCol * lumBoost * 1.35));
      float alpha = clamp((coreGlow * 0.58 + bulgeGlow * 0.22 + armField * 0.42) * lumBoost, 0.0, 0.72);
      alpha *= (1.0 - smoothstep(0.68, 1.0, r));

      gl_FragColor = vec4(finalCol, alpha);
    }
  `,
};

/* ============================================================================
   3. ESTRELLAS DE LA GALAXIA ESPIRAL (MICRO-ESTRELLAS CON RESPLANDOR SUAVE)
   ============================================================================ */

export const GALAXY_POINTS_SHADER = {
  vertexShader: /* glsl */ `
    attribute float aScale;
    attribute float aPhase;
    attribute vec3 aColor;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uGalaxyIntensity;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vColor = aColor;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      float dist = max(1.0, -mvPosition.z);

      float twinkle = 0.72 + 0.28 * sin(uTime * 1.1 + aPhase);
      vAlpha = twinkle * uGalaxyIntensity * 0.85;

      gl_PointSize = clamp(aScale * uPixelRatio * (155.0 / dist), 1.0, 16.0);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c) * 2.0;
      if (d > 1.0) discard;

      float core = exp(-d * d * 8.5);
      float halo = exp(-d * d * 2.6) * 0.42;
      float intensity = (core + halo) * vAlpha;

      vec3 col = mix(vColor, vec3(1.0, 0.98, 0.95), core * 0.6);
      gl_FragColor = vec4(col, clamp(intensity, 0.0, 1.0));
    }
  `,
};

/* ============================================================================
   4. CAMPO ESTELAR MULTICAPA (PARPADEO ORGÁNICO + DIFRACCIÓN + BLOOM + DOF)
   ============================================================================ */

export const STARFIELD_SHADER = {
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aPhase;
    attribute float aSpeed;
    attribute float aLayer;
    attribute float aHero;
    attribute vec3 aColor;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uStarIntensity;
    uniform float uTwinkleSpeed;
    uniform float uHeroGlint;
    uniform float uScroll;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vHero;
    varying float vDepthBlur;

    void main() {
      vColor = aColor;
      vHero = aHero;

      vec3 pos = position;
      float parallaxDepth = (aLayer < 0.5) ? 0.0014 : (aLayer < 1.5 ? 0.0036 : 0.0072);
      pos.y = mod(pos.y + uScroll * parallaxDepth + 42.0, 84.0) - 42.0;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      float dist = max(1.0, -mvPosition.z);

      float t = uTime * aSpeed * uTwinkleSpeed + aPhase;
      float scint = 0.62 + 0.26 * sin(t) + 0.12 * sin(t * 2.37 + aPhase * 0.5);
      float layerWeight = (aLayer < 0.5) ? 0.72 : (aLayer < 1.5 ? 0.94 : 1.12);
      vAlpha = clamp(scint * layerWeight * uStarIntensity, 0.05, 1.35);

      vDepthBlur = smoothstep(20.0, 8.5, dist);

      float heroScale = 1.0 + aHero * uHeroGlint * 0.42;
      float sizePx = aSize * heroScale * uPixelRatio * (210.0 / dist);
      gl_PointSize = clamp(sizePx, 1.0, 32.0);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vHero;
    varying float vDepthBlur;

    uniform float uHeroGlint;

    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c) * 2.0;
      if (d > 1.0) discard;

      float sharpness = mix(11.5, 5.2, vDepthBlur);
      float core = exp(-d * d * sharpness);
      float bloom = exp(-d * d * 2.6) * 0.44;

      float spikeX = exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 4.4);
      float spikeY = exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 4.4);
      float glint = (spikeX + spikeY) * vHero * (0.28 + uHeroGlint * 0.55) * (1.0 - vDepthBlur * 0.5);

      float alpha = clamp((core + bloom + glint) * vAlpha, 0.0, 1.0);
      vec3 col = mix(vColor, vec3(1.0, 0.985, 0.96), clamp(core + glint * 0.5, 0.0, 1.0));

      gl_FragColor = vec4(col, alpha);
    }
  `,
};

/* ============================================================================
   5. HALO ATMOSFÉRICO FRESNEL 3D PARA LA LUNA (CAÍDA SEDOSA SIN BORDE DURO)
   ============================================================================ */

export const MOON_ATMOSPHERE_SHADER = {
  vertexShader: /* glsl */ `
    varying vec3 vNormalWorld;
    varying vec3 vViewDir;

    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vNormalWorld = normalize(mat3(modelMatrix) * normal);
      vViewDir = normalize(cameraPosition - worldPos.xyz);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec3 vNormalWorld;
    varying vec3 vViewDir;

    uniform vec3 uSunDir;
    uniform float uMoonGlow;
    uniform float uRoseWarmth;

    void main() {
      // BackSide Fresnel: brilla en el borde lunar y se disuelve a 0 hacia el espacio exterior
      vec3 n = normalize(vNormalWorld);
      vec3 v = normalize(vViewDir);
      float ndotv = clamp(dot(-n, v), 0.0, 1.0);

      // Perfil suave que alcanza máximo justo sobre el limbo y se desvanece por completo al borde
      float limbGlow = pow(ndotv, 2.6) * 1.45;
      float sunSide = smoothstep(-0.3, 0.85, dot(n, normalize(uSunDir)));

      vec3 warmRim = vec3(0.97, 0.88, 0.74);
      vec3 roseRim = vec3(0.84, 0.52, 0.72);
      vec3 col = mix(roseRim * (0.38 + 0.35 * uRoseWarmth), warmRim, sunSide);

      float alpha = limbGlow * (0.20 + 0.65 * sunSide) * uMoonGlow * 0.68;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
    }
  `,
};

/* ============================================================================
   6. POLVO CÓSMICO FLOTANTE CON PROFUNDIDAD DE CAMPO (BOKEH SUAVE)
   ============================================================================ */

export const COSMIC_DUST_SHADER = {
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aPhase;
    attribute float aSpeed;
    attribute vec3 aColor;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uDustOpacity;
    uniform float uDustSpeed;
    uniform float uScroll;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vBokeh;

    void main() {
      vColor = aColor;

      vec3 pos = position;
      float t = uTime * 0.24 * aSpeed * uDustSpeed + aPhase;

      pos.x += sin(t * 0.72 + aPhase) * 0.95;
      pos.y += cos(t * 0.58 + aPhase * 1.3) * 0.72;
      pos.z += sin(t * 0.44 + aPhase * 0.7) * 0.55;

      pos.y = mod(pos.y + uScroll * 0.011 + 22.0, 44.0) - 22.0;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      float dist = max(1.0, -mvPosition.z);

      vBokeh = smoothstep(20.0, 7.5, dist);

      float breath = 0.5 + 0.5 * sin(t * 1.35 + aPhase);
      vAlpha = breath * uDustOpacity * (0.48 + 0.52 * (1.0 - vBokeh * 0.3));

      float sizePx = aSize * (1.0 + vBokeh * 0.9) * uPixelRatio * (190.0 / dist);
      gl_PointSize = clamp(sizePx, 2.0, 44.0);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vBokeh;

    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c) * 2.0;
      if (d > 1.0) discard;

      float sharp = exp(-d * d * 4.5);
      float softDisc = smoothstep(1.0, 0.22, d) * 0.62;
      float shape = mix(sharp, softDisc, vBokeh);

      gl_FragColor = vec4(vColor, clamp(shape * vAlpha, 0.0, 0.85));
    }
  `,
};

/* ============================================================================
   7. ONDAS LUMINOSAS MUSICALES (ESTADO 3 — SINCRONIZADAS A EVENTOS REALES)
   ============================================================================ */

export const LIGHT_WAVE_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec2 vUv;

    uniform float uProgress;
    uniform float uOpacity;
    uniform vec3 uColorA;
    uniform vec3 uColorB;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;

      float radius = mix(0.06, 0.94, uProgress);
      float ringWidth = mix(0.08, 0.16, uProgress);
      float ring = exp(-pow((r - radius) / ringWidth, 2.0));
      float innerMist = exp(-pow((r - radius * 0.84) / (ringWidth * 1.65), 2.0)) * 0.35;

      float envelope = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
      float edgeFade = 1.0 - smoothstep(0.75, 1.0, r);

      vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.85, r));
      float alpha = (ring + innerMist) * envelope * edgeFade * uOpacity;

      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.5));
    }
  `,
};
