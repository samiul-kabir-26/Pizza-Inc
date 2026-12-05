import {
  LOCATIONS,
  STAFF_HIRE_CONFIGS,
  UPGRADE_CONFIGS,
  getStaffHireCost,
  getUpgradeCost,
  getUpgradeValue,
} from '../config/gameConfig';
import type { AudioManager } from '../audio/AudioManager';
import type { Simulation } from '../sim/Simulation';
import type { StaffRole, UpgradeId } from '../sim/types';

type ActiveModal = 'none' | 'upgrades' | 'staff' | 'locations' | 'settings' | 'offline';

export class UIManager {
  private readonly sim: Simulation;
  private readonly audio: AudioManager;
  private readonly root: HTMLElement;

  private cashEl!: HTMLElement;
  private rateEl!: HTMLElement;
  private locationEl!: HTMLElement;
  private priceEl!: HTMLElement;
  private tutorialEl!: HTMLElement;
  private upgradeBadgeEl!: HTMLElement;
  private staffBadgeEl!: HTMLElement;
  private modalBackdrop!: HTMLElement;
  private modalBody!: HTMLElement;
  private modalTitle!: HTMLElement;

  private activeModal: ActiveModal = 'none';
  private tutorialDismissed = false;

  constructor(sim: Simulation, audio: AudioManager, hudOverlay: HTMLElement) {
    this.sim = sim;
    this.audio = audio;
    this.root = hudOverlay;

    this.buildHUD();
    if (this.sim.pendingOfflineEarnings > 0) {
      this.openModal('offline');
    }
  }

  private buildHUD(): void {
    const hud = document.createElement('div');
    hud.className = 'hud-chrome';
    hud.innerHTML = `
      <div class="top-bar">
        <div class="stat-pill cash-pill">
          <span class="pill-icon">💵</span>
          <div>
            <div class="cash-value" id="hud-cash">$0</div>
            <div class="cash-rate" id="hud-rate">+$0/s</div>
          </div>
        </div>

        <div class="stat-pill location-pill">
          <div class="loc-name" id="hud-location">Neighborhood Pizzeria</div>
          <div class="loc-price" id="hud-price">$12 / pizza</div>
        </div>

        <button class="icon-btn" id="btn-settings" aria-label="Settings">⚙️</button>
      </div>

      <div class="tutorial-banner" id="tutorial-banner">
        Move with <b>WASD / Arrows</b> or <b>Drag</b> • Pick up pizzas at the oven → Deliver to counter → Stand on glowing pads to expand!
      </div>

      <div class="bottom-dock">
        <button class="dock-btn" id="btn-upgrades">
          <span>⚡ Upgrades</span>
          <span class="badge hidden" id="badge-upgrades">!</span>
        </button>
        <button class="dock-btn" id="btn-staff">
          <span>👨‍🍳 Staff</span>
          <span class="badge hidden" id="badge-staff">!</span>
        </button>
        <button class="dock-btn" id="btn-locations">
          <span>🏪 Shops</span>
        </button>
      </div>

      <div class="modal-backdrop hidden" id="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 id="modal-title">Title</h2>
            <button class="close-btn" id="modal-close">✕</button>
          </div>
          <div class="modal-body" id="modal-body"></div>
        </div>
      </div>
    `;

    this.root.appendChild(hud);

    this.cashEl = hud.querySelector('#hud-cash')!;
    this.rateEl = hud.querySelector('#hud-rate')!;
    this.locationEl = hud.querySelector('#hud-location')!;
    this.priceEl = hud.querySelector('#hud-price')!;
    this.tutorialEl = hud.querySelector('#tutorial-banner')!;
    this.upgradeBadgeEl = hud.querySelector('#badge-upgrades')!;
    this.staffBadgeEl = hud.querySelector('#badge-staff')!;
    this.modalBackdrop = hud.querySelector('#modal-backdrop')!;
    this.modalBody = hud.querySelector('#modal-body')!;
    this.modalTitle = hud.querySelector('#modal-title')!;

    hud.querySelector('#btn-upgrades')!.addEventListener('click', () => {
      this.audio.unlock();
      this.openModal(this.activeModal === 'upgrades' ? 'none' : 'upgrades');
    });
    hud.querySelector('#btn-staff')!.addEventListener('click', () => {
      this.audio.unlock();
      this.openModal(this.activeModal === 'staff' ? 'none' : 'staff');
    });
    hud.querySelector('#btn-locations')!.addEventListener('click', () => {
      this.audio.unlock();
      this.openModal(this.activeModal === 'locations' ? 'none' : 'locations');
    });
    hud.querySelector('#btn-settings')!.addEventListener('click', () => {
      this.audio.unlock();
      this.openModal(this.activeModal === 'settings' ? 'none' : 'settings');
    });
    hud.querySelector('#modal-close')!.addEventListener('click', () => this.openModal('none'));
    this.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.modalBackdrop) this.openModal('none');
    });
  }

  public openModal(modal: ActiveModal): void {
    this.activeModal = modal;
    if (modal === 'none') {
      this.modalBackdrop.classList.add('hidden');
      return;
    }
    this.modalBackdrop.classList.remove('hidden');
    this.renderModalContent();
  }

  private renderModalContent(): void {
    if (this.activeModal === 'upgrades') {
      this.modalTitle.textContent = 'Restaurant Upgrades';
      const ids: UpgradeId[] = [
        'pizzaPrice',
        'ovenSpeed',
        'ovenCapacity',
        'playerSpeed',
        'playerCapacity',
      ];
      this.modalBody.innerHTML = ids
        .map((id) => this.renderUpgradeRow(id))
        .join('');
      this.bindUpgradeButtons();
    } else if (this.activeModal === 'staff') {
      this.modalTitle.textContent = 'Staff & Automation';
      const roles: StaffRole[] = ['cashier', 'server', 'chef'];
      const hireRows = roles.map((r) => this.renderStaffHireRow(r)).join('');
      const staffUpgrades = (['staffSpeed', 'staffCapacity'] as UpgradeId[])
        .map((id) => this.renderUpgradeRow(id))
        .join('');
      this.modalBody.innerHTML = `
        <div class="section-label">Hire Employees (Current Shop)</div>
        ${hireRows}
        <div class="section-label" style="margin-top:12px;">Staff Skill Upgrades</div>
        ${staffUpgrades}
      `;
      this.bindStaffButtons();
      this.bindUpgradeButtons();
    } else if (this.activeModal === 'locations') {
      this.modalTitle.textContent = 'Expand Pizza Empire';
      this.modalBody.innerHTML = LOCATIONS.map((loc) => {
        const unlocked = this.sim.unlockedLocationIds.includes(loc.id);
        const active = this.sim.currentLocationId === loc.id;
        const canAfford = this.sim.cash >= loc.unlockCost;
        let btnHtml = '';
        if (active) {
          btnHtml = `<button class="action-btn active" disabled>Active</button>`;
        } else if (unlocked) {
          btnHtml = `<button class="action-btn" data-loc="${loc.id}">Travel</button>`;
        } else {
          btnHtml = `<button class="action-btn ${canAfford ? '' : 'disabled'}" data-loc="${loc.id}" ${canAfford ? '' : 'disabled'}>Unlock $${loc.unlockCost}</button>`;
        }
        return `
          <div class="list-row">
            <div>
              <div class="row-title">${loc.name}</div>
              <div class="row-sub">${loc.subtitle} • Base $${loc.pizzaBasePrice}/pizza</div>
            </div>
            ${btnHtml}
          </div>
        `;
      }).join('');
      this.modalBody.querySelectorAll<HTMLButtonElement>('[data-loc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.loc!;
          if (this.sim.switchOrUnlockLocation(id)) {
            this.openModal('none');
          }
        });
      });
    } else if (this.activeModal === 'settings') {
      this.modalTitle.textContent = 'Settings';
      this.modalBody.innerHTML = `
        <div class="list-row">
          <div>
            <div class="row-title">Sound Effects</div>
            <div class="row-sub">Cash, cooking & unlock chimes</div>
          </div>
          <button class="action-btn" id="toggle-sfx">${this.sim.soundEnabled ? 'ON' : 'OFF'}</button>
        </div>
        <div class="list-row">
          <div>
            <div class="row-title">Background Music</div>
            <div class="row-sub">Light restaurant groove</div>
          </div>
          <button class="action-btn" id="toggle-bgm">${this.sim.musicEnabled ? 'ON' : 'OFF'}</button>
        </div>
        <div class="list-row">
          <div>
            <div class="row-title">Reset Progress</div>
            <div class="row-sub">Start a brand-new pizzeria</div>
          </div>
          <button class="action-btn danger" id="btn-reset-save">Reset</button>
        </div>
      `;
      this.modalBody.querySelector('#toggle-sfx')!.addEventListener('click', () => {
        this.sim.soundEnabled = !this.sim.soundEnabled;
        this.audio.setSoundEnabled(this.sim.soundEnabled);
        this.sim.save();
        this.renderModalContent();
      });
      this.modalBody.querySelector('#toggle-bgm')!.addEventListener('click', () => {
        this.sim.musicEnabled = !this.sim.musicEnabled;
        this.audio.setMusicEnabled(this.sim.musicEnabled);
        this.sim.save();
        this.renderModalContent();
      });
      this.modalBody.querySelector('#btn-reset-save')!.addEventListener('click', () => {
        this.sim.resetSave();
        this.openModal('none');
      });
    } else if (this.activeModal === 'offline') {
      this.modalTitle.textContent = 'Welcome Back!';
      const mins = Math.max(1, Math.floor(this.sim.pendingOfflineSeconds / 60));
      this.modalBody.innerHTML = `
        <div class="offline-box">
          <div class="offline-time">Your staff kept baking for <b>${mins} min</b> while you were away!</div>
          <div class="offline-amount">+$${this.sim.pendingOfflineEarnings}</div>
          <button class="action-btn" id="btn-claim-offline" style="width:100%;padding:12px;font-size:16px;">Collect Cash</button>
        </div>
      `;
      this.modalBody.querySelector('#btn-claim-offline')!.addEventListener('click', () => {
        this.sim.claimOfflineEarnings(1);
        this.openModal('none');
      });
    }
  }

  private renderUpgradeRow(id: UpgradeId): string {
    const cfg = UPGRADE_CONFIGS[id];
    const lvl = this.sim.upgrades[id];
    const maxed = lvl >= cfg.maxLevel;
    const cost = getUpgradeCost(id, lvl);
    const val = getUpgradeValue(id, lvl);
    const canAfford = !maxed && this.sim.cash >= cost;

    return `
      <div class="list-row">
        <div>
          <div class="row-title">${cfg.name} <span class="lvl-tag">Lv.${lvl}/${cfg.maxLevel}</span></div>
          <div class="row-sub">${cfg.description} (${val} ${cfg.unit})</div>
        </div>
        <button class="action-btn ${canAfford ? '' : 'disabled'}" data-upgrade="${id}" ${canAfford ? '' : 'disabled'}>
          ${maxed ? 'MAX' : `$${cost}`}
        </button>
      </div>
    `;
  }

  private renderStaffHireRow(role: StaffRole): string {
    const cfg = STAFF_HIRE_CONFIGS[role];
    const count = this.sim.getStaffCount(role);
    const maxed = count >= cfg.maxCount;
    const cost = getStaffHireCost(role, count);
    const canAfford = !maxed && this.sim.cash >= cost;

    return `
      <div class="list-row">
        <div>
          <div class="row-title">${cfg.title} <span class="lvl-tag">${count}/${cfg.maxCount}</span></div>
          <div class="row-sub">${cfg.description}</div>
        </div>
        <button class="action-btn ${canAfford ? '' : 'disabled'}" data-hire="${role}" ${canAfford ? '' : 'disabled'}>
          ${maxed ? 'FULL' : `Hire $${cost}`}
        </button>
      </div>
    `;
  }

  private bindUpgradeButtons(): void {
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as UpgradeId;
        if (this.sim.buyUpgrade(id)) {
          this.renderModalContent();
        }
      });
    });
  }

  private bindStaffButtons(): void {
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-hire]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const role = btn.dataset.hire as StaffRole;
        if (this.sim.hireStaff(role)) {
          this.renderModalContent();
        }
      });
    });
  }

  public update(): void {
    const loc = this.sim.getLocationConfig();
    this.cashEl.textContent = `$${Math.floor(this.sim.cash).toLocaleString()}`;
    const rate = this.sim.getEstimatedIncomePerSec();
    this.rateEl.textContent = rate > 0 ? `+$${rate.toFixed(1)}/s idle` : 'Manual mode';
    this.locationEl.textContent = loc.name;
    this.priceEl.textContent = `$${this.sim.getPizzaPrice()} / pizza • Served: ${this.sim.pizzasServed}`;

    if (!this.tutorialDismissed && this.sim.pizzasServed >= 3) {
      this.tutorialDismissed = true;
      this.tutorialEl.classList.add('hidden');
    }

    const canUpgrade = (['pizzaPrice', 'ovenSpeed', 'ovenCapacity', 'playerSpeed', 'playerCapacity'] as UpgradeId[]).some(
      (id) => this.sim.upgrades[id] < UPGRADE_CONFIGS[id].maxLevel && this.sim.cash >= getUpgradeCost(id, this.sim.upgrades[id])
    );
    this.upgradeBadgeEl.classList.toggle('hidden', !canUpgrade);

    const canHireOrStaffUpgrade =
      (['cashier', 'server', 'chef'] as StaffRole[]).some(
        (r) => this.sim.getStaffCount(r) < STAFF_HIRE_CONFIGS[r].maxCount && this.sim.cash >= getStaffHireCost(r, this.sim.getStaffCount(r))
      ) ||
      (['staffSpeed', 'staffCapacity'] as UpgradeId[]).some(
        (id) => this.sim.upgrades[id] < UPGRADE_CONFIGS[id].maxLevel && this.sim.cash >= getUpgradeCost(id, this.sim.upgrades[id])
      );
    this.staffBadgeEl.classList.toggle('hidden', !canHireOrStaffUpgrade);

    if (this.activeModal !== 'none' && this.activeModal !== 'settings' && this.activeModal !== 'offline') {
      // Refresh affordability states without breaking scroll
      this.modalBody.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
        const id = btn.dataset.upgrade as UpgradeId;
        const lvl = this.sim.upgrades[id];
        const maxed = lvl >= UPGRADE_CONFIGS[id].maxLevel;
        const canAfford = !maxed && this.sim.cash >= getUpgradeCost(id, lvl);
        btn.disabled = !canAfford;
        btn.classList.toggle('disabled', !canAfford);
      });
      this.modalBody.querySelectorAll<HTMLButtonElement>('[data-hire]').forEach((btn) => {
        const role = btn.dataset.hire as StaffRole;
        const cnt = this.sim.getStaffCount(role);
        const maxed = cnt >= STAFF_HIRE_CONFIGS[role].maxCount;
        const canAfford = !maxed && this.sim.cash >= getStaffHireCost(role, cnt);
        btn.disabled = !canAfford;
        btn.classList.toggle('disabled', !canAfford);
      });
    }
  }
}
