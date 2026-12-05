export class InputManager {
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private joyX = 0;
  private joyY = 0;

  private joyBaseEl: HTMLDivElement;
  private joyKnobEl: HTMLDivElement;
  private readonly maxRadius = 46;
  // Match isometric camera yaw (~41 degrees) so W/Up moves straight up on screen
  private readonly camYaw = Math.atan2(10.5, 12.0);

  constructor(canvas: HTMLCanvasElement, hudOverlay: HTMLElement) {
    this.joyBaseEl = document.createElement('div');
    this.joyBaseEl.className = 'virtual-joystick-base hidden';
    this.joyKnobEl = document.createElement('div');
    this.joyKnobEl.className = 'virtual-joystick-knob';
    this.joyBaseEl.appendChild(this.joyKnobEl);
    hudOverlay.appendChild(this.joyBaseEl);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.resetPointer();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.pointerActive) return;
    this.pointerActive = true;
    this.pointerId = e.pointerId;
    this.originX = e.clientX;
    this.originY = e.clientY;
    this.joyX = 0;
    this.joyY = 0;

    this.joyBaseEl.style.left = `${this.originX}px`;
    this.joyBaseEl.style.top = `${this.originY}px`;
    this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
    this.joyBaseEl.classList.remove('hidden');
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerActive || e.pointerId !== this.pointerId) return;
    const dx = e.clientX - this.originX;
    const dy = e.clientY - this.originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);

    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    this.joyKnobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;

    this.joyX = clamped > 4 ? kx / this.maxRadius : 0;
    this.joyY = clamped > 4 ? ky / this.maxRadius : 0;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.pointerId) {
      this.resetPointer();
    }
  };

  private resetPointer(): void {
    this.pointerActive = false;
    this.pointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.joyBaseEl.classList.add('hidden');
  }

  public getMovementVector(): { x: number; z: number } {
    let sx = 0;
    let sy = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;

    if (sx === 0 && sy === 0 && this.pointerActive) {
      sx = this.joyX;
      sy = this.joyY;
    }

    if (sx === 0 && sy === 0) {
      return { x: 0, z: 0 };
    }

    // Rotate screen-space input (sx, sy) into isometric world (x, z)
    const cos = Math.cos(-this.camYaw);
    const sin = Math.sin(-this.camYaw);
    return {
      x: sx * cos - sy * sin,
      z: sx * sin + sy * cos,
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }
}
