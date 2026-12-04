/**
 * universeScene.js
 * Motor WebGL (Three.js) del universo espacial interactivo de "Nuestra Historia":
 * - Nebulosa volumétrica profunda (violeta, azul zafiro, ciruela y rosa)
 * - Galaxia espiral 3D (disco volumétrico + miles de estrellas en brazos logarítmicos)
 * - Luna 3D con textura procedural de mares y cráteres, mapa normal, sombras y halo Fresnel
 * - Campo estelar en 3 estratos de profundidad con parpadeo orgánico y bloom óptico
 * - Partículas de polvo cósmico con profundidad de campo (bokeh suave)
 * - Estrellas fugaces 3D en pool reutilizable (cero asignaciones por frame)
 * - Ondas luminosas sincronizadas con eventos reales de la canción y sus frases
 * - Transiciones suaves entre 4 estados, paralaje sutil y gestión adaptativa de rendimiento
 */

import {
  UNIVERSE_STATE_NAMES,
  VALID_STATES,
  cloneStateValues,
  dampStateValues,
} from './universeStates.js';
import {
  createProceduralMoonTextures,
  createSoftGlowTexture,
} from './universeTextures.js';
import {
  createNebulaShader,
  GALAXY_DISC_SHADER,
  GALAXY_POINTS_SHADER,
  STARFIELD_SHADER,
  MOON_ATMOSPHERE_SHADER,
  COSMIC_DUST_SHADER,
  LIGHT_WAVE_SHADER,
} from './universeShaders.js';

const QUALITY_PROFILES = Object.freeze({
  high: Object.freeze({
    tier: 'high',
    maxDpr: 1.75,
    nebulaOctaves: 4,
    galaxyStars: 4200,
    starCount: 2250,
    dustCount: 300,
    moonSegments: 64,
    moonHighDetail: true,
    shootingPool: 8,
    wavePool: 4,
    antialias: true,
  }),
  medium: Object.freeze({
    tier: 'medium',
    maxDpr: 1.35,
    nebulaOctaves: 3,
    galaxyStars: 2400,
    starCount: 1350,
    dustCount: 185,
    moonSegments: 48,
    moonHighDetail: false,
    shootingPool: 6,
    wavePool: 3,
    antialias: true,
  }),
  low: Object.freeze({
    tier: 'low',
    maxDpr: 0.85,
    targetFps: 30,
    nebulaOctaves: 2,
    galaxyStars: 750,
    starCount: 480,
    dustCount: 45,
    moonSegments: 36,
    moonHighDetail: false,
    shootingPool: 3,
    wavePool: 1,
    antialias: false,
  }),
});

const randomRange = (min, max) => min + Math.random() * (max - min);

export const detectQualityTier = () => {
  const width = window.innerWidth || 1280;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 6;
  const memory = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 8;
  const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  if (width < 768 || (isCoarsePointer && width < 900) || cores <= 4 || memory <= 3) {
    return QUALITY_PROFILES.low;
  }
  if (width < 1180 || isCoarsePointer || cores <= 6 || memory <= 4) {
    return QUALITY_PROFILES.medium;
  }
  return QUALITY_PROFILES.high;
};

export class UniverseScene {
  constructor(THREE, canvas, { initialState = UNIVERSE_STATE_NAMES.WELCOME, reducedMotion = false } = {}) {
    this.THREE = THREE;
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this.profile = detectQualityTier();
    this.isCoarsePointer = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.mouseParallaxEnabled = !this.isCoarsePointer && this.profile.tier !== 'low' && !this.reducedMotion;

    // Estado evolutivo (interpolación continua entre 4 estados)
    this.activeStateName = VALID_STATES.includes(initialState) ? initialState : UNIVERSE_STATE_NAMES.WELCOME;
    this.currentValues = cloneStateValues(this.activeStateName);
    this.targetValues = cloneStateValues(this.activeStateName);
    this.focusDim = 0;
    this.targetFocusDim = 0;
    this.lyricSparkBoost = 0;
    this.cueGalaxyBoost = 0;
    this.cueWarmthBoost = 0;
    this.cueLuminosityBoost = 0;
    this.cueIntimateBoost = 0;
    this.lastLyricCue = null;

    // Integración suave con Fase 3 (Carta), Fase 4 (Galería) y Fase 5 (Reloj de Amor)
    this.letterPhase = 'idle';
    this.letterWarmth = 0;
    this.targetLetterWarmth = 0;
    this.letterCalm = 0;
    this.targetLetterCalm = 0;
    this.counterFocus = 0;
    this.targetCounterFocus = 0;
    this.letterCameraPush = 0;
    this.targetLetterCameraPush = 0;
    this.memoryCalm = 0;
    this.targetMemoryCalm = 0;

    // Paralaje de mouse & scroll suavizados
    this.targetMouseX = 0;
    this.targetMouseY = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.scrollY = window.scrollY || 0;
    this.smoothScrollY = this.scrollY;

    // Control de bucle, temporizadores y métricas de rendimiento
    this.rafId = null;
    this.destroyed = false;
    this.contextLost = false;
    this.elapsedTime = 0;
    this.lastFrameMs = 0;
    this.nextShootingStarIn = 3.2;
    this.nextAmbientWaveIn = 3.6;
    this.showerTimers = [];
    this.frameCount = 0;
    this.avgFrameMs = 16.6;
    this.slowFramesStreak = 0;
    this.currentDpr = Math.min(window.devicePixelRatio || 1, this.profile.maxDpr);
    this.disposables = { geometries: [], materials: [], textures: [] };

    // Referencias a elementos de escena
    this.moonBasePos = new THREE.Vector3(11.2, 6.1, -8.5);
    this.galaxyBasePos = new THREE.Vector3(-6.2, 1.4, -26.0);
    this.moonBaseScale = 1.0;

    this._initRenderer();
    this._initSceneAndCamera();
    this._buildNebulaBackdrop();
    this._buildSpiralGalaxy();
    // Luna 3D desactivada para preservar la estética limpia y romántica del cielo
    this.moonGroup = null;
    this._buildStarfield();
    this._buildCosmicDust();
    this._buildShootingStarsPool();
    this._buildLightWavesPool();
    this._layoutForViewport();
    this._bindEvents();

    // Renderizar primer fotograma de inmediato para aparición sin parpadeo
    this.renderSingleFrame(0);
    if (!this.reducedMotion) {
      this.start();
    }
  }

  _track(type, resource) {
    if (resource && this.disposables[type]) {
      this.disposables[type].push(resource);
    }
    return resource;
  }

  _initRenderer() {
    const { THREE } = this;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: false,
      antialias: this.profile.antialias,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setClearColor(0x060718, 1);
  }

  _initSceneAndCamera() {
    const { THREE } = this;
    this.scene = new THREE.Scene();

    const aspect = Math.max(0.4, (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720));
    // Lente cinematográfico de 34°: evita distorsión ovalada en la Luna cerca de las esquinas
    this.baseFov = 34;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.5, 260);
    this.camera.position.set(0, 0, this.currentValues.cameraZ);
    this.cameraLookTarget = new THREE.Vector3(0, 0, -14);

    // Iluminación astronómica direccional para la Luna 3D (sol principal + luz terrestre violeta)
    this.sunDir = new THREE.Vector3(-0.68, 0.44, 0.59).normalize();
    this.sunLight = new THREE.DirectionalLight(0xfff4e2, 2.75);
    this.sunLight.position.copy(this.sunDir).multiplyScalar(32);
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xa972d4, 0.62);
    this.rimLight.position.set(16, -10, -8);
    this.scene.add(this.rimLight);

    this.ambientLight = new THREE.AmbientLight(0x3a2458, 0.28);
    this.scene.add(this.ambientLight);
  }

  _buildNebulaBackdrop() {
    const { THREE } = this;
    const shader = createNebulaShader(this.profile.nebulaOctaves);

    this.nebulaUniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 },
      uNebulaIntensity: { value: this.currentValues.nebulaIntensity },
      uRoseWarmth: { value: this.currentValues.roseWarmth },
      uAmbientScrim: { value: this.currentValues.ambientScrim },
    };

    const geo = this._track('geometries', new THREE.PlaneGeometry(2, 2));
    const mat = this._track(
      'materials',
      new THREE.ShaderMaterial({
        vertexShader: shader.vertexShader,
        fragmentShader: shader.fragmentShader,
        uniforms: this.nebulaUniforms,
        depthWrite: false,
        depthTest: false,
      })
    );

    this.nebulaMesh = new THREE.Mesh(geo, mat);
    this.nebulaMesh.frustumCulled = false;
    this.nebulaMesh.renderOrder = -20;
    this.scene.add(this.nebulaMesh);
  }

  _buildSpiralGalaxy() {
    const { THREE } = this;
    this.galaxyGroup = new THREE.Group();
    this.galaxyGroup.position.copy(this.galaxyBasePos);
    this.galaxyGroup.rotation.set(-1.04, 0.24, -0.52);

    // 1. Disco volumétrico de polvo luminoso y núcleo galáctico
    this.galaxyDiscUniforms = {
      uTime: { value: 0 },
      uGalaxyIntensity: { value: this.currentValues.galaxyIntensity },
      uRoseWarmth: { value: this.currentValues.roseWarmth },
    };

    const discGeo = this._track('geometries', new THREE.PlaneGeometry(54, 54));
    const discMat = this._track(
      'materials',
      new THREE.ShaderMaterial({
        vertexShader: GALAXY_DISC_SHADER.vertexShader,
        fragmentShader: GALAXY_DISC_SHADER.fragmentShader,
        uniforms: this.galaxyDiscUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.galaxyDiscMesh = new THREE.Mesh(discGeo, discMat);
    this.galaxyDiscMesh.renderOrder = -10;
    this.galaxyGroup.add(this.galaxyDiscMesh);

    // 2. Miles de estrellas 3D distribuidas en brazos espirales logarítmicos
    const count = this.profile.galaxyStars;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    const colCore = new THREE.Color('#FFF4DE');
    const colRose = new THREE.Color('#E38DBB');
    const colViolet = new THREE.Color('#7C54C7');
    const colSapphire = new THREE.Color('#5373D6');
    const tmpColor = new THREE.Color();

    const branches = 4;
    const maxRadius = 26.5;

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const u = Math.random();
      const radius = Math.pow(u, 1.38) * maxRadius;
      const branchAngle = ((i % branches) / branches) * Math.PI * 2;
      const spinAngle = radius * 0.28;

      const spread = 0.45 + (radius / maxRadius) * 3.4;
      const scatterX = (Math.random() - 0.5) * spread * (Math.random() < 0.65 ? 1.0 : 2.3);
      const scatterY = (Math.random() - 0.5) * spread * (Math.random() < 0.65 ? 1.0 : 2.3);
      const thickness = (1.0 - (radius / maxRadius) * 0.62) * 1.85;
      const scatterZ = (Math.random() - 0.5) * thickness;

      const angle = branchAngle + spinAngle;
      positions[i3] = Math.cos(angle) * radius + scatterX;
      positions[i3 + 1] = Math.sin(angle) * radius + scatterY;
      positions[i3 + 2] = scatterZ;

      const normR = radius / maxRadius;
      if (normR < 0.24) {
        tmpColor.copy(colCore).lerp(colRose, normR / 0.24);
      } else if (normR < 0.62) {
        tmpColor.copy(colRose).lerp(colViolet, (normR - 0.24) / 0.38);
      } else {
        tmpColor.copy(colViolet).lerp(colSapphire, (normR - 0.62) / 0.38);
      }

      colors[i3] = tmpColor.r;
      colors[i3 + 1] = tmpColor.g;
      colors[i3 + 2] = tmpColor.b;

      scales[i] = normR < 0.16 ? randomRange(1.2, 2.7) : randomRange(0.75, 2.05);
      phases[i] = Math.random() * Math.PI * 2;
    }

    const ptsGeo = this._track('geometries', new THREE.BufferGeometry());
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ptsGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    ptsGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    ptsGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.galaxyPointsUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.currentDpr },
      uGalaxyIntensity: { value: this.currentValues.galaxyIntensity },
    };

    const ptsMat = this._track(
      'materials',
      new THREE.ShaderMaterial({
        vertexShader: GALAXY_POINTS_SHADER.vertexShader,
        fragmentShader: GALAXY_POINTS_SHADER.fragmentShader,
        uniforms: this.galaxyPointsUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    this.galaxyPoints = new THREE.Points(ptsGeo, ptsMat);
    this.galaxyPoints.renderOrder = -9;
    this.galaxyGroup.add(this.galaxyPoints);

    this.scene.add(this.galaxyGroup);
  }

  _buildMoon() {
    const { THREE } = this;
    this.moonGroup = new THREE.Group();
    this.moonGroup.position.copy(this.moonBasePos);

    const { albedoMap, normalMap, roughnessMap } = createProceduralMoonTextures(THREE, {
      highDetail: this.profile.moonHighDetail,
    });
    this._track('textures', albedoMap);
    this._track('textures', normalMap);
    this._track('textures', roughnessMap);

    const moonRadius = 3.35;
    const moonGeo = this._track(
      'geometries',
      new THREE.SphereGeometry(moonRadius, this.profile.moonSegments, this.profile.moonSegments)
    );

    this.moonMaterial = this._track(
      'materials',
      new THREE.MeshStandardMaterial({
        map: albedoMap,
        normalMap,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap,
        roughness: 0.97,
        metalness: 0.0,
        emissive: new THREE.Color('#1A112A'),
        emissiveIntensity: 0.16,
      })
    );

    this.moonMesh = new THREE.Mesh(moonGeo, this.moonMaterial);
    // Orientar el hemisferio con mares contrastados y cráteres hacia la cámara
    this.moonMesh.rotation.set(0.1, -1.52, 0.14);
    this.moonGroup.add(this.moonMesh);

    // 1. Halo atmosférico Fresnel BackSide (brillo sedoso alrededor del limbo sin borde duro)
    this.moonAtmosphereUniforms = {
      uSunDir: { value: this.sunDir.clone() },
      uMoonGlow: { value: this.currentValues.moonGlow },
      uRoseWarmth: { value: this.currentValues.roseWarmth },
    };

    const atmoGeo = this._track(
      'geometries',
      new THREE.SphereGeometry(moonRadius * 1.24, this.profile.moonSegments, this.profile.moonSegments)
    );
    const atmoMat = this._track(
      'materials',
      new THREE.ShaderMaterial({
        vertexShader: MOON_ATMOSPHERE_SHADER.vertexShader,
        fragmentShader: MOON_ATMOSPHERE_SHADER.fragmentShader,
        uniforms: this.moonAtmosphereUniforms,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
      })
    );
    this.moonAtmosphereMesh = new THREE.Mesh(atmoGeo, atmoMat);
    this.moonGroup.add(this.moonAtmosphereMesh);

    // 2. Corona / bloom atmosférico concéntrico (depthTest: true -> la esfera lunar bloquea el frente,
    //    dejando emerger el halo dorado exactamente desde el limbo sin empañar los cráteres)
    const glowTex = this._track('textures', createSoftGlowTexture(THREE, 256));
    this.moonCoronaMaterial = this._track(
      'materials',
      new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#F5DCBA'),
        transparent: true,
        opacity: 0.72 * this.currentValues.moonCoronaBoost,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      })
    );
    this.moonCoronaSprite = new THREE.Sprite(this.moonCoronaMaterial);
    this.moonCoronaSprite.scale.set(moonRadius * 6.0, moonRadius * 6.0, 1);
    this.moonCoronaSprite.position.set(0, 0, 0);
    this.moonGroup.add(this.moonCoronaSprite);

    this.scene.add(this.moonGroup);
  }

  _buildStarfield() {
    const { THREE } = this;
    const count = this.profile.starCount;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const layers = new Float32Array(count);
    const heroes = new Float32Array(count);

    const palette = [
      new THREE.Color('#FFF8F2'), // Blanco estelar
      new THREE.Color('#FFF8F2'),
      new THREE.Color('#DCE7FF'), // Azul estelar sutil
      new THREE.Color('#E8CE9B'), // Champán dorado
      new THREE.Color('#F6E5C1'), // Oro suave
      new THREE.Color('#E9ACC9'), // Rosa suave
      new THREE.Color('#D77AA9'), // Rose Glow
    ];

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const roll = Math.random();
      const layer = roll < 0.56 ? 0 : roll < 0.87 ? 1 : 2;

      // Distribución volumétrica en 3 estratos Z para paralaje real
      const z =
        layer === 0
          ? randomRange(-78, -42)
          : layer === 1
          ? randomRange(-40, -14)
          : randomRange(-13, 8);

      const spreadX = layer === 0 ? 115 : layer === 1 ? 68 : 34;
      const spreadY = layer === 0 ? 74 : layer === 1 ? 46 : 28;

      positions[i3] = randomRange(-spreadX, spreadX);
      positions[i3 + 1] = randomRange(-spreadY, spreadY);
      positions[i3 + 2] = z;

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;

      const isHero = layer === 2 && Math.random() < 0.28 ? 1.0 : 0.0;
      heroes[i] = isHero;
      layers[i] = layer;
      sizes[i] =
        isHero > 0.5
          ? randomRange(2.6, 4.1)
          : layer === 0
          ? randomRange(0.85, 1.65)
          : layer === 1
          ? randomRange(1.25, 2.2)
          : randomRange(1.5, 2.6);

      phases[i] = randomRange(0, Math.PI * 2);
      speeds[i] = randomRange(0.65, 2.35);
    }

    const geo = this._track('geometries', new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(heroes, 1));

    this.starUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.currentDpr },
      uStarIntensity: { value: this.currentValues.starIntensity },
      uTwinkleSpeed: { value: this.currentValues.starTwinkleSpeed },
      uHeroGlint: { value: this.currentValues.heroGlint },
      uScroll: { value: 0 },
    };

    const mat = this._track(
      'materials',
      new THREE.ShaderMaterial({
        vertexShader: STARFIELD_SHADER.vertexShader,
        fragmentShader: STARFIELD_SHADER.fragmentShader,
        uniforms: this.starUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    this.starPoints = new THREE.Points(geo, mat);
    this.starPoints.renderOrder = -6;
    this.scene.add(this.starPoints);
  }

  _buildCosmicDust() {
    const { THREE } = this;
    const count = this.profile.dustCount;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    const palette = [
      new THREE.Color('#E8CE9B'), // Champán dorado
      new THREE.Color('#D77AA9'), // Rose Glow
      new THREE.Color('#FFF8F2'), // Perla estelar
      new THREE.Color('#C79CE8'), // Lavanda cósmica
    ];

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      positions[i3] = randomRange(-28, 28);
      positions[i3 + 1] = randomRange(-19, 19);
      positions[i3 + 2] = randomRange(-16, 15);

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;

      sizes[i] = randomRange(1.8, 4.6);
      phases[i] = randomRange(0, Math.PI * 2);
      speeds[i] = randomRange(0.55, 1.45);
    }

    const geo = this._track('geometries', new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    this.dustUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.currentDpr },
      uDustOpacity: { value: this.currentValues.dustOpacity },
      uDustSpeed: { value: this.currentValues.dustSpeed },
      uScroll: { value: 0 },
    };

    const mat = this._track(
      'materials',
      new THREE.ShaderMaterial({
        vertexShader: COSMIC_DUST_SHADER.vertexShader,
        fragmentShader: COSMIC_DUST_SHADER.fragmentShader,
        uniforms: this.dustUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.renderOrder = -3;
    this.scene.add(this.dustPoints);
  }

  _buildShootingStarsPool() {
    const { THREE } = this;
    const segments = 18;
    this.shootingStars = [];

    const headColor = new THREE.Color('#FFFBF2');
    const midColor = new THREE.Color('#E8CE9B');
    const tailColor = new THREE.Color('#D77AA9');
    const tmp = new THREE.Color();

    for (let i = 0; i < this.profile.shootingPool; i += 1) {
      const positions = new Float32Array(segments * 3);
      const colors = new Float32Array(segments * 3);

      for (let s = 0; s < segments; s += 1) {
        const t = s / (segments - 1);
        const fade = Math.pow(1 - t, 1.9);
        if (t < 0.35) {
          tmp.copy(headColor).lerp(midColor, t / 0.35);
        } else {
          tmp.copy(midColor).lerp(tailColor, (t - 0.35) / 0.65);
        }
        colors[s * 3] = tmp.r * fade;
        colors[s * 3 + 1] = tmp.g * fade;
        colors[s * 3 + 2] = tmp.b * fade;
      }

      const geo = this._track('geometries', new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = this._track(
        'materials',
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );

      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      line.renderOrder = -4;
      this.scene.add(line);

      this.shootingStars.push({
        line,
        geo,
        mat,
        segments,
        active: false,
        life: 0,
        maxLife: 1,
        tailLength: 6.5,
        head: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        speed: 26,
      });
    }
  }

  _buildLightWavesPool() {
    const { THREE } = this;
    this.lightWaves = [];

    for (let i = 0; i < this.profile.wavePool; i += 1) {
      const uniforms = {
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
        uColorA: { value: new THREE.Color('#D77AA9') },
        uColorB: { value: new THREE.Color('#E8CE9B') },
      };

      const geo = this._track('geometries', new THREE.PlaneGeometry(30, 30));
      const mat = this._track(
        'materials',
        new THREE.ShaderMaterial({
          vertexShader: LIGHT_WAVE_SHADER.vertexShader,
          fragmentShader: LIGHT_WAVE_SHADER.fragmentShader,
          uniforms,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );

      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = -5;
      this.scene.add(mesh);

      this.lightWaves.push({
        mesh,
        uniforms,
        active: false,
        life: 0,
        duration: 2.8,
        peakOpacity: 0.24,
      });
    }
  }

  /**
   * Adapta encuadre espacial de Luna y Galaxia mediante proyección exacta de frustum
   * para garantizar composición equilibrada y cero colisión con el título en cualquier pantalla.
   */
  _layoutForViewport() {
    const w = window.innerWidth || 1280;
    const h = Math.max(1, window.innerHeight || 720);
    const aspect = w / h;
    const fovRad = (this.baseFov * Math.PI) / 180;
    const refCamZ = 40.5;

    // Frustum a la profundidad de la Luna y de la Galaxia
    const moonZ = -11.5;
    const moonHalfH = (refCamZ - moonZ) * Math.tan(fovRad * 0.5);
    const moonHalfW = moonHalfH * aspect;

    const galaxyZ = -34.0;
    const galaxyHalfH = (refCamZ - galaxyZ) * Math.tan(fovRad * 0.5);
    const galaxyHalfW = galaxyHalfH * aspect;

    if (aspect >= 1.35) {
      // Escritorio cinematográfico: Luna circular nítida arriba a la derecha; Galaxia cruzando a la izquierda
      this.moonBasePos.set(moonHalfW * 0.72, moonHalfH * 0.45, moonZ);
      this.moonBaseScale = (moonHalfH * 0.215) / 3.35;
      this.galaxyBasePos.set(-galaxyHalfW * 0.57, galaxyHalfH * 0.06, galaxyZ);
      this.galaxyGroup.scale.setScalar(1.36);
    } else if (aspect >= 0.85) {
      // Tablet / pantalla cuadrada
      this.moonBasePos.set(moonHalfW * 0.67, moonHalfH * 0.54, moonZ);
      this.moonBaseScale = (moonHalfH * 0.18) / 3.35;
      this.galaxyBasePos.set(-galaxyHalfW * 0.48, galaxyHalfH * 0.12, galaxyZ);
      this.galaxyGroup.scale.setScalar(1.14);
    } else {
      // Celular vertical: Luna coronando el ángulo superior derecho, bien arriba del título
      this.moonBasePos.set(moonHalfW * 0.60, moonHalfH * 0.67, moonZ);
      this.moonBaseScale = (moonHalfH * 0.13) / 3.35;
      this.galaxyBasePos.set(-galaxyHalfW * 0.34, -galaxyHalfH * 0.24, galaxyZ - 2.0);
      this.galaxyGroup.scale.setScalar(0.92);
    }

    if (this.moonGroup) {
      this.moonGroup.position.copy(this.moonBasePos);
    }
    this.galaxyGroup.position.copy(this.galaxyBasePos);
  }

  _bindEvents() {
    this._onResize = () => {
      if (this.destroyed) return;
      window.clearTimeout(this._resizeTimer);
      this._resizeTimer = window.setTimeout(() => {
        if (this.destroyed) return;
        const w = window.innerWidth || 1280;
        const h = Math.max(1, window.innerHeight || 720);

        this.profile = detectQualityTier();
        this.currentDpr = Math.min(window.devicePixelRatio || 1, this.profile.maxDpr);
        this.mouseParallaxEnabled = !this.isCoarsePointer && this.profile.tier !== 'low' && !this.reducedMotion;

        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setPixelRatio(this.currentDpr);
        this.renderer.setSize(w, h, false);

        this.nebulaUniforms.uResolution.value.set(w, h);
        this.starUniforms.uPixelRatio.value = this.currentDpr;
        this.galaxyPointsUniforms.uPixelRatio.value = this.currentDpr;
        this.dustUniforms.uPixelRatio.value = this.currentDpr;

        this._layoutForViewport();
        if (this.reducedMotion) {
          this.renderSingleFrame(0);
        }
      }, 140);
    };

    this._onPointerMove = (event) => {
      if (!this.mouseParallaxEnabled || event.pointerType === 'touch') return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      this.targetMouseX = (event.clientX / w - 0.5) * 2;
      this.targetMouseY = -(event.clientY / h - 0.5) * 2;
    };

    this._onPointerLeave = () => {
      this.targetMouseX = 0;
      this.targetMouseY = 0;
    };

    this._onScroll = () => {
      this.scrollY = window.scrollY || 0;
    };

    this._onVisibilityChange = () => {
      if (document.hidden) {
        this.stop();
      } else if (!this.reducedMotion && !this.destroyed && !this.contextLost) {
        this.lastFrameMs = 0;
        this.start();
      }
    };

    this._onContextLost = (event) => {
      event.preventDefault();
      this.contextLost = true;
      this.stop();
    };

    this._onContextRestored = () => {
      this.contextLost = false;
      this.lastFrameMs = 0;
      if (!this.reducedMotion && !this.destroyed) {
        this.start();
      } else {
        this.renderSingleFrame(0);
      }
    };

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('scroll', this._onScroll, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

    if (!this.isCoarsePointer) {
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      document.addEventListener('pointerleave', this._onPointerLeave, { passive: true });
    }
  }

  /* ==========================================================================
     API PÚBLICA DE ESTADOS Y EFECTOS
     ========================================================================== */

  setState(stateName, { immediate = false } = {}) {
    if (!VALID_STATES.includes(stateName)) return false;
    const prev = this.activeStateName;
    this.activeStateName = stateName;
    this.targetValues = cloneStateValues(stateName);

    if (immediate || this.reducedMotion) {
      this.currentValues = cloneStateValues(stateName);
      this.renderSingleFrame(0);
      return true;
    }

    // Al entrar al estado FINAL, generar una atmósfera memorable con onda suave y cascada estelar
    if (stateName === UNIVERSE_STATE_NAMES.FINALE && prev !== UNIVERSE_STATE_NAMES.FINALE) {
      this.triggerWave({ colorA: '#E8CE9B', colorB: '#D77AA9', opacity: 0.28, duration: 3.4, scale: 1.2 });
      this.triggerStarShower(this.profile.tier === 'low' ? 3 : 5);
    } else if (stateName === UNIVERSE_STATE_NAMES.SONG && prev !== UNIVERSE_STATE_NAMES.SONG) {
      this.triggerWave({ colorA: '#D77AA9', colorB: '#E8CE9B', opacity: 0.2, duration: 2.9, scale: 1.0 });
      this.nextAmbientWaveIn = 4.2;
    }

    return true;
  }

  setFocusDim(active) {
    this.targetFocusDim = active ? 1 : 0;
    if (this.reducedMotion) {
      this.focusDim = this.targetFocusDim;
      this.renderSingleFrame(0);
    }
  }

  /**
   * Calma el movimiento espacial y suaviza la luz ambiental al contemplar una fotografía ampliada.
   */
  setMemoryFocus(active) {
    this.targetMemoryCalm = active ? 1 : 0;
    if (this.reducedMotion) {
      this.memoryCalm = this.targetMemoryCalm;
      this.renderSingleFrame(0);
    }
  }

  /**
   * Integración Fase 5 (LoveCounterExperience): realza suavemente el brillo estelar y el
   * polvo cósmico con un movimiento sereno al contemplar el reloj de amor.
   */
  setCounterFocus(active) {
    this.targetCounterFocus = active ? 1 : 0;
    if (this.reducedMotion) {
      this.counterFocus = this.targetCounterFocus;
      this.renderSingleFrame(0);
    }
  }

  /**
   * Adapta suavemente el universo a las fases de LoveLetterExperience (Fase 3):
   * - 'opening': iluminación cálida, partículas rosadas y leve acercamiento de cámara
   * - 'reading': fondo sereno y calmado para máxima legibilidad
   * - 'completed': estrellas fugaces suaves y resplandor hacia la fotografía final
   * - 'idle': retorno progresivo al estado base
   */
  setLetterPhase(phase = 'idle') {
    this.letterPhase = phase;

    if (phase === 'opening') {
      this.targetLetterWarmth = 1.0;
      this.targetLetterCalm = 0.2;
      this.targetLetterCameraPush = 1.6;
      if (!this.reducedMotion) {
        this.lyricSparkBoost = Math.min(0.6, this.lyricSparkBoost + 0.34);
        this.triggerWave({ colorA: '#E8CE9B', colorB: '#D77AA9', opacity: 0.24, duration: 3.1, scale: 1.05 });
      }
    } else if (phase === 'reading') {
      this.targetLetterWarmth = 0.45;
      this.targetLetterCalm = 1.0;
      this.targetLetterCameraPush = 0.9;
    } else if (phase === 'completed') {
      this.targetLetterWarmth = 0.72;
      this.targetLetterCalm = 0.35;
      this.targetLetterCameraPush = 1.1;
      if (!this.reducedMotion) {
        this.cueLuminosityBoost = Math.min(0.55, this.cueLuminosityBoost + 0.32);
        this.triggerWave({ colorA: '#E8CE9B', colorB: '#FFF8F2', opacity: 0.22, duration: 3.0, scale: 1.08 });
        this.triggerStarShower(this.profile.tier === 'low' ? 2 : 4);
      }
    } else {
      this.targetLetterWarmth = 0;
      this.targetLetterCalm = 0;
      this.targetLetterCameraPush = 0;
    }

    if (this.reducedMotion) {
      this.letterWarmth = this.targetLetterWarmth;
      this.letterCalm = this.targetLetterCalm;
      this.letterCameraPush = this.targetLetterCameraPush;
      this.renderSingleFrame(0);
    }
  }

  setReducedMotion(reduced) {
    this.reducedMotion = Boolean(reduced);
    this.mouseParallaxEnabled = !this.isCoarsePointer && this.profile.tier !== 'low' && !this.reducedMotion;
    if (this.reducedMotion) {
      this.stop();
      this.currentValues = { ...this.targetValues };
      this.renderSingleFrame(0);
    } else if (!document.hidden && !this.destroyed) {
      this.lastFrameMs = 0;
      this.start();
    }
  }

  /**
   * Pulso visual sincronizado a los eventos reales de cada fragmento en LyricsExperience
   * (sin análisis espectral de audio; invocado a través de `UniverseController.onLyricEvent`).
   */
  onLyricEvent({ variant = 'primary', cue = 'warm-stars' } = {}) {
    if (this.reducedMotion || this.destroyed) return;
    const isReprise = variant === 'reprise';
    this.lastLyricCue = cue;

    switch (cue) {
      // «Mami, eres lo que quiero»: iluminación cálida y pequeñas estrellas
      case 'warm-stars':
        this.cueWarmthBoost = Math.min(0.55, this.cueWarmthBoost + 0.38);
        this.lyricSparkBoost = Math.min(0.65, this.lyricSparkBoost + 0.34);
        this.cueIntimateBoost *= 0.4;
        this.triggerWave({ colorA: '#E8CE9B', colorB: '#F6E5C1', opacity: 0.2, duration: 2.9, scale: 0.96 });
        this.triggerShootingStar();
        break;

      // «Cuando veo tu sonrisa»: destellos suaves alrededor del texto
      case 'soft-sparkles':
        this.lyricSparkBoost = Math.min(0.68, this.lyricSparkBoost + 0.42);
        this.cueWarmthBoost = Math.min(0.45, this.cueWarmthBoost + 0.2);
        this.triggerWave({ colorA: '#FFF8F2', colorB: '#E8CE9B', opacity: 0.18, duration: 2.5, scale: 0.88 });
        break;

      // «Tan sencilla que tú eres»: partículas rosadas y violetas
      case 'rose-violet':
        this.cueWarmthBoost = Math.min(0.6, this.cueWarmthBoost + (isReprise ? 0.42 : 0.32));
        this.lyricSparkBoost = Math.min(0.65, this.lyricSparkBoost + (isReprise ? 0.36 : 0.26));
        this.triggerWave({
          colorA: '#D77AA9',
          colorB: '#9E74E6',
          opacity: isReprise ? 0.25 : 0.2,
          duration: 3.0,
          scale: isReprise ? 1.12 : 0.98,
        });
        if (isReprise) this.triggerShootingStar();
        break;

      // «Para mí tú eres perfecta»: brillo especial en la galaxia
      case 'galaxy-glow':
        this.cueGalaxyBoost = Math.min(0.75, this.cueGalaxyBoost + (isReprise ? 0.56 : 0.44));
        this.lyricSparkBoost = Math.min(0.68, this.lyricSparkBoost + (isReprise ? 0.42 : 0.3));
        this.triggerWave({
          colorA: '#E8CE9B',
          colorB: '#D77AA9',
          opacity: isReprise ? 0.27 : 0.22,
          duration: 3.2,
          scale: isReprise ? 1.16 : 1.04,
        });
        this.triggerShootingStar();
        break;

      // «No quiero perder tus besos»: transición ambiental más íntima
      case 'intimate':
        this.cueIntimateBoost = Math.min(0.7, this.cueIntimateBoost + 0.52);
        this.cueWarmthBoost = Math.min(0.5, this.cueWarmthBoost + 0.28);
        this.cueGalaxyBoost *= 0.5;
        this.triggerWave({ colorA: '#9D4B7D', colorB: '#D77AA9', opacity: 0.16, duration: 3.5, scale: 0.84 });
        break;

      // «Nuestra historia es un cuento»: aumento progresivo de luminosidad
      case 'luminous-rise':
        this.cueLuminosityBoost = Math.min(0.65, this.cueLuminosityBoost + 0.48);
        this.cueGalaxyBoost = Math.min(0.6, this.cueGalaxyBoost + 0.32);
        this.lyricSparkBoost = Math.min(0.7, this.lyricSparkBoost + 0.38);
        this.cueIntimateBoost *= 0.25;
        this.triggerWave({ colorA: '#E8CE9B', colorB: '#FFF8F2', opacity: 0.24, duration: 3.3, scale: 1.14 });
        this.triggerShootingStar();
        break;

      default:
        this.lyricSparkBoost = Math.min(0.65, this.lyricSparkBoost + (isReprise ? 0.44 : 0.3));
        this.triggerWave({
          colorA: isReprise ? '#E8CE9B' : '#D77AA9',
          colorB: isReprise ? '#FFF0CE' : '#E8CE9B',
          opacity: isReprise ? 0.26 : 0.2,
          duration: isReprise ? 3.2 : 2.6,
          scale: isReprise ? 1.14 : 0.96,
        });
        break;
    }
  }

  triggerWave({
    colorA = '#D77AA9',
    colorB = '#E8CE9B',
    opacity = 0.22,
    duration = 2.8,
    scale = 1.0,
    x = 0,
    y = 0,
  } = {}) {
    if (this.reducedMotion || this.destroyed) return;
    const slot = this.lightWaves.find((w) => !w.active);
    if (!slot) return;

    slot.active = true;
    slot.life = 0;
    slot.duration = duration;
    slot.peakOpacity = opacity;
    slot.uniforms.uProgress.value = 0;
    slot.uniforms.uOpacity.value = opacity;
    slot.uniforms.uColorA.value.set(colorA);
    slot.uniforms.uColorB.value.set(colorB);

    slot.mesh.position.set(x, y, -12.5);
    slot.mesh.scale.setScalar(scale);
    slot.mesh.visible = true;
  }

  triggerShootingStar() {
    if (this.reducedMotion || this.destroyed) return;
    const slot = this.shootingStars.find((s) => !s.active);
    if (!slot) return;

    const aspect = (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720);
    const spanX = aspect < 0.9 ? 14 : 26;
    const startX = randomRange(-spanX * 0.2, spanX * 0.95);
    const startY = randomRange(6.5, 16.5);
    const startZ = randomRange(-22, -6);

    // Trayectoria diagonal elegante hacia abajo-izquierda
    const angle = randomRange(Math.PI * 1.12, Math.PI * 1.26);
    slot.head.set(startX, startY, startZ);
    slot.dir.set(Math.cos(angle), Math.sin(angle), randomRange(-0.08, 0.08)).normalize();
    slot.speed = randomRange(22, 34);
    slot.tailLength = randomRange(5.2, 8.8);
    slot.life = 0;
    slot.maxLife = randomRange(0.75, 1.35);
    slot.active = true;
    slot.line.visible = true;
  }

  triggerStarShower(count = 4) {
    if (this.reducedMotion || this.destroyed) return;
    this._clearShowerTimers();
    const safeCount = Math.min(this.profile.shootingPool, Math.max(1, count));
    for (let i = 0; i < safeCount; i += 1) {
      const id = window.setTimeout(() => {
        if (!this.destroyed) this.triggerShootingStar();
      }, i * 360);
      this.showerTimers.push(id);
    }
  }

  _clearShowerTimers() {
    this.showerTimers.forEach((id) => window.clearTimeout(id));
    this.showerTimers = [];
  }

  /* ==========================================================================
     BUCLE DE RENDERIZADO Y ACTUALIZACIÓN FÍSICA
     ========================================================================== */

  start() {
    if (this.rafId !== null || this.destroyed || this.reducedMotion || this.contextLost) return;
    const minFrameMs = this.profile.targetFps ? 1000 / this.profile.targetFps : 0;

    const tick = (nowMs) => {
      if (this.destroyed || this.reducedMotion || this.contextLost) {
        this.rafId = null;
        return;
      }

      if (minFrameMs > 0 && this.lastFrameMs && nowMs - this.lastFrameMs < minFrameMs - 1) {
        this.rafId = window.requestAnimationFrame(tick);
        return;
      }

      const rawDtMs = this.lastFrameMs ? nowMs - this.lastFrameMs : 16.6;
      this.lastFrameMs = nowMs;

      // Válvula adaptativa de seguridad de rendimiento (protege móviles/GPU modestas)
      this._monitorPerformance(rawDtMs);

      const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
      this.renderSingleFrame(dt);
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _monitorPerformance(frameMs) {
    if (frameMs <= 0 || frameMs > 250) return;
    this.frameCount += 1;
    this.avgFrameMs = this.avgFrameMs * 0.94 + frameMs * 0.06;

    // Si el dispositivo tarda consistentemente > 44 ms por frame, bajar DPR gradualmente
    if (this.frameCount > 90 && this.avgFrameMs > 44 && this.currentDpr > 0.8) {
      this.slowFramesStreak += 1;
      if (this.slowFramesStreak >= 45) {
        this.slowFramesStreak = 0;
        this.currentDpr = Math.max(0.75, Number((this.currentDpr * 0.82).toFixed(2)));
        this.renderer.setPixelRatio(this.currentDpr);
        this.starUniforms.uPixelRatio.value = this.currentDpr;
        this.galaxyPointsUniforms.uPixelRatio.value = this.currentDpr;
        this.dustUniforms.uPixelRatio.value = this.currentDpr;
      }
    } else {
      this.slowFramesStreak = 0;
    }
  }

  renderSingleFrame(dt) {
    if (this.destroyed || this.contextLost) return;

    // 1. Interpolar suavemente entre estados (transición progresiva ~1.8–2.4s)
    if (dt > 0) {
      dampStateValues(this.currentValues, this.targetValues, dt, 1.35);
      this.focusDim += (this.targetFocusDim - this.focusDim) * (1 - Math.exp(-dt * 2.8));
      const letterLerp = 1 - Math.exp(-dt * 1.9);
      this.letterWarmth += (this.targetLetterWarmth - this.letterWarmth) * letterLerp;
      this.letterCalm += (this.targetLetterCalm - this.letterCalm) * letterLerp;
      this.letterCameraPush += (this.targetLetterCameraPush - this.letterCameraPush) * letterLerp;
      this.memoryCalm += (this.targetMemoryCalm - this.memoryCalm) * (1 - Math.exp(-dt * 2.4));
      this.counterFocus += (this.targetCounterFocus - this.counterFocus) * (1 - Math.exp(-dt * 2.1));
      this.lyricSparkBoost *= Math.exp(-dt * 0.85);
      this.cueGalaxyBoost *= Math.exp(-dt * 0.52);
      this.cueWarmthBoost *= Math.exp(-dt * 0.55);
      this.cueLuminosityBoost *= Math.exp(-dt * 0.48);
      this.cueIntimateBoost *= Math.exp(-dt * 0.55);
      if (this.lyricSparkBoost < 0.004) this.lyricSparkBoost = 0;
      if (this.cueGalaxyBoost < 0.004) this.cueGalaxyBoost = 0;
      if (this.cueWarmthBoost < 0.004) this.cueWarmthBoost = 0;
      if (this.cueLuminosityBoost < 0.004) this.cueLuminosityBoost = 0;
      if (this.cueIntimateBoost < 0.004) this.cueIntimateBoost = 0;

      // Suavizado sedoso de paralaje de mouse y scroll
      const mouseLerp = 1 - Math.exp(-dt * 2.6);
      this.mouseX += (this.targetMouseX - this.mouseX) * mouseLerp;
      this.mouseY += (this.targetMouseY - this.mouseY) * mouseLerp;
      this.smoothScrollY += (this.scrollY - this.smoothScrollY) * (1 - Math.exp(-dt * 4.5));

      this.elapsedTime += dt;
    }

    const v = this.currentValues;
    const t = this.elapsedTime;
    const combinedCalm = Math.min(1, Math.max(this.letterCalm, this.memoryCalm, this.counterFocus * 0.3));
    const calmSpeedFactor = 1 - combinedCalm * 0.6;
    const dimFactor = Math.max(
      0.54,
      1 - this.focusDim * 0.22 - this.cueIntimateBoost * 0.24 - this.letterCalm * 0.14 - this.memoryCalm * 0.18 + this.cueLuminosityBoost * 0.16 + this.letterWarmth * 0.12
    );
    const effectiveWarmth = Math.min(1.4, v.roseWarmth + this.cueWarmthBoost * 0.55 + this.letterWarmth * 0.48 + this.memoryCalm * 0.26);

    // 2. Cámara con profundidad sutil y paralaje delicado (más serena durante lectura o visor de fotos)
    const px = this.mouseParallaxEnabled ? this.mouseX * (1 - combinedCalm * 0.72) : 0;
    const py = this.mouseParallaxEnabled ? this.mouseY * (1 - combinedCalm * 0.72) : 0;
    const scrollProgress = Math.min(1.6, this.smoothScrollY / Math.max(600, window.innerHeight * 2.5));

    this.camera.position.x = px * 0.88 + Math.sin(t * 0.11) * 0.18 * calmSpeedFactor;
    this.camera.position.y = py * 0.54 - scrollProgress * 0.7 + Math.cos(t * 0.09) * 0.14 * calmSpeedFactor;
    this.camera.position.z = v.cameraZ - this.cueIntimateBoost * 0.85 - this.letterCameraPush;
    this.camera.lookAt(px * 0.22, py * 0.14 - scrollProgress * 0.35, -14);

    // 3. Actualizar Nebulosa volumétrica de fondo
    this.nebulaUniforms.uTime.value = t * (0.7 + v.nebulaSpeed * 0.55) * calmSpeedFactor;
    this.nebulaUniforms.uParallax.value.set(px, py);
    this.nebulaUniforms.uScroll.value = scrollProgress;
    this.nebulaUniforms.uNebulaIntensity.value = (v.nebulaIntensity + this.cueLuminosityBoost * 0.24 + this.letterWarmth * 0.16) * dimFactor;
    this.nebulaUniforms.uRoseWarmth.value = effectiveWarmth;
    this.nebulaUniforms.uAmbientScrim.value = v.ambientScrim + this.focusDim * 0.3 + this.cueIntimateBoost * 0.24 + this.letterCalm * 0.18;

    // 4. Actualizar Galaxia espiral 3D (rotación lenta orgánica + brillo especial en «Para mí tú eres perfecta»)
    const galaxyBoost = (v.galaxyIntensity + this.lyricSparkBoost * 0.18 + this.cueGalaxyBoost * 0.52 + this.cueLuminosityBoost * 0.28 + this.letterWarmth * 0.12) * dimFactor;
    this.galaxyDiscUniforms.uTime.value = t * v.galaxyRotationSpeed * calmSpeedFactor;
    this.galaxyDiscUniforms.uGalaxyIntensity.value = galaxyBoost;
    this.galaxyDiscUniforms.uRoseWarmth.value = effectiveWarmth;

    this.galaxyPointsUniforms.uTime.value = t * calmSpeedFactor;
    this.galaxyPointsUniforms.uGalaxyIntensity.value = galaxyBoost;

    this.galaxyGroup.rotation.z = -0.52 - t * 0.012 * v.galaxyRotationSpeed * calmSpeedFactor;
    this.galaxyGroup.position.x = this.galaxyBasePos.x - px * 0.48;
    this.galaxyGroup.position.y = this.galaxyBasePos.y - py * 0.32 + scrollProgress * 0.85;

    // 5. Actualizar Luna 3D solo si está habilitada
    if (this.moonGroup) {
      const lunarScale = this.moonBaseScale * v.moonScale;
      this.moonGroup.scale.setScalar(lunarScale);
      this.moonGroup.position.x = this.moonBasePos.x - px * 0.24 + Math.sin(t * 0.16) * 0.22 * calmSpeedFactor;
      this.moonGroup.position.y = this.moonBasePos.y - py * 0.18 + Math.cos(t * 0.13) * 0.16 * calmSpeedFactor + scrollProgress * 0.42;
      this.moonGroup.position.z = this.moonBasePos.z + (v.moonScale - 1.0) * 5.2;

      this.moonMesh.rotation.y = -1.52 + Math.sin(t * 0.045) * 0.08 + t * 0.006;

      this.sunLight.intensity = 1.88 * (v.moonBrightness + this.cueLuminosityBoost * 0.14) * (0.92 + dimFactor * 0.08);
      this.rimLight.intensity = (0.48 + effectiveWarmth * 0.36) * dimFactor;
      this.moonMaterial.emissiveIntensity = 0.14 + v.moonGlow * 0.06;

      this.moonAtmosphereUniforms.uMoonGlow.value = (v.moonGlow + this.lyricSparkBoost * 0.18 + this.cueLuminosityBoost * 0.26 + this.letterWarmth * 0.16) * dimFactor;
      this.moonAtmosphereUniforms.uRoseWarmth.value = effectiveWarmth;

      const coronaBreath = 1 + Math.sin(t * 0.42) * 0.045;
      const coronaSize = 3.35 * 5.8 * coronaBreath * (0.86 + (v.moonCoronaBoost + this.cueLuminosityBoost * 0.22) * 0.28);
      this.moonCoronaSprite.scale.set(coronaSize, coronaSize, 1);
      this.moonCoronaMaterial.opacity = Math.min(0.88, 0.56 * (v.moonCoronaBoost + this.cueLuminosityBoost * 0.25) * dimFactor);
    }

    // 6. Actualizar Campo Estelar multicapa
    this.starUniforms.uTime.value = t;
    this.starUniforms.uStarIntensity.value = (v.starIntensity + this.lyricSparkBoost * 0.34 + this.cueLuminosityBoost * 0.32 + this.letterWarmth * 0.15 + this.counterFocus * 0.2) * dimFactor;
    this.starUniforms.uTwinkleSpeed.value = v.starTwinkleSpeed * calmSpeedFactor;
    this.starUniforms.uHeroGlint.value = v.heroGlint + this.lyricSparkBoost * 0.55 + this.cueWarmthBoost * 0.22 + this.counterFocus * 0.18;
    this.starUniforms.uScroll.value = this.smoothScrollY;

    // 7. Actualizar Polvo Cósmico con profundidad de campo
    this.dustUniforms.uTime.value = t;
    this.dustUniforms.uDustOpacity.value = (v.dustOpacity + this.lyricSparkBoost * 0.24 + this.cueLuminosityBoost * 0.18 + this.letterWarmth * 0.2 + this.counterFocus * 0.16) * dimFactor;
    this.dustUniforms.uDustSpeed.value = Math.max(0.35, v.dustSpeed * calmSpeedFactor - this.cueIntimateBoost * 0.35);
    this.dustUniforms.uScroll.value = this.smoothScrollY;

    // 8. Actualizar Estrellas Fugaces 3D y Ondas Luminosas Musicales
    if (dt > 0 && !this.reducedMotion) {
      this._updateShootingStars(dt, v.shootingCadence);
      this._updateLightWaves(dt, v.waveIntensity);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _updateShootingStars(dt, cadenceSec) {
    this.nextShootingStarIn -= dt;
    if (this.nextShootingStarIn <= 0) {
      this.triggerShootingStar();
      this.nextShootingStarIn = randomRange(cadenceSec * 0.65, cadenceSec * 1.35);
    }

    for (let i = 0; i < this.shootingStars.length; i += 1) {
      const s = this.shootingStars[i];
      if (!s.active) continue;

      s.life += dt;
      const progress = s.life / s.maxLife;
      if (progress >= 1) {
        s.active = false;
        s.line.visible = false;
        continue;
      }

      s.head.addScaledVector(s.dir, s.speed * dt);
      const posAttr = s.geo.attributes.position;
      const arr = posAttr.array;

      const currentTail = s.tailLength * Math.sin(progress * Math.PI);
      for (let k = 0; k < s.segments; k += 1) {
        const frac = k / (s.segments - 1);
        arr[k * 3] = s.head.x - s.dir.x * currentTail * frac;
        arr[k * 3 + 1] = s.head.y - s.dir.y * currentTail * frac;
        arr[k * 3 + 2] = s.head.z - s.dir.z * currentTail * frac;
      }
      posAttr.needsUpdate = true;
      s.mat.opacity = Math.sin(progress * Math.PI) * 0.94;
    }
  }

  _updateLightWaves(dt, waveIntensity) {
    // Ondas románticas suaves y espaciadas mientras la canción suena activamente
    if (waveIntensity > 0.5 && this.activeStateName === UNIVERSE_STATE_NAMES.SONG) {
      this.nextAmbientWaveIn -= dt;
      if (this.nextAmbientWaveIn <= 0) {
        this.triggerWave({
          colorA: '#D77AA9',
          colorB: '#E8CE9B',
          opacity: 0.16 * waveIntensity,
          duration: 3.3,
          scale: randomRange(0.92, 1.15),
          x: randomRange(-2.5, 2.5),
          y: randomRange(-1.5, 1.5),
        });
        this.nextAmbientWaveIn = randomRange(4.8, 6.8);
      }
    }

    for (let i = 0; i < this.lightWaves.length; i += 1) {
      const w = this.lightWaves[i];
      if (!w.active) continue;

      w.life += dt;
      const progress = w.life / w.duration;
      if (progress >= 1) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }

      w.uniforms.uProgress.value = progress;
      w.uniforms.uOpacity.value = w.peakOpacity * (1 - this.focusDim * 0.25);
    }
  }

  getDiagnostics() {
    return {
      renderer: 'webgl',
      state: this.activeStateName,
      qualityTier: this.profile.tier,
      dpr: this.currentDpr,
      avgFps: this.avgFrameMs > 0 ? Math.round(1000 / this.avgFrameMs) : 60,
      galaxyStars: this.profile.galaxyStars,
      fieldStars: this.profile.starCount,
      dustParticles: this.profile.dustCount,
      reducedMotion: this.reducedMotion,
      mouseParallaxEnabled: this.mouseParallaxEnabled,
      lastLyricCue: this.lastLyricCue,
      running: this.rafId !== null,
      contextLost: this.contextLost,
    };
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    this._clearShowerTimers();
    window.clearTimeout(this._resizeTimer);

    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('scroll', this._onScroll);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);

    if (!this.isCoarsePointer) {
      window.removeEventListener('pointermove', this._onPointerMove);
      document.removeEventListener('pointerleave', this._onPointerLeave);
    }

    this.disposables.geometries.forEach((g) => g.dispose());
    this.disposables.materials.forEach((m) => m.dispose());
    this.disposables.textures.forEach((t) => t.dispose());
    this.disposables.geometries.length = 0;
    this.disposables.materials.length = 0;
    this.disposables.textures.length = 0;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
