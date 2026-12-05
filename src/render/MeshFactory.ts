import * as THREE from 'three';
import type { LocationConfig, StaffRole } from '../sim/types';

const CUSTOMER_COLORS = ['#e11d48', '#2563eb', '#eab308', '#16a34a', '#9333ea', '#06b6d4'];

const sharedPizzaGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.09, 16);
const sharedSauceGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.025, 16);
const sharedCashGeo = new THREE.BoxGeometry(0.56, 0.14, 0.32);
const sharedBandGeo = new THREE.BoxGeometry(0.16, 0.15, 0.33);

const matCrust = new THREE.MeshStandardMaterial({ color: '#e8a85a', roughness: 0.7 });
const matCheese = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.55 });
const matCash = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.5 });
const matCashBand = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
const matDarkCharcoal = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6 });
const matOrange = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.5 });
const matSkin = new THREE.MeshStandardMaterial({ color: '#fcd3a3', roughness: 0.65 });

export function createPizzaMesh(): THREE.Group {
  const g = new THREE.Group();
  const crust = new THREE.Mesh(sharedPizzaGeo, matCrust);
  crust.castShadow = true;
  crust.receiveShadow = true;
  g.add(crust);

  const cheese = new THREE.Mesh(sharedSauceGeo, matCheese);
  cheese.position.y = 0.05;
  g.add(cheese);

  const pepMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });
  const pepGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8);
  const offsets = [
    [0.14, 0.1],
    [-0.15, 0.12],
    [0.08, -0.16],
    [-0.12, -0.12],
    [0, 0.02],
  ];
  for (const [px, pz] of offsets) {
    const pep = new THREE.Mesh(pepGeo, pepMat);
    pep.position.set(px, 0.065, pz);
    g.add(pep);
  }
  return g;
}

export function createCashBillMesh(): THREE.Group {
  const g = new THREE.Group();
  const bill = new THREE.Mesh(sharedCashGeo, matCash);
  bill.castShadow = true;
  bill.receiveShadow = true;
  g.add(bill);

  const band = new THREE.Mesh(sharedBandGeo, matCashBand);
  g.add(band);
  return g;
}

export function createCharacterMesh(options: {
  shirtColor: string;
  hatColor?: string;
  isChef?: boolean;
  scale?: number;
}): { group: THREE.Group; body: THREE.Group; pizzaAnchor: THREE.Group } {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const shirtMat = new THREE.MeshStandardMaterial({ color: options.shirtColor, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.36, 10);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.14, 0.18, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.14, 0.18, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  // Torso
  const torsoGeo = new THREE.CapsuleGeometry(0.28, 0.34, 6, 12);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 0.64;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Head
  const headGeo = new THREE.SphereGeometry(0.24, 14, 14);
  const head = new THREE.Mesh(headGeo, matSkin);
  head.position.y = 1.18;
  head.castShadow = true;
  body.add(head);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#111827' });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.08, 1.2, 0.21);
  body.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.08, 1.2, 0.21);
  body.add(rightEye);

  // Hat
  if (options.isChef) {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), hatMat);
    base.position.y = 1.42;
    body.add(base);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), hatMat);
    puff.position.y = 1.56;
    body.add(puff);
  } else if (options.hatColor) {
    const hatMat = new THREE.MeshStandardMaterial({ color: options.hatColor, roughness: 0.55 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hatMat
    );
    dome.position.y = 1.22;
    body.add(dome);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.18), hatMat);
    visor.position.set(0, 1.25, 0.22);
    body.add(visor);
  }

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.08, 0.26, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.34, 0.66, 0.08);
  leftArm.rotation.x = -0.35;
  leftArm.castShadow = true;
  body.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.34, 0.66, 0.08);
  rightArm.rotation.x = -0.35;
  rightArm.castShadow = true;
  body.add(rightArm);

  const pizzaAnchor = new THREE.Group();
  pizzaAnchor.position.set(0, 0.72, 0.45);
  body.add(pizzaAnchor);

  if (options.scale) {
    group.scale.setScalar(options.scale);
  }

  return { group, body, pizzaAnchor };
}

export function createCustomerMesh(colorIndex: number, hasHat: boolean) {
  const color = CUSTOMER_COLORS[colorIndex % CUSTOMER_COLORS.length];
  return createCharacterMesh({
    shirtColor: color,
    hatColor: hasHat ? color : undefined,
  });
}

export function createStaffMesh(role: StaffRole) {
  if (role === 'cashier') {
    return createCharacterMesh({ shirtColor: '#0ea5e9', hatColor: '#0284c7' });
  }
  if (role === 'chef') {
    return createCharacterMesh({ shirtColor: '#f8fafc', isChef: true });
  }
  return createCharacterMesh({ shirtColor: '#fb923c', hatColor: '#ea580c' });
}

export function buildRestaurantEnvironment(loc: LocationConfig): THREE.Group {
  const env = new THREE.Group();

  // Checkerboard tiled floor texture
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5e6d3';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#ebd4ba';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = '#dfc2a3';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 0, 128, 128);
  ctx.strokeRect(0, 128, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);

  const floorTex = new THREE.CanvasTexture(canvas);
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(loc.floorWidth / 2, loc.floorDepth / 2);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(loc.floorWidth, 0.3, loc.floorDepth),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 })
  );
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  env.add(floor);

  // Exterior patio / sidewalk around entrance
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(loc.floorWidth + 6, 0.22, 4.5),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.9 })
  );
  sidewalk.position.set(0, -0.18, loc.floorDepth / 2 + 2.2);
  sidewalk.receiveShadow = true;
  env.add(sidewalk);

  // Walls (Back, Left, Right, Front with doorway)
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e07a5f', roughness: 0.75 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#3d2c2e', roughness: 0.7 });
  const wallH = 2.5;

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(loc.floorWidth, wallH, 0.35), wallMat);
  backWall.position.set(0, wallH / 2, -loc.floorDepth / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  env.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, loc.floorDepth), wallMat);
  leftWall.position.set(-loc.floorWidth / 2, wallH / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  env.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, loc.floorDepth), wallMat);
  rightWall.position.set(loc.floorWidth / 2, wallH / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  env.add(rightWall);

  // Front wall split around entrance
  const doorWidth = 2.8;
  const segW = (loc.floorWidth - doorWidth) / 2;
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH * 0.65, 0.35), wallMat);
  frontLeft.position.set(-doorWidth / 2 - segW / 2, (wallH * 0.65) / 2, loc.floorDepth / 2);
  frontLeft.castShadow = true;
  env.add(frontLeft);

  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH * 0.65, 0.35), wallMat);
  frontRight.position.set(doorWidth / 2 + segW / 2, (wallH * 0.65) / 2, loc.floorDepth / 2);
  frontRight.castShadow = true;
  env.add(frontRight);

  // Welcome mat
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.04, 1.1),
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.9 })
  );
  matMesh.position.set(loc.entrance.x, 0.02, loc.entrance.z - 0.3);
  env.add(matMesh);

  // Framed pizza art on back wall
  for (const ax of [-4.5, 0, 4.5]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.1), trimMat);
    frame.position.set(ax, 1.55, -loc.floorDepth / 2 + 0.2);
    env.add(frame);
    const art = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.78, 0.12),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 })
    );
    art.position.set(ax, 1.55, -loc.floorDepth / 2 + 0.21);
    env.add(art);
  }

  return env;
}

export function createCounterMesh(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Main black & orange striped L-counter
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 1.2), matDarkCharcoal);
  base.position.set(0.7, 0.425, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.16, 1.24), matOrange);
  stripe.position.set(0.7, 0.72, 0);
  g.add(stripe);

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 0.1, 1.3),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
  );
  top.position.set(0.7, 0.9, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Cash Register at right end
  const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.55), matDarkCharcoal);
  regBase.position.set(1.9, 1.12, 0);
  regBase.castShadow = true;
  g.add(regBase);

  const regScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.32, 0.08),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.4 })
  );
  regScreen.position.set(1.9, 1.4, -0.1);
  g.add(regScreen);

  return g;
}

export function createOvenMesh(): {
  group: THREE.Group;
  emberMat: THREE.MeshStandardMaterial;
  pizzaStackAnchor: THREE.Group;
} {
  const group = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.6, 1.4), matDarkCharcoal);
  body.position.y = 0.8;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 1.44), matOrange);
  trim.position.y = 1.62;
  group.add(trim);

  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.8, 12),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 })
  );
  chimney.position.set(0, 2.0, -0.2);
  chimney.castShadow = true;
  group.add(chimney);

  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ff6b00',
    emissive: '#ff4500',
    emissiveIntensity: 1.2,
  });
  const opening = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.12), emberMat);
  opening.position.set(0, 0.72, 0.68);
  group.add(opening);

  // Side pickup rack
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.9), matDarkCharcoal);
  rack.position.set(1.45, 0.375, 0.3);
  rack.castShadow = true;
  rack.receiveShadow = true;
  group.add(rack);

  const rackTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), matOrange);
  rackTop.position.set(1.45, 0.78, 0.3);
  group.add(rackTop);

  const pizzaStackAnchor = new THREE.Group();
  pizzaStackAnchor.position.set(1.45, 0.86, 0.3);
  group.add(pizzaStackAnchor);

  return { group, emberMat, pizzaStackAnchor };
}

export function createTableMesh(): { group: THREE.Group; cashAnchor: THREE.Group } {
  const group = new THREE.Group();

  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.72, 10), matDarkCharcoal);
  leg.position.y = 0.36;
  leg.castShadow = true;
  group.add(leg);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.1, 20), matOrange);
  top.position.y = 0.75;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Two chairs
  for (const sx of [-0.95, 0.95]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), matOrange);
    seat.position.set(sx, 0.44, 0);
    seat.castShadow = true;
    group.add(seat);

    const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.44, 8), matDarkCharcoal);
    chairLeg.position.set(sx, 0.22, 0);
    group.add(chairLeg);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.46), matOrange);
    back.position.set(sx + Math.sign(sx) * 0.28, 0.68, 0);
    back.castShadow = true;
    group.add(back);
  }

  const cashAnchor = new THREE.Group();
  cashAnchor.position.set(0, 0.86, 0);
  group.add(cashAnchor);

  return { group, cashAnchor };
}

export function createUnlockPadMesh(label: string, cost: number): {
  group: THREE.Group;
  updateProgress: (paid: number, cost: number, canAfford: boolean) => void;
} {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);

  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.04;
  group.add(plane);

  let lastKey = '';
  const updateProgress = (paid: number, total: number, canAfford: boolean) => {
    const remaining = Math.max(0, Math.ceil(total - paid));
    const ratio = Math.min(1, paid / total);
    const key = `${remaining}-${canAfford}-${Math.round(ratio * 100)}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.clearRect(0, 0, 256, 256);

    // Outer rounded box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = canAfford ? '#4ade80' : '#f97316';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 228, 28);
    ctx.fill();
    ctx.stroke();

    // Progress fill bar at bottom
    if (ratio > 0) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(28, 194, 200 * ratio, 26, 10);
      ctx.fill();
    }

    // Label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 128, 90);

    // Cost
    ctx.fillStyle = canAfford ? '#4ade80' : '#facc15';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`$${remaining}`, 128, 152);

    tex.needsUpdate = true;
  };

  updateProgress(0, cost, false);
  return { group, updateProgress };
}
