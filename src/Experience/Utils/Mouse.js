import { Vector2 } from 'three';

const tmp = new Vector2();

export default class Mouse {
  constructor(sizes) {
    this.sizes = sizes;
    this.target = new Vector2();
    this.current = new Vector2();
    this._onMove = this._onMove.bind(this);
    window.addEventListener('pointermove', this._onMove);
  }

  _onMove(ev) {
    tmp.set(ev.clientX / this.sizes.width, ev.clientY / this.sizes.height);
    this.target.set(tmp.x * 2 - 1, -(tmp.y * 2 - 1));
    this.target.multiplyScalar(0.5);
  }

  setParallaxStrength(x) {
    this._strength = x;
  }

  update(delta) {
    const s = this._strength ?? 1;
    const t = 1 - Math.exp(-delta * 5.2);
    this.current.lerp(this.target, t);
    return tmp.copy(this.current).multiplyScalar(s);
  }

  dispose() {
    window.removeEventListener('pointermove', this._onMove);
  }
}
