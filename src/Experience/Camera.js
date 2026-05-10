import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const lookAt = new Vector3();

export default class Camera {
  constructor({ sizes, domElement }) {
    this.sizes = sizes;
    this.instance = new PerspectiveCamera(
      42,
      sizes.width / sizes.height,
      0.08,
      120
    );
    this.instance.position.set(0, 1.5, 7);

    this._base = this.instance.position.clone();
    this._parallax = new Vector3();
    this._parallaxTarget = new Vector3();
    this._lookYOffset = 1;

    this.controls = domElement ? new OrbitControls(this.instance, domElement) : null;
    if (this.controls) {
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 5;
      this.controls.maxDistance = 11;
      this.controls.minPolarAngle = 0.25;
      this.controls.maxPolarAngle = Math.PI * 0.72;
      this.controls.target.set(0, this._lookYOffset, 0);
      this.controls.update();
      console.log('[Camera] OrbitControls configured', {
        position: this.instance.position.toArray(),
        target: this.controls.target.toArray(),
        minDistance: this.controls.minDistance,
        maxDistance: this.controls.maxDistance,
      });
    }
  }

  resize() {
    this.instance.aspect = this.sizes.width / this.sizes.height;
    this.instance.updateProjectionMatrix();
  }

  update(mouseOffset, delta) {
    const amp = 0.18;
    this._parallaxTarget.set(mouseOffset.x * amp, mouseOffset.y * amp * 0.45, 0);
    this._parallax.lerp(this._parallaxTarget, 1 - Math.pow(0.88, delta * 60));

    lookAt.set(0, this._lookYOffset, 0);
    if (this.controls) {
      this.controls.target.copy(lookAt).add(this._parallax);
      this.controls.update();
    } else {
      this.instance.position.copy(this._base).add(this._parallax);
      this.instance.lookAt(lookAt);
    }
  }

  dispose() {
    this.controls?.dispose();
  }
}
