import { Clock } from 'three';

export default class Time {
  constructor() {
    this.clock = new Clock();
    this.elapsed = 0;
    this.delta = 0;
  }

  update() {
    this.delta = this.clock.getDelta();
    this.elapsed = this.clock.getElapsedTime();
  }
}
