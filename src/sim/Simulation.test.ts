import { describe, expect, it } from 'vitest';
import { STARTING_CASH, getStaffHireCost, getUpgradeCost } from '../config/gameConfig';
import { Simulation } from './Simulation';

describe('Pizza Inc. Simulation', () => {
  it('initializes with starting cash, oven, counter, and table', () => {
    const sim = new Simulation(true);
    expect(sim.cash).toBe(STARTING_CASH);
    expect(sim.ovens.some((o) => o.unlocked)).toBe(true);
    expect(sim.tables.some((t) => t.unlocked)).toBe(true);
    expect(sim.counter.stockedPizzas).toBe(2);
  });

  it('bakes pizzas in unlocked ovens over time up to capacity', () => {
    const sim = new Simulation(true);
    const oven = sim.ovens[0];
    oven.readyPizzas = 0;

    for (let i = 0; i < 60; i++) {
      sim.update(0.1, 0, 0);
    }
    expect(oven.readyPizzas).toBeGreaterThanOrEqual(2);
  });

  it('supports full customer lifecycle: spawn -> queue -> serve -> eat -> tip -> cash collect', () => {
    const sim = new Simulation(true);
    sim.counter.stockedPizzas = 5;

    // Advance simulation so a customer spawns and reaches ordering state
    for (let i = 0; i < 120; i++) {
      sim.update(0.05, 0, 0);
      if (sim.customers.some((c) => c.state === 'ordering')) break;
    }
    expect(sim.customers.some((c) => c.state === 'ordering')).toBe(true);

    // Move player to register to serve
    sim.player.x = sim.counter.registerX;
    sim.player.z = sim.counter.registerZ - 0.8;
    for (let i = 0; i < 30; i++) {
      sim.update(0.05, 0, 0);
    }

    expect(sim.pizzasServed).toBeGreaterThanOrEqual(1);
    expect(sim.cash).toBeGreaterThan(STARTING_CASH);
  });

  it('hires staff and automates checkout and delivery', () => {
    const sim = new Simulation(true);
    sim.cash = 1000;
    const cashierCost = getStaffHireCost('cashier', 0);
    expect(sim.hireStaff('cashier')).toBe(true);
    expect(sim.cash).toBe(1000 - cashierCost);
    expect(sim.getStaffCount('cashier')).toBe(1);

    expect(sim.hireStaff('server')).toBe(true);
    expect(sim.hireStaff('chef')).toBe(true);

    // Move player far away; staff should still serve customers automatically
    sim.player.x = -7;
    sim.player.z = 5;
    const initialServed = sim.pizzasServed;
    for (let i = 0; i < 200; i++) {
      sim.update(0.05, 0, 0);
    }
    expect(sim.pizzasServed).toBeGreaterThan(initialServed);
  });

  it('applies upgrades and enforces cash requirements', () => {
    const sim = new Simulation(true);
    sim.cash = 10;
    expect(sim.buyUpgrade('pizzaPrice')).toBe(false);

    const cost = getUpgradeCost('pizzaPrice', 0);
    sim.cash = cost;
    const oldPrice = sim.getPizzaPrice();
    expect(sim.buyUpgrade('pizzaPrice')).toBe(true);
    expect(sim.cash).toBe(0);
    expect(sim.getPizzaPrice()).toBeGreaterThan(oldPrice);
  });

  it('unlocks floor pads when player stands on them with cash', () => {
    const sim = new Simulation(true);
    const pad = sim.unlockPads.find((p) => p.id === 'pad-table-2')!;
    expect(pad.unlocked).toBe(false);

    sim.cash = pad.cost + 20;
    sim.player.x = pad.x;
    sim.player.z = pad.z;

    for (let i = 0; i < 40; i++) {
      sim.update(0.05, 0, 0);
    }

    expect(pad.unlocked).toBe(true);
    const table2 = sim.tables.find((t) => t.id === 'table-2')!;
    expect(table2.unlocked).toBe(true);
  });

  it('unlocks and switches to new restaurant locations', () => {
    const sim = new Simulation(true);
    sim.cash = 2000;
    expect(sim.switchOrUnlockLocation('downtown')).toBe(true);
    expect(sim.currentLocationId).toBe('downtown');
    expect(sim.getPizzaPrice()).toBe(26);
  });
});
