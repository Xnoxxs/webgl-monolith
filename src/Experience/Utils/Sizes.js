export default class Sizes {
  constructor() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio, 2);

    this._onResize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.pixelRatio = Math.min(window.devicePixelRatio, 2);
      this.trigger?.();
    };
    window.addEventListener('resize', this._onResize);
  }

  set onResize(fn) {
    this.trigger = fn;
    this._onResize();
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
  }
}
