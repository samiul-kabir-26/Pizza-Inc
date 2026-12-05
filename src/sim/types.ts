export interface Vec2 {
  x: number;
  z: number;
}

export type StaffRole = 'cashier' | 'server' | 'chef';

export type UpgradeId =
  | 'playerSpeed'
  | 'playerCapacity'
  | 'ovenSpeed'
  | 'ovenCapacity'
  | 'pizzaPrice'
  | 'staffSpeed'
  | 'staffCapacity';

export type CustomerState =
  | 'entering'
  | 'queuing'
  | 'ordering'
  | 'walkingToTable'
  | 'eating'
  | 'leaving';

export interface CustomerEntity {
  id: number;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  state: CustomerState;
  queueIndex: number;
  tableId: string | null;
  seatIndex: number;
  pizzasWanted: number;
  pizzasReceived: number;
  waitTimer: number;
  eatTimer: number;
  colorIndex: number;
  hasHat: boolean;
  /** Visual bounce phase */
  walkPhase: number;
}

export type StaffTaskState =
  | 'idle'
  | 'goingToOven'
  | 'goingToCounter'
  | 'goingToTable'
  | 'goingToCash'
  | 'workingRegister';

export interface StaffEntity {
  id: string;
  role: StaffRole;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  carryingPizzas: number;
  state: StaffTaskState;
  targetId: string | null;
  workTimer: number;
  walkPhase: number;
}

export interface OvenStation {
  id: string;
  x: number;
  z: number;
  pickupX: number;
  pickupZ: number;
  unlocked: boolean;
  progress: number; // 0..1
  readyPizzas: number;
}

export interface ServiceCounter {
  id: string;
  x: number;
  z: number;
  serveZoneX: number;
  serveZoneZ: number;
  registerX: number;
  registerZ: number;
  stockedPizzas: number;
  maxStock: number;
  serveTimer: number;
}

export interface DiningTable {
  id: string;
  x: number;
  z: number;
  unlocked: boolean;
  seats: (number | null)[]; // customer ids
  cashAmount: number;
  dirtyPlates: number;
}

export interface CashPile {
  id: string;
  x: number;
  z: number;
  amount: number;
}

export interface UnlockPad {
  id: string;
  label: string;
  category: 'table' | 'oven' | 'staff' | 'room' | 'location';
  targetId: string;
  x: number;
  z: number;
  cost: number;
  paid: number;
  unlocked: boolean;
  requiresIds: string[];
}

export interface FloatingEffect {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export interface PlayerState {
  x: number;
  z: number;
  facingAngle: number;
  carryingPizzas: number;
  walkPhase: number;
  isMoving: boolean;
}

export interface LocationConfig {
  id: string;
  name: string;
  subtitle: string;
  unlockCost: number;
  pizzaBasePrice: number;
  floorWidth: number;
  floorDepth: number;
  entrance: Vec2;
  counter: {
    x: number;
    z: number;
    serveZoneX: number;
    serveZoneZ: number;
    registerX: number;
    registerZ: number;
  };
  queueStart: Vec2;
  queueDir: Vec2;
  ovens: { id: string; x: number; z: number; pickupX: number; pickupZ: number; unlockedByDefault?: boolean }[];
  tables: { id: string; x: number; z: number; unlockedByDefault?: boolean }[];
  unlockPads: Omit<UnlockPad, 'paid' | 'unlocked'>[];
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  description: string;
  category: 'player' | 'kitchen' | 'staff';
  baseCost: number;
  costScale: number;
  maxLevel: number;
  baseValue: number;
  stepValue: number;
  unit: string;
}

export interface SavedState {
  version: number;
  cash: number;
  totalEarned: number;
  pizzasServed: number;
  currentLocationId: string;
  unlockedLocationIds: string[];
  upgrades: Record<UpgradeId, number>;
  hiredStaff: { role: StaffRole; id: string }[];
  unlockedPadIdsByLocation: Record<string, string[]>;
  padPaidByLocation: Record<string, Record<string, number>>;
  soundEnabled: boolean;
  musicEnabled: boolean;
  lastSavedAt: number;
}

export interface SimEvent {
  type: 'cash_collect' | 'pizza_pickup' | 'pizza_serve' | 'unlock' | 'upgrade' | 'hire' | 'oven_ready';
  amount?: number;
  x?: number;
  z?: number;
  label?: string;
}
