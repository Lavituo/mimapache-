/**
 * universeTextures.js
 * Generador procedural de texturas astronómicas fotorrealistas en memoria:
 * - Mapa lunar de albedo (mares basálticos orgánicos, tierras altas moteadas, cráteres naturales y rayos)
 * - Mapa normal en espacio tangente (micro-relieve realista y bordes suaves sin aspecto caricaturesco)
 * - Mapa de rugosidad mate mineral (regolito lunar)
 * - Texturas radiales suaves para corona y bloom atmosférico lunar
 */

const fract = (x) => x - Math.floor(x);

const hash2D = (x, y) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return fract(h);
};

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const tileableNoise = (u, v, periodX, periodY) => {
  const gx = u * periodX;
  const gy = v * periodY;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;

  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % periodX) + periodX) % periodX;
  const ix1 = (ix0 + 1) % periodX;
  const iy0 = Math.max(0, Math.min(periodY, y0));
  const iy1 = Math.max(0, Math.min(periodY, y0 + 1));

  const n00 = hash2D(ix0, iy0);
  const n10 = hash2D(ix1, iy0);
  const n01 = hash2D(ix0, iy1);
  const n11 = hash2D(ix1, iy1);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
};

const tileableFbm = (u, v, basePeriodX = 6, basePeriodY = 4, octaves = 5) => {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    value += amp * tileableNoise(u, v, basePeriodX * freq, basePeriodY * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value / norm;
};

const createSeededRandom = (seed = 20211225) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/**
 * Construye texturas lunares fotorrealistas (albedo, normalMap, roughnessMap)
 * inspiradas en fotografía astronómica de alta resolución.
 */
export const createProceduralMoonTextures = (THREE, { highDetail = true } = {}) => {
  const width = highDetail ? 896 : 512;
  const height = highDetail ? 448 : 256;
  const rand = createSeededRandom(20211225);

  // Mares basálticos lunares (composición natural inspirada en la cara visible de la Luna)
  const maria = [
    { u: 0.43, v: 0.34, ru: 0.145, rv: 0.14, weight: 0.85 }, // Mare Imbrium
    { u: 0.56, v: 0.38, ru: 0.105, rv: 0.11, weight: 0.78 }, // Mare Serenitatis
    { u: 0.63, v: 0.49, ru: 0.115, rv: 0.115, weight: 0.82 }, // Mare Tranquillitatis
    { u: 0.32, v: 0.48, ru: 0.14, rv: 0.19, weight: 0.72 }, // Oceanus Procellarum
    { u: 0.46, v: 0.61, ru: 0.095, rv: 0.09, weight: 0.58 }, // Mare Nubium
    { u: 0.72, v: 0.44, ru: 0.055, rv: 0.06, weight: 0.76 }, // Mare Crisium
    { u: 0.68, v: 0.6, ru: 0.078, rv: 0.088, weight: 0.68 }, // Mare Fecunditatis
    { u: 0.52, v: 0.25, ru: 0.16, rv: 0.06, weight: 0.55 }, // Mare Frigoris
    { u: 0.15, v: 0.44, ru: 0.12, rv: 0.13, weight: 0.55 },
    { u: 0.87, v: 0.52, ru: 0.11, rv: 0.12, weight: 0.58 },
  ];

  // Cráteres naturales de profundidad sutil (cuencas poco profundas + microimpactos + rayos)
  const craterCount = highDetail ? 220 : 120;
  const craters = [
    // Cráteres icónicos con halos y rayos sutiles (estilo Tycho, Copernicus, Kepler, Aristarchus)
    { u: 0.48, v: 0.72, r: 0.022, depth: 0.085, rim: 0.065, rays: true, peak: true },
    { u: 0.41, v: 0.46, r: 0.02, depth: 0.075, rim: 0.058, rays: true, peak: true },
    { u: 0.34, v: 0.51, r: 0.015, depth: 0.062, rim: 0.046, rays: true, peak: false },
    { u: 0.58, v: 0.29, r: 0.019, depth: 0.07, rim: 0.052, rays: true, peak: true },
    { u: 0.53, v: 0.65, r: 0.024, depth: 0.072, rim: 0.052, rays: false, peak: false },
    { u: 0.47, v: 0.42, r: 0.016, depth: 0.06, rim: 0.045, rays: false, peak: false },
  ];

  for (let i = 0; i < craterCount; i += 1) {
    const tier = rand();
    const r =
      tier < 0.1
        ? 0.014 + rand() * 0.015
        : tier < 0.38
        ? 0.0065 + rand() * 0.009
        : 0.0025 + rand() * 0.0045;
    craters.push({
      u: rand(),
      v: 0.08 + rand() * 0.84,
      r,
      depth: 0.022 + r * 1.45,
      rim: 0.016 + r * 1.15,
      rays: false,
      peak: r > 0.02 && rand() > 0.55,
    });
  }

  const heightField = new Float32Array(width * height);
  const mariaMask = new Float32Array(width * height);
  const rayMask = new Float32Array(width * height);
  const mottleField = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    const latScale = Math.max(0.28, Math.sin(v * Math.PI));

    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width;
      const idx = y * width + x;

      // Múltiples escalas de ruido geológico orgánico (sin patrón repetitivo)
      const macro = tileableFbm(u, v, 5, 3, 4);
      const mid = tileableFbm(u + 0.23, v + 0.41, 14, 8, 4);
      const fine = tileableFbm(u + 0.67, v + 0.19, 36, 20, 3);
      const micro = tileableFbm(u + 0.11, v + 0.77, 84, 44, 2);

      mottleField[idx] = mid * 0.55 + fine * 0.3 + micro * 0.15;

      let h = 0.54 + (macro - 0.5) * 0.24 + (mid - 0.5) * 0.14 + (fine - 0.5) * 0.08 + (micro - 0.5) * 0.04;

      // Mares lunares deformados orgánicamente por ruido (bordes suaves y realistas)
      let mariaInfluence = 0;
      const warpU = (macro - 0.5) * 0.075 + (mid - 0.5) * 0.035;
      const warpV = (mid - 0.5) * 0.065 + (macro - 0.5) * 0.03;

      for (let m = 0; m < maria.length; m += 1) {
        const mare = maria[m];
        let du = Math.abs(u + warpU - mare.u);
        if (du > 0.5) du = 1 - du;
        const dv = v + warpV - mare.v;
        const dist = Math.hypot((du * latScale) / mare.ru, dv / mare.rv);
        if (dist < 1.35) {
          const factor = 1 - smoothstep(0.22, 1.25, dist);
          const organic = factor * (0.72 + fine * 0.42);
          mariaInfluence = Math.max(mariaInfluence, organic * mare.weight);
          h -= factor * mare.weight * 0.11;
        }
      }
      mariaMask[idx] = Math.min(1, mariaInfluence);

      // Cráteres con perfiles astronómicos sutiles
      let rays = 0;
      for (let c = 0; c < craters.length; c += 1) {
        const cr = craters[c];
        let du = u - cr.u;
        if (du > 0.5) du -= 1;
        if (du < -0.5) du += 1;
        const dv = v - cr.v;

        const scaledDu = du * latScale * 2.0;
        const dist = Math.hypot(scaledDu, dv);
        const maxR = cr.rays ? cr.r * 7.0 : cr.r * 1.75;
        if (dist > maxR) continue;

        const q = dist / cr.r;
        if (q < 1.0) {
          // Cuenca suave con fondo aplanado (cráter lunar real, no agujero cónico)
          const dish = (1 - smoothstep(0.35, 1.0, q * q)) * cr.depth;
          h -= dish;
          if (cr.peak && q < 0.25) {
            h += (1 - q / 0.25) * cr.depth * 0.45;
          }
        }
        if (q > 0.72 && q < 1.7) {
          const rim = Math.exp(-Math.pow((q - 1.06) / 0.26, 2));
          h += rim * cr.rim;
        }
        if (cr.rays && q > 0.9 && q < 6.8) {
          const angle = Math.atan2(dv, scaledDu);
          const streaks = Math.pow(
            0.5 + 0.5 * Math.sin(angle * 13 + cr.u * 21) * Math.cos(angle * 9 - 0.8),
            2.4
          );
          const radialFade = 1 - smoothstep(0.95, 6.6, q);
          rays += streaks * radialFade * (0.28 + micro * 0.18);
        }
      }

      heightField[idx] = Math.max(0, Math.min(1, h));
      rayMask[idx] = Math.min(1, rays);
    }
  }

  // Albedo + Roughness
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d');
  const albedoImg = albedoCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(width, height);

  for (let i = 0; i < width * height; i += 1) {
    const h = heightField[i];
    const m = mariaMask[i];
    const ray = rayMask[i];
    const mottle = mottleField[i];

    // Tierras altas lunares (marfil plateado-champán cálido) y mares (basalto oscuro contrastado natural)
    const highlandR = 236 + (mottle - 0.5) * 44;
    const highlandG = 228 + (mottle - 0.5) * 42;
    const highlandB = 218 + (mottle - 0.5) * 38;

    const mareR = 112 + (mottle - 0.5) * 32;
    const mareG = 107 + (mottle - 0.5) * 30;
    const mareB = 118 + (mottle - 0.5) * 32;

    const reliefShade = 0.78 + h * 0.42;
    const baseR = (highlandR * (1 - m) + mareR * m) * reliefShade + ray * 48;
    const baseG = (highlandG * (1 - m) + mareG * m) * reliefShade + ray * 45;
    const baseB = (highlandB * (1 - m) + mareB * m) * reliefShade + ray * 41;

    const p = i * 4;
    albedoImg.data[p] = Math.max(0, Math.min(255, Math.round(baseR)));
    albedoImg.data[p + 1] = Math.max(0, Math.min(255, Math.round(baseG)));
    albedoImg.data[p + 2] = Math.max(0, Math.min(255, Math.round(baseB)));
    albedoImg.data[p + 3] = 255;

    const roughVal = Math.max(218, Math.min(252, Math.round(240 - m * 14 + (mottle - 0.5) * 14)));
    roughImg.data[p] = roughVal;
    roughImg.data[p + 1] = roughVal;
    roughImg.data[p + 2] = roughVal;
    roughImg.data[p + 3] = 255;
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Normal Map calibrado (relieve realista en el terminador sin excesos de sombra)
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = width;
  normalCanvas.height = height;
  const normalCtx = normalCanvas.getContext('2d');
  const normalImg = normalCtx.createImageData(width, height);
  const bumpStrength = highDetail ? 1.55 : 1.35;

  const sampleH = (x, y) => {
    const wx = ((x % width) + width) % width;
    const wy = Math.max(0, Math.min(height - 1, y));
    return heightField[wy * width + wx];
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * bumpStrength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * bumpStrength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const p = (y * width + x) * 4;
      normalImg.data[p] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normalImg.data[p + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normalImg.data[p + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normalImg.data[p + 3] = 255;
    }
  }
  normalCtx.putImageData(normalImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.needsUpdate = true;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  return { albedoMap, normalMap, roughnessMap };
};

/**
 * Textura radial de caída exponencial suave para bloom atmosférico lunar (cero bordes duros).
 */
export const createSoftGlowTexture = (THREE, size = 256) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 250, 240, 0.92)');
  grad.addColorStop(0.22, 'rgba(242, 220, 180, 0.58)');
  grad.addColorStop(0.45, 'rgba(218, 150, 180, 0.24)');
  grad.addColorStop(0.72, 'rgba(116, 60, 138, 0.08)');
  grad.addColorStop(1.0, 'rgba(8, 9, 29, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};
