import {
  AdditiveBlending,
  AmbientLight,
  AxesHelper,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  GridHelper,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import GUI from 'lil-gui';

import Camera from './Camera.js';
import Renderer from './Renderer.js';
import Sizes from './Utils/Sizes.js';
import Time from './Utils/Time.js';
import Mouse from './Utils/Mouse.js';
import Monolith from './World/Monolith.js';

export default class Experience {
  constructor({ canvas }) {
    this.canvas = canvas;

    this.sizes = new Sizes();
    this.time = new Time();
    this.mouse = new Mouse(this.sizes);

    this.guiState = {
      bloomStrength: 0.12,
      bloomRadius: 0.22,
      bloomThreshold: 0.9,
      vignetteOffset: 1.1,
      vignetteDarkness: 0.92,
      bendAmount: 0.26,
      twistAmount: 0.22,
      waveAmplitude: 0.038,
      rotationBoost: 1,
      glowColor: new Color('#4af0ff'),
      glowIntensity: 0.22,
      chroma: 0.28,
      scanlines: 0.2,
      pixelGlitch: 0.25,
      pulseGlow: 0.5,
      bloomReactive: 0.45,
      postprocessingEnabled: true,
      debugSolidMonolith: false,
    };

    this.renderer = new Renderer({ canvas, sizes: this.sizes });
    this.scene = this.renderer.scene;
    this.camera = new Camera({ sizes: this.sizes, domElement: this.renderer.instance.domElement });

    this.renderer.setCamera(this.camera.instance);
    this.sizes.onResize = () => {
      this.camera.resize();
      this.renderer.resize();
    };

    this._setupEnvironment();
    this._setupLights();
    this._setupFog();
    this._setupFloor();
    this._setupParticles();
    this._setupPedestal();
    this._setupGeometryDebugHelpers();

    this.monolith = new Monolith({ scene: this.scene, guiState: this.guiState });
    this._gui = this._createGui();
    this.syncPostFromGui();

    this._ready = this.monolith
      .init()
      .then(() => {
        this.renderer.resize();
        try {
          this.renderer.instance.compile(this.scene, this.camera.instance);
          console.log('[Experience] Renderer.compile() finished; ShaderMaterials warmed for GPU.');
        } catch (err) {
          console.error('[Experience] Renderer.compile() error', err);
        }
      })
      .catch((err) => {
        console.error('[Experience] Monolith init failed (floor, lights, FX still render):', err);
      });
  }

  _setupEnvironment() {
    const pmrem = new PMREMGenerator(this.renderer.instance);
    const envScene = new RoomEnvironment();
    const rt = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = rt.texture;
    pmrem.dispose();
    envScene.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose();
        const mat = child.material;
        if (mat) {
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      }
    });
  }

  _setupLights() {
    const amb = new AmbientLight(0x1a2033, 0.35);
    this.scene.add(amb);

    const rim = new PointLight(0x6eb5ff, 12, 40, 2);
    rim.position.set(-4.5, 3.8, -5);
    this.scene.add(rim);

    const fill = new PointLight(0xff6eb5, 7, 35, 2);
    fill.position.set(5.2, 1.2, 4.8);
    this.scene.add(fill);

    const key = new DirectionalLight(0xfff5f0, 0.85);
    key.position.set(5, 11, 6);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 28;
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0002;
    this.scene.add(key);
    this._keyLight = key;
  }

  _setupFog() {
    this.scene.fog = new FogExp2(0x03040a, 0.014);
  }

  _setupFloor() {
    const geo = new CircleGeometry(14, 80);
    const mat = new MeshPhysicalMaterial({
      color: 0x03050c,
      metalness: 0.72,
      roughness: 0.26,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.45,
    });
    const floor = new Mesh(geo, mat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4.85;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this._floor = floor;
  }

  _setupPedestal() {
    const geo = new BoxGeometry(3.2, 0.35, 3.2);
    const mat = new MeshPhysicalMaterial({
      color: 0x050814,
      metalness: 0.55,
      roughness: 0.38,
      envMapIntensity: 0.42,
    });
    const ped = new Mesh(geo, mat);
    ped.position.y = -4.65;
    ped.castShadow = true;
    ped.receiveShadow = true;
    this.scene.add(ped);
    this._pedestal = ped;
  }

  _setupParticles() {
    const count = 3800;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = 2.2 + Math.random() * 10;
      const a = Math.random() * Math.PI * 2;
      pos[i3] = Math.cos(a) * r;
      pos[i3 + 1] = MathUtils.lerp(-5, 8, Math.random());
      pos[i3 + 2] = Math.sin(a) * r;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    const mat = new PointsMaterial({
      color: 0x66e3ff,
      size: 0.045,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      sizeAttenuation: true,
      blending: AdditiveBlending,
    });
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this._particles = pts;
  }

  _setupGeometryDebugHelpers() {
    const boxGeo = new BoxGeometry(1, 1, 1);
    const boxMat = new MeshBasicMaterial({
      color: 0xff0000,
      toneMapped: false,
      fog: false,
    });
    const box = new Mesh(boxGeo, boxMat);
    box.name = 'DEBUG_VISIBLE_ORIGIN_BOX';
    box.position.set(0, 0, 0);
    this.scene.add(box);
    this._debugOriginBox = box;

    const axes = new AxesHelper(3);
    axes.name = 'DEBUG_AXES_HELPER';
    this.scene.add(axes);
    this._debugAxes = axes;

    const grid = new GridHelper(8, 8, 0x44ddff, 0x1a2a44);
    grid.name = 'DEBUG_GRID_HELPER';
    grid.position.y = -0.01;
    this.scene.add(grid);
    this._debugGrid = grid;

    console.log('[Debug] Guaranteed origin box and helpers added directly to scene', {
      boxPosition: box.position.toArray(),
      boxScale: box.scale.toArray(),
      boxParentIsScene: box.parent === this.scene,
      axesParentIsScene: axes.parent === this.scene,
      gridParentIsScene: grid.parent === this.scene,
      sceneChildrenCount: this.scene.children.length,
    });
  }

  syncPostFromGui() {
    const g = this.guiState;
    this.renderer.bloomPass.strength = g.bloomStrength;
    this.renderer.bloomPass.radius = g.bloomRadius;
    this.renderer.bloomPass.threshold = g.bloomThreshold;
    this.renderer.vignettePass.uniforms.offset.value = g.vignetteOffset;
    this.renderer.vignettePass.uniforms.darkness.value = g.vignetteDarkness;
  }

  _createGui() {
    const gui = new GUI({ title: 'Monolith · Controls' });
    const fx = gui.addFolder('Post');
    fx.add(this.guiState, 'bloomStrength', 0, 1.5, 0.01).onChange((v) => {
      this.renderer.bloomPass.strength = v;
    });
    fx.add(this.guiState, 'bloomRadius', 0, 1, 0.01).onChange((v) => {
      this.renderer.bloomPass.radius = v;
    });
    fx.add(this.guiState, 'bloomThreshold', 0, 1, 0.01).onChange((v) => {
      this.renderer.bloomPass.threshold = v;
    });
    fx.add(this.guiState, 'vignetteOffset', 0.8, 2.5, 0.05).onChange((v) => {
      this.renderer.vignettePass.uniforms.offset.value = v;
    });
    fx.add(this.guiState, 'vignetteDarkness', 0, 1.2, 0.02).onChange((v) => {
      this.renderer.vignettePass.uniforms.darkness.value = v;
    });

    const sh = gui.addFolder('Shader');
    sh.add(this.guiState, 'bendAmount', 0, 0.8, 0.01);
    sh.add(this.guiState, 'twistAmount', 0, 0.6, 0.01);
    sh.add(this.guiState, 'waveAmplitude', 0, 0.15, 0.001);
    sh.add(this.guiState, 'rotationBoost', 0, 4, 0.05);
    sh.addColor(this.guiState, 'glowColor');
    sh.add(this.guiState, 'glowIntensity', 0, 1.5, 0.01);
    sh.add(this.guiState, 'chroma', 0, 1, 0.01);
    sh.add(this.guiState, 'scanlines', 0, 1, 0.01);
    sh.add(this.guiState, 'pixelGlitch', 0, 1, 0.01);
    sh.add(this.guiState, 'pulseGlow', 0, 1.2, 0.01);
    sh.add(this.guiState, 'bloomReactive', 0, 3, 0.05);

    const dbg = gui.addFolder('Debug');
    dbg.add(this.guiState, 'postprocessingEnabled').name('postprocessing');
    dbg.add(this.guiState, 'debugSolidMonolith').name('solid monolith');
    return gui;
  }

  get ready() {
    return this._ready;
  }

  update() {
    this.time.update();
    const delta = this.time.delta;
    const elapsed = this.time.elapsed;
    const parallax = this.mouse.update(delta);

    this.camera.update(parallax, delta);
    this.monolith.update(elapsed, delta);

    if (this._particles) {
      this._particles.rotation.y += delta * 0.04;
    }

    this.renderer.update();
    this.renderer.render(this.guiState.postprocessingEnabled);
  }

  dispose() {
    this._gui?.destroy();
    this.monolith.dispose();
    this.mouse.dispose();
    this.sizes.dispose();
    this.renderer.dispose();

    this._floor?.geometry.dispose();
    (this._floor?.material).dispose();
    this._pedestal?.geometry.dispose();
    (this._pedestal?.material).dispose();
    this._particles?.geometry.dispose();
    (this._particles?.material).dispose();
    this._debugOriginBox?.geometry.dispose();
    (this._debugOriginBox?.material).dispose();
    this._debugAxes?.dispose?.();
    this._debugGrid?.geometry.dispose();
    (this._debugGrid?.material).dispose();

    this.scene.environment?.dispose?.();
  }
}
