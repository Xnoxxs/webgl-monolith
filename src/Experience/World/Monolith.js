import {
  Box3,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  MeshBasicMaterial,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
} from 'three';
import vertexShader from '../../shaders/monolith/vertex.glsl?raw';
import fragmentShader from '../../shaders/monolith/fragment.glsl?raw';
import Ring from './Ring.js';

import panelAurora from '../../assets/textures/panel-aurora.png';
import panelNeonTeal from '../../assets/textures/panel-neon-teal.png';
import panelMagentaDusk from '../../assets/textures/panel-magenta-dusk.png';
import panelCopperGlow from '../../assets/textures/panel-copper-glow.png';
import panelVioletHaze from '../../assets/textures/panel-violet-haze.png';
import panelLimePulse from '../../assets/textures/panel-lime-pulse.png';
import panelDeepOcean from '../../assets/textures/panel-deep-ocean.png';
import panelEmberStreak from '../../assets/textures/panel-ember-streak.png';

const TEXTURE_PATHS = [
  panelAurora,
  panelNeonTeal,
  panelMagentaDusk,
  panelCopperGlow,
  panelVioletHaze,
  panelLimePulse,
  panelDeepOcean,
  panelEmberStreak,
];

const FORCE_BASIC_MONOLITH_DEBUG = true;
const MONOLITH_DIMENSIONS = {
  panelWidth: 0.3,
  panelHeight: 0.68,
  panelSegmentsX: 24,
  panelSegmentsY: 18,
  centerY: 1,
  depthScale: 0.55,
  baseY: -1.6,
  spacing: 0.4,
  baseRadius: 0.82,
  radiusVariation: 0.035,
  minRadius: 0.65,
  maxRadius: 0.9,
  minSpacing: 0.25,
  maxSpacing: 0.5,
};

function safeFinite(value, fallback, label) {
  if (Number.isFinite(value)) return value;
  console.error('[Monolith] Non-finite procedural value; using fallback', {
    label,
    value,
    fallback,
  });
  return fallback;
}

export default class Monolith {
  constructor({ scene, guiState }) {
    this.scene = scene;
    this.gui = guiState;

    this.group = new Group();
    this.group.name = 'Monolith';
    this.group.position.set(0, MONOLITH_DIMENSIONS.centerY, 0);
    this.group.scale.set(1, 1, MONOLITH_DIMENSIONS.depthScale);

    this.materials = [];

    this.rotationVelocity = 0.18;
    this._scrollSmoothed = 0;
    this._spinImpulse = 0;

    this._pointer = new Vector2();
    this._pointerPrev = new Vector2();
    this._dragging = false;
    this._boundWheel = this._onWheel.bind(this);
    this._boundPointerDown = this._onPointerDown.bind(this);
    this._boundPointerMove = this._onPointerMove.bind(this);
    this._boundPointerUp = this._onPointerUp.bind(this);

    window.addEventListener('wheel', this._boundWheel, { passive: false });
    window.addEventListener('pointerdown', this._boundPointerDown);
    window.addEventListener('pointermove', this._boundPointerMove);
    window.addEventListener('pointerup', this._boundPointerUp);
    window.addEventListener('pointercancel', this._boundPointerUp);

    this._loader = new TextureLoader();

    this._textures = {};
    this._fallbackTexture = null;
    this._loggedFirstShaderMaterial = false;

    const width = MathUtils.clamp(
      safeFinite(MONOLITH_DIMENSIONS.panelWidth, 0.36, 'panelWidth'),
      0.1,
      0.6
    );
    const height = MathUtils.clamp(
      safeFinite(MONOLITH_DIMENSIONS.panelHeight, 0.68, 'panelHeight'),
      0.25,
      0.9
    );
    const segmentsX = Math.round(
      MathUtils.clamp(safeFinite(MONOLITH_DIMENSIONS.panelSegmentsX, 24, 'panelSegmentsX'), 1, 64)
    );
    const segmentsY = Math.round(
      MathUtils.clamp(safeFinite(MONOLITH_DIMENSIONS.panelSegmentsY, 18, 'panelSegmentsY'), 1, 64)
    );
    this._geometry = new PlaneGeometry(width, height, segmentsX, segmentsY);
    console.log('[Monolith] Geometry dimensions', {
      width,
      height,
      depth: 0,
      segmentsX,
      segmentsY,
      groupPosition: this.group.position.toArray(),
      groupScale: this.group.scale.toArray(),
      targetApproxSize: { width: 2, height: 4, depth: 1 },
    });
  }

  async init() {
    this.scene.add(this.group);
    console.log('[Monolith] Group attached to scene (textures may still be loading).', {
      groupParentIsScene: this.group.parent === this.scene,
      sceneChildrenCount: this.scene.children.length,
      groupChildrenCount: this.group.children.length,
    });

    await this._loadTexturesParallel();

    const n = TEXTURE_PATHS.length;
    const ringCount = Math.round(MathUtils.clamp(safeFinite(9, 9, 'ringCount'), 1, 32));
    const baseY = safeFinite(MONOLITH_DIMENSIONS.baseY, -1.6, 'baseY');
    const spacing = MathUtils.clamp(
      safeFinite(MONOLITH_DIMENSIONS.spacing, 0.4, 'spacing'),
      MONOLITH_DIMENSIONS.minSpacing,
      MONOLITH_DIMENSIONS.maxSpacing
    );
    let totalMeshes = 0;

    console.log('[Monolith] Starting ring generation', {
      forceBasicMaterial: FORCE_BASIC_MONOLITH_DEBUG,
      ringCount,
      baseY,
      spacing,
      width: this._geometry.parameters.width,
      height: this._geometry.parameters.height,
      depthScale: this.group.scale.z,
      groupParentIsScene: this.group.parent === this.scene,
    });

    for (let r = 0; r < ringCount; r++) {
      const y = safeFinite(baseY + r * spacing, r * spacing, `ring ${r} y`);
      const radius = MathUtils.clamp(
        safeFinite(
          MONOLITH_DIMENSIONS.baseRadius + Math.sin(r * 0.45) * MONOLITH_DIMENSIONS.radiusVariation,
          MONOLITH_DIMENSIONS.baseRadius,
          `ring ${r} radius`
        ),
        MONOLITH_DIMENSIONS.minRadius,
        MONOLITH_DIMENSIONS.maxRadius
      );
      const count = Math.round(MathUtils.clamp(safeFinite(7 + (r % 3), 7, `ring ${r} count`), 1, 64));
      const phase = safeFinite(r * 0.2, 0, `ring ${r} phase`);
      const path = TEXTURE_PATHS[r % n];
      const tex = this._textures[path] ?? this._ensureFallbackTexture();
      if (!(path in this._textures)) {
        console.warn('[Monolith] Using fallback strip map for path:', path);
      }
      const shaderMaterial = FORCE_BASIC_MONOLITH_DEBUG ? null : this._createStripMaterial(tex);
      const ring = new Ring({
        geometry: this._geometry,
        material: shaderMaterial,
        materialFactory: FORCE_BASIC_MONOLITH_DEBUG
          ? () => this._createDebugBasicMaterial()
          : undefined,
        radius,
        y,
        count,
        phase,
        ringIndex: r,
      });
      this.group.add(ring.group);
      totalMeshes += ring.meshCount;
      console.log('[Monolith] Ring group added to monolith group', {
        ringIndex: r,
        monolithChildrenCount: this.group.children.length,
        ringParentIsMonolith: ring.group.parent === this.group,
        ringMeshCount: ring.meshCount,
      });
    }

    this.group.updateMatrixWorld(true);
    const bbox = new Box3().setFromObject(this.group);
    const size = new Vector3();
    const center = new Vector3();
    bbox.getSize(size);
    bbox.getCenter(center);
    console.log('[Monolith] All rings built', {
      ringsCreated: this.group.children.length,
      meshesCreated: totalMeshes,
      groupParentIsScene: this.group.parent === this.scene,
      sceneChildrenCount: this.scene.children.length,
      monolithGroupChildrenCount: this.group.children.length,
      boundingBoxMin: bbox.min.toArray(),
      boundingBoxMax: bbox.max.toArray(),
      boundingBoxSize: size.toArray(),
      boundingBoxCenter: center.toArray(),
      targetApproxSize: { width: 2, height: 4, depth: 1 },
    });
  }

  async _loadTexturesParallel() {
    this._textures = {};
    const tasks = TEXTURE_PATHS.map(
      (path) =>
        new Promise((resolve) => {
          this._loader.load(
            path,
            (tex) => {
              try {
                tex.colorSpace = SRGBColorSpace;
                tex.minFilter = LinearMipmapLinearFilter;
                tex.magFilter = LinearFilter;
                tex.generateMipmaps = true;
                tex.anisotropy = 8;
                tex.needsUpdate = true;
                this._textures[path] = tex;
                console.log('[Monolith] Texture loaded:', path);
                resolve({ path, texture: tex });
              } catch (e) {
                console.error('[Monolith] Texture post-process failed:', path, e);
                resolve(null);
              }
            },
            undefined,
            (err) => {
              console.error('[Monolith] Texture load failed:', path, err);
              resolve(null);
            }
          );
        })
    );

    const settled = await Promise.allSettled(tasks);
    for (let i = 0; i < settled.length; i++) {
      const outcome = settled[i];
      if (outcome.status === 'rejected') {
        console.error('[Monolith] Unexpected texture task rejection:', TEXTURE_PATHS[i], outcome.reason);
      }
    }
  }

  _ensureFallbackTexture() {
    if (this._fallbackTexture) return this._fallbackTexture;

    const w = 8;
    const h = 8;
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        data[i] = 35 + Math.floor(x * (160 / Math.max(1, w - 1)));
        data[i + 1] = 110 + Math.floor(y * (100 / Math.max(1, h - 1)));
        data[i + 2] = 200 + Math.floor(((x + y) / (w + h)) * 40);
        data[i + 3] = 255;
      }
    }

    const tex = new DataTexture(data, w, h, RGBAFormat);
    tex.colorSpace = SRGBColorSpace;
    tex.minFilter = LinearFilter;
    tex.magFilter = LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    this._fallbackTexture = tex;
    console.log('[Monolith] Fallback procedural strip map allocated');
    return this._fallbackTexture;
  }

  _createStripMaterial(mapTexture) {
    const uniforms = UniformsUtils.merge([
      UniformsLib.common,
      {
        uTime: { value: 0 },
        uBendAmount: { value: this.gui.bendAmount },
        uTwistAmount: { value: this.gui.twistAmount },
        uWaveAmplitude: { value: this.gui.waveAmplitude },
        uScrollVelocity: { value: 0 },
        uGlowColor: { value: this.gui.glowColor.clone() },
        uGlowIntensity: { value: this.gui.glowIntensity },
        uEdgeFresnel: { value: 0.55 },
        uChromaticAberration: { value: this.gui.chroma },
        uScanlineStrength: { value: this.gui.scanlines },
        uPixelGlitch: { value: this.gui.pixelGlitch },
        uPulse: { value: 0 },
        uDebugSolid: { value: this.gui.debugSolidMonolith ? 1 : 0 },
        map: { value: mapTexture },
      },
    ]);

    const mat = new ShaderMaterial({
      defines: { USE_UV: '', USE_MAP: '' },
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: false,
      depthWrite: true,
      side: DoubleSide,
      toneMapped: false,
      fog: true,
    });
    mat.map = mapTexture;
    this.materials.push(mat);

    if (!this._loggedFirstShaderMaterial) {
      this._loggedFirstShaderMaterial = true;
      console.log(
        '[Monolith] ShaderMaterial created (compiled on GPU on first render or when Renderer.compile() runs)'
      );
    }

    return mat;
  }

  _createDebugBasicMaterial() {
    const mat = new MeshBasicMaterial({
      color: 0xff0000,
      toneMapped: false,
      fog: false,
    });
    this.materials.push(mat);
    console.log('[Monolith] Debug MeshBasicMaterial created for monolith mesh set', {
      color: '#ff0000',
      shaderDisabled: true,
    });
    return mat;
  }

  _onWheel(ev) {
    ev.preventDefault();
    const delta = Math.sign(ev.deltaY);
    const mag = Math.min(Math.abs(ev.deltaY) / 120, 5);
    const impulse = delta * 0.55 * (0.35 + mag * 0.2);
    this.rotationVelocity += impulse;
    this._spinImpulse += Math.abs(impulse) * 2.5;
  }

  _onPointerDown(ev) {
    this._dragging = true;
    this._pointer.set(ev.clientX, ev.clientY);
    this._pointerPrev.copy(this._pointer);
  }

  _onPointerMove(ev) {
    if (!this._dragging) return;
    this._pointer.set(ev.clientX, ev.clientY);
    const dx = this._pointer.x - this._pointerPrev.x;
    this._pointerPrev.copy(this._pointer);
    this.rotationVelocity += dx * 0.004;
    this._spinImpulse += Math.abs(dx) * 0.006;
  }

  _onPointerUp() {
    this._dragging = false;
  }

  update(elapsed, delta) {
    const g = this.gui;

    const idle = g.rotationBoost * 0.35 + 0.2;
    this.rotationVelocity +=
      (idle - this.rotationVelocity) * (1 - Math.exp(-delta * 0.65));
    this.rotationVelocity *= Math.exp(-delta * 0.85);

    this.group.rotation.y += this.rotationVelocity * delta;

    this._spinImpulse *= Math.exp(-delta * 3.6);
    this._scrollSmoothed = MathUtils.lerp(
      this._scrollSmoothed,
      Math.abs(this.rotationVelocity) * 22 + this._spinImpulse,
      1 - Math.exp(-delta * 4)
    );
    const velU = this._scrollSmoothed;

    const pulse = Math.sin(elapsed * 1.85) * 0.5 + 0.5;

    for (const m of this.materials) {
      if (!m.isShaderMaterial || !m.uniforms) continue;
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uBendAmount.value = g.bendAmount;
      m.uniforms.uTwistAmount.value = g.twistAmount;
      m.uniforms.uWaveAmplitude.value = g.waveAmplitude;
      m.uniforms.uScrollVelocity.value = velU;
      m.uniforms.uGlowColor.value.copy(g.glowColor);
      const reactive = 1 + g.bloomReactive * velU * 0.035;
      m.uniforms.uGlowIntensity.value = g.glowIntensity * reactive;
      m.uniforms.uChromaticAberration.value = g.chroma;
      m.uniforms.uScanlineStrength.value = g.scanlines;
      m.uniforms.uPixelGlitch.value = g.pixelGlitch;
      m.uniforms.uPulse.value = pulse * g.pulseGlow;
      m.uniforms.uDebugSolid.value = g.debugSolidMonolith ? 1 : 0;
    }
  }

  dispose() {
    window.removeEventListener('wheel', this._boundWheel);
    window.removeEventListener('pointerdown', this._boundPointerDown);
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerup', this._boundPointerUp);
    window.removeEventListener('pointercancel', this._boundPointerUp);

    this._geometry.dispose();
    for (const m of this.materials) m.dispose();
    for (const path of TEXTURE_PATHS) this._textures[path]?.dispose();
    this._fallbackTexture?.dispose();
    this.scene.remove(this.group);
  }
}
