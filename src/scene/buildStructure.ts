import * as THREE from 'three';
import { HOUSE } from './dimensions';
import type { MaterialLibrary } from './materials';

export interface WallOpening {
  x0: number; // along wall local length from 0..length
  x1: number;
  y0: number; // bottom relative to wall base
  y1: number;
}

/**
 * Helper to extrude a vertical wall with true rectangular holes so glass openings
 * seamlessly show the furnished interior without Z-fighting.
 */
function createWallWithOpenings(
  length: number,
  height: number,
  thickness: number,
  openings: WallOpening[],
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(length, 0);
  shape.lineTo(length, height);
  shape.lineTo(0, height);
  shape.closePath();

  for (const op of openings) {
    const hole = new THREE.Path();
    hole.moveTo(op.x0, op.y0);
    hole.lineTo(op.x1, op.y0);
    hole.lineTo(op.x1, op.y1);
    hole.lineTo(op.x0, op.y1);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  // Normalize UVs to meters so stucco textures tile evenly across walls of any width
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25);
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Composite multi-part framed window with sill, perimeter frame, mullions, and physical glass.
 */
function createFramedWindow(
  width: number,
  height: number,
  depth: number,
  mats: MaterialLibrary,
  opts: {
    mullionsV?: number;
    mullionsH?: number;
    sill?: boolean;
    curtains?: boolean;
    wreath?: boolean;
    frosted?: boolean;
  } = {}
): THREE.Group {
  const g = new THREE.Group();
  const frameT = 0.065;
  const frameD = depth + 0.03;

  // Outer frame (top, bottom, left, right)
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, frameT, frameD), mats.windowFrame);
  top.position.set(0, height / 2 - frameT / 2, 0);
  top.castShadow = true;
  g.add(top);

  const bot = new THREE.Mesh(new THREE.BoxGeometry(width, frameT, frameD), mats.windowFrame);
  bot.position.set(0, -height / 2 + frameT / 2, 0);
  g.add(bot);

  const left = new THREE.Mesh(new THREE.BoxGeometry(frameT, height - frameT * 2, frameD), mats.windowFrame);
  left.position.set(-width / 2 + frameT / 2, 0, 0);
  g.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(frameT, height - frameT * 2, frameD), mats.windowFrame);
  right.position.set(width / 2 - frameT / 2, 0, 0);
  g.add(right);

  // Subtle recessed sash frame
  const innerW = width - frameT * 2;
  const innerH = height - frameT * 2;
  const mv = opts.mullionsV ?? 1;
  const mh = opts.mullionsH ?? 0;

  for (let i = 1; i <= mv; i++) {
    const x = -innerW / 2 + (innerW / (mv + 1)) * i;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, innerH, 0.045), mats.windowFrame);
    bar.position.set(x, 0, 0.01);
    g.add(bar);
  }
  for (let j = 1; j <= mh; j++) {
    const y = -innerH / 2 + (innerH / (mh + 1)) * j;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.032, 0.045), mats.windowFrame);
    bar.position.set(0, y, 0.01);
    g.add(bar);
  }

  // Optical glass pane
  const glassMat = opts.frosted ? mats.showerGlass : mats.windowGlass;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), glassMat);
  glass.position.set(0, 0, 0);
  glass.renderOrder = 2;
  g.add(glass);

  // Exterior stone protruding sill (matches crisp pale sill on front kitchen window)
  if (opts.sill) {
    const sillMesh = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.16, 0.07, depth + 0.11),
      mats.whiteTrim
    );
    sillMesh.position.set(0, -height / 2 - 0.02, 0.045);
    sillMesh.castShadow = true;
    sillMesh.receiveShadow = true;
    g.add(sillMesh);
  }

  // Subtle interior linen curtain panels framing the tall bedroom/porch window
  if (opts.curtains) {
    const panelW = innerW * 0.24;
    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(
        new THREE.BoxGeometry(panelW, innerH * 0.96, 0.05),
        mats.curtainLinen
      );
      drape.position.set(side * (innerW / 2 - panelW / 2 - 0.02), 0, -depth * 0.48);
      g.add(drape);
    }
  }

  // Decorative olive/boxwood wreath centered in the foyer tall window (straight from photo!)
  if (opts.wreath) {
    const wreathMat = new THREE.MeshStandardMaterial({
      color: '#3f5a38',
      roughness: 0.9,
      metalness: 0.0,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 20), wreathMat);
    ring.position.set(0, 0.16, 0.04);
    g.add(ring);
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.02), mats.blackMetal);
    ribbon.position.set(0, 0.42, 0.04);
    g.add(ribbon);
  }

  return g;
}

/**
 * Matte-black architectural vertical coach sconce with warm frosted bulb cylinder.
 */
function createCoachSconce(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.03), mats.blackMetal);
  g.add(plate);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.11), mats.blackMetal);
  arm.position.set(0, 0.05, 0.06);
  g.add(arm);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.13), mats.blackMetal);
  hood.position.set(0, 0.11, 0.09);
  g.add(hood);

  const glassCage = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.19, 0.1),
    mats.sconceGlow
  );
  glassCage.position.set(0, 0.0, 0.09);
  g.add(glassCage);

  const bottomCap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.12), mats.blackMetal);
  bottomCap.position.set(0, -0.1, 0.09);
  g.add(bottomCap);

  return g;
}

/**
 * Front entry door: stained walnut wood with 5 centered vertical glass lites and black hardware.
 * Returns pivot group hinged at left edge so the door swings inward realistically!
 */
function createFrontEntryDoor(
  width: number,
  height: number,
  depth: number,
  mats: MaterialLibrary
): { group: THREE.Group; pivot: THREE.Group; hitMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const frameT = 0.065;

  // Door jamb frame
  const topF = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, frameT, depth + 0.04), mats.windowFrame);
  topF.position.set(0, height / 2 - frameT / 2, 0);
  g.add(topF);
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, height, depth + 0.04), mats.windowFrame);
    jamb.position.set(s * (width / 2 - frameT / 2), 0, 0);
    g.add(jamb);
  }

  // Hinge pivot at left inner jamb so positive rotation opens smoothly inward (-Z)
  const leafW = width - frameT * 2;
  const leafH = height - frameT - 0.02;
  const pivot = new THREE.Group();
  pivot.position.set(-leafW / 2, 0, 0);
  g.add(pivot);

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.06), mats.frontDoorWood);
  leaf.position.set(leafW / 2, -0.02, 0.01);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  pivot.add(leaf);

  // 5 modern stacked frosted glass lites matching reference photo
  const liteW = 0.18;
  const liteH = 0.24;
  for (let i = 0; i < 5; i++) {
    const ly = -0.58 + i * 0.34;
    const liteFrame = new THREE.Mesh(
      new THREE.BoxGeometry(liteW + 0.035, liteH + 0.035, 0.072),
      mats.blackMetal
    );
    liteFrame.position.set(leafW / 2 - 0.08, ly, 0.01);
    pivot.add(liteFrame);

    const liteGlass = new THREE.Mesh(
      new THREE.BoxGeometry(liteW, liteH, 0.078),
      mats.sconceGlow
    );
    liteGlass.position.set(leafW / 2 - 0.08, ly, 0.01);
    pivot.add(liteGlass);
  }

  // Modern vertical black pull handle
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10), mats.blackMetal);
  handle.position.set(leafW * 0.84, -0.08, 0.08);
  pivot.add(handle);
  for (const hy of [-0.22, 0.06]) {
    const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8), mats.blackMetal);
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(leafW * 0.84, hy, 0.048);
    pivot.add(standoff);
  }

  // Invisible interactive hit box attached to door leaf
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(leafW + 0.1, leafH + 0.1, 0.32),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(leafW / 2, 0, 0.02);
  hitMesh.layers.set(1);
  hitMesh.userData.interactiveType = 'door';
  hitMesh.userData.doorId = 'front';
  pivot.add(hitMesh);

  return { group: g, pivot, hitMesh };
}

/**
 * Rear patio glass sliding door leading from Living Room to backyard wood deck.
 */
function createRearPatioDoor(
  width: number,
  height: number,
  depth: number,
  mats: MaterialLibrary
): { group: THREE.Group; slidingPanel: THREE.Group; hitMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const ft = 0.06;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, ft, depth + 0.02), mats.windowFrame);
  top.position.set(0, height / 2 - ft / 2, 0);
  g.add(top);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width, ft, depth + 0.02), mats.windowFrame);
  bot.position.set(0, -height / 2 + ft / 2, 0);
  g.add(bot);
  for (const sx of [-width / 2 + ft / 2, width / 2 - ft / 2]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(ft, height, depth + 0.02), mats.windowFrame);
    stile.position.set(sx, 0, 0);
    g.add(stile);
  }
  // Fixed left glass pane
  const fixedW = (width - ft * 2) / 2;
  const fixedGlass = new THREE.Mesh(new THREE.PlaneGeometry(fixedW, height - ft * 2), mats.windowGlass);
  fixedGlass.position.set(-fixedW / 2, 0, -0.02);
  fixedGlass.renderOrder = 2;
  g.add(fixedGlass);

  // Sliding right glass panel
  const slidingPanel = new THREE.Group();
  const sFrame = new THREE.Mesh(new THREE.BoxGeometry(fixedW + 0.04, height - ft * 2, 0.05), mats.windowFrame);
  // Hollow frame rails
  sFrame.visible = false;
  const sTop = new THREE.Mesh(new THREE.BoxGeometry(fixedW + 0.04, 0.045, 0.045), mats.windowFrame);
  sTop.position.set(0, (height - ft * 2) / 2 - 0.022, 0.02);
  slidingPanel.add(sTop);
  const sBot = sTop.clone();
  sBot.position.y = -(height - ft * 2) / 2 + 0.022;
  slidingPanel.add(sBot);
  const sLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, height - ft * 2, 0.045), mats.windowFrame);
  sLeft.position.set(-fixedW / 2 + 0.022, 0, 0.02);
  slidingPanel.add(sLeft);
  const sRight = sLeft.clone();
  sRight.position.x = fixedW / 2 - 0.022;
  slidingPanel.add(sRight);
  const sGlass = new THREE.Mesh(new THREE.PlaneGeometry(fixedW - 0.04, height - ft * 2 - 0.04), mats.windowGlass);
  sGlass.position.set(0, 0, 0.02);
  sGlass.renderOrder = 2;
  slidingPanel.add(sGlass);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 0.07), mats.blackMetal);
  handle.position.set(-fixedW / 2 + 0.07, -0.05, 0.055);
  slidingPanel.add(handle);
  slidingPanel.position.set(fixedW / 2, 0, 0);
  g.add(slidingPanel);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.35),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.layers.set(1);
  hitMesh.userData.interactiveType = 'door';
  hitMesh.userData.doorId = 'patio';
  g.add(hitMesh);

  return { group: g, slidingPanel, hitMesh };
}

/**
 * Interior hinged wooden door (shown slightly ajar in Cutaway for realistic architectural flow).
 */
function createInteriorDoor(
  width: number,
  height: number,
  mats: MaterialLibrary,
  swingAngleRad: number
): THREE.Group {
  const pivot = new THREE.Group();
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.045), mats.interiorDoor);
  leaf.position.set(width / 2, height / 2, 0);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  pivot.add(leaf);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), mats.blackMetal);
  knob.position.set(width - 0.08, 0.96, 0.042);
  pivot.add(knob);

  const knobBack = knob.clone();
  knobBack.position.z = -0.042;
  pivot.add(knobBack);

  pivot.rotation.y = swingAngleRad;
  return pivot;
}

export interface StructureResult {
  group: THREE.Group;
  porchLightPositions: THREE.Vector3[];
  frontDoorPivot: THREE.Group;
  patioDoorPanel: THREE.Group;
  doorHitMeshes: THREE.Mesh[];
}

function createHouseNumberPlaque(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#23201d';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#6f655a';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#f5efe6';
  ctx.font = 'bold 74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('24', 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.16, 0.024),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.35 })
  );
}

export function buildStructure(mats: MaterialLibrary): StructureResult {
  const group = new THREE.Group();
  group.name = 'HouseStructure';
  const { floorY, wallH, extT, intT } = HOUSE;
  const porchLightPositions: THREE.Vector3[] = [];
  const doorHitMeshes: THREE.Mesh[] = [];

  // 1. Concrete Foundation Plinth (spans full footprint so zero gaps to lawn)
  const leftFound = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.leftX1 - HOUSE.leftX0, floorY, HOUSE.frontZ - HOUSE.backZ),
    mats.plinthStone
  );
  leftFound.position.set(
    (HOUSE.leftX0 + HOUSE.leftX1) / 2,
    floorY / 2,
    (HOUSE.backZ + HOUSE.frontZ) / 2
  );
  leftFound.castShadow = true;
  leftFound.receiveShadow = true;
  group.add(leftFound);

  const mainFound = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.rightX1 - HOUSE.leftX1, floorY, HOUSE.porchWallZ - HOUSE.backZ),
    mats.plinthStone
  );
  mainFound.position.set(
    (HOUSE.leftX1 + HOUSE.rightX1) / 2,
    floorY / 2,
    (HOUSE.backZ + HOUSE.porchWallZ) / 2
  );
  mainFound.castShadow = true;
  mainFound.receiveShadow = true;
  group.add(mainFound);

  // Subtle horizontal concrete plinth skirt under front gable matching photo
  const frontSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.leftX1 - HOUSE.leftX0 + 0.06, 0.42, 0.08),
    mats.plinthStone
  );
  frontSkirt.position.set((HOUSE.leftX0 + HOUSE.leftX1) / 2, 0.21, HOUSE.frontZ + 0.01);
  frontSkirt.receiveShadow = true;
  group.add(frontSkirt);

  // 2. Interior Floor Finishes (offset slightly above foundation top to prevent Z-fighting)
  const fTop = floorY + 0.01;
  // Living + Dining oak plank floor
  const livingFloor = new THREE.Mesh(
    new THREE.BoxGeometry(3.84, 0.02, 5.75),
    mats.oakFloor
  );
  livingFloor.position.set(-3.12, fTop, -1.18);
  livingFloor.receiveShadow = true;
  group.add(livingFloor);

  // Kitchen light ceramic tile floor
  const kitchenFloor = new THREE.Mesh(
    new THREE.BoxGeometry(3.84, 0.02, 2.45),
    mats.tileFloor
  );
  kitchenFloor.position.set(-3.12, fTop, 2.86);
  kitchenFloor.receiveShadow = true;
  group.add(kitchenFloor);

  // Entry Foyer + Hallway oak floor
  const hallFloor = new THREE.Mesh(
    new THREE.BoxGeometry(2.92, 0.02, 3.0),
    mats.oakFloor
  );
  hallFloor.position.set(0.24, fTop, 0.56);
  hallFloor.receiveShadow = true;
  group.add(hallFloor);

  // Bathroom light tile floor
  const bathFloor = new THREE.Mesh(
    new THREE.BoxGeometry(2.92, 0.02, 3.12),
    mats.tileFloor
  );
  bathFloor.position.set(0.24, fTop, -2.48);
  bathFloor.receiveShadow = true;
  group.add(bathFloor);

  // Bedroom warm oak floor
  const bedFloor = new THREE.Mesh(
    new THREE.BoxGeometry(3.38, 0.02, 6.02),
    mats.oakFloor
  );
  bedFloor.position.set(3.36, fTop, -1.0);
  bedFloor.receiveShadow = true;
  group.add(bedFloor);

  // 3. Covered Front Porch Deck + Entry Steps + Rear Patio Wood Deck
  const porchBase = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.rightX1 - HOUSE.leftX1, floorY - 0.05, HOUSE.frontZ - HOUSE.porchWallZ),
    mats.plinthStone
  );
  porchBase.position.set(
    (HOUSE.leftX1 + HOUSE.rightX1) / 2,
    (floorY - 0.05) / 2,
    (HOUSE.porchWallZ + HOUSE.frontZ) / 2
  );
  porchBase.castShadow = true;
  porchBase.receiveShadow = true;
  group.add(porchBase);

  const porchDeck = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.rightX1 - HOUSE.leftX1 + 0.04, 0.06, HOUSE.frontZ - HOUSE.porchWallZ + 0.06),
    mats.porchDeck
  );
  porchDeck.position.set(
    (HOUSE.leftX1 + HOUSE.rightX1) / 2,
    floorY - 0.02,
    (HOUSE.porchWallZ + HOUSE.frontZ) / 2
  );
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  // Wide front wooden porch steps matching floor plan
  const stepW = HOUSE.porchStepX1 - HOUSE.porchStepX0;
  const stepCenterX = (HOUSE.porchStepX0 + HOUSE.porchStepX1) / 2;
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.17, 0.36), mats.porchDeck);
  step1.position.set(stepCenterX, 0.085, HOUSE.frontZ + 0.52);
  step1.castShadow = true;
  step1.receiveShadow = true;
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.17, 0.36), mats.porchDeck);
  step2.position.set(stepCenterX, 0.25, HOUSE.frontZ + 0.18);
  step2.castShadow = true;
  step2.receiveShadow = true;
  group.add(step2);

  // Porch low stone-capped half wall (knee wall) enclosing right half of porch (matches photo!)
  const kneeX0 = 1.9;
  const kneeX1 = HOUSE.rightX1 - 0.04;
  const kneeLen = kneeX1 - kneeX0;
  const kneeWall = new THREE.Mesh(new THREE.BoxGeometry(kneeLen, 0.44, 0.24), mats.trimBand);
  kneeWall.position.set((kneeX0 + kneeX1) / 2, floorY + 0.22, HOUSE.frontZ - 0.1);
  kneeWall.castShadow = true;
  kneeWall.receiveShadow = true;
  group.add(kneeWall);

  const kneeCap = new THREE.Mesh(new THREE.BoxGeometry(kneeLen + 0.12, 0.06, 0.32), mats.whiteTrim);
  kneeCap.position.set((kneeX0 + kneeX1) / 2, floorY + 0.47, HOUSE.frontZ - 0.1);
  kneeCap.castShadow = true;
  kneeCap.receiveShadow = true;
  group.add(kneeCap);

  // Right return knee wall closing the right side edge of porch
  const sideKnee = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, HOUSE.frontZ - HOUSE.porchWallZ - 0.12), mats.trimBand);
  sideKnee.position.set(HOUSE.rightX1 - 0.12, floorY + 0.22, (HOUSE.porchWallZ + HOUSE.frontZ) / 2);
  sideKnee.castShadow = true;
  sideKnee.receiveShadow = true;
  group.add(sideKnee);

  const sideKneeCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.06, HOUSE.frontZ - HOUSE.porchWallZ - 0.04),
    mats.whiteTrim
  );
  sideKneeCap.position.set(HOUSE.rightX1 - 0.12, floorY + 0.47, (HOUSE.porchWallZ + HOUSE.frontZ) / 2);
  sideKneeCap.castShadow = true;
  sideKneeCap.receiveShadow = true;
  group.add(sideKneeCap);

  // Rear small wood deck behind Living Room (matches floor plan top projection!)
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.85), mats.porchDeck);
  rearDeck.position.set(-2.95, 0.08, HOUSE.backZ - 0.425);
  rearDeck.castShadow = true;
  rearDeck.receiveShadow = true;
  group.add(rearDeck);
  const rearDeckTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.46), mats.porchDeck);
  rearDeckTop.position.set(-2.95, 0.23, HOUSE.backZ - 0.23);
  rearDeckTop.castShadow = true;
  rearDeckTop.receiveShadow = true;
  group.add(rearDeckTop);

  // 4. Stained Cedar Porch Support Posts (3 posts matching photo rhythm)
  const postPositions: [number, number, number][] = [
    [1.92, floorY + 0.5, HOUSE.frontZ - 0.1], // On knee wall between entry & lounge
    [4.96, floorY + 0.5, HOUSE.frontZ - 0.1], // Far right corner on knee wall
    [4.96, floorY + 0.5, HOUSE.porchWallZ + 0.12], // Back right corner decorative pilaster
  ];
  for (const [px, py, pz] of postPositions) {
    const postH = HOUSE.wallTopY - 0.1 - py;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, postH, 0.16), mats.cedarPost);
    post.position.set(px, py + postH / 2, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    // Subtle matte-black base shoe collar
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), mats.blackMetal);
    collar.position.set(px, py + 0.04, pz);
    group.add(collar);
  }
  // Left porch column standing flush to porch deck next to steps
  const stepPostH = HOUSE.wallTopY - 0.1 - floorY;
  const stepPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, stepPostH, 0.16), mats.cedarPost);
  stepPost.position.set(1.4, floorY + stepPostH / 2, HOUSE.frontZ - 0.1);
  stepPost.visible = false; // Photo keeps the main entry bay open with 2 foreground cedar posts!
  group.add(stepPost);

  // 5. EXTERIOR WALLS (extruded with crisp openings)

  // (a) Left Wing Front Gable Wall (Z = 4.05..4.25, X = -5.2..-1.2)
  const frontGableWall = createWallWithOpenings(
    HOUSE.leftX1 - HOUSE.leftX0,
    wallH,
    extT,
    [{ x0: 1.41, x1: 2.59, y0: 1.02, y1: 2.28 }], // Kitchen front window centered at x=-3.2
    mats.stucco
  );
  frontGableWall.position.set(HOUSE.leftX0, floorY, HOUSE.frontZ - extT);
  group.add(frontGableWall);

  // Subtle decorative horizontal cream relief band across upper left gable (matches photo!)
  const frontBand = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.14, 0.06), mats.trimBand);
  frontBand.position.set(-3.2, floorY + wallH - 0.22, HOUSE.frontZ + 0.02);
  group.add(frontBand);

  // Kitchen front casement window + two symmetrical vertical coach sconces
  const kitchenWin = createFramedWindow(1.2, 1.28, extT, mats, {
    mullionsV: 1,
    sill: true,
  });
  kitchenWin.position.set(-3.2, floorY + 1.65, HOUSE.frontZ - extT / 2);
  group.add(kitchenWin);

  for (const sx of [-4.28, -2.12]) {
    const sconce = createCoachSconce(mats);
    sconce.position.set(sx, floorY + 1.82, HOUSE.frontZ + 0.01);
    group.add(sconce);
    porchLightPositions.push(new THREE.Vector3(sx, floorY + 1.82, HOUSE.frontZ + 0.28));
  }

  // (b) Left Exterior Side Wall (X = -5.2..-5.0, Z = -4.2..4.25; local x=0 starts at frontZ=+4.25 heading back to -4.2)
  const leftSideWall = createWallWithOpenings(
    HOUSE.frontZ - HOUSE.backZ,
    wallH,
    extT,
    [
      { x0: 2.99, x1: 4.39, y0: 0.96, y1: 2.24 }, // Dining room wide window (world Z: +1.26..-0.14)
      { x0: 5.68, x1: 7.18, y0: 0.96, y1: 2.24 }, // Living room side window (world Z: -1.43..-2.93)
    ],
    mats.stucco
  );
  leftSideWall.rotation.y = Math.PI / 2;
  leftSideWall.position.set(HOUSE.leftX0, floorY, HOUSE.frontZ);
  group.add(leftSideWall);

  const diningSideWin = createFramedWindow(1.42, 1.3, extT, mats, { mullionsV: 1, sill: true });
  diningSideWin.rotation.y = -Math.PI / 2;
  diningSideWin.position.set(HOUSE.leftX0 + extT / 2, floorY + 1.6, 0.56);
  group.add(diningSideWin);

  const livingSideWin = createFramedWindow(1.52, 1.3, extT, mats, { mullionsV: 1, sill: true });
  livingSideWin.rotation.y = -Math.PI / 2;
  livingSideWin.position.set(HOUSE.leftX0 + extT / 2, floorY + 1.6, -2.18);
  group.add(livingSideWin);

  // (c) Left Wing Return Wall into Porch (X = -1.2..-1.0, Z = 2.15..4.25)
  const returnWall = createWallWithOpenings(
    HOUSE.frontZ - HOUSE.porchWallZ,
    wallH,
    extT,
    [],
    mats.stucco
  );
  returnWall.rotation.y = Math.PI / 2;
  returnWall.position.set(HOUSE.leftX1 - extT, floorY, HOUSE.frontZ);
  group.add(returnWall);

  // (d) Recessed Porch Front Wall (Z = 1.95..2.15, X = -1.2..5.2)
  const porchWallLen = HOUSE.rightX1 - HOUSE.leftX1;
  const porchFrontWall = createWallWithOpenings(
    porchWallLen,
    wallH,
    extT,
    [
      { x0: 0.28, x1: 1.18, y0: 0.0, y1: 2.18 }, // Entry Door (world X: -0.92..-0.02)
      { x0: 1.72, x1: 2.62, y0: 0.26, y1: 2.18 }, // Tall Foyer Window (world X: +0.52..+1.42)
      { x0: 3.62, x1: 4.82, y0: 0.26, y1: 2.18 }, // Tall Bedroom Window (world X: +2.42..+3.62)
    ],
    mats.stucco
  );
  porchFrontWall.position.set(HOUSE.leftX1, floorY, HOUSE.porchWallZ - extT);
  group.add(porchFrontWall);

  // Subtle exterior matte-black house number plaque "24" on the front gable wall
  const plaque = createHouseNumberPlaque();
  plaque.position.set(-2.12, floorY + 1.38, HOUSE.frontZ + 0.015);
  group.add(plaque);

  // Front walnut entry door (animated pivot!)
  const entryDoorObj = createFrontEntryDoor(0.92, 2.2, extT, mats);
  entryDoorObj.group.position.set(-0.47, floorY + 1.09, HOUSE.porchWallZ - extT / 2);
  group.add(entryDoorObj.group);
  doorHitMeshes.push(entryDoorObj.hitMesh);

  // First tall portrait window (with dark cross muntins & wreath like photo!)
  const tallWin1 = createFramedWindow(0.92, 1.94, extT, mats, {
    mullionsV: 0,
    mullionsH: 2,
    sill: true,
    wreath: true,
  });
  tallWin1.position.set(0.97, floorY + 1.22, HOUSE.porchWallZ - extT / 2);
  group.add(tallWin1);

  // Second tall portrait window (bedroom overlooking porch with soft linen drapes!)
  const tallWin2 = createFramedWindow(1.22, 1.94, extT, mats, {
    mullionsV: 1,
    mullionsH: 0,
    sill: true,
    curtains: true,
  });
  tallWin2.position.set(3.02, floorY + 1.22, HOUSE.porchWallZ - extT / 2);
  group.add(tallWin2);

  // Porch exterior sconce beside right tall bedroom window + porch ceiling warm node
  const porchSconce = createCoachSconce(mats);
  porchSconce.position.set(4.12, floorY + 1.72, HOUSE.porchWallZ + 0.01);
  group.add(porchSconce);
  porchLightPositions.push(new THREE.Vector3(4.12, floorY + 1.72, HOUSE.porchWallZ + 0.3));
  porchLightPositions.push(new THREE.Vector3(0.25, floorY + 2.6, 3.1));

  // (e) Back Exterior Wall (Z = -4.2..-4.0, X = -5.2..5.2)
  const backLen = HOUSE.rightX1 - HOUSE.leftX0;
  const backWall = createWallWithOpenings(
    backLen,
    wallH,
    extT,
    [
      { x0: 1.45, x1: 3.05, y0: 0.0, y1: 2.15 }, // Living Room rear patio door
      { x0: 4.85, x1: 5.75, y0: 1.38, y1: 2.15 }, // Bathroom high frosted window
      { x0: 7.98, x1: 9.58, y0: 1.32, y1: 2.22 }, // Bedroom wide clerestory window above bed headboard
    ],
    mats.stucco
  );
  backWall.position.set(HOUSE.leftX0, floorY, HOUSE.backZ);
  group.add(backWall);

  const patioDoorObj = createRearPatioDoor(1.62, 2.17, extT, mats);
  patioDoorObj.group.position.set(HOUSE.leftX0 + 2.25, floorY + 1.075, HOUSE.backZ + extT / 2);
  group.add(patioDoorObj.group);
  doorHitMeshes.push(patioDoorObj.hitMesh);

  const bathWin = createFramedWindow(0.92, 0.79, extT, mats, {
    mullionsV: 0,
    frosted: true,
    sill: false,
  });
  bathWin.position.set(HOUSE.leftX0 + 5.3, floorY + 1.765, HOUSE.backZ + extT / 2);
  group.add(bathWin);

  const bedBackWin = createFramedWindow(1.62, 0.92, extT, mats, {
    mullionsV: 1,
    sill: true,
    curtains: false,
  });
  bedBackWin.position.set(HOUSE.leftX0 + 8.78, floorY + 1.77, HOUSE.backZ + extT / 2);
  group.add(bedBackWin);

  // (f) Right Exterior Side Wall (X = 5.0..5.2, Z = -4.2..2.15)
  const rightSideWall = createWallWithOpenings(
    HOUSE.porchWallZ - HOUSE.backZ,
    wallH,
    extT,
    [{ x0: 3.45, x1: 4.85, y0: 0.96, y1: 2.24 }], // Bedroom right side window
    mats.stucco
  );
  rightSideWall.rotation.y = Math.PI / 2;
  rightSideWall.position.set(HOUSE.rightX1 - extT, floorY, HOUSE.porchWallZ);
  group.add(rightSideWall);

  const bedSideWin = createFramedWindow(1.42, 1.3, extT, mats, {
    mullionsV: 1,
    sill: true,
    curtains: true,
  });
  bedSideWin.rotation.y = Math.PI / 2;
  bedSideWin.position.set(HOUSE.rightX1 - extT / 2, floorY + 1.6, HOUSE.porchWallZ - 4.15);
  group.add(bedSideWin);

  // 6. INTERIOR PARTITION WALLS (exact floor-plan room divisions!)
  const partH = wallH - 0.04;

  // (a) Left Wing / Center spine partition (X = -1.2, Z = -4.0..-0.25) separating Living & Bathroom
  const spineWall = createWallWithOpenings(
    3.75,
    partH,
    intT,
    [],
    mats.interiorWall
  );
  spineWall.rotation.y = Math.PI / 2;
  spineWall.position.set(HOUSE.leftX1 - intT / 2, floorY, -0.25);
  group.add(spineWall);

  // (b) Bathroom front wall (Z = -0.95, X = -1.2..1.72) with doorway opening
  const bathFrontWall = createWallWithOpenings(
    2.92,
    partH,
    intT,
    [{ x0: 0.72, x1: 1.54, y0: 0.0, y1: 2.12 }], // Bath door opening
    mats.interiorWall
  );
  bathFrontWall.position.set(HOUSE.leftX1, floorY, HOUSE.bathFrontZ - intT / 2);
  group.add(bathFrontWall);

  const bathDoor = createInteriorDoor(0.8, 2.1, mats, Math.PI * 0.42);
  bathDoor.position.set(HOUSE.leftX1 + 0.73, floorY, HOUSE.bathFrontZ - intT / 2);
  group.add(bathDoor);

  // (c) Small laundry/utility closet cheek wall beside bathroom door (matches floor plan nook)
  const utilCheek = new THREE.Mesh(new THREE.BoxGeometry(0.68, partH, intT), mats.interiorWall);
  utilCheek.position.set(HOUSE.leftX1 + 0.34, floorY + partH / 2, HOUSE.utilityFrontZ);
  utilCheek.castShadow = true;
  utilCheek.receiveShadow = true;
  group.add(utilCheek);

  // (d) Bedroom / Hallway partition wall (X = +1.68, Z = -4.0..+1.98) — placed cleanly between the two tall porch windows!
  const bedSplitX = 1.68;
  const bedPartition = createWallWithOpenings(
    6.0,
    partH,
    intT,
    [{ x0: 0.55, x1: 1.42, y0: 0.0, y1: 2.12 }], // Door from Entry Foyer into Bedroom
    mats.interiorWall
  );
  bedPartition.rotation.y = Math.PI / 2;
  bedPartition.position.set(bedSplitX - intT / 2, floorY, HOUSE.porchWallZ - extT);
  group.add(bedPartition);

  const bedDoor = createInteriorDoor(0.85, 2.1, mats, -Math.PI * 0.42);
  bedDoor.position.set(bedSplitX + intT / 2, floorY, 1.38);
  bedDoor.rotation.y = Math.PI / 2;
  group.add(bedDoor);

  // Clean interior baseboard trim strip on key wall seams for realism
  const entryTrim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.03), mats.whiteTrim);
  entryTrim.position.set(0.24, floorY + 0.04, HOUSE.porchWallZ - extT - 0.015);
  group.add(entryTrim);

  // Subtle exterior white wall corner trim pilasters framing the left wing gable
  for (const cx of [HOUSE.leftX0 + 0.01, HOUSE.leftX1 - 0.01]) {
    const cornerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.12, wallH, 0.06), mats.trimBand);
    cornerTrim.position.set(cx, floorY + wallH / 2, HOUSE.frontZ + 0.01);
    group.add(cornerTrim);
  }

  return {
    group,
    porchLightPositions,
    frontDoorPivot: entryDoorObj.pivot,
    patioDoorPanel: patioDoorObj.slidingPanel,
    doorHitMeshes,
  };
}
