import { AudioManager } from './audio/AudioManager';
import { InputManager } from './input/InputManager';
import { SceneManager } from './render/SceneManager';
import { WorldRenderer } from './render/WorldRenderer';
import { Simulation } from './sim/Simulation';
import { UIManager } from './ui/UIManager';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudOverlay = document.getElementById('hud-overlay') as HTMLElement;

const sim = new Simulation();
const audio = new AudioManager();
audio.setSoundEnabled(sim.soundEnabled);
audio.setMusicEnabled(sim.musicEnabled);

const sceneManager = new SceneManager(canvas);
const worldRenderer = new WorldRenderer(sceneManager, hudOverlay);
worldRenderer.rebuildWorld(sim);

const input = new InputManager(canvas, hudOverlay);
const ui = new UIManager(sim, audio, hudOverlay);

// Unlock WebAudio on first user interaction
const unlockAudio = () => {
  audio.unlock();
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

// Save cleanly on tab hide/unload
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    sim.save();
  }
});
window.addEventListener('beforeunload', () => sim.save());

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  const move = input.getMovementVector();
  sim.update(dt, move.x, move.z);

  const events = sim.drainEvents();
  audio.handleEvents(events);

  worldRenderer.sync(sim, dt);
  ui.update();
  sceneManager.render();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
