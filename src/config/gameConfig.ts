import type { LocationConfig, StaffRole, UpgradeConfig, UpgradeId } from '../sim/types';

export const SAVE_STORAGE_KEY = 'pizza_inc_save_v1';

export const STARTING_CASH = 50;

export const OFFLINE_MAX_SECONDS = 2 * 60 * 60; // 2 hours max offline earnings
export const OFFLINE_EFFICIENCY = 0.65;

export const CUSTOMER_CONFIG = {
  baseSpawnInterval: 3.4,
  minSpawnInterval: 1.1,
  moveSpeed: 3.4,
  eatDuration: 4.5,
  baseServeDuration: 0.75,
  maxQueueSize: 7,
  tableTipMultiplier: 1.35,
};

export const UPGRADE_CONFIGS: Record<UpgradeId, UpgradeConfig> = {
  playerSpeed: {
    id: 'playerSpeed',
    name: 'Manager Speed',
    description: 'Walk faster around the restaurant',
    category: 'player',
    baseCost: 35,
    costScale: 1.45,
    maxLevel: 12,
    baseValue: 5.8,
    stepValue: 0.55,
    unit: 'm/s',
  },
  playerCapacity: {
    id: 'playerCapacity',
    name: 'Carry Stack',
    description: 'Carry more pizzas at once',
    category: 'player',
    baseCost: 45,
    costScale: 1.6,
    maxLevel: 10,
    baseValue: 3,
    stepValue: 1,
    unit: 'pizzas',
  },
  ovenSpeed: {
    id: 'ovenSpeed',
    name: 'Oven Speed',
    description: 'Bake fresh pizzas faster',
    category: 'kitchen',
    baseCost: 50,
    costScale: 1.5,
    maxLevel: 15,
    baseValue: 2.8, // seconds per pizza (decreases)
    stepValue: -0.14,
    unit: 's/pizza',
  },
  ovenCapacity: {
    id: 'ovenCapacity',
    name: 'Oven Rack',
    description: 'Store more baked pizzas per oven',
    category: 'kitchen',
    baseCost: 55,
    costScale: 1.55,
    maxLevel: 10,
    baseValue: 4,
    stepValue: 2,
    unit: 'pizzas',
  },
  pizzaPrice: {
    id: 'pizzaPrice',
    name: 'Gourmet Recipe',
    description: 'Increase pizza selling price',
    category: 'kitchen',
    baseCost: 60,
    costScale: 1.55,
    maxLevel: 20,
    baseValue: 1.0, // multiplier
    stepValue: 0.25,
    unit: 'x',
  },
  staffSpeed: {
    id: 'staffSpeed',
    name: 'Staff Hustle',
    description: 'Servers, bill counters & chefs work faster',
    category: 'staff',
    baseCost: 80,
    costScale: 1.55,
    maxLevel: 12,
    baseValue: 3.8,
    stepValue: 0.45,
    unit: 'm/s',
  },
  staffCapacity: {
    id: 'staffCapacity',
    name: 'Staff Carry',
    description: 'Staff carry more pizzas per trip',
    category: 'staff',
    baseCost: 95,
    costScale: 1.65,
    maxLevel: 8,
    baseValue: 2,
    stepValue: 1,
    unit: 'pizzas',
  },
};

export interface StaffHireConfig {
  role: StaffRole;
  title: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxCount: number;
}

export const STAFF_HIRE_CONFIGS: Record<StaffRole, StaffHireConfig> = {
  cashier: {
    role: 'cashier',
    title: 'Bill Counter',
    description: 'Automates register checkout & collects counter cash',
    baseCost: 90,
    costScale: 2.1,
    maxCount: 2,
  },
  server: {
    role: 'server',
    title: 'Server',
    description: 'Stocks counter pizzas & collects table cash',
    baseCost: 120,
    costScale: 1.85,
    maxCount: 4,
  },
  chef: {
    role: 'chef',
    title: 'Pizza Chef',
    description: 'Boosts oven baking speed by +35% each',
    baseCost: 160,
    costScale: 2.0,
    maxCount: 3,
  },
};

export const LOCATIONS: LocationConfig[] = [
  {
    id: 'neighborhood',
    name: 'Neighborhood Pizzeria',
    subtitle: 'Cozy corner shop where it all begins',
    unlockCost: 0,
    pizzaBasePrice: 12,
    floorWidth: 18,
    floorDepth: 16,
    entrance: { x: 0, z: 7.4 },
    counter: {
      x: -2.5,
      z: -1.5,
      serveZoneX: -2.5,
      serveZoneZ: -3.1,
      registerX: -0.6,
      registerZ: -1.5,
    },
    queueStart: { x: -0.6, z: 0.2 },
    queueDir: { x: 0, z: 1.35 },
    ovens: [
      { id: 'oven-1', x: -5.8, z: -5.4, pickupX: -4.2, pickupZ: -4.4, unlockedByDefault: true },
      { id: 'oven-2', x: -2.6, z: -5.4, pickupX: -2.6, pickupZ: -4.4, unlockedByDefault: false },
    ],
    tables: [
      { id: 'table-1', x: 4.0, z: -2.5, unlockedByDefault: true },
      { id: 'table-2', x: 4.0, z: 2.2, unlockedByDefault: false },
      { id: 'table-3', x: 6.8, z: -2.5, unlockedByDefault: false },
      { id: 'table-4', x: 6.8, z: 2.2, unlockedByDefault: false },
    ],
    unlockPads: [
      {
        id: 'pad-table-2',
        label: 'Table 2',
        category: 'table',
        targetId: 'table-2',
        x: 4.0,
        z: 2.2,
        cost: 60,
        requiresIds: [],
      },
      {
        id: 'pad-cashier-1',
        label: 'Bill Counter',
        category: 'staff',
        targetId: 'cashier',
        x: 0.9,
        z: -3.2,
        cost: 90,
        requiresIds: [],
      },
      {
        id: 'pad-oven-2',
        label: 'Oven #2',
        category: 'oven',
        targetId: 'oven-2',
        x: -2.6,
        z: -5.4,
        cost: 150,
        requiresIds: ['pad-table-2'],
      },
      {
        id: 'pad-server-1',
        label: 'Server #1',
        category: 'staff',
        targetId: 'server',
        x: 2.8,
        z: -3.2,
        cost: 120,
        requiresIds: ['pad-table-2'],
      },
      {
        id: 'pad-table-3',
        label: 'Table 3',
        category: 'table',
        targetId: 'table-3',
        x: 6.8,
        z: -2.5,
        cost: 220,
        requiresIds: ['pad-oven-2'],
      },
      {
        id: 'pad-table-4',
        label: 'VIP Table 4',
        category: 'table',
        targetId: 'table-4',
        x: 6.8,
        z: 2.2,
        cost: 340,
        requiresIds: ['pad-table-3'],
      },
    ],
  },
  {
    id: 'downtown',
    name: 'Downtown Bistro',
    subtitle: 'Bustling city avenue with higher tips',
    unlockCost: 900,
    pizzaBasePrice: 26,
    floorWidth: 20,
    floorDepth: 18,
    entrance: { x: 0, z: 8.2 },
    counter: {
      x: -3.0,
      z: -1.5,
      serveZoneX: -3.0,
      serveZoneZ: -3.2,
      registerX: -1.0,
      registerZ: -1.5,
    },
    queueStart: { x: -1.0, z: 0.3 },
    queueDir: { x: 0, z: 1.35 },
    ovens: [
      { id: 'oven-1', x: -6.5, z: -6.0, pickupX: -4.8, pickupZ: -4.8, unlockedByDefault: true },
      { id: 'oven-2', x: -3.0, z: -6.0, pickupX: -3.0, pickupZ: -4.8, unlockedByDefault: false },
      { id: 'oven-3', x: 0.5, z: -6.0, pickupX: 0.5, pickupZ: -4.8, unlockedByDefault: false },
    ],
    tables: [
      { id: 'table-1', x: 4.5, z: -3.0, unlockedByDefault: true },
      { id: 'table-2', x: 4.5, z: 2.0, unlockedByDefault: false },
      { id: 'table-3', x: 7.5, z: -3.0, unlockedByDefault: false },
      { id: 'table-4', x: 7.5, z: 2.0, unlockedByDefault: false },
    ],
    unlockPads: [
      {
        id: 'dt-pad-table-2',
        label: 'Table 2',
        category: 'table',
        targetId: 'table-2',
        x: 4.5,
        z: 2.0,
        cost: 280,
        requiresIds: [],
      },
      {
        id: 'dt-pad-oven-2',
        label: 'Oven #2',
        category: 'oven',
        targetId: 'oven-2',
        x: -3.0,
        z: -6.0,
        cost: 450,
        requiresIds: [],
      },
      {
        id: 'dt-pad-table-3',
        label: 'Table 3',
        category: 'table',
        targetId: 'table-3',
        x: 7.5,
        z: -3.0,
        cost: 620,
        requiresIds: ['dt-pad-table-2'],
      },
      {
        id: 'dt-pad-oven-3',
        label: 'Oven #3',
        category: 'oven',
        targetId: 'oven-3',
        x: 0.5,
        z: -6.0,
        cost: 880,
        requiresIds: ['dt-pad-oven-2'],
      },
      {
        id: 'dt-pad-table-4',
        label: 'Lounge Table 4',
        category: 'table',
        targetId: 'table-4',
        x: 7.5,
        z: 2.0,
        cost: 1150,
        requiresIds: ['dt-pad-table-3'],
      },
    ],
  },
  {
    id: 'beachfront',
    name: 'Beachfront Boardwalk',
    subtitle: 'High-volume seaside pizza empire',
    unlockCost: 3500,
    pizzaBasePrice: 52,
    floorWidth: 22,
    floorDepth: 18,
    entrance: { x: 0, z: 8.2 },
    counter: {
      x: -3.2,
      z: -1.5,
      serveZoneX: -3.2,
      serveZoneZ: -3.2,
      registerX: -1.2,
      registerZ: -1.5,
    },
    queueStart: { x: -1.2, z: 0.3 },
    queueDir: { x: 0, z: 1.35 },
    ovens: [
      { id: 'oven-1', x: -7.2, z: -6.2, pickupX: -5.4, pickupZ: -5.0, unlockedByDefault: true },
      { id: 'oven-2', x: -3.5, z: -6.2, pickupX: -3.5, pickupZ: -5.0, unlockedByDefault: false },
      { id: 'oven-3', x: 0.2, z: -6.2, pickupX: 0.2, pickupZ: -5.0, unlockedByDefault: false },
    ],
    tables: [
      { id: 'table-1', x: 4.5, z: -3.2, unlockedByDefault: true },
      { id: 'table-2', x: 4.5, z: 2.2, unlockedByDefault: false },
      { id: 'table-3', x: 8.0, z: -3.2, unlockedByDefault: false },
      { id: 'table-4', x: 8.0, z: 2.2, unlockedByDefault: false },
    ],
    unlockPads: [
      {
        id: 'bf-pad-table-2',
        label: 'Patio Table 2',
        category: 'table',
        targetId: 'table-2',
        x: 4.5,
        z: 2.2,
        cost: 950,
        requiresIds: [],
      },
      {
        id: 'bf-pad-oven-2',
        label: 'Brick Oven #2',
        category: 'oven',
        targetId: 'oven-2',
        x: -3.5,
        z: -6.2,
        cost: 1450,
        requiresIds: [],
      },
      {
        id: 'bf-pad-table-3',
        label: 'Patio Table 3',
        category: 'table',
        targetId: 'table-3',
        x: 8.0,
        z: -3.2,
        cost: 2100,
        requiresIds: ['bf-pad-table-2'],
      },
      {
        id: 'bf-pad-oven-3',
        label: 'Brick Oven #3',
        category: 'oven',
        targetId: 'oven-3',
        x: 0.2,
        z: -6.2,
        cost: 2900,
        requiresIds: ['bf-pad-oven-2'],
      },
      {
        id: 'bf-pad-table-4',
        label: 'Ocean VIP Table',
        category: 'table',
        targetId: 'table-4',
        x: 8.0,
        z: 2.2,
        cost: 4200,
        requiresIds: ['bf-pad-table-3'],
      },
    ],
  },
];

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const cfg = UPGRADE_CONFIGS[id];
  return Math.round(cfg.baseCost * Math.pow(cfg.costScale, currentLevel));
}

export function getUpgradeValue(id: UpgradeId, currentLevel: number): number {
  const cfg = UPGRADE_CONFIGS[id];
  const val = cfg.baseValue + cfg.stepValue * currentLevel;
  if (id === 'ovenSpeed') {
    return Math.max(0.65, Number(val.toFixed(2)));
  }
  return Number(val.toFixed(2));
}

export function getStaffHireCost(role: StaffRole, currentCount: number): number {
  const cfg = STAFF_HIRE_CONFIGS[role];
  return Math.round(cfg.baseCost * Math.pow(cfg.costScale, currentCount));
}
