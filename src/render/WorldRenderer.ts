import * as THREE from 'three';
import type { Simulation } from '../sim/Simulation';
import {
  buildRestaurantEnvironment,
  createCashBillMesh,
  createCharacterMesh,
  createCounterMesh,
  createCustomerMesh,
  createOvenMesh,
  createPizzaMesh,
  createStaffMesh,
  createTableMesh,
  createUnlockPadMesh,
} from './MeshFactory';
import type { SceneManager } from './SceneManager';

function syncStack(anchor: THREE.Group, count: number, factory: () => THREE.Group, stepY: number) {
  while (anchor.children.length < count) {
    const item = factory();
    item.position.y = anchor.children.length * stepY;
    anchor.add(item);
  }
  while (anchor.children.length > count) {
    const last = anchor.children[anchor.children.length - 1];
    anchor.remove(last);
  }
}

export class WorldRenderer {
  private readonly sceneManager: SceneManager;
  private worldRoot = new THREE.Group();
  private currentLocationId = '';

  private playerVisual!: ReturnType<typeof createCharacterMesh>;
  private counterPizzaAnchor = new THREE.Group();

  private ovenVisuals = new Map<string, ReturnType<typeof createOvenMesh>>();
  private tableVisuals = new Map<string, ReturnType<typeof createTableMesh>>();
  private padVisuals = new Map<string, ReturnType<typeof createUnlockPadMesh>>();
  private customerVisuals = new Map<number, ReturnType<typeof createCustomerMesh>>();
  private staffVisuals = new Map<string, ReturnType<typeof createStaffMesh>>();
  private cashPileVisuals = new Map<string, THREE.Group>();

  private floatingContainer: HTMLDivElement;
  private floatingEls = new Map<number, HTMLDivElement>();

  constructor(sceneManager: SceneManager, hudOverlay: HTMLElement) {
    this.sceneManager = sceneManager;
    this.sceneManager.scene.add(this.worldRoot);

    this.floatingContainer = document.createElement('div');
    this.floatingContainer.className = 'floating-effects-layer';
    hudOverlay.appendChild(this.floatingContainer);
  }

  public rebuildWorld(sim: Simulation): void {
    this.sceneManager.scene.remove(this.worldRoot);
    this.worldRoot = new THREE.Group();
    this.sceneManager.scene.add(this.worldRoot);

    this.ovenVisuals.clear();
    this.tableVisuals.clear();
    this.padVisuals.clear();
    this.customerVisuals.clear();
    this.staffVisuals.clear();
    this.cashPileVisuals.clear();

    const loc = sim.getLocationConfig();
    this.currentLocationId = loc.id;

    // Environment
    const env = buildRestaurantEnvironment(loc);
    this.worldRoot.add(env);

    // Counter
    const counterMesh = createCounterMesh(loc.counter.x, loc.counter.z);
    this.worldRoot.add(counterMesh);
    this.counterPizzaAnchor = new THREE.Group();
    this.counterPizzaAnchor.position.set(loc.counter.x - 0.5, 0.96, loc.counter.z);
    this.worldRoot.add(this.counterPizzaAnchor);

    // Ovens
    for (const oven of sim.ovens) {
      const ov = createOvenMesh();
      ov.group.position.set(oven.x, 0, oven.z);
      ov.group.visible = oven.unlocked;
      this.worldRoot.add(ov.group);
      this.ovenVisuals.set(oven.id, ov);
    }

    // Tables
    for (const table of sim.tables) {
      const tv = createTableMesh();
      tv.group.position.set(table.x, 0, table.z);
      tv.group.visible = table.unlocked;
      this.worldRoot.add(tv.group);
      this.tableVisuals.set(table.id, tv);
    }

    // Unlock Pads
    for (const pad of sim.unlockPads) {
      const pv = createUnlockPadMesh(pad.label, pad.cost);
      pv.group.position.set(pad.x, 0, pad.z);
      this.worldRoot.add(pv.group);
      this.padVisuals.set(pad.id, pv);
    }

    // Player
    this.playerVisual = createCharacterMesh({
      shirtColor: '#f97316',
      hatColor: '#ea580c',
      scale: 1.05,
    });
    this.worldRoot.add(this.playerVisual.group);
  }

  public sync(sim: Simulation, dt: number): void {
    if (this.currentLocationId !== sim.currentLocationId) {
      this.rebuildWorld(sim);
    }

    // Player
    this.playerVisual.group.position.set(sim.player.x, 0, sim.player.z);
    this.playerVisual.group.rotation.y = sim.player.facingAngle;
    this.playerVisual.body.position.y = sim.player.isMoving
      ? Math.abs(Math.sin(sim.player.walkPhase)) * 0.1
      : 0;
    syncStack(this.playerVisual.pizzaAnchor, sim.player.carryingPizzas, createPizzaMesh, 0.11);

    // Camera follow
    this.sceneManager.followTarget(sim.player.x, sim.player.z, dt);

    // Counter pizzas
    syncStack(
      this.counterPizzaAnchor,
      Math.min(12, sim.counter.stockedPizzas),
      createPizzaMesh,
      0.11
    );

    // Ovens
    for (const oven of sim.ovens) {
      const ov = this.ovenVisuals.get(oven.id);
      if (!ov) continue;
      ov.group.visible = oven.unlocked;
      if (oven.unlocked) {
        ov.emberMat.emissiveIntensity = 0.9 + Math.sin(performance.now() * 0.008) * 0.35;
        syncStack(ov.pizzaStackAnchor, Math.min(10, oven.readyPizzas), createPizzaMesh, 0.11);
      }
    }

    // Tables
    for (const table of sim.tables) {
      const tv = this.tableVisuals.get(table.id);
      if (!tv) continue;
      tv.group.visible = table.unlocked;
      if (table.unlocked) {
        const billCount = table.cashAmount > 0 ? Math.min(8, Math.max(1, Math.ceil(table.cashAmount / 6))) : 0;
        syncStack(tv.cashAnchor, billCount, createCashBillMesh, 0.14);
      }
    }

    // Unlock pads
    for (const pad of sim.unlockPads) {
      const pv = this.padVisuals.get(pad.id);
      if (!pv) continue;
      const available = sim.isPadAvailable(pad);
      pv.group.visible = available;
      if (available) {
        pv.updateProgress(pad.paid, pad.cost, sim.cash >= 1);
      }
    }

    // Staff
    const activeStaffIds = new Set<string>();
    for (const s of sim.staff) {
      activeStaffIds.add(s.id);
      let sv = this.staffVisuals.get(s.id);
      if (!sv) {
        sv = createStaffMesh(s.role);
        this.worldRoot.add(sv.group);
        this.staffVisuals.set(s.id, sv);
      }
      sv.group.position.set(s.x, 0, s.z);
      const dx = s.targetX - s.x;
      const dz = s.targetZ - s.z;
      if (Math.hypot(dx, dz) > 0.05) {
        sv.group.rotation.y = Math.atan2(dx, dz);
        sv.body.position.y = Math.abs(Math.sin(s.walkPhase)) * 0.08;
      } else {
        sv.body.position.y = 0;
      }
      syncStack(sv.pizzaAnchor, s.carryingPizzas, createPizzaMesh, 0.11);
    }
    for (const [id, sv] of this.staffVisuals) {
      if (!activeStaffIds.has(id)) {
        this.worldRoot.remove(sv.group);
        this.staffVisuals.delete(id);
      }
    }

    // Customers
    const activeCustomerIds = new Set<number>();
    for (const c of sim.customers) {
      activeCustomerIds.add(c.id);
      let cv = this.customerVisuals.get(c.id);
      if (!cv) {
        cv = createCustomerMesh(c.colorIndex, c.hasHat);
        this.worldRoot.add(cv.group);
        this.customerVisuals.set(c.id, cv);
      }
      cv.group.position.set(c.x, c.state === 'eating' ? 0.16 : 0, c.z);
      if (c.state === 'ordering') {
        cv.group.rotation.y = Math.PI;
        cv.body.position.y = 0;
      } else if (c.state === 'eating') {
        cv.group.rotation.y = c.seatIndex === 0 ? Math.PI / 2 : -Math.PI / 2;
        cv.body.position.y = 0;
      } else {
        const dx = c.targetX - c.x;
        const dz = c.targetZ - c.z;
        if (Math.hypot(dx, dz) > 0.05) {
          cv.group.rotation.y = Math.atan2(dx, dz);
          cv.body.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.08;
        }
      }
      syncStack(cv.pizzaAnchor, c.pizzasReceived > 0 ? 1 : 0, createPizzaMesh, 0.1);
    }
    for (const [id, cv] of this.customerVisuals) {
      if (!activeCustomerIds.has(id)) {
        this.worldRoot.remove(cv.group);
        this.customerVisuals.delete(id);
      }
    }

    // Cash piles
    const activePileIds = new Set<string>();
    for (const pile of sim.cashPiles) {
      activePileIds.add(pile.id);
      let pg = this.cashPileVisuals.get(pile.id);
      if (!pg) {
        pg = new THREE.Group();
        this.worldRoot.add(pg);
        this.cashPileVisuals.set(pile.id, pg);
      }
      pg.position.set(pile.x, 0.07, pile.z);
      const bills = Math.min(14, Math.max(1, Math.ceil(pile.amount / 10)));
      syncStack(pg, bills, createCashBillMesh, 0.14);
    }
    for (const [id, pg] of this.cashPileVisuals) {
      if (!activePileIds.has(id)) {
        this.worldRoot.remove(pg);
        this.cashPileVisuals.delete(id);
      }
    }

    // Floating 3D-projected text effects
    this.syncFloatingEffects(sim);
  }

  private syncFloatingEffects(sim: Simulation): void {
    const activeIds = new Set<number>();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const vec = new THREE.Vector3();

    for (const fx of sim.floatingEffects) {
      activeIds.add(fx.id);
      let el = this.floatingEls.get(fx.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'floating-text';
        el.textContent = fx.text;
        el.style.color = fx.color;
        this.floatingContainer.appendChild(el);
        this.floatingEls.set(fx.id, el);
      }
      vec.set(fx.x, fx.y, fx.z);
      vec.project(this.sceneManager.camera);
      const sx = (vec.x * 0.5 + 0.5) * w;
      const sy = (-vec.y * 0.5 + 0.5) * h;
      el.style.transform = `translate(-50%, -50%) translate(${sx}px, ${sy}px)`;
      el.style.opacity = String(Math.max(0, 1 - fx.age / fx.duration));
    }

    for (const [id, el] of this.floatingEls) {
      if (!activeIds.has(id)) {
        el.remove();
        this.floatingEls.delete(id);
      }
    }
  }
}
