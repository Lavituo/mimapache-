/**
 * animaciones.js
 * Motor del cielo nocturno animado en Canvas + experiencia visual musical:
 * - Estrellas centelleantes con aumento suave de brillo al sonar la música
 * - Estrellas fugaces ocasionales y lluvia de estrellas para la intro musical
 * - Partículas mágicas ambientales y destellos sincronizados por temporizador
 * - Corazones flotantes suaves con límite estricto por dispositivo
 * - Mensajes románticos flotantes sin superposición ni acumulación DOM
 * - Introducción cinematográfica al reproducir por primera vez
 * - Coreografía de scroll con GSAP y respeto estricto a prefers-reduced-motion
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const FLOATING_ROMANTIC_PHRASES = Object.freeze([
    'Sos mi persona favorita',
    'Quiero seguir eligiéndote',
    'Mi corazón siempre te encuentra',
    'Cada momento con vos es especial',
    'Sos mi casualidad favorita',
    'Mi lugar favorito es a tu lado',
    'Entre millones de estrellas, te elegiría a vos',
    'Gracias por aquel sí',
  ]);

  const WHISPER_TONES = Object.freeze(['white', 'rose', 'gold']);

  const DESKTOP_ZONES = Object.freeze([
    { id: 'd-ul', x: 10.5, y: 19 },
    { id: 'd-ll', x: 11, y: 82 },
    { id: 'd-ur', x: 89.5, y: 21 },
    { id: 'd-tc', x: 50, y: 12 },
  ]);

  const COMPACT_ZONES = Object.freeze([
    { id: 'm-top', x: 50, y: 10.6 },
  ]);

  const state = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,
    dpr: 1,
    scrollY: 0,
    rafId: null,
    lastTime: 0,
    stars: [],
    shootingStars: [],
    sparkles: [],
    hearts: [],
    petals: [],
    trailSparkles: [],
    magicDust: [],
    musicGlints: [],
    starBoost: 0,
    targetStarBoost: 0,
    musicPlaying: false,
    musicIntensity: 0,
    targetMusicIntensity: 0,
    heartRainUntil: 0,
    nextShootingStarAt: 0,
    nextMusicalGlintAt: 0,
    finaleHeartInterval: null,
    skyInitialized: false,
    scrollInitialized: false,
    // Estado de frases flotantes sin superposición
    whisperTimerId: null,
    whisperPool: [],
    lastWhisperText: '',
    toneCursor: 0,
    occupiedZones: new Set(),
    activeWhispers: new Set(),
    // Estado de introducción musical única
    hasShownMusicalIntro: false,
    pendingMusicalIntro: false,
    introActive: false,
    introHideTimers: [],
    starShowerTimers: [],
  };

  const randomRange = (min, max) => min + Math.random() * (max - min);
  const isCompactDevice = () => window.innerWidth < 900;
  const isMobileCompositorMode = () => {
    const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    return window.innerWidth < 900 || (isCoarse && window.innerWidth < 1024);
  };
  const isDesktopWide = () => window.innerWidth >= 1040;
  const isWebGLUniverseActive = () =>
    Boolean(window.UniverseController && window.UniverseController.isWebGLActive()) ||
    document.body.classList.contains('has-webgl-universe');

  const createStars = () => {
    const area = state.width * state.height;
    const cap = isCompactDevice() ? 105 : 210;
    const count = Math.min(cap, Math.max(65, Math.floor(area / 7800)));
    const palette = ['#FFF8F2', '#FFF8F2', '#E8CE9B', '#F6E5C1', '#D77AA9', '#E9ACC9'];
    const depths = [0.035, 0.085, 0.165];

    state.stars = Array.from({ length: count }, () => {
      const layerIdx = Math.random() < 0.56 ? 0 : Math.random() < 0.72 ? 1 : 2;
      const depth = depths[layerIdx];
      return {
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        depth,
        driftX: (layerIdx + 1) * randomRange(0.45, 1.35),
        radius: layerIdx === 0 ? randomRange(0.5, 1.05) : layerIdx === 1 ? randomRange(0.95, 1.55) : randomRange(1.4, 2.1),
        baseAlpha: layerIdx === 0 ? randomRange(0.22, 0.56) : randomRange(0.45, 0.88),
        twinkleSpeed: randomRange(0.55, 2.1),
        twinklePhase: randomRange(0, Math.PI * 2),
        color: palette[Math.floor(Math.random() * palette.length)],
        hasCrossGlint: layerIdx === 2 && Math.random() < 0.42,
      };
    });
  };

  const spawnShootingStar = (now, options = {}) => {
    const {
      startX = randomRange(state.width * 0.16, state.width * 0.94),
      startY = randomRange(state.height * 0.04, state.height * 0.34),
      angle = randomRange(Math.PI * 0.62, Math.PI * 0.78),
      speed = randomRange(440, 700),
      length = randomRange(90, 155),
      updateSchedule = true,
    } = options;

    if (state.shootingStars.length >= 6) return;

    state.shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length,
      life: 0,
      maxLife: randomRange(0.85, 1.35),
    });

    if (updateSchedule) {
      const interval = state.musicPlaying ? randomRange(3200, 6200) : randomRange(6800, 12200);
      state.nextShootingStarAt = now + interval;
    }
  };

  /**
   * Lluvia suave de estrellas fugaces (usada durante la introducción musical).
   */
  const triggerStarShower = () => {
    if (prefersReducedMotion()) return;
    if (window.UniverseController && window.UniverseController.isWebGLActive()) {
      window.UniverseController.triggerStarShower(isCompactDevice() ? 3 : 5);
      return;
    }
    clearStarShowerTimers();

    const total = isCompactDevice() ? 4 : 6;
    for (let i = 0; i < total; i += 1) {
      const id = window.setTimeout(() => {
        spawnShootingStar(performance.now(), {
          startX: randomRange(state.width * 0.18, state.width * 0.95),
          startY: randomRange(state.height * 0.03, state.height * 0.28),
          speed: randomRange(500, 760),
          length: randomRange(105, 165),
          updateSchedule: false,
        });
      }, i * 380);
      state.starShowerTimers.push(id);
    }
  };

  const clearStarShowerTimers = () => {
    state.starShowerTimers.forEach((id) => window.clearTimeout(id));
    state.starShowerTimers = [];
  };

  const spawnMagicDust = () => {
    const cap = isCompactDevice() ? 12 : 28;
    if (state.magicDust.length >= cap) return;

    const palette = ['#E8CE9B', '#FFF8F2', '#D77AA9', '#E9ACC9'];
    state.magicDust.push({
      x: randomRange(state.width * 0.04, state.width * 0.96),
      y: randomRange(state.height * 0.12, state.height * 1.02),
      radius: randomRange(1.1, 2.8),
      vx: randomRange(-8, 8),
      vy: randomRange(-22, -9),
      swayPhase: randomRange(0, Math.PI * 2),
      swaySpeed: randomRange(0.6, 1.4),
      life: 0,
      maxLife: randomRange(4.8, 8.6),
      peakAlpha: randomRange(0.24, 0.58),
      color: palette[Math.floor(Math.random() * palette.length)],
    });
  };

  const spawnMusicalGlint = (now) => {
    const cap = isCompactDevice() ? 4 : 8;
    if (state.musicGlints.length >= cap) return;

    const palette = ['#E8CE9B', '#D77AA9', '#FFF8F2'];
    state.musicGlints.push({
      x: randomRange(state.width * 0.08, state.width * 0.92),
      y: randomRange(state.height * 0.1, state.height * 0.86),
      maxSize: randomRange(6, 12),
      life: 0,
      maxLife: randomRange(1.1, 1.65),
      color: palette[Math.floor(Math.random() * palette.length)],
    });

    // Temporizador visual controlado (no simula análisis espectral de audio)
    state.nextMusicalGlintAt = now + randomRange(1050, 1750);
  };

  const spawnFloatingHeart = ({ fromTop = false, boosted = false } = {}) => {
    const maxHearts = isCompactDevice() ? (boosted ? 20 : 7) : (boosted ? 34 : 15);
    if (state.hearts.length >= maxHearts) return;

    const palette = ['#D77AA9', '#E9ACC9', '#E8CE9B', '#FFF8F2'];
    state.hearts.push({
      x: randomRange(state.width * 0.06, state.width * 0.94),
      y: fromTop ? randomRange(-40, -10) : state.height + randomRange(10, 42),
      size: randomRange(7, boosted ? 14 : 12),
      vy: fromTop ? randomRange(52, 114) : randomRange(-38, -18),
      vx: randomRange(-10, 10),
      swayAmp: randomRange(12, 28),
      swayFreq: randomRange(0.75, 1.55),
      phase: randomRange(0, Math.PI * 2),
      alpha: randomRange(0.28, boosted ? 0.72 : 0.54),
      rotation: randomRange(-0.24, 0.24),
      color: palette[Math.floor(Math.random() * palette.length)],
      fromTop,
      musicBound: !fromTop && !boosted,
    });
  };

  const drawHeartPath = (ctx, x, y, size, rotation) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.beginPath();
    const topCurveHeight = size * 0.32;
    ctx.moveTo(0, topCurveHeight);
    ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
    ctx.bezierCurveTo(-size / 2, (size + topCurveHeight) / 2, 0, (size + topCurveHeight) / 1.15, 0, size);
    ctx.bezierCurveTo(0, (size + topCurveHeight) / 1.15, size / 2, (size + topCurveHeight) / 2, size / 2, topCurveHeight);
    ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawDiamondGlint = (ctx, x, y, size, alpha, color) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  /* Pétalos de rosa sedosos con caída orgánica 3D */
  const spawnRosePetal = (fromTop = true) => {
    const cap = isCompactDevice() ? 5 : 16;
    if (state.petals.length >= cap) return;

    const palette = ['#FFB6D5', '#FF7DB4', '#FFD6E8', '#D8B4FE', '#F6D3C4'];
    state.petals.push({
      x: randomRange(-20, state.width + 20),
      y: fromTop ? randomRange(-40, -10) : randomRange(0, state.height),
      size: randomRange(5.5, isCompactDevice() ? 9.5 : 12.5),
      vx: randomRange(-14, 20),
      vy: randomRange(18, 40),
      rot: randomRange(0, Math.PI * 2),
      rotSpeed: randomRange(-1.1, 1.1),
      flipPhase: randomRange(0, Math.PI * 2),
      flipSpeed: randomRange(1.2, 2.4),
      swayPhase: randomRange(0, Math.PI * 2),
      swayAmp: randomRange(14, 34),
      alpha: randomRange(0.28, 0.56),
      color: palette[Math.floor(Math.random() * palette.length)],
    });
  };

  const drawRosePetal = (ctx, p, timeSec) => {
    const scaleY = 0.45 + 0.55 * Math.abs(Math.cos(timeSec * p.flipSpeed + p.flipPhase));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, scaleY);
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.65, p.size * 0.9, p.size * 0.55, 0, p.size);
    ctx.bezierCurveTo(-p.size * 0.9, p.size * 0.55, -p.size * 0.85, -p.size * 0.65, 0, -p.size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const spawnTrailSparkle = (x, y) => {
    if (state.trailSparkles.length >= 28) return;
    const palette = ['#FFB6D5', '#FFF6FA', '#D8B4FE', '#FF7DB4'];
    state.trailSparkles.push({
      x: x + randomRange(-5, 5),
      y: y + randomRange(-5, 5),
      vx: randomRange(-14, 14),
      vy: randomRange(-24, -4),
      size: randomRange(3.2, 6.4),
      life: 0,
      maxLife: randomRange(0.45, 0.85),
      color: palette[Math.floor(Math.random() * palette.length)],
    });
  };

  const resizeCanvas = () => {
    if (!state.canvas) return;
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    // En móviles capear DPR a 1 reduce 4x el fill-rate de Canvas2D liberando GPU para el audio
    state.dpr = isCompactDevice() ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    state.canvas.width = Math.floor(state.width * state.dpr);
    state.canvas.height = Math.floor(state.height * state.dpr);
    state.ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    createStars();
    if (prefersReducedMotion()) {
      drawStaticSky();
    }
  };

  const drawStaticSky = () => {
    const { ctx, width, height, stars } = state;
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Cuando el universo WebGL 3D está activo, él renderiza la escena estática sin duplicar estrellas 2D
    if (isWebGLUniverseActive()) {
      return;
    }

    const staticBoost = state.musicPlaying ? 1.28 : 1;
    for (const star of stars) {
      ctx.globalAlpha = Math.min(1, star.baseAlpha * staticBoost);
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const tickSky = (timestamp) => {
    if (prefersReducedMotion()) {
      drawStaticSky();
      state.rafId = null;
      return;
    }

    // En móviles correr Canvas2D a ~30fps ahorra 50% de CPU/GPU sin perder fluidez visual
    if (isCompactDevice() && state.lastTime && timestamp - state.lastTime < 32) {
      state.rafId = window.requestAnimationFrame(tickSky);
      return;
    }

    const dt = state.lastTime ? Math.min(0.05, (timestamp - state.lastTime) / 1000) : 0.016;
    state.lastTime = timestamp;

    const { ctx, width, height } = state;
    ctx.clearRect(0, 0, width, height);

    // Transición progresiva del brillo estelar (bienvenida + estado de reproducción)
    state.starBoost += (state.targetStarBoost - state.starBoost) * Math.min(1, dt * 2.3);
    if (state.targetStarBoost > 0.25 && state.starBoost > state.targetStarBoost - 0.05) {
      state.targetStarBoost = 0.24;
    }

    // Intensidad musical suave: sube progresivamente al reproducir, baja lentamente al pausar
    const rampSpeed = state.targetMusicIntensity > state.musicIntensity ? 1.15 : 0.72;
    state.musicIntensity += (state.targetMusicIntensity - state.musicIntensity) * Math.min(1, dt * rampSpeed);
    if (state.targetMusicIntensity === 0 && state.musicIntensity < 0.01) {
      state.musicIntensity = 0;
    }

    const timeSec = timestamp * 0.001;
    const musicBoost = state.musicIntensity;
    const webglActive = isWebGLUniverseActive();

    // Cuando WebGL 3D renderiza galaxia, estrellas, polvo y cometas, evitar duplicación en Canvas2D
    if (!webglActive) {
      // 1. Estrellas centelleantes en 3 capas de profundidad y paralaje
      const scrollOffset = state.scrollY || 0;
      for (const star of state.stars) {
        star.x += star.driftX * dt;
        if (star.x > width + 6) star.x = -6;

        const wrappedY = (((star.y - scrollOffset * star.depth) % height) + height) % height;
        const twinkleSpeed = star.twinkleSpeed * (1 + musicBoost * 0.25);
        const twinkle = 0.55 + 0.45 * Math.sin(timeSec * twinkleSpeed + star.twinklePhase);
        const boostFactor = 1 + state.starBoost * 0.78 + musicBoost * 0.42;
        const alpha = Math.min(1, star.baseAlpha * twinkle * boostFactor);
        const r = star.radius * (1 + state.starBoost * 0.3 + musicBoost * 0.16);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, wrappedY, r, 0, Math.PI * 2);
        ctx.fill();

        if (star.hasCrossGlint && alpha > 0.56) {
          const glint = r * (4.1 + musicBoost * 1.4);
          ctx.strokeStyle = star.color;
          ctx.lineWidth = 0.65;
          ctx.globalAlpha = alpha * (0.42 + musicBoost * 0.22);
          ctx.beginPath();
          ctx.moveTo(star.x - glint, wrappedY);
          ctx.lineTo(star.x + glint, wrappedY);
          ctx.moveTo(star.x, wrappedY - glint);
          ctx.lineTo(star.x, wrappedY + glint);
          ctx.stroke();
        }
      }

      // 2. Partículas mágicas ambientales (activas con música, se atenúan al pausar)
      if (state.musicPlaying && Math.random() < (isCompactDevice() ? 0.08 : 0.16)) {
        spawnMagicDust();
      }

      for (let i = state.magicDust.length - 1; i >= 0; i -= 1) {
        const d = state.magicDust[i];
        d.life += dt;
        d.y += d.vy * dt;
        d.x += (d.vx + Math.sin(timeSec * d.swaySpeed + d.swayPhase) * 10) * dt;

        const progress = d.life / d.maxLife;
        if (progress >= 1 || d.y < -20 || (!state.musicPlaying && musicBoost < 0.015)) {
          state.magicDust.splice(i, 1);
          continue;
        }

        const envelope = Math.sin(progress * Math.PI);
        const alpha = d.peakAlpha * envelope * Math.max(0.05, musicBoost);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Pequeños destellos sincronizados visualmente durante la reproducción
      if (state.musicPlaying) {
        if (!state.nextMusicalGlintAt) {
          state.nextMusicalGlintAt = timestamp + 900;
        }
        if (timestamp >= state.nextMusicalGlintAt) {
          spawnMusicalGlint(timestamp);
        }
      }

      for (let i = state.musicGlints.length - 1; i >= 0; i -= 1) {
        const g = state.musicGlints[i];
        g.life += dt;
        const progress = g.life / g.maxLife;
        if (progress >= 1 || (!state.musicPlaying && musicBoost < 0.02)) {
          state.musicGlints.splice(i, 1);
          continue;
        }

        const pulse = Math.sin(progress * Math.PI);
        const size = g.maxSize * (0.35 + pulse * 0.65);
        const alpha = pulse * 0.78 * Math.max(0.1, musicBoost);
        drawDiamondGlint(ctx, g.x, g.y, size, alpha, g.color);
      }

      // 4. Estrellas fugaces ocasionales (más vivas con la canción, serenas en reposo)
      if (!state.nextShootingStarAt) {
        state.nextShootingStarAt = timestamp + 2400;
      }
      if (timestamp >= state.nextShootingStarAt && state.shootingStars.length < 2) {
        spawnShootingStar(timestamp);
      }

      for (let i = state.shootingStars.length - 1; i >= 0; i -= 1) {
        const s = state.shootingStars[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const progress = s.life / s.maxLife;
        if (progress >= 1 || s.x < -180 || s.y > height + 180) {
          state.shootingStars.splice(i, 1);
          continue;
        }

        const fade = Math.sin(progress * Math.PI);
        const speedMag = Math.hypot(s.vx, s.vy) || 1;
        const tailX = s.x - (s.vx / speedMag) * s.length;
        const tailY = s.y - (s.vy / speedMag) * s.length;

        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 248, 232, ${0.95 * fade})`);
        grad.addColorStop(0.35, `rgba(244, 223, 168, ${0.58 * fade})`);
        grad.addColorStop(1, 'rgba(255, 133, 179, 0)');

        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 250, 240, ${fade})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Corazones flotantes suaves (lluvia en bienvenida o ambiente musical)
    const isHeartRain = timestamp < state.heartRainUntil;
    if (isHeartRain && Math.random() < (isCompactDevice() ? 0.16 : 0.28)) {
      spawnFloatingHeart({ fromTop: true, boosted: true });
    } else if (state.musicPlaying && Math.random() < (isCompactDevice() ? 0.032 : 0.062)) {
      spawnFloatingHeart({ fromTop: false, boosted: false });
    }

    for (let i = state.hearts.length - 1; i >= 0; i -= 1) {
      const h = state.hearts[i];
      h.y += h.vy * dt;
      const swayX = Math.sin(timeSec * h.swayFreq + h.phase) * h.swayAmp * dt;
      h.x += h.vx * dt + swayX;

      const outOfBounds = h.fromTop ? h.y > height + 36 : h.y < -36;
      if (outOfBounds || (h.musicBound && !state.musicPlaying && musicBoost < 0.02)) {
        state.hearts.splice(i, 1);
        continue;
      }

      const intensityScale = h.musicBound ? Math.max(0.06, musicBoost) : 1;
      ctx.globalAlpha = h.alpha * intensityScale;
      ctx.fillStyle = h.color;
      drawHeartPath(ctx, h.x, h.y, h.size, h.rotation);
    }

    // 5b. Pétalos de rosa sedosos cayendo suavemente en primer plano atmosférico
    if (Math.random() < (isCompactDevice() ? 0.024 : 0.048)) {
      spawnRosePetal(true);
    }

    for (let i = state.petals.length - 1; i >= 0; i -= 1) {
      const p = state.petals[i];
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(timeSec * 0.9 + p.swayPhase) * p.swayAmp) * dt;
      p.rot += p.rotSpeed * dt;

      if (p.y > height + 36 || p.x < -60 || p.x > width + 60) {
        state.petals.splice(i, 1);
        continue;
      }

      drawRosePetal(ctx, p, timeSec);
    }

    // 5c. Estela mágica del cursor (destellos de diamante rosa-perla)
    for (let i = state.trailSparkles.length - 1; i >= 0; i -= 1) {
      const ts = state.trailSparkles[i];
      ts.life += dt;
      if (ts.life >= ts.maxLife) {
        state.trailSparkles.splice(i, 1);
        continue;
      }
      ts.x += ts.vx * dt;
      ts.y += ts.vy * dt;
      const progress = ts.life / ts.maxLife;
      const alpha = (1 - progress) * 0.78;
      const size = ts.size * (1 - progress * 0.45);
      drawDiamondGlint(ctx, ts.x, ts.y, size, alpha, ts.color);
    }

    // 6. Destellos mágicos de interacción directa
    for (let i = state.sparkles.length - 1; i >= 0; i -= 1) {
      const sp = state.sparkles[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        state.sparkles.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.97;
      sp.vy *= 0.97;

      const alpha = (1 - sp.life / sp.maxLife) * sp.alpha;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    state.rafId = window.requestAnimationFrame(tickSky);
  };

  /* =========================================================================
     SISTEMA DE MENSAJES ROMÁNTICOS FLOTANTES (SIN SUPERPOSICIÓN NI ACUMULACIÓN)
     ========================================================================= */

  const refillWhisperPool = () => {
    state.whisperPool = FLOATING_ROMANTIC_PHRASES.filter((text) => text !== state.lastWhisperText);
    for (let i = state.whisperPool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.whisperPool[i], state.whisperPool[j]] = [state.whisperPool[j], state.whisperPool[i]];
    }
  };

  const getAvailableWhisperZone = () => {
    const zones = isDesktopWide() ? DESKTOP_ZONES : COMPACT_ZONES;
    const free = zones.filter((zone) => !state.occupiedZones.has(zone.id));
    if (!free.length) return null;
    return free[Math.floor(Math.random() * free.length)];
  };

  const removeWhisperNode = (record) => {
    if (!record || record.removed) return;
    record.removed = true;
    window.clearTimeout(record.leaveTimer);
    window.clearTimeout(record.cleanupTimer);
    state.occupiedZones.delete(record.zoneId);
    state.activeWhispers.delete(record);
    if (record.node && record.node.parentNode) {
      record.node.remove();
    }
  };

  const spawnFloatingWhisper = () => {
    const layer = document.getElementById('floating-phrases-layer');
    if (!layer || !state.musicPlaying || state.introActive) return;
    if (
      document.body.classList.contains('is-pre-entry') ||
      document.body.classList.contains('modal-open') ||
      document.body.classList.contains('is-lyrics-focus')
    ) {
      return;
    }

    const maxConcurrent = isDesktopWide() ? 2 : 1;
    if (state.activeWhispers.size >= maxConcurrent) return;

    const zone = getAvailableWhisperZone();
    if (!zone) return;

    if (!state.whisperPool.length) {
      refillWhisperPool();
    }

    const phrase = state.whisperPool.pop();
    if (!phrase) return;
    state.lastWhisperText = phrase;

    const tone = WHISPER_TONES[state.toneCursor % WHISPER_TONES.length];
    state.toneCursor += 1;

    const node = document.createElement('p');
    node.className = `floating-whisper floating-whisper--${tone}`;
    node.textContent = phrase;

    // Micro-variación controlada dentro de su zona segura para naturalidad sin solaparse
    const jitterX = isDesktopWide() ? randomRange(-1.8, 1.8) : 0;
    const jitterY = isDesktopWide() ? randomRange(-2.2, 2.2) : randomRange(-0.8, 0.8);
    node.style.left = `${zone.x + jitterX}%`;
    node.style.top = `${zone.y + jitterY}%`;

    layer.appendChild(node);
    state.occupiedZones.add(zone.id);

    const record = {
      node,
      zoneId: zone.id,
      removed: false,
      leaveTimer: null,
      cleanupTimer: null,
    };
    state.activeWhispers.add(record);

    // Aparición progresiva
    window.requestAnimationFrame(() => {
      if (!record.removed) {
        node.classList.add('is-visible');
      }
    });

    const holdDuration = prefersReducedMotion() ? 4200 : 4400;
    const fadeDuration = prefersReducedMotion() ? 180 : 1250;

    record.leaveTimer = window.setTimeout(() => {
      if (record.removed) return;
      node.classList.remove('is-visible');
      node.classList.add('is-leaving');
      record.cleanupTimer = window.setTimeout(() => removeWhisperNode(record), fadeDuration);
    }, holdDuration);
  };

  const startFloatingPhrases = () => {
    if (state.whisperTimerId !== null) return;
    if (!state.whisperPool.length) refillWhisperPool();

    const intervalMs = isDesktopWide() ? 3900 : 6200;

    // Programar primer susurro suave sin pisar la introducción musical
    const initialDelay = state.introActive || state.pendingMusicalIntro ? 5600 : 1400;
    state.whisperTimerId = window.setTimeout(() => {
      if (!state.musicPlaying) {
        state.whisperTimerId = null;
        return;
      }
      spawnFloatingWhisper();
      state.whisperTimerId = window.setInterval(spawnFloatingWhisper, intervalMs);
    }, initialDelay);
  };

  const stopFloatingPhrases = () => {
    if (state.whisperTimerId !== null) {
      window.clearTimeout(state.whisperTimerId);
      window.clearInterval(state.whisperTimerId);
      state.whisperTimerId = null;
    }

    // Desvanecer suavemente los mensajes activos y limpiar el DOM sin acumulación
    state.activeWhispers.forEach((record) => {
      window.clearTimeout(record.leaveTimer);
      window.clearTimeout(record.cleanupTimer);
      if (record.node) {
        record.node.classList.remove('is-visible');
        record.node.classList.add('is-leaving');
      }
      record.cleanupTimer = window.setTimeout(
        () => removeWhisperNode(record),
        prefersReducedMotion() ? 120 : 950
      );
    });
  };

  /* =========================================================================
     INTRODUCCIÓN CINEMATOGRÁFICA DE PRIMERA REPRODUCCIÓN
     ========================================================================= */

  const clearIntroTimers = () => {
    state.introHideTimers.forEach((id) => window.clearTimeout(id));
    state.introHideTimers = [];
  };

  const hideMusicalIntro = () => {
    clearIntroTimers();
    state.pendingMusicalIntro = false;
    state.introActive = false;
    const introEl = document.getElementById('musical-intro');
    if (introEl) {
      introEl.classList.remove('is-visible');
      introEl.hidden = true;
    }
  };

  const playMusicalIntro = () => {
    if (state.hasShownMusicalIntro) return;

    // Si LyricsExperience ya está presentando el primer fragmento autorizado al inicio, cederle protagonismo
    if (window.LyricsExperience && window.LyricsExperience.getState().isActive) {
      state.hasShownMusicalIntro = true;
      state.pendingMusicalIntro = false;
      return;
    }
    if (window.lyricsData && window.lyricsData.findMomentAtTime(0)) {
      state.hasShownMusicalIntro = true;
      state.pendingMusicalIntro = false;
      return;
    }

    // Si el Hero aún espera la entrada cinematográfica, aguardar a que comience el recorrido
    if (document.body.classList.contains('is-pre-entry')) {
      state.pendingMusicalIntro = true;
      return;
    }

    const introEl = document.getElementById('musical-intro');
    if (!introEl) return;

    state.hasShownMusicalIntro = true;
    state.pendingMusicalIntro = false;
    state.introActive = true;

    clearIntroTimers();
    triggerStarShower();

    if (!prefersReducedMotion()) {
      burstSparklesAt(window.innerWidth * 0.5, window.innerHeight * 0.44, 20);
    }

    introEl.hidden = false;
    window.requestAnimationFrame(() => {
      introEl.classList.add('is-visible');
    });

    const visibleMs = prefersReducedMotion() ? 3800 : 4300;
    const hideFadeMs = prefersReducedMotion() ? 120 : 800;

    const fadeTimer = window.setTimeout(() => {
      introEl.classList.remove('is-visible');
      const cleanupTimer = window.setTimeout(() => {
        introEl.hidden = true;
        state.introActive = false;
        // Lanzar el primer mensaje flotante poco después de cerrar la introducción
        if (state.musicPlaying) {
          spawnFloatingWhisper();
        }
      }, hideFadeMs);
      state.introHideTimers.push(cleanupTimer);
    }, visibleMs);

    state.introHideTimers.push(fadeTimer);
  };

  /* =========================================================================
     GESTIÓN DEL FONDO AUDIOVISUAL (VIDEO MP4 EN BUCLE + POSTER ALTERNATIVO)
     ========================================================================= */

  const initSpaceMediaBackdrop = () => {
    const mediaWrap = document.getElementById('cosmos-media');
    const posterImg = document.getElementById('space-bg-poster');
    const bgVideo = document.getElementById('space-bg-video');
    if (!mediaWrap) return;

    const markPosterReady = () => {
      mediaWrap.classList.add('has-poster');
      document.body.classList.add('has-cinematic-backdrop');
    };

    if (posterImg) {
      if (posterImg.complete && posterImg.naturalWidth > 0) {
        markPosterReady();
      } else {
        posterImg.addEventListener('load', markPosterReady, { once: true });
        posterImg.addEventListener(
          'error',
          () => {
            posterImg.hidden = true;
          },
          { once: true }
        );
      }
    }

    if (!bgVideo) return;

    const syncVideoPlayback = () => {
      if (prefersReducedMotion() || document.hidden) {
        bgVideo.pause();
        mediaWrap.classList.remove('is-video-ready');
        return;
      }

      if (bgVideo.readyState >= 2) {
        mediaWrap.classList.add('is-video-ready');
        document.body.classList.add('has-cinematic-backdrop');
        const playPromise = bgVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Si el navegador bloquea autoplay de video silencioso, se mantiene el poster hiperrealista
            mediaWrap.classList.remove('is-video-ready');
          });
        }
      }
    };

    bgVideo.addEventListener('loadeddata', syncVideoPlayback);
    bgVideo.addEventListener('canplay', syncVideoPlayback);
    bgVideo.addEventListener('error', () => {
      // Si assets/videos/space-background.mp4 aún no está presente, mantener el poster sin errores visuales
      mediaWrap.classList.remove('is-video-ready');
    });

    if (prefersReducedMotion()) {
      bgVideo.pause();
      bgVideo.preload = 'none';
    }

    document.addEventListener('visibilitychange', syncVideoPlayback);

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', syncVideoPlayback);
    }
  };

  /* =========================================================================
     CONTROL PÚBLICO DEL AMBIENTE MUSICAL Y CIELO
     ========================================================================= */

  const initSky = () => {
    if (state.skyInitialized) return;
    state.skyInitialized = true;

    const mobileMode = isMobileCompositorMode();
    if (mobileMode && document.body) {
      document.body.classList.add('is-mobile-compositor');
    }

    const progressBar = document.getElementById('scroll-progress-bar');
    let cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const refreshScrollBounds = () => {
      cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    state.refreshScrollBounds = refreshScrollBounds;

    // En modo móvil compositor: CERO bucle Canvas2D / WebGL en JS para audio 100% continuo y scroll fluido
    if (mobileMode) {
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(refreshScrollBounds, 200);
      });

      if (progressBar && !prefersReducedMotion()) {
        let ticking = false;
        window.addEventListener(
          'scroll',
          () => {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(() => {
              const ratio = Math.min(1, Math.max(0, window.scrollY / cachedMaxScroll));
              progressBar.style.transform = `scaleX(${ratio.toFixed(3)})`;
              ticking = false;
            });
          },
          { passive: true }
        );
      }

      window.addEventListener(
        'pagehide',
        () => {
          stopFloatingPhrases();
          stopFinaleHearts();
          clearStarShowerTimers();
          state.introHideTimers.forEach((id) => window.clearTimeout(id));
          state.introHideTimers = [];
        },
        { once: true }
      );
      return;
    }

    initSpaceMediaBackdrop();
    state.canvas = document.getElementById('sky-canvas');
    if (!state.canvas) return;
    state.ctx = state.canvas.getContext('2d');
    if (!state.ctx) return;

    resizeCanvas();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeCanvas();
        refreshScrollBounds();
      }, 150);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      } else if (!document.hidden && !state.rafId && !prefersReducedMotion()) {
        state.lastTime = 0;
        state.rafId = window.requestAnimationFrame(tickSky);
      }
    });

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', () => {
        if (prefersReducedMotion()) {
          if (state.rafId) {
            window.cancelAnimationFrame(state.rafId);
            state.rafId = null;
          }
          drawStaticSky();
        } else if (!state.rafId) {
          state.lastTime = 0;
          state.rafId = window.requestAnimationFrame(tickSky);
        }
      });
    }

    if (prefersReducedMotion()) {
      drawStaticSky();
    } else {
      state.rafId = window.requestAnimationFrame(tickSky);
    }

    // Si WebGL 3D termina de montarse después del primer pintado 2D, limpiar estrellas duplicadas
    window.addEventListener(
      'universe:ready',
      () => {
        if (prefersReducedMotion() || !state.rafId) {
          drawStaticSky();
        }
      },
      { once: true }
    );

    const moonEl = document.getElementById('celestial-moon');
    const farRidge = document.querySelector('.mountain-layer--far');
    const midRidge = document.querySelector('.mountain-layer--mid');
    const nearRidge = document.querySelector('.mountain-layer--near');

    // Sembrar pétalos iniciales para atmósfera inmediata
    if (!prefersReducedMotion()) {
      for (let i = 0; i < 9; i += 1) {
        spawnRosePetal(false);
      }
    }

    if (!prefersReducedMotion()) {
      let ticking = false;
      window.addEventListener(
        'scroll',
        () => {
          state.scrollY = window.scrollY;
          if (ticking) return;
          ticking = true;
          window.requestAnimationFrame(() => {
            const sy = window.scrollY;
            const capped = Math.min(sy, window.innerHeight * 1.2);
            if (moonEl) moonEl.style.transform = `translate3d(0, ${capped * 0.22}px, 0)`;
            if (farRidge) farRidge.style.transform = `translate3d(0, ${capped * 0.14}px, 0)`;
            if (midRidge) midRidge.style.transform = `translate3d(0, ${capped * 0.08}px, 0)`;
            if (nearRidge) nearRidge.style.transform = `translate3d(0, ${capped * 0.03}px, 0)`;
            if (progressBar) {
              const ratio = Math.min(1, Math.max(0, sy / cachedMaxScroll));
              progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
            }
            ticking = false;
          });
        },
        { passive: true }
      );

      // Estela mágica del cursor + micro-chispas en clics (solo puntero fino en escritorio)
      const isFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
      if (isFinePointer) {
        let lastTrailAt = 0;
        window.addEventListener(
          'pointermove',
          (event) => {
            const now = performance.now();
            if (now - lastTrailAt < 38) return;
            lastTrailAt = now;
            spawnTrailSparkle(event.clientX, event.clientY);
          },
          { passive: true }
        );
      }

      document.addEventListener(
        'click',
        (event) => {
          if (event.clientX || event.clientY) {
            burstSparklesAt(event.clientX, event.clientY, isCompactDevice() ? 6 : 10);
          }
        },
        { passive: true }
      );

      initInteractiveMotion();
    }

    // Limpieza determinista de loops y temporizadores al abandonar la página
    window.addEventListener(
      'pagehide',
      () => {
        if (state.rafId) {
          window.cancelAnimationFrame(state.rafId);
          state.rafId = null;
        }
        stopFloatingPhrases();
        stopFinaleHearts();
        clearStarShowerTimers();
        state.introHideTimers.forEach((id) => window.clearTimeout(id));
        state.introHideTimers = [];
      },
      { once: true }
    );
  };

  const boostStars = () => {
    state.targetStarBoost = 1.45;
  };

  const triggerHeartRain = (durationMs = 4600) => {
    if (prefersReducedMotion()) return;
    state.heartRainUntil = performance.now() + durationMs;
    const initialBurst = isCompactDevice() ? 8 : 14;
    for (let i = 0; i < initialBurst; i += 1) {
      spawnFloatingHeart({ fromTop: true, boosted: true });
    }
  };

  const setMusicPlaying = (playing) => {
    const isNowPlaying = Boolean(playing);
    state.musicPlaying = isNowPlaying;
    state.targetMusicIntensity = isNowPlaying ? 1 : 0;

    document.body.classList.toggle('is-music-playing', isNowPlaying);

    // Sincronizar el Estado 3 — NUESTRA CANCIÓN en el universo 3D (con transición progresiva)
    if (window.UniverseController) {
      window.UniverseController.setSongPlaying(isNowPlaying);
    }

    if (prefersReducedMotion()) {
      drawStaticSky();
    }

    if (isNowPlaying) {
      state.nextMusicalGlintAt = performance.now() + 750;
      if (!prefersReducedMotion()) {
        for (let i = 0; i < (isCompactDevice() ? 4 : 8); i += 1) {
          spawnMagicDust();
        }
      }
      startFloatingPhrases();
    } else {
      stopFloatingPhrases();
    }
  };

  const burstSparklesAt = (clientX, clientY, count = 18) => {
    if (prefersReducedMotion()) return;
    const palette = ['#E8CE9B', '#D77AA9', '#FFF8F2', '#E9ACC9'];
    const safeCount = isCompactDevice() ? Math.min(count, 12) : count;

    for (let i = 0; i < safeCount; i += 1) {
      const angle = randomRange(0, Math.PI * 2);
      const speed = randomRange(40, 175);
      state.sparkles.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        radius: randomRange(1.2, 2.7),
        alpha: randomRange(0.7, 1),
        life: 0,
        maxLife: randomRange(0.6, 1.15),
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  };

  const playWelcomeTransition = (onMidpointReveal) => {
    const mainEl = document.getElementById('experiencia-principal');
    const headerEl = document.getElementById('site-header');
    const playerEl = document.getElementById('music-player');
    const historiaEl = document.getElementById('historia');

    boostStars();
    triggerHeartRain(4800);
    triggerStarShower();

    // Evolucionar el universo del ESTADO 1 (BIENVENIDA) al ESTADO 2 (DESCUBRIENDO NUESTRA HISTORIA)
    if (window.UniverseController) {
      window.UniverseController.setState('story');
    }

    document.body.classList.remove('is-pre-entry');
    if (mainEl) {
      mainEl.removeAttribute('aria-hidden');
    }
    if (headerEl) {
      headerEl.classList.add('is-visible');
      headerEl.removeAttribute('aria-hidden');
    }
    if (playerEl) {
      playerEl.classList.remove('is-hidden');
    }

    initScrollReveal();
    if (typeof state.refreshScrollBounds === 'function') {
      window.setTimeout(state.refreshScrollBounds, 120);
    }

    if (typeof onMidpointReveal === 'function') {
      onMidpointReveal();
    }

    // Deslizamiento cinematográfico desde el paisaje lunar hacia el comienzo de la historia
    if (historiaEl) {
      window.setTimeout(() => {
        historiaEl.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }, prefersReducedMotion() ? 20 : 280);
    }

    if (state.pendingMusicalIntro && !state.hasShownMusicalIntro) {
      window.setTimeout(playMusicalIntro, 720);
    }
  };

  const initScrollReveal = () => {
    if (state.scrollInitialized) return;
    state.scrollInitialized = true;

    const constellationSvg = document.getElementById('heart-constellation');
    const finaleSection = document.getElementById('cierre');

    if (finaleSection && constellationSvg) {
      if (prefersReducedMotion()) {
        constellationSvg.classList.add('is-drawn');
      } else if ('IntersectionObserver' in window) {
        const finaleObserver = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                constellationSvg.classList.add('is-drawn');
                startFinaleHearts();
                if (window.UniverseController) {
                  window.UniverseController.setFinaleSectionVisible(true);
                }
              } else {
                stopFinaleHearts();
                if (window.UniverseController) {
                  window.UniverseController.setFinaleSectionVisible(false);
                }
              }
            }
          },
          { threshold: 0.25 }
        );
        finaleObserver.observe(finaleSection);
      } else {
        constellationSvg.classList.add('is-drawn');
      }
    }

    // En móviles usar modo ultra-fluido sin GSAP ScrollTrigger pesado que congele el scroll táctil
    if (isMobileCompositorMode() || prefersReducedMotion() || typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') {
      return;
    }

    window.gsap.registerPlugin(window.ScrollTrigger);

    const blocks = document.querySelectorAll('.reveal-block');
    blocks.forEach((block) => {
      window.gsap.from(block, {
        y: 26,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: block,
          start: 'top 86%',
          once: true,
        },
      });
    });

    const groups = document.querySelectorAll('.reveal-stagger');
    groups.forEach((group) => {
      const children = Array.from(group.children);
      if (!children.length) return;
      window.gsap.from(children, {
        y: 28,
        opacity: 0,
        duration: 0.78,
        stagger: 0.11,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: group,
          start: 'top 84%',
          once: true,
        },
      });
    });

    // Paralaje delicado en escritorio para las fotografías suspendidas
    if (isDesktopWide()) {
      const plates = document.querySelectorAll('.cinema-plate[data-parallax-speed]');
      plates.forEach((plate) => {
        const speed = Number(plate.dataset.parallaxSpeed) || 0;
        if (!speed) return;
        window.gsap.to(plate, {
          y: speed,
          ease: 'none',
          scrollTrigger: {
            trigger: '#galeria',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.8,
          },
        });
      });
    }

    // Coreografía escalonada diferenciada: cronómetro de 6 dígitos con resorte
    const chronoUnits = document.querySelectorAll('.celestial-chronometer .chrono-unit');
    if (chronoUnits.length) {
      window.gsap.from(chronoUnits, {
        y: 24,
        scale: 0.9,
        opacity: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: 'back.out(1.4)',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.celestial-chronometer',
          start: 'top 84%',
          once: true,
        },
      });
    }

    // Coreografía editorial de fotografías: desenfoque sutil -> foco en cascada
    const photoPlates = document.querySelectorAll('.cinema-gallery .cinema-plate');
    if (photoPlates.length) {
      window.gsap.from(photoPlates, {
        y: 38,
        scale: 0.94,
        opacity: 0,
        duration: 0.92,
        stagger: 0.14,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.cinema-gallery',
          start: 'top 82%',
          once: true,
        },
      });
    }

    // Hitos astronómicos en cascada elástica
    const milestoneNodes = document.querySelectorAll('.counter-milestones-list .milestone-node');
    if (milestoneNodes.length) {
      window.gsap.from(milestoneNodes, {
        y: 18,
        scale: 0.95,
        opacity: 0,
        duration: 0.62,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.counter-milestones-list',
          start: 'top 86%',
          once: true,
        },
      });
    }

    window.ScrollTrigger.refresh();
  };

  /**
   * Microinteracciones físicas de alta costura (solo en escritorio con puntero fino):
   * - Tilt 3D + brillo especular rosa-perla en fotografías y retrato final
   * - Atracción magnética suave en los botones principales
   */
  const initInteractiveMotion = () => {
    const isFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer || prefersReducedMotion()) return;

    // 1. Tilt 3D + brillo especular en marcos fotográficos (delegado por evento para soportar render dinámico)
    document.addEventListener(
      'pointermove',
      (event) => {
        const frame = event.target && event.target.closest ? event.target.closest('.memory-frame, .finale-portrait__frame') : null;
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const relX = (event.clientX - rect.left) / rect.width;
        const relY = (event.clientY - rect.top) / rect.height;
        const rotY = (relX - 0.5) * 10;
        const rotX = (0.5 - relY) * 10;
        frame.style.setProperty('--mx', `${(relX * 100).toFixed(1)}%`);
        frame.style.setProperty('--my', `${(relY * 100).toFixed(1)}%`);
        frame.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-5px)`;
      },
      { passive: true }
    );

    document.addEventListener(
      'pointerout',
      (event) => {
        const frame = event.target && event.target.closest ? event.target.closest('.memory-frame, .finale-portrait__frame') : null;
        if (!frame || (event.relatedTarget && frame.contains(event.relatedTarget))) return;
        frame.style.transform = '';
      },
      { passive: true }
    );

    // 2. Atracción magnética sutil en botones principales
    const magneticSelectors = '#btn-descubrir, #btn-abrir-sobre, #btn-nueva-frase, #btn-ultimo-secreto';
    document.querySelectorAll(magneticSelectors).forEach((btn) => {
      btn.addEventListener('pointermove', (event) => {
        const rect = btn.getBoundingClientRect();
        const dx = ((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 6;
        const dy = ((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 4;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 2).toFixed(1)}px, 0) scale(1.02)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  };

  const spawnFinaleHeartNode = () => {
    const layer = document.getElementById('finale-hearts-layer');
    if (!layer || prefersReducedMotion()) return;
    if (layer.childElementCount >= (isCompactDevice() ? 8 : 14)) return;

    const node = document.createElement('span');
    node.className = 'floating-heart-node';
    const size = randomRange(11, 20);
    node.style.left = `${randomRange(8, 92)}%`;
    node.style.setProperty('--rise-duration', `${randomRange(5.8, 9.2)}s`);
    node.style.setProperty('--drift-x', `${randomRange(-36, 36)}px`);
    node.style.setProperty('--peak-opacity', `${randomRange(0.28, 0.62)}`);
    node.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

    layer.appendChild(node);
    node.addEventListener('animationend', () => node.remove(), { once: true });
  };

  const startFinaleHearts = () => {
    if (prefersReducedMotion() || state.finaleHeartInterval) return;
    spawnFinaleHeartNode();
    state.finaleHeartInterval = window.setInterval(
      spawnFinaleHeartNode,
      isCompactDevice() ? 1100 : 720
    );
  };

  const stopFinaleHearts = () => {
    if (state.finaleHeartInterval) {
      window.clearInterval(state.finaleHeartInterval);
      state.finaleHeartInterval = null;
    }
  };

  const animateWelcomeIntro = () => {
    if (prefersReducedMotion() || typeof window.gsap === 'undefined') return;
    const targets = document.querySelectorAll('.hero-ornament, .hero-title, .hero-dedication, .hero-actions');
    if (targets.length) {
      window.gsap.from(targets, {
        y: 24,
        opacity: 0,
        duration: 1.05,
        stagger: 0.14,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }
    const moon = document.querySelector('.hero-moon');
    if (moon) {
      window.gsap.from(moon, {
        scale: 0.92,
        opacity: 0,
        duration: 1.4,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }
  };

  const getVisualDiagnostics = () => ({
    musicPlaying: state.musicPlaying,
    musicIntensity: Number(state.musicIntensity.toFixed(3)),
    activeWhispersCount: state.activeWhispers.size,
    occupiedZonesCount: state.occupiedZones.size,
    magicDustCount: state.magicDust.length,
    heartsCount: state.hearts.length,
    musicGlintsCount: state.musicGlints.length,
    hasShownMusicalIntro: state.hasShownMusicalIntro,
    introActive: state.introActive,
  });

  window.NuestraHistoriaAnimaciones = Object.freeze({
    initSky,
    animateWelcomeIntro,
    playWelcomeTransition,
    playMusicalIntro,
    hideMusicalIntro,
    triggerStarShower,
    boostStars,
    triggerHeartRain,
    setMusicPlaying,
    burstSparklesAt,
    initScrollReveal,
    prefersReducedMotion,
    getVisualDiagnostics,
  });
})();
