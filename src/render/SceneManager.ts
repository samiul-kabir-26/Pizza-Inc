import * as THREE from 'three';

export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly cameraOffset = new THREE.Vector3(10.5, 14.2, 12.0);
  private readonly lookTarget = new THREE.Vector3(0, 0.4, 0);

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1f1a24');

    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 120);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.lookTarget);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.setupLighting();
    window.addEventListener('resize', this.handleResize);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#fff6e9', '#4a3b52', 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2dd', 1.45);
    sun.position.set(12, 22, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 55;
    const d = 16;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight('#ffd7b5', 0.35);
    fill.position.set(-10, 8, -10);
    this.scene.add(fill);
  }

  public followTarget(x: number, z: number, dt: number): void {
    const lerpFactor = 1 - Math.exp(-8 * dt);
    this.lookTarget.x += (x - this.lookTarget.x) * lerpFactor;
    this.lookTarget.z += (z - this.lookTarget.z) * lerpFactor;

    const desiredPos = new THREE.Vector3(
      this.lookTarget.x + this.cameraOffset.x,
      this.cameraOffset.y,
      this.lookTarget.z + this.cameraOffset.z
    );
    this.camera.position.lerp(desiredPos, lerpFactor);
    this.camera.lookAt(this.lookTarget);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
