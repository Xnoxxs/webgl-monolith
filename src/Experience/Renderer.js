import {
  ACESFilmicToneMapping,
  PCFSoftShadowMap,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';

export default class Renderer {
  constructor({ canvas, sizes }) {
    this.sizes = sizes;

    this.scene = new Scene();
    this.instance = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.instance.setClearColor(0x010108, 1);
    this.instance.shadowMap.enabled = true;
    this.instance.shadowMap.type = PCFSoftShadowMap;

    this.instance.debug.onShaderError = (gl, program, vs, fs) => {
      const vertexLog = gl.getShaderInfoLog(vs)?.trim() || '(no vertex shader log)';
      const fragmentLog = gl.getShaderInfoLog(fs)?.trim() || '(no fragment shader log)';
      const programLog = gl.getProgramInfoLog(program)?.trim() || '(no program log)';
      console.error('[WebGL] Shader compile / link failed', {
        vertexShaderInfoLog: vertexLog,
        fragmentShaderInfoLog: fragmentLog,
        programInfoLog: programLog,
      });
    };

    this.instance.outputColorSpace = SRGBColorSpace;
    this.instance.toneMapping = ACESFilmicToneMapping;
    this.instance.toneMappingExposure = 0.52;
    this.instance.info.autoReset = false;

    this.instance.setSize(sizes.width, sizes.height, false);
    this.instance.setPixelRatio(sizes.pixelRatio);

    const res = new Vector2(sizes.width, sizes.height);
    this.composer = new EffectComposer(this.instance);
    this.renderPass = new RenderPass(this.scene, null);
    this.bloomPass = new UnrealBloomPass(res, 0.12, 0.22, 0.9);

    this.vignettePass = new ShaderPass(VignetteShader);
    this.vignettePass.uniforms.offset.value = 1.1;
    this.vignettePass.uniforms.darkness.value = 0.92;

    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.vignettePass);
    this.composer.addPass(this.outputPass);
  }

  setCamera(camera) {
    this.camera = camera;
    this.renderPass.camera = camera;
  }

  resize() {
    const { width, height, pixelRatio } = this.sizes;
    this.instance.setSize(width, height, false);
    this.instance.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.composer.setPixelRatio(this.instance.getPixelRatio());
    this.bloomPass.resolution.set(width, height);
  }

  update() {
    this.instance.info.reset();
  }

  render(usePostprocessing = true) {
    if (usePostprocessing) {
      this.composer.render();
    } else if (this.camera) {
      this.instance.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.composer.dispose();
    this.instance.dispose();
  }
}
