import * as THREE from 'three';
import { HOUSE, SEAT_SPOTS } from './dimensions';
import type { MaterialLibrary } from './materials';

function box(w: number, h: number, d: number, mat: THREE.Material, castShadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function createIndoorPlant(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 14), mats.terracottaPot);
  pot.position.y = 0.17;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.03, 14), mats.soil);
  soil.position.y = 0.33;
  g.add(soil);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.62, 8), mats.bark);
  stem.position.y = 0.62;
  g.add(stem);

  const leafMat1 = new THREE.MeshStandardMaterial({ color: '#4c6d3b', roughness: 0.78 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#608249', roughness: 0.76 });
  const puffs: [number, number, number, number, THREE.Material][] = [
    [0, 0.96, 0, 0.24, leafMat1],
    [0.14, 0.88, 0.1, 0.18, leafMat2],
    [-0.14, 0.92, -0.06, 0.19, leafMat2],
    [0.08, 1.12, -0.08, 0.17, leafMat1],
    [-0.1, 1.08, 0.11, 0.16, leafMat1],
  ];
  for (const [x, y, z, r, m] of puffs) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    p.position.set(x, y, z);
    p.castShadow = true;
    g.add(p);
  }
  g.scale.setScalar(scale);
  return g;
}

function createDiningChair(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Seat cushion
  const seat = box(0.42, 0.05, 0.42, mats.sofaFabric);
  seat.position.set(0, 0.45, 0);
  g.add(seat);
  // 4 wood legs
  for (const lx of [-0.17, 0.17]) {
    for (const lz of [-0.17, 0.17]) {
      const leg = box(0.036, 0.44, 0.036, mats.walnut);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    }
  }
  // Curved backrest rails
  for (const lx of [-0.17, 0.17]) {
    const upright = box(0.034, 0.42, 0.034, mats.walnut);
    upright.position.set(lx, 0.66, -0.18);
    g.add(upright);
  }
  const backPanel = box(0.38, 0.18, 0.035, mats.walnut);
  backPanel.position.set(0, 0.77, -0.18);
  g.add(backPanel);
  return g;
}

function createTableLamp(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.18, 14), mats.porcelain);
  base.position.y = 0.09;
  g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), mats.blackMetal);
  stem.position.y = 0.24;
  g.add(stem);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.18, 16, 1, true),
    mats.interiorGlow
  );
  shade.material = mats.interiorGlow.clone();
  shade.material.side = THREE.DoubleSide;
  shade.position.y = 0.34;
  g.add(shade);
  return g;
}

function createCeilingFan(mats: MaterialLibrary): { root: THREE.Group; blades: THREE.Group } {
  const root = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.06, 16), mats.blackMetal);
  canopy.position.y = -0.03;
  root.add(canopy);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 10), mats.blackMetal);
  rod.position.y = -0.22;
  root.add(rod);

  const blades = new THREE.Group();
  blades.position.y = -0.39;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), mats.blackMetal);
  blades.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.016, 0.12), mats.walnut);
    const a = (i / 4) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
    blade.rotation.y = -a;
    blades.add(blade);
  }
  const lightDiffuser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.085, 0.05, 16),
    mats.interiorGlow
  );
  lightDiffuser.position.y = -0.06;
  blades.add(lightDiffuser);
  root.add(blades);
  return { root, blades };
}

export interface InteriorResult {
  group: THREE.Group;
  hitZones: THREE.Mesh[];
  seatHitMeshes: THREE.Mesh[];
  ceilingFixtures: THREE.Group;
  fanBlades: THREE.Group[];
  interiorLightPositions: THREE.Vector3[];
}

export function buildInterior(mats: MaterialLibrary): InteriorResult {
  const group = new THREE.Group();
  group.name = 'HouseInterior';
  const y = HOUSE.floorY + 0.02; // Exact top surface of interior floors
  const interiorLightPositions: THREE.Vector3[] = [];
  const hitZones: THREE.Mesh[] = [];
  const seatHitMeshes: THREE.Mesh[] = [];
  const ceilingFixtures = new THREE.Group();
  ceilingFixtures.name = 'CeilingFixtures';
  const fanBlades: THREE.Group[] = [];

  // Clickable furniture seat / bed hitboxes (layer 1, checked with higher priority than rooms!)
  for (const spot of SEAT_SPOTS) {
    const hb = new THREE.Mesh(
      new THREE.BoxGeometry(...spot.hitSize),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hb.position.set(...spot.hitCenter);
    hb.userData.interactiveType = 'seat';
    hb.userData.seatId = spot.id;
    hb.layers.set(1);
    seatHitMeshes.push(hb);
    group.add(hb);
  }

  // Helper to attach clickable room focus hit zones (layer 1, invisible)
  const addRoomHitZone = (id: string, cx: number, cz: number, w: number, d: number) => {
    const hz = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.12, d),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hz.position.set(cx, y + 0.05, cz);
    hz.userData.interactiveType = 'room';
    hz.userData.roomId = id;
    hz.layers.set(1);
    hitZones.push(hz);
    group.add(hz);
  };

  addRoomHitZone('living', -3.1, -2.25, 3.6, 3.3);
  addRoomHitZone('kitchen', -3.1, 1.85, 3.6, 4.3);
  addRoomHitZone('bathroom', 0.25, -2.5, 2.7, 2.8);
  addRoomHitZone('bedroom', 3.35, -1.0, 3.2, 5.7);
  addRoomHitZone('porch', 2.0, 3.2, 6.2, 1.9);

  // ── 1. LIVING ROOM (X: -4.96..-1.28, Z: -3.96..-0.55) ─────────────────────────
  const living = new THREE.Group();
  living.name = 'LivingRoom';

  // Woven beige area rug
  const livingRug = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.014, 2.15), mats.rug);
  livingRug.position.set(-2.98, y + 0.007, -2.18);
  livingRug.receiveShadow = true;
  living.add(livingRug);

  // 3-seat linen sofa backed along right partition wall (facing -X toward TV)
  const sofa = new THREE.Group();
  const sBase = box(0.84, 0.22, 2.05, mats.sofaFabric);
  sBase.position.set(0, 0.22, 0);
  sofa.add(sBase);
  // Wooden tapered feet
  for (const fx of [-0.34, 0.34]) {
    for (const fz of [-0.94, 0.94]) {
      const foot = box(0.05, 0.12, 0.05, mats.walnut);
      foot.position.set(fx, 0.06, fz);
      sofa.add(foot);
    }
  }
  // 3 seat cushions
  for (let i = -1; i <= 1; i++) {
    const cush = box(0.76, 0.14, 0.59, mats.sofaFabric);
    cush.position.set(-0.04, 0.38, i * 0.62);
    sofa.add(cush);
  }
  // Backrest + armrests
  const sBack = box(0.18, 0.56, 2.05, mats.sofaFabric);
  sBack.position.set(0.34, 0.56, 0);
  sofa.add(sBack);
  for (const az of [-0.94, 0.94]) {
    const arm = box(0.82, 0.4, 0.16, mats.sofaFabric);
    arm.position.set(0, 0.42, az);
    sofa.add(arm);
  }
  // Throw pillows
  for (const [pz, ang] of [
    [-0.72, 0.2],
    [0.72, -0.22],
  ]) {
    const pil = box(0.14, 0.34, 0.36, mats.accentFabric);
    pil.position.set(0.14, 0.58, pz);
    pil.rotation.z = 0.22;
    pil.rotation.y = ang;
    sofa.add(pil);
  }
  sofa.position.set(-1.76, y, -2.18);
  living.add(sofa);

  // Walnut coffee table + decor tray & books
  const coffee = new THREE.Group();
  const cTop = box(0.68, 0.045, 1.15, mats.walnut);
  cTop.position.set(0, 0.38, 0);
  coffee.add(cTop);
  const cShelf = box(0.58, 0.025, 1.0, mats.walnut);
  cShelf.position.set(0, 0.14, 0);
  coffee.add(cShelf);
  for (const lx of [-0.28, 0.28]) {
    for (const lz of [-0.5, 0.5]) {
      const leg = box(0.045, 0.38, 0.045, mats.walnut);
      leg.position.set(lx, 0.19, lz);
      coffee.add(leg);
    }
  }
  const book = box(0.22, 0.03, 0.3, mats.cabinetCream);
  book.position.set(0.05, 0.42, -0.18);
  coffee.add(book);
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.18, 12), mats.porcelain);
  vase.position.set(-0.08, 0.49, 0.22);
  coffee.add(vase);
  coffee.position.set(-2.98, y, -2.18);
  living.add(coffee);

  // TV media console & flat-screen TV on the left wall (X=-4.68)
  const tvUnit = new THREE.Group();
  const consoleBody = box(0.42, 0.44, 1.65, mats.walnut);
  consoleBody.position.set(0, 0.28, 0);
  tvUnit.add(consoleBody);
  for (const fz of [-0.72, 0.72]) {
    const leg = box(0.32, 0.08, 0.04, mats.blackMetal);
    leg.position.set(0, 0.04, fz);
    tvUnit.add(leg);
  }
  const screenBezel = box(0.05, 0.76, 1.32, mats.blackMetal);
  screenBezel.position.set(-0.04, 1.05, 0);
  tvUnit.add(screenBezel);
  const screen = box(0.056, 0.7, 1.26, mats.tvScreen, false);
  screen.position.set(-0.035, 1.05, 0);
  tvUnit.add(screen);
  tvUnit.position.set(-4.72, y, -2.18);
  living.add(tvUnit);

  // Floor lamp beside sofa
  const lamp = new THREE.Group();
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 16), mats.blackMetal);
  lBase.position.y = 0.015;
  lamp.add(lBase);
  const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.48, 10), mats.blackMetal);
  lPole.position.y = 0.75;
  lamp.add(lPole);
  const lShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.28, 18, 1, true),
    mats.interiorGlow
  );
  lShade.material = mats.interiorGlow.clone();
  lShade.material.side = THREE.DoubleSide;
  lShade.position.y = 1.46;
  lamp.add(lShade);
  lamp.position.set(-1.66, y, -0.82);
  living.add(lamp);
  interiorLightPositions.push(new THREE.Vector3(-2.6, y + 2.1, -2.1));

  // Potted ficus in back-left living corner
  const livingPlant = createIndoorPlant(mats, 1.08);
  livingPlant.position.set(-4.48, y, -3.52);
  living.add(livingPlant);

  // Framed landscape painting above sofa
  const artFrame = box(0.04, 0.88, 1.26, mats.walnut, false);
  artFrame.position.set(-1.29, y + 1.56, -2.18);
  living.add(artFrame);
  const artCanvas = box(0.048, 0.78, 1.16, mats.artworkLiving, false);
  artCanvas.position.set(-1.295, y + 1.56, -2.18);
  living.add(artCanvas);

  group.add(living);

  // ── 2. DINING ROOM (X: -4.96..-1.28, Z: -0.45..+1.65) ─────────────────────────
  const dining = new THREE.Group();
  dining.name = 'DiningRoom';

  const dTable = new THREE.Group();
  const tTop = box(1.56, 0.055, 0.9, mats.oakFloor);
  tTop.position.set(0, 0.74, 0);
  dTable.add(tTop);
  for (const lx of [-0.66, 0.66]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = box(0.06, 0.72, 0.06, mats.walnut);
      leg.position.set(lx, 0.36, lz);
      dTable.add(leg);
    }
  }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.09, 0.08, 16), mats.porcelain);
  bowl.position.set(0, 0.81, 0);
  dTable.add(bowl);
  dTable.position.set(-3.32, y, 0.56);
  dining.add(dTable);

  // 6 dining chairs matching exact floor plan arrangement
  const chairSpecs: [number, number, number][] = [
    [-3.72, 0.01, 0],
    [-2.92, 0.01, 0],
    [-3.72, 1.11, Math.PI],
    [-2.92, 1.11, Math.PI],
    [-4.24, 0.56, Math.PI / 2],
    [-2.4, 0.56, -Math.PI / 2],
  ];
  for (const [cx, cz, ry] of chairSpecs) {
    const ch = createDiningChair(mats);
    ch.position.set(cx, y, cz);
    ch.rotation.y = ry;
    dining.add(ch);
  }
  group.add(dining);

  // ── 3. KITCHEN (X: -4.96..-1.28, Z: +1.85..+4.03) ──────────────────────────────
  const kitchen = new THREE.Group();
  kitchen.name = 'Kitchen';

  // Left wall base cabinet run (X: -4.98..-4.36, Z: 1.66..4.02)
  const cabLeft = box(0.62, 0.88, 2.36, mats.cabinetCream);
  cabLeft.position.set(-4.67, y + 0.44, 2.84);
  kitchen.add(cabLeft);
  const topLeft = box(0.65, 0.045, 2.38, mats.quartzTop);
  topLeft.position.set(-4.66, y + 0.9, 2.84);
  kitchen.add(topLeft);

  // Front wall base cabinet run (X: -4.36..-2.22, Z: 3.40..4.02)
  const cabFront = box(2.14, 0.88, 0.62, mats.cabinetCream);
  cabFront.position.set(-3.29, y + 0.44, 3.71);
  kitchen.add(cabFront);
  const topFront = box(2.16, 0.045, 0.65, mats.quartzTop);
  topFront.position.set(-3.29, y + 0.9, 3.7);
  kitchen.add(topFront);

  // 4-burner stainless steel range / oven on left kitchen wall
  const oven = box(0.66, 0.89, 0.72, mats.brushedSteel);
  oven.position.set(-4.64, y + 0.445, 2.52);
  kitchen.add(oven);
  const ovenGlass = box(0.02, 0.42, 0.56, mats.tvScreen, false);
  ovenGlass.position.set(-4.305, y + 0.42, 2.52);
  kitchen.add(ovenGlass);
  for (const bx of [-4.78, -4.5]) {
    for (const bz of [2.36, 2.68]) {
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 16), mats.blackMetal);
      burner.position.set(bx, y + 0.905, bz);
      kitchen.add(burner);
    }
  }
  // Chimney range hood mounted above stove
  const hood = box(0.48, 0.14, 0.74, mats.brushedSteel);
  hood.position.set(-4.72, y + 1.66, 2.52);
  kitchen.add(hood);
  const hoodFlue = box(0.24, 0.92, 0.24, mats.brushedSteel);
  hoodFlue.position.set(-4.84, y + 2.18, 2.52);
  kitchen.add(hoodFlue);

  // Upper wall cabinet beside stove hood
  const upperCab = box(0.36, 0.72, 0.68, mats.cabinetCream);
  upperCab.position.set(-4.8, y + 1.9, 1.88);
  kitchen.add(upperCab);

  // Double-basin stainless steel sink under the front gable window
  const sinkRim = box(0.84, 0.02, 0.48, mats.brushedSteel);
  sinkRim.position.set(-3.2, y + 0.93, 3.7);
  kitchen.add(sinkRim);
  for (const sx of [-3.4, -3.0]) {
    const basin = box(0.36, 0.03, 0.38, mats.blackMetal, false);
    basin.position.set(sx, y + 0.932, 3.7);
    kitchen.add(basin);
  }
  const faucetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10), mats.chrome);
  faucetBase.position.set(-3.2, y + 1.07, 3.92);
  kitchen.add(faucetBase);
  const faucetArch = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 16, Math.PI), mats.chrome);
  faucetArch.rotation.y = Math.PI / 2;
  faucetArch.position.set(-3.2, y + 1.21, 3.84);
  kitchen.add(faucetArch);

  // Brushed stainless French-door Refrigerator (front-right corner matching floor plan)
  const fridge = box(0.82, 1.84, 0.72, mats.brushedSteel);
  fridge.position.set(-1.72, y + 0.92, 3.64);
  kitchen.add(fridge);
  const fridgeSplit = box(0.02, 1.12, 0.02, mats.blackMetal, false);
  fridgeSplit.position.set(-1.72, y + 1.26, 3.27);
  kitchen.add(fridgeSplit);
  for (const hx of [-1.79, -1.65]) {
    const handle = box(0.02, 0.56, 0.035, mats.chrome);
    handle.position.set(hx, y + 1.28, 3.25);
    kitchen.add(handle);
  }

  // Cutting board & coffee maker accents
  const board = box(0.38, 0.025, 0.26, mats.walnut);
  board.position.set(-4.62, y + 0.935, 3.26);
  kitchen.add(board);
  const coffeeMaker = box(0.2, 0.3, 0.24, mats.blackMetal);
  coffeeMaker.position.set(-2.45, y + 1.07, 3.74);
  kitchen.add(coffeeMaker);
  interiorLightPositions.push(new THREE.Vector3(-3.2, y + 2.15, 2.2));

  group.add(kitchen);

  // ── 4. BATHROOM & UTILITY NOOK (X: -1.12..+1.60, Z: -3.96..-0.15) ───────────────
  const bath = new THREE.Group();
  bath.name = 'Bathroom';

  // Vanity cabinet along left bathroom wall
  const vanity = box(0.54, 0.84, 1.18, mats.walnut);
  vanity.position.set(-0.84, y + 0.42, -2.55);
  bath.add(vanity);
  const vanTop = box(0.56, 0.045, 1.2, mats.quartzTop);
  vanTop.position.set(-0.84, y + 0.86, -2.55);
  bath.add(vanTop);
  const sinkBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.12, 18), mats.porcelain);
  sinkBowl.position.set(-0.82, y + 0.94, -2.55);
  bath.add(sinkBowl);
  const vanMirror = box(0.03, 0.88, 0.96, mats.mirror, false);
  vanMirror.position.set(-1.1, y + 1.56, -2.55);
  bath.add(vanMirror);

  // Ceramic white toilet in back-right corner (facing -X)
  const toiletTank = box(0.2, 0.44, 0.42, mats.porcelain);
  toiletTank.position.set(1.44, y + 0.62, -3.38);
  bath.add(toiletTank);
  const toiletBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.4, 16), mats.porcelain);
  toiletBase.position.set(1.18, y + 0.2, -3.38);
  bath.add(toiletBase);
  const toiletSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.05, 16), mats.porcelain);
  toiletSeat.scale.set(1.22, 1, 0.95);
  toiletSeat.position.set(1.14, y + 0.42, -3.38);
  bath.add(toiletSeat);

  // Walk-in square glass shower enclosure with light sky-blue mosaic tile floor!
  const showerPan = box(0.98, 0.08, 0.98, mats.showerMosaic);
  showerPan.position.set(1.08, y + 0.04, -1.55);
  bath.add(showerPan);
  // Subtle chrome drain
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.015, 12), mats.chrome);
  drain.position.set(1.08, y + 0.082, -1.55);
  bath.add(drain);
  // Glass walls
  const shGlassLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.98), mats.showerGlass);
  shGlassLeft.rotation.y = Math.PI / 2;
  shGlassLeft.position.set(0.6, y + 1.07, -1.55);
  shGlassLeft.renderOrder = 3;
  bath.add(shGlassLeft);

  const shGlassBack = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.98), mats.showerGlass);
  shGlassBack.position.set(1.09, y + 1.07, -2.04);
  shGlassBack.renderOrder = 3;
  bath.add(shGlassBack);

  // Chrome shower frame top rail + post
  const shRail1 = box(0.035, 0.035, 1.0, mats.chrome);
  shRail1.position.set(0.6, y + 2.06, -1.55);
  bath.add(shRail1);
  const shRail2 = box(1.0, 0.035, 0.035, mats.chrome);
  shRail2.position.set(1.09, y + 2.06, -2.04);
  bath.add(shRail2);
  const shPost = box(0.04, 2.06, 0.04, mats.chrome);
  shPost.position.set(0.6, y + 1.03, -2.04);
  bath.add(shPost);

  // Showerhead pipe on right wall
  const shPipe = box(0.28, 0.03, 0.03, mats.chrome);
  shPipe.position.set(1.46, y + 1.96, -1.55);
  bath.add(shPipe);
  const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 14), mats.chrome);
  shHead.position.set(1.32, y + 1.93, -1.55);
  bath.add(shHead);

  // Utility washer nook beside bathroom door (matches little grey square in floor plan)
  const washer = box(0.62, 0.88, 0.62, mats.cabinetCream);
  washer.position.set(-0.78, y + 0.44, -0.56);
  bath.add(washer);
  const washerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), mats.blackMetal);
  washerDrum.rotation.z = Math.PI / 2;
  washerDrum.position.set(-0.46, y + 0.46, -0.56);
  bath.add(washerDrum);
  interiorLightPositions.push(new THREE.Vector3(0.2, y + 2.15, -2.4));

  group.add(bath);

  // ── 5. MASTER BEDROOM (X: +1.76..+4.98, Z: -3.96..+1.93) ───────────────────────
  const bedroom = new THREE.Group();
  bedroom.name = 'Bedroom';

  // Soft neutral area rug under bed
  const bedRug = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.014, 2.35), mats.rug);
  bedRug.position.set(3.58, y + 0.007, -2.48);
  bedRug.receiveShadow = true;
  bedroom.add(bedRug);

  // Built-in slatted wood wardrobe along left bedroom wall (matches floor plan!)
  const wardrobe = box(0.58, 2.24, 2.12, mats.walnut);
  wardrobe.position.set(2.04, y + 1.12, -2.86);
  bedroom.add(wardrobe);
  for (let i = 0; i < 4; i++) {
    const seam = box(0.02, 2.16, 0.02, mats.blackMetal, false);
    seam.position.set(2.335, y + 1.12, -3.62 + i * 0.52);
    bedroom.add(seam);
  }

  // Queen bed centered against back wall
  const bed = new THREE.Group();
  const headboard = box(1.78, 1.18, 0.12, mats.sofaFabric);
  headboard.position.set(0, 0.62, -1.04);
  bed.add(headboard);
  const bedFrame = box(1.74, 0.24, 2.12, mats.walnut);
  bedFrame.position.set(0, 0.18, 0);
  bed.add(bedFrame);
  const mattress = box(1.62, 0.28, 2.0, mats.bedDuvet);
  mattress.position.set(0, 0.42, 0);
  bed.add(mattress);
  const throwBlanket = box(1.66, 0.12, 0.68, mats.bedThrow);
  throwBlanket.position.set(0, 0.54, 0.64);
  bed.add(throwBlanket);
  // 4 layered pillows
  for (const px of [-0.4, 0.4]) {
    const pBack = box(0.68, 0.24, 0.28, mats.porcelain);
    pBack.position.set(px, 0.68, -0.78);
    pBack.rotation.x = 0.25;
    bed.add(pBack);
    const pFront = box(0.46, 0.2, 0.2, mats.accentFabric);
    pFront.position.set(px, 0.66, -0.54);
    pFront.rotation.x = 0.3;
    bed.add(pFront);
  }
  bed.position.set(3.58, y, -2.84);
  bedroom.add(bed);

  // Two walnut nightstands with glowing ceramic table lamps
  for (const nx of [2.52, 4.66]) {
    if (nx < 2.6) continue; // Keep wardrobe clearance clean on left side!
    const ns = box(0.46, 0.5, 0.42, mats.walnut);
    ns.position.set(nx, y + 0.25, -3.66);
    bedroom.add(ns);
    const tLamp = createTableLamp(mats);
    tLamp.position.set(nx, y + 0.5, -3.66);
    bedroom.add(tLamp);
  }

  // Right-wall sleek low dresser / cabinet
  const dresser = box(0.48, 0.78, 1.56, mats.walnut);
  dresser.position.set(4.72, y + 0.39, 0.55);
  bedroom.add(dresser);
  const dresserArt = box(0.04, 0.72, 0.96, mats.artworkBedroom, false);
  dresserArt.position.set(4.94, y + 1.48, 0.55);
  bedroom.add(dresserArt);

  // Soft bedside plant near front right tall window
  const bedPlant = createIndoorPlant(mats, 0.92);
  bedPlant.position.set(4.42, y, 1.55);
  bedroom.add(bedPlant);
  interiorLightPositions.push(new THREE.Vector3(3.4, y + 2.15, -1.2));

  group.add(bedroom);

  // ── 6. ENTRY FOYER & COVERED FRONT PORCH FURNITURE ─────────────────────────────
  const matWelcome = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.54), mats.rattan);
  matWelcome.position.set(-0.47, HOUSE.floorY + 0.015, 2.52);
  matWelcome.receiveShadow = true;
  group.add(matWelcome);

  // Small decorative potted olive/boxwood plant next to tall foyer window (right from photo!)
  const porchPlant = createIndoorPlant(mats, 0.88);
  porchPlant.position.set(1.52, HOUSE.floorY + 0.01, 2.45);
  group.add(porchPlant);

  // Outdoor rattan lounge chair pair & round coffee table on right side of covered porch
  const createPorchChair = () => {
    const c = new THREE.Group();
    const base = box(0.68, 0.3, 0.68, mats.rattan);
    base.position.set(0, 0.22, 0);
    c.add(base);
    const cushion = box(0.62, 0.1, 0.62, mats.bedDuvet);
    cushion.position.set(0, 0.4, 0);
    c.add(cushion);
    const back = box(0.68, 0.46, 0.14, mats.rattan);
    back.position.set(0, 0.54, -0.27);
    c.add(back);
    for (const ax of [-0.3, 0.3]) {
      const arm = box(0.08, 0.24, 0.66, mats.rattan);
      arm.position.set(ax, 0.44, 0);
      c.add(arm);
    }
    return c;
  };

  const pChair1 = createPorchChair();
  pChair1.position.set(2.85, HOUSE.floorY + 0.01, 3.45);
  pChair1.rotation.y = Math.PI * 0.78;
  group.add(pChair1);

  const pChair2 = createPorchChair();
  pChair2.position.set(4.18, HOUSE.floorY + 0.01, 3.38);
  pChair2.rotation.y = -Math.PI * 0.78;
  group.add(pChair2);

  const pTable = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 16), mats.walnut);
  pTable.position.set(3.52, HOUSE.floorY + 0.22, 3.55);
  pTable.castShadow = true;
  group.add(pTable);

  // Ceramic mug on porch side table
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.08, 12), mats.porcelain);
  mug.position.set(3.48, HOUSE.floorY + 0.47, 3.52);
  group.add(mug);

  // ── 7. REAL-WORLD CEILING FIXTURES (shown when roof is lowered / walk mode!) ───
  // Dining room pendant fixture
  const pendantRod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.92, 8), mats.blackMetal);
  pendantRod.position.set(-3.32, HOUSE.wallTopY - 0.5, 0.56);
  ceilingFixtures.add(pendantRod);
  const pendantShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.2, 20, 1, true),
    mats.blackMetal
  );
  pendantShade.material = mats.blackMetal.clone();
  pendantShade.material.side = THREE.DoubleSide;
  pendantShade.position.set(-3.32, HOUSE.wallTopY - 0.98, 0.56);
  ceilingFixtures.add(pendantShade);
  const pendantBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), mats.interiorGlow);
  pendantBulb.position.set(-3.32, HOUSE.wallTopY - 1.04, 0.56);
  ceilingFixtures.add(pendantBulb);

  // Living room & Bedroom modern walnut ceiling fans
  const livingFan = createCeilingFan(mats);
  livingFan.root.position.set(-3.05, HOUSE.wallTopY - 0.06, -2.18);
  ceilingFixtures.add(livingFan.root);
  fanBlades.push(livingFan.blades);

  const bedFan = createCeilingFan(mats);
  bedFan.root.position.set(3.52, HOUSE.wallTopY - 0.06, -1.65);
  ceilingFixtures.add(bedFan.root);
  fanBlades.push(bedFan.blades);

  // Wall light switch plates near entry door and bedroom door
  for (const [sx, sy, sz, ry] of [
    [-1.02, HOUSE.floorY + 1.18, HOUSE.porchWallZ - 0.21, 0],
    [1.61, HOUSE.floorY + 1.18, 0.35, -Math.PI / 2],
  ] as [number, number, number, number][]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.015), mats.porcelain);
    plate.position.set(sx, sy, sz);
    plate.rotation.y = ry;
    group.add(plate);
  }

  group.add(ceilingFixtures);

  return { group, hitZones, seatHitMeshes, ceilingFixtures, fanBlades, interiorLightPositions };
}
