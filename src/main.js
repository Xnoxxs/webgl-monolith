import './style.css';
import Experience from './Experience/Experience.js';

const app = document.querySelector('#app');
if (!app) throw new Error('#app missing');

const canvas = document.createElement('canvas');
canvas.className = 'webgl-canvas';
app.appendChild(canvas);

const experience = new Experience({ canvas });

requestAnimationFrame(tick);

function tick() {
  requestAnimationFrame(tick);
  experience.update();
}

experience.ready.catch((err) => {
  console.error('[bootstrap] Experience async setup error', err);
});
