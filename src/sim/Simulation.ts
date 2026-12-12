import {
  CUSTOMER_CONFIG,
  LOCATIONS,
  OFFLINE_EFFICIENCY,
  OFFLINE_MAX_SECONDS,
  SAVE_STORAGE_KEY,
  STARTING_CASH,
  STAFF_HIRE_CONFIGS,
  UPGRADE_CONFIGS,
  getStaffHireCost,
  getUpgradeCost,
  getUpgradeValue,
} from '../config/gameConfig';
import type {
  CashPile,
  CustomerEntity,
  DiningTable,
  FloatingEffect,
  LocationConfig,
  OvenStation,
  PlayerState,
  SavedState,
  ServiceCounter,
  SimEvent,
  StaffEntity,
  StaffRole,
  UnlockPad,
  UpgradeId,
} from './types';

function distSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function moveTowards(
  x: number,
  z: number,
  tx: number,
  tz: number,
  maxDist: number
): { x: number; z: number; arrived: boolean; angle: number } {
  const dx = tx - x;
  const dz = tz - z;
  const d = Math.hypot(dx, dz);
  if (d <= maxDist || d < 0.001) {
    return { x: tx, z: tz, arrived: true, angle: Math.atan2(dx, dz) };
  }
  const ratio = maxDist / d;
  return {
    x: x + dx * ratio,
    z: z + dz * ratio,
    arrived: false,
    angle: Math.atan2(dx, dz),
  };
}

export class Simulation {
  public cash = STARTING_CASH;
  public totalEarned = STARTING_CASH;
  public pizzasServed = 0;

  public currentLocationId = LOCATIONS[0].id;
  public unlockedLocationIds: string[] = [LOCATIONS[0].id];

  public upgrades: Record<UpgradeId, number> = {
    playerSpeed: 0,
    playerCapacity: 0,
    ovenSpeed: 0,
    ovenCapacity: 0,
    pizzaPrice: 0,
    staffSpeed: 0,
    staffCapacity: 0,
  };

  public hiredStaffByLocation: Record<string, { role: StaffRole; id: string }[]> = {};
  public unlockedPadIdsByLocation: Record<string, string[]> = {};
  public padPaidByLocation: Record<string, Record<string, number>> = {};

  public soundEnabled = true;
  public musicEnabled = true;
  public lastSavedAt = Date.now();

  public player: PlayerState = {
    x: 0,
    z: 2.5,
    facingAngle: 0,
    carryingPizzas: 0,
    walkPhase: 0,
    isMoving: false,
  };

  public ovens: OvenStation[] = [];
  public counter!: ServiceCounter;
  public tables: DiningTable[] = [];
  public unlockPads: UnlockPad[] = [];
  public customers: CustomerEntity[] = [];
  public staff: StaffEntity[] = [];
  public cashPiles: CashPile[] = [];
  public floatingEffects: FloatingEffect[] = [];

  public pendingOfflineEarnings = 0;
  public pendingOfflineSeconds = 0;

  private nextCustomerId = 1;
  private nextEffectId = 1;
  private customerSpawnTimer = 0.8;
  private saveTimer = 0;
  private pickupCooldown = 0;
  private events: SimEvent[] = [];

  constructor(skipLoad = false) {
    if (!skipLoad) {
      this.load();
    }
    this.initLocationWorld(this.currentLocationId);
  }

  public getLocationConfig(id = this.currentLocationId): LocationConfig {
    return LOCATIONS.find((l) => l.id === id) ?? LOCATIONS[0];
  }

  public initLocationWorld(locationId: string): void {
    this.currentLocationId = locationId;
    const loc = this.getLocationConfig(locationId);

    this.player.x = 0;
    this.player.z = 2.0;
    this.player.carryingPizzas = 0;

    const unlockedPads = new Set(this.unlockedPadIdsByLocation[locationId] ?? []);
    const padPaid = this.padPaidByLocation[locationId] ?? {};

    this.unlockPads = loc.unlockPads.map((p) => ({
      ...p,
      paid: unlockedPads.has(p.id) ? p.cost : (padPaid[p.id] ?? 0),
      unlocked: unlockedPads.has(p.id),
    }));

    const unlockedTargets = new Set(
      this.unlockPads.filter((p) => p.unlocked).map((p) => p.targetId)
    );

    this.ovens = loc.ovens.map((o) => ({
      id: o.id,
      x: o.x,
      z: o.z,
      pickupX: o.pickupX,
      pickupZ: o.pickupZ,
      unlocked: Boolean(o.unlockedByDefault || unlockedTargets.has(o.id)),
      progress: 0,
      readyPizzas: o.unlockedByDefault ? 2 : 0,
    }));

    this.counter = {
      id: 'main-counter',
      x: loc.counter.x,
      z: loc.counter.z,
      serveZoneX: loc.counter.serveZoneX,
      serveZoneZ: loc.counter.serveZoneZ,
      registerX: loc.counter.registerX,
      registerZ: loc.counter.registerZ,
      stockedPizzas: 2,
      maxStock: 18,
      serveTimer: 0,
    };

    this.tables = loc.tables.map((t) => ({
      id: t.id,
      x: t.x,
      z: t.z,
      unlocked: Boolean(t.unlockedByDefault || unlockedTargets.has(t.id)),
      seats: [null, null],
      cashAmount: 0,
      dirtyPlates: 0,
    }));

    this.customers = [];
    this.cashPiles = [];
    this.floatingEffects = [];
    this.customerSpawnTimer = 0.6;

    // Rebuild staff entities for this location
    if (!this.hiredStaffByLocation[locationId]) {
      this.hiredStaffByLocation[locationId] = [];
    }
    this.rebuildStaffEntities();
  }

  private rebuildStaffEntities(): void {
    const loc = this.getLocationConfig();
    const list = this.hiredStaffByLocation[this.currentLocationId] ?? [];
    this.staff = list.map((s, idx) => {
      if (s.role === 'cashier') {
        return {
          id: s.id,
          role: 'cashier',
          x: loc.counter.registerX + (idx % 2) * 0.8,
          z: loc.counter.registerZ - 1.1,
          targetX: loc.counter.registerX,
          targetZ: loc.counter.registerZ - 1.1,
          carryingPizzas: 0,
          state: 'workingRegister',
          targetId: null,
          workTimer: 0,
          walkPhase: 0,
        };
      }
      if (s.role === 'chef') {
        const oven = this.ovens[idx % this.ovens.length];
        return {
          id: s.id,
          role: 'chef',
          x: oven.x + 1.1,
          z: oven.z + 1.1,
          targetX: oven.x + 1.1,
          targetZ: oven.z + 1.1,
          carryingPizzas: 0,
          state: 'idle',
          targetId: oven.id,
          workTimer: 0,
          walkPhase: 0,
        };
      }
      return {
        id: s.id,
        role: 'server',
        x: 1.0 + (idx % 2) * 1.0,
        z: -2.2,
        targetX: 1.0,
        targetZ: -2.2,
        carryingPizzas: 0,
        state: 'idle',
        targetId: null,
        workTimer: 0,
        walkPhase: 0,
      };
    });
  }

  public drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const copy = this.events;
    this.events = [];
    return copy;
  }

  public getPizzaPrice(): number {
    const loc = this.getLocationConfig();
    const mult = getUpgradeValue('pizzaPrice', this.upgrades.pizzaPrice);
    return Math.round(loc.pizzaBasePrice * mult);
  }

  public getStaffCount(role: StaffRole): number {
    const list = this.hiredStaffByLocation[this.currentLocationId] ?? [];
    return list.filter((s) => s.role === role).length;
  }

  public getEstimatedIncomePerSec(): number {
    const unlockedOvens = this.ovens.filter((o) => o.unlocked).length;
    const chefCount = this.getStaffCount('chef');
    const cashierCount = this.getStaffCount('cashier');
    const serverCount = this.getStaffCount('server');
    if (cashierCount === 0 && serverCount === 0) return 0;

    const bakeTime = getUpgradeValue('ovenSpeed', this.upgrades.ovenSpeed) / (1 + chefCount * 0.35);
    const ovenRate = unlockedOvens / bakeTime;
    const automationFactor = Math.min(1, cashierCount * 0.45 + serverCount * 0.45);
    return ovenRate * this.getPizzaPrice() * automationFactor * 0.6;
  }

  public update(dt: number, inputX: number, inputZ: number): void {
    const clampedDt = Math.min(dt, 0.1);
    if (clampedDt <= 0) return;

    this.pickupCooldown = Math.max(0, this.pickupCooldown - clampedDt);

    this.updatePlayer(clampedDt, inputX, inputZ);
    this.updateOvens(clampedDt);
    this.updateStaff(clampedDt);
    this.updateCustomers(clampedDt);
    this.updateUnlockPads(clampedDt);
    this.updateFloatingEffects(clampedDt);

    this.saveTimer += clampedDt;
    if (this.saveTimer >= 5) {
      this.saveTimer = 0;
      this.save();
    }
  }

  private updatePlayer(dt: number, inputX: number, inputZ: number): void {
    const loc = this.getLocationConfig();
    const speed = getUpgradeValue('playerSpeed', this.upgrades.playerSpeed);
    const mag = Math.hypot(inputX, inputZ);

    if (mag > 0.05) {
      const nx = inputX / Math.max(1, mag);
      const nz = inputZ / Math.max(1, mag);
      const moveAmt = Math.min(1, mag) * speed * dt;
      this.player.x += nx * moveAmt;
      this.player.z += nz * moveAmt;
      this.player.facingAngle = Math.atan2(nx, nz);
      this.player.walkPhase += dt * 14;
      this.player.isMoving = true;
    } else {
      this.player.isMoving = false;
    }

    const halfW = loc.floorWidth / 2 - 0.8;
    const halfD = loc.floorDepth / 2 - 0.8;
    this.player.x = Math.max(-halfW, Math.min(halfW, this.player.x));
    this.player.z = Math.max(-halfD, Math.min(halfD, this.player.z));

    const cap = getUpgradeValue('playerCapacity', this.upgrades.playerCapacity);

    // Pick up pizzas from nearby ovens
    if (this.player.carryingPizzas < cap && this.pickupCooldown <= 0) {
      for (const oven of this.ovens) {
        if (!oven.unlocked || oven.readyPizzas <= 0) continue;
        if (distSq(this.player.x, this.player.z, oven.pickupX, oven.pickupZ) < 2.25) {
          const take = Math.min(cap - this.player.carryingPizzas, oven.readyPizzas);
          if (take > 0) {
            oven.readyPizzas -= take;
            this.player.carryingPizzas += take;
            this.pickupCooldown = 0.14;
            this.events.push({ type: 'pizza_pickup', x: oven.pickupX, z: oven.pickupZ });
            break;
          }
        }
      }
    }

    // Deposit pizzas onto service counter
    if (
      this.player.carryingPizzas > 0 &&
      distSq(this.player.x, this.player.z, this.counter.serveZoneX, this.counter.serveZoneZ) < 3.2
    ) {
      const space = this.counter.maxStock - this.counter.stockedPizzas;
      const drop = Math.min(space, this.player.carryingPizzas);
      if (drop > 0) {
        this.counter.stockedPizzas += drop;
        this.player.carryingPizzas -= drop;
      }
    }

    // Serve ordering customer if player is near register
    if (
      distSq(this.player.x, this.player.z, this.counter.registerX, this.counter.registerZ - 1.0) < 3.2 ||
      distSq(this.player.x, this.player.z, this.counter.serveZoneX, this.counter.serveZoneZ) < 3.2
    ) {
      this.tryServeFrontCustomer(dt, 1.0);
    }

    // Collect cash piles near player
    for (let i = this.cashPiles.length - 1; i >= 0; i--) {
      const pile = this.cashPiles[i];
      if (distSq(this.player.x, this.player.z, pile.x, pile.z) < 3.2) {
        this.collectCash(pile.amount, pile.x, pile.z);
        this.cashPiles.splice(i, 1);
      }
    }

    // Collect cash from tables near player
    for (const table of this.tables) {
      if (!table.unlocked || table.cashAmount <= 0) continue;
      if (distSq(this.player.x, this.player.z, table.x, table.z) < 3.2) {
        this.collectCash(table.cashAmount, table.x, table.z);
        table.cashAmount = 0;
      }
    }
  }

  private collectCash(amount: number, x: number, z: number): void {
    if (amount <= 0) return;
    this.cash += amount;
    this.totalEarned += amount;
    this.spawnFloatingText(x, 1.4, z, `+$${amount}`, '#4ade80');
    this.events.push({ type: 'cash_collect', amount, x, z });
  }

  private spawnFloatingText(x: number, y: number, z: number, text: string, color: string): void {
    this.floatingEffects.push({
      id: this.nextEffectId++,
      x,
      y,
      z,
      text,
      color,
      age: 0,
      duration: 1.0,
    });
  }

  private updateOvens(dt: number): void {
    const baseBakeTime = getUpgradeValue('ovenSpeed', this.upgrades.ovenSpeed);
    const chefCount = this.getStaffCount('chef');
    const bakeTime = baseBakeTime / (1 + chefCount * 0.35);
    const capacity = getUpgradeValue('ovenCapacity', this.upgrades.ovenCapacity);

    for (const oven of this.ovens) {
      if (!oven.unlocked) continue;
      if (oven.readyPizzas >= capacity) {
        oven.progress = 0;
        continue;
      }
      oven.progress += dt / bakeTime;
      if (oven.progress >= 1) {
        oven.progress -= 1;
        oven.readyPizzas += 1;
        this.events.push({ type: 'oven_ready', x: oven.x, z: oven.z });
      }
    }
  }

  private tryServeFrontCustomer(dt: number, speedMult: number): boolean {
    const front = this.customers.find((c) => c.state === 'ordering');
    if (!front || this.counter.stockedPizzas <= 0) {
      this.counter.serveTimer = 0;
      return false;
    }

    this.counter.serveTimer += dt * speedMult;
    if (this.counter.serveTimer < CUSTOMER_CONFIG.baseServeDuration) {
      return false;
    }

    this.counter.serveTimer = 0;
    this.counter.stockedPizzas -= 1;
    front.pizzasReceived += 1;
    this.pizzasServed += 1;

    const price = this.getPizzaPrice();
    this.addCashToRegisterPile(price);
    this.events.push({ type: 'pizza_serve', x: this.counter.registerX, z: this.counter.registerZ });

    // Assign to an open dining table seat if available, otherwise leave happy
    const freeSeat = this.findFreeSeat(front.id);
    if (freeSeat) {
      front.tableId = freeSeat.table.id;
      front.seatIndex = freeSeat.seatIndex;
      freeSeat.table.seats[freeSeat.seatIndex] = front.id;
      front.state = 'walkingToTable';
      const seatOffset = freeSeat.seatIndex === 0 ? -0.9 : 0.9;
      front.targetX = freeSeat.table.x + seatOffset;
      front.targetZ = freeSeat.table.z;
    } else {
      front.state = 'leaving';
      const loc = this.getLocationConfig();
      front.targetX = loc.entrance.x;
      front.targetZ = loc.entrance.z + 1.5;
    }

    this.advanceQueue();
    return true;
  }

  private addCashToRegisterPile(amount: number): void {
    const loc = this.getLocationConfig();
    const rx = loc.counter.registerX + 1.1;
    const rz = loc.counter.registerZ + 0.3;
    const existing = this.cashPiles.find((p) => p.id === 'register-pile');
    if (existing) {
      existing.amount += amount;
    } else {
      this.cashPiles.push({ id: 'register-pile', x: rx, z: rz, amount });
    }
  }

  private findFreeSeat(_customerId: number): { table: DiningTable; seatIndex: number } | null {
    for (const table of this.tables) {
      if (!table.unlocked) continue;
      const idx = table.seats.findIndex((s) => s === null);
      if (idx !== -1) {
        return { table, seatIndex: idx };
      }
    }
    return null;
  }

  private advanceQueue(): void {
    const loc = this.getLocationConfig();
    const queued = this.customers
      .filter((c) => c.state === 'queuing' || c.state === 'entering')
      .sort((a, b) => a.queueIndex - b.queueIndex);

    queued.forEach((c, idx) => {
      c.queueIndex = idx;
      c.targetX = loc.queueStart.x + loc.queueDir.x * idx;
      c.targetZ = loc.queueStart.z + loc.queueDir.z * idx;
      if (c.state === 'queuing' && idx === 0 && distSq(c.x, c.z, c.targetX, c.targetZ) < 0.1) {
        c.state = 'ordering';
      }
    });
  }

  private updateCustomers(dt: number): void {
    const loc = this.getLocationConfig();
    const unlockedTables = this.tables.filter((t) => t.unlocked).length;
    const unlockedOvens = this.ovens.filter((o) => o.unlocked).length;

    const maxActiveCustomers = CUSTOMER_CONFIG.maxQueueSize + unlockedTables * 2;
    const spawnInterval = Math.max(
      CUSTOMER_CONFIG.minSpawnInterval,
      CUSTOMER_CONFIG.baseSpawnInterval - (unlockedOvens - 1) * 0.45 - (unlockedTables - 1) * 0.35
    );

    const queueCount = this.customers.filter(
      (c) => c.state === 'entering' || c.state === 'queuing' || c.state === 'ordering'
    ).length;

    this.customerSpawnTimer -= dt;
    if (
      this.customerSpawnTimer <= 0 &&
      this.customers.length < maxActiveCustomers &&
      queueCount < CUSTOMER_CONFIG.maxQueueSize
    ) {
      this.customerSpawnTimer = spawnInterval;
      const qIdx = queueCount;
      this.customers.push({
        id: this.nextCustomerId++,
        x: loc.entrance.x,
        z: loc.entrance.z + 1.0,
        targetX: loc.queueStart.x + loc.queueDir.x * qIdx,
        targetZ: loc.queueStart.z + loc.queueDir.z * qIdx,
        state: 'entering',
        queueIndex: qIdx,
        tableId: null,
        seatIndex: -1,
        pizzasWanted: 1,
        pizzasReceived: 0,
        waitTimer: 0,
        eatTimer: 0,
        colorIndex: Math.floor(Math.random() * 6),
        hasHat: Math.random() > 0.45,
        walkPhase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (c.state === 'entering' || c.state === 'queuing') {
        const step = moveTowards(c.x, c.z, c.targetX, c.targetZ, CUSTOMER_CONFIG.moveSpeed * dt);
        c.x = step.x;
        c.z = step.z;
        if (!step.arrived) {
          c.walkPhase += dt * 11;
        } else {
          c.state = c.queueIndex === 0 ? 'ordering' : 'queuing';
        }
      } else if (c.state === 'ordering') {
        c.waitTimer += dt;
      } else if (c.state === 'walkingToTable') {
        const step = moveTowards(c.x, c.z, c.targetX, c.targetZ, CUSTOMER_CONFIG.moveSpeed * dt);
        c.x = step.x;
        c.z = step.z;
        c.walkPhase += dt * 11;
        if (step.arrived) {
          c.state = 'eating';
          c.eatTimer = CUSTOMER_CONFIG.eatDuration;
        }
      } else if (c.state === 'eating') {
        c.eatTimer -= dt;
        if (c.eatTimer <= 0) {
          if (c.tableId) {
            const table = this.tables.find((t) => t.id === c.tableId);
            if (table) {
              table.seats[c.seatIndex] = null;
              const tip = Math.max(3, Math.round(this.getPizzaPrice() * 0.4));
              table.cashAmount += tip;
            }
          }
          c.state = 'leaving';
          c.targetX = loc.entrance.x;
          c.targetZ = loc.entrance.z + 1.5;
        }
      } else if (c.state === 'leaving') {
        const step = moveTowards(c.x, c.z, c.targetX, c.targetZ, CUSTOMER_CONFIG.moveSpeed * dt);
        c.x = step.x;
        c.z = step.z;
        c.walkPhase += dt * 11;
        if (step.arrived) {
          this.customers.splice(i, 1);
        }
      }
    }
  }

  private updateStaff(dt: number): void {
    const loc = this.getLocationConfig();
    const staffSpeed = getUpgradeValue('staffSpeed', this.upgrades.staffSpeed);
    const staffCap = getUpgradeValue('staffCapacity', this.upgrades.staffCapacity);
    const speedFactor = staffSpeed / UPGRADE_CONFIGS.staffSpeed.baseValue;

    for (const s of this.staff) {
      if (s.role === 'cashier') {
        // Stay at register and serve ordering customers + auto-collect register cash
        const step = moveTowards(
          s.x,
          s.z,
          loc.counter.registerX,
          loc.counter.registerZ - 1.1,
          staffSpeed * dt
        );
        s.x = step.x;
        s.z = step.z;
        if (!step.arrived) s.walkPhase += dt * 10;

        this.tryServeFrontCustomer(dt, speedFactor);

        const regPileIdx = this.cashPiles.findIndex((p) => p.id === 'register-pile');
        if (regPileIdx !== -1) {
          const pile = this.cashPiles[regPileIdx];
          if (pile.amount > 0) {
            this.collectCash(pile.amount, pile.x, pile.z);
            this.cashPiles.splice(regPileIdx, 1);
          }
        }
      } else if (s.role === 'chef') {
        // Gentle idle animation near oven
        s.workTimer += dt;
      } else if (s.role === 'server') {
        this.updateServerStaff(s, dt, staffSpeed, staffCap);
      }
    }
  }

  private updateServerStaff(s: StaffEntity, dt: number, speed: number, cap: number): void {
    if (s.state === 'idle') {
      // Priority 1: collect cash from tables if any table has cash
      const cashTable = this.tables.find((t) => t.unlocked && t.cashAmount > 0);
      if (cashTable && s.carryingPizzas === 0) {
        s.state = 'goingToCash';
        s.targetId = cashTable.id;
        s.targetX = cashTable.x;
        s.targetZ = cashTable.z;
        return;
      }

      // Priority 2: if carrying pizzas, bring to counter
      if (s.carryingPizzas > 0) {
        s.state = 'goingToCounter';
        s.targetX = this.counter.serveZoneX;
        s.targetZ = this.counter.serveZoneZ;
        return;
      }

      // Priority 3: pick up pizzas from oven with most ready pizzas
      const bestOven = this.ovens
        .filter((o) => o.unlocked && o.readyPizzas > 0)
        .sort((a, b) => b.readyPizzas - a.readyPizzas)[0];

      if (bestOven && this.counter.stockedPizzas < this.counter.maxStock) {
        s.state = 'goingToOven';
        s.targetId = bestOven.id;
        s.targetX = bestOven.pickupX;
        s.targetZ = bestOven.pickupZ;
        return;
      }
      return;
    }

    const step = moveTowards(s.x, s.z, s.targetX, s.targetZ, speed * dt);
    s.x = step.x;
    s.z = step.z;
    if (!step.arrived) {
      s.walkPhase += dt * 12;
      return;
    }

    if (s.state === 'goingToCash') {
      const table = this.tables.find((t) => t.id === s.targetId);
      if (table && table.cashAmount > 0) {
        this.collectCash(table.cashAmount, table.x, table.z);
        table.cashAmount = 0;
      }
      s.state = 'idle';
      s.targetId = null;
    } else if (s.state === 'goingToOven') {
      const oven = this.ovens.find((o) => o.id === s.targetId);
      if (oven && oven.readyPizzas > 0) {
        const take = Math.min(cap - s.carryingPizzas, oven.readyPizzas);
        oven.readyPizzas -= take;
        s.carryingPizzas += take;
      }
      s.state = s.carryingPizzas > 0 ? 'goingToCounter' : 'idle';
      if (s.state === 'goingToCounter') {
        s.targetX = this.counter.serveZoneX;
        s.targetZ = this.counter.serveZoneZ;
      }
    } else if (s.state === 'goingToCounter') {
      const space = this.counter.maxStock - this.counter.stockedPizzas;
      const drop = Math.min(space, s.carryingPizzas);
      this.counter.stockedPizzas += drop;
      s.carryingPizzas -= drop;
      s.state = 'idle';
    }
  }

  public isPadAvailable(pad: UnlockPad): boolean {
    if (pad.unlocked) return false;
    return pad.requiresIds.every((reqId) =>
      this.unlockPads.some((p) => p.id === reqId && p.unlocked)
    );
  }

  private updateUnlockPads(dt: number): void {
    for (const pad of this.unlockPads) {
      if (!this.isPadAvailable(pad)) continue;
      if (distSq(this.player.x, this.player.z, pad.x, pad.z) > 1.85) continue;
      if (this.cash <= 0) continue;

      const remaining = pad.cost - pad.paid;
      const transferRate = Math.max(45, pad.cost * 1.4);
      const pay = Math.min(this.cash, remaining, transferRate * dt);
      if (pay <= 0) continue;

      this.cash -= pay;
      pad.paid += pay;

      if (!this.padPaidByLocation[this.currentLocationId]) {
        this.padPaidByLocation[this.currentLocationId] = {};
      }
      this.padPaidByLocation[this.currentLocationId][pad.id] = pad.paid;

      if (pad.paid >= pad.cost - 0.01) {
        pad.paid = pad.cost;
        pad.unlocked = true;
        this.applyPadUnlock(pad);
      }
    }
  }

  private applyPadUnlock(pad: UnlockPad): void {
    if (!this.unlockedPadIdsByLocation[this.currentLocationId]) {
      this.unlockedPadIdsByLocation[this.currentLocationId] = [];
    }
    if (!this.unlockedPadIdsByLocation[this.currentLocationId].includes(pad.id)) {
      this.unlockedPadIdsByLocation[this.currentLocationId].push(pad.id);
    }

    if (pad.category === 'table') {
      const t = this.tables.find((tbl) => tbl.id === pad.targetId);
      if (t) t.unlocked = true;
    } else if (pad.category === 'oven') {
      const o = this.ovens.find((ov) => ov.id === pad.targetId);
      if (o) o.unlocked = true;
    } else if (pad.category === 'staff') {
      const role = pad.targetId as StaffRole;
      this.addStaffMember(role);
    }

    this.spawnFloatingText(pad.x, 1.8, pad.z, `Unlocked ${pad.label}!`, '#facc15');
    this.events.push({ type: 'unlock', x: pad.x, z: pad.z, label: pad.label });
    this.save();
  }

  private addStaffMember(role: StaffRole): void {
    if (!this.hiredStaffByLocation[this.currentLocationId]) {
      this.hiredStaffByLocation[this.currentLocationId] = [];
    }
    const id = `${role}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.hiredStaffByLocation[this.currentLocationId].push({ role, id });
    this.rebuildStaffEntities();
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const cfg = UPGRADE_CONFIGS[id];
    const level = this.upgrades[id];
    if (level >= cfg.maxLevel) return false;
    const cost = getUpgradeCost(id, level);
    if (this.cash < cost) return false;

    this.cash -= cost;
    this.upgrades[id] = level + 1;
    this.events.push({ type: 'upgrade', label: cfg.name });
    this.save();
    return true;
  }

  public hireStaff(role: StaffRole): boolean {
    const cfg = STAFF_HIRE_CONFIGS[role];
    const count = this.getStaffCount(role);
    if (count >= cfg.maxCount) return false;
    const cost = getStaffHireCost(role, count);
    if (this.cash < cost) return false;

    this.cash -= cost;
    this.addStaffMember(role);
    this.events.push({ type: 'hire', label: cfg.title });
    this.save();
    return true;
  }

  public switchOrUnlockLocation(locationId: string): boolean {
    const loc = LOCATIONS.find((l) => l.id === locationId);
    if (!loc) return false;

    if (!this.unlockedLocationIds.includes(locationId)) {
      if (this.cash < loc.unlockCost) return false;
      this.cash -= loc.unlockCost;
      this.unlockedLocationIds.push(locationId);
      this.events.push({ type: 'unlock', label: loc.name });
    }

    this.initLocationWorld(locationId);
    this.save();
    return true;
  }

  private updateFloatingEffects(dt: number): void {
    for (let i = this.floatingEffects.length - 1; i >= 0; i--) {
      const fx = this.floatingEffects[i];
      fx.age += dt;
      fx.y += dt * 1.6;
      if (fx.age >= fx.duration) {
        this.floatingEffects.splice(i, 1);
      }
    }
  }

  private getStorage(): Storage | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch {
      return null;
    }
  }

  public save(): void {
    const storage = this.getStorage();
    if (!storage) return;
    this.lastSavedAt = Date.now();
    const state: SavedState = {
      version: 1,
      cash: Math.floor(this.cash),
      totalEarned: Math.floor(this.totalEarned),
      pizzasServed: this.pizzasServed,
      currentLocationId: this.currentLocationId,
      unlockedLocationIds: this.unlockedLocationIds,
      upgrades: { ...this.upgrades },
      hiredStaff: [],
      unlockedPadIdsByLocation: {
        ...this.unlockedPadIdsByLocation,
        __staff: JSON.stringify(this.hiredStaffByLocation) as unknown as string[],
      },
      padPaidByLocation: this.padPaidByLocation,
      soundEnabled: this.soundEnabled,
      musicEnabled: this.musicEnabled,
      lastSavedAt: this.lastSavedAt,
    };
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  public load(): void {
    const storage = this.getStorage();
    if (!storage) return;
    try {
      const raw = storage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedState;
      if (!parsed || parsed.version !== 1) return;

      this.cash = typeof parsed.cash === 'number' ? parsed.cash : STARTING_CASH;
      this.totalEarned = typeof parsed.totalEarned === 'number' ? parsed.totalEarned : this.cash;
      this.pizzasServed = parsed.pizzasServed ?? 0;
      this.currentLocationId = parsed.currentLocationId ?? LOCATIONS[0].id;
      this.unlockedLocationIds = Array.isArray(parsed.unlockedLocationIds)
        ? parsed.unlockedLocationIds
        : [LOCATIONS[0].id];
      this.upgrades = { ...this.upgrades, ...parsed.upgrades };
      this.padPaidByLocation = parsed.padPaidByLocation ?? {};
      this.soundEnabled = parsed.soundEnabled ?? true;
      this.musicEnabled = parsed.musicEnabled ?? true;

      if (parsed.unlockedPadIdsByLocation) {
        const { __staff, ...rest } = parsed.unlockedPadIdsByLocation as Record<string, unknown>;
        this.unlockedPadIdsByLocation = rest as Record<string, string[]>;
        if (typeof __staff === 'string') {
          this.hiredStaffByLocation = JSON.parse(__staff);
        }
      }

      this.initLocationWorld(this.currentLocationId);

      // Compute offline earnings if returning after > 15s
      if (parsed.lastSavedAt) {
        const elapsedSec = Math.min(
          OFFLINE_MAX_SECONDS,
          Math.max(0, (Date.now() - parsed.lastSavedAt) / 1000)
        );
        const rate = this.getEstimatedIncomePerSec();
        if (elapsedSec > 15 && rate > 0) {
          this.pendingOfflineSeconds = Math.floor(elapsedSec);
          this.pendingOfflineEarnings = Math.round(elapsedSec * rate * OFFLINE_EFFICIENCY);
        }
      }
    } catch {
      // Ignore malformed save
    }
  }

  public claimOfflineEarnings(multiplier = 1): number {
    const amount = Math.round(this.pendingOfflineEarnings * multiplier);
    if (amount > 0) {
      this.cash += amount;
      this.totalEarned += amount;
      this.events.push({ type: 'cash_collect', amount });
    }
    this.pendingOfflineEarnings = 0;
    this.pendingOfflineSeconds = 0;
    this.save();
    return amount;
  }

  public resetSave(): void {
    const storage = this.getStorage();
    if (storage) {
      try {
        storage.removeItem(SAVE_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.cash = STARTING_CASH;
    this.totalEarned = STARTING_CASH;
    this.pizzasServed = 0;
    this.unlockedLocationIds = [LOCATIONS[0].id];
    this.upgrades = {
      playerSpeed: 0,
      playerCapacity: 0,
      ovenSpeed: 0,
      ovenCapacity: 0,
      pizzaPrice: 0,
      staffSpeed: 0,
      staffCapacity: 0,
    };
    this.hiredStaffByLocation = {};
    this.unlockedPadIdsByLocation = {};
    this.padPaidByLocation = {};
    this.initLocationWorld(LOCATIONS[0].id);
    this.save();
  }
}
