import * as THREE from 'three';
import type { TextureBundle } from './textures';
import { createCurvedSlabShape } from './buildLuxuryTower';
import type { InteriorStylePreset } from './luxuryCatalog';

export interface LuxuryResidenceHandle {
  group: THREE.Group;
  ceilingGroup: THREE.Group;
  panoramaCurtainGroup: THREE.Group;
  floorMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  sofaMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshStandardMaterial;
  coveLightMat: THREE.MeshStandardMaterial;
  roomLights: THREE.PointLight[];
  applyStyle: (style: InteriorStylePreset, floorColor?: string, sofaColor?: string) => void;
  setLightsOn: (on: boolean, isNight: boolean) => void;
  setMode: (mode: 'cutaway' | 'walk') => void;
}

/**
 * Builds an Architectural-Digest caliber curved travertine luxury residence
 * serving BOTH:
 *  - Overhead/isometric Cutaway Floorplate Drawer (`00:18` & `00:26`)
 *  - Full-height First-Person Panoramic Suite (`00:20`, `00:22`, `00:24`)
 */
export function buildLuxuryResidence(textures: TextureBundle): LuxuryResidenceHandle {
  const group = new THREE.Group();
  group.name = 'LuxuryResidenceSuite';

  // Core luxury PBR material library — grounded Architectural Digest contrast (no white blowout!)
  const slabMat = new THREE.MeshStandardMaterial({
    color: '#c7b8a3',
    map: textures.stuccoMap,
    normalMap: textures.stuccoNormal,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.78,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    color: '#9b764e',
    map: textures.oakFloorMap,
    normalMap: textures.oakFloorNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.46,
    metalness: 0.04,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    color: '#dbd1c2',
    map: textures.stuccoMap,
    roughness: 0.9,
  });

  const sofaMat = new THREE.MeshStandardMaterial({
    color: '#e0d8cc',
    roughness: 0.94,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: '#8f522f',
    roughness: 0.74,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#5a3b26',
    map: textures.woodGrainMap,
    roughness: 0.52,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: '#8a6943',
    roughness: 0.3,
    metalness: 0.8,
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: '#4a3626',
    roughness: 0.36,
    metalness: 0.68,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#dad4cb',
    map: textures.tileFloorMap,
    normalMap: textures.tileFloorNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.28,
    metalness: 0.05,
  });

  const rugMat = new THREE.MeshStandardMaterial({
    color: '#b4a590',
    map: textures.rugMap,
    roughness: 0.96,
  });

  const porcelainMat = new THREE.MeshStandardMaterial({
    color: '#ece8e0',
    roughness: 0.2,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#a8bcc8',
    transparent: true,
    opacity: 0.18,
    roughness: 0.05,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffecd0',
    emissive: '#ffbc6b',
    emissiveIntensity: 0.28,
    roughness: 0.48,
  });

  const coveLightMat = new THREE.MeshStandardMaterial({
    color: '#ffefd6',
    emissive: '#ffc980',
    emissiveIntensity: 0.22,
    roughness: 0.46,
  });

  // ── 1. CURVED TRAVERTINE FLOORPLATE SLAB & OAK FLOOR ─────────────────────────
  const outerShape = createCurvedSlabShape(7.9, 6.2, 0.08);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.14,
    bevelThickness: 0.08,
  });
  outerGeo.rotateX(Math.PI / 2);
  const slab = new THREE.Mesh(outerGeo, slabMat);
  slab.position.y = 0;
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  const floorShape = createCurvedSlabShape(7.2, 5.4, 0.07);
  const floorGeo = new THREE.ExtrudeGeometry(floorShape, { depth: 0.06, bevelEnabled: false });
  floorGeo.rotateX(Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  // Sit clearly above outer slab bevel (top y = +0.08) so European oak herringbone is fully visible!
  floor.position.y = 0.14;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle brass rim ring framing the exterior balcony terrace
  const rimGeo = new THREE.ExtrudeGeometry(createCurvedSlabShape(7.98, 6.26, 0.08), { depth: 0.14, bevelEnabled: false });
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, metalMat);
  rim.position.y = -0.1;
  group.add(rim);

  // Balcony curved glass balustrade along front (+Z) arc
  for (let i = 0; i < 16; i++) {
    const a0 = 0.2 + (i / 16) * (Math.PI - 0.4);
    const a1 = 0.2 + ((i + 1) / 16) * (Math.PI - 0.4);
    const x0 = Math.cos(a0) * 7.65;
    const z0 = Math.sin(a0) * 5.95;
    const x1 = Math.cos(a1) * 7.65;
    const z1 = Math.sin(a1) * 5.95;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.08), glassMat);
    seg.position.set((x0 + x1) / 2, 0.56, (z0 + z1) / 2);
    seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    group.add(seg);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.055, 0.08), darkBronzeMat);
    cap.position.set((x0 + x1) / 2, 1.12, (z0 + z1) / 2);
    cap.rotation.y = seg.rotation.y;
    group.add(cap);
  }

  // ── 2. ARCHITECTURAL INTERIOR PARTITIONS (Open rear wall + Suite dividers) ────
  const wallH = 2.85;
  const addWall = (x: number, z: number, w: number, d: number, h = wallH, mat: THREE.Material = wallMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, h / 2 + 0.04, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  // Curved solid back wall anchoring kitchen, bedroom & bath
  addWall(0, -4.85, 11.4, 0.24);
  addWall(-6.5, -1.6, 0.24, 6.2); // Left wall
  addWall(6.5, -1.6, 0.24, 6.2); // Right wall
  // Suite divider between Living/Kitchen & Bedroom/Bath (with generous doorway opening)
  addWall(0.55, -2.5, 0.2, 4.4);
  addWall(3.85, -3.15, 0.2, 3.2); // Bedroom / Bath glass-adjacent divider

  // Fluted walnut architectural feature slats behind sofa & headboard
  for (let i = 0; i < 14; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.72, 0.08), woodMat);
    slat.position.set(2.35 + i * 0.22, 1.4, -4.68);
    group.add(slat);
  }

  // ── 3. FULL-HEIGHT PANORAMIC WINDOW WALL (Visible in First-Person Walk Mode!) ──
  const panoramaCurtainGroup = new THREE.Group();
  for (let i = 0; i <= 10; i++) {
    const a = 0.14 + (i / 10) * (Math.PI - 0.28);
    const mx = Math.cos(a) * 6.95;
    const mz = Math.sin(a) * 4.88;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.94, 0.1), darkBronzeMat);
    mullion.position.set(mx, 1.54, mz);
    mullion.rotation.y = -a;
    panoramaCurtainGroup.add(mullion);
    if (i < 10) {
      const aNext = 0.14 + ((i + 1) / 10) * (Math.PI - 0.28);
      const nx = Math.cos(aNext) * 6.95;
      const nz = Math.sin(aNext) * 4.88;
      const len = Math.hypot(nx - mx, nz - mz);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.84), glassMat);
      pane.position.set((mx + nx) / 2, 1.52, (mz + nz) / 2);
      pane.rotation.y = -Math.atan2(nz - mz, nx - mx);
      panoramaCurtainGroup.add(pane);
    }
  }
  panoramaCurtainGroup.visible = false;
  group.add(panoramaCurtainGroup);

  // ── 4. LIVING ROOM (True crescent curved boucle sofa, barrel chairs & stone table!) ──
  const livingRug = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.025, 40), rugMat);
  livingRug.scale.set(1.24, 1, 0.94);
  livingRug.position.set(-1.95, 0.155, 2.25);
  livingRug.receiveShadow = true;
  group.add(livingRug);

  // Sculptural ivory crescent modular sofa built as a true extruded arc ring (NO pie wedge!)
  const makeArcShape = (innerR: number, outerR: number, startA: number, endA: number, segs = 32) => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= segs; i++) {
      const a = startA + (i / segs) * (endA - startA);
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = startA + (i / segs) * (endA - startA);
      sh.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
    sh.closePath();
    return sh;
  };

  const sofa = new THREE.Group();
  // Recessed smoked-walnut plinth
  const plinthGeo = new THREE.ExtrudeGeometry(makeArcShape(1.12, 1.88, Math.PI * 0.18, Math.PI * 0.82), {
    depth: 0.12,
    bevelEnabled: false,
  });
  plinthGeo.rotateX(Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeo, woodMat);
  plinth.position.y = 0.12;
  sofa.add(plinth);

  // Plush deep crescent seat cushion
  const seatGeo = new THREE.ExtrudeGeometry(makeArcShape(1.04, 1.94, Math.PI * 0.16, Math.PI * 0.84), {
    depth: 0.28,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.05,
    bevelThickness: 0.05,
  });
  seatGeo.rotateX(Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, sofaMat);
  seatMesh.scale.set(1.22, 1, 0.88);
  seatMesh.position.y = 0.44;
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  sofa.add(seatMesh);
  plinth.scale.set(1.22, 1, 0.88);

  // Sculpted curved backrest hugging the outer arc
  const backGeo = new THREE.ExtrudeGeometry(makeArcShape(1.66, 2.02, Math.PI * 0.18, Math.PI * 0.82), {
    depth: 0.36,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.05,
    bevelThickness: 0.05,
  });
  backGeo.rotateX(Math.PI / 2);
  const backMesh = new THREE.Mesh(backGeo, sofaMat);
  backMesh.scale.set(1.22, 1, 0.88);
  backMesh.position.y = 0.78;
  backMesh.castShadow = true;
  sofa.add(backMesh);

  // Warm cognac & taupe bolster throw cushions nestled snugly against the curved backrest
  for (const [ang, mat] of [
    [Math.PI * 0.28, accentMat],
    [Math.PI * 0.5, rugMat],
    [Math.PI * 0.72, accentMat],
  ] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), mat);
    // rotateX(+PI/2) maps shape +Y -> +Z, so match backrest with +sin(ang)
    p.position.set(Math.cos(ang) * 1.54 * 1.22, 0.56, Math.sin(ang) * 1.54 * 0.88);
    p.rotation.set(0.22, -(Math.PI / 2 - ang), 0);
    p.castShadow = true;
    sofa.add(p);
  }
  sofa.position.set(-1.95, 0.14, 2.85);
  sofa.rotation.y = Math.PI; // Curve opens forward toward +Z panoramic skyline!
  group.add(sofa);

  // Low fluted oval travertine coffee table
  const coffee = new THREE.Group();
  const cTop = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.08, 36), slabMat);
  cTop.scale.set(1.2, 1, 0.8);
  cTop.position.y = 0.36;
  cTop.castShadow = true;
  cTop.receiveShadow = true;
  coffee.add(cTop);
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.32, 24), woodMat);
  cBase.position.y = 0.16;
  coffee.add(cBase);
  // Sculptural ceramic vessel & art books
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.24, 18), woodMat);
  vase.position.set(-0.22, 0.52, -0.05);
  coffee.add(vase);
  const artBook = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.24), wallMat);
  artBook.position.set(0.28, 0.425, 0.08);
  coffee.add(artBook);
  coffee.position.set(-1.95, 0.14, 2.38);
  group.add(coffee);

  // Two sculptural cognac leather curved barrel lounge chairs facing panoramic window
  const barrelBackGeo = new THREE.ExtrudeGeometry(makeArcShape(0.34, 0.48, Math.PI * 0.12, Math.PI * 0.88, 22), {
    depth: 0.42,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  barrelBackGeo.rotateX(Math.PI / 2);
  const makeLoungeChair = (x: number, z: number, ry: number) => {
    const ch = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 20), woodMat);
    base.position.y = 0.04;
    ch.add(base);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.28, 24), accentMat);
    seat.position.y = 0.26;
    seat.castShadow = true;
    ch.add(seat);
    const back = new THREE.Mesh(barrelBackGeo, accentMat);
    back.position.set(0, 0.72, 0);
    back.rotation.y = Math.PI;
    back.castShadow = true;
    ch.add(back);
    ch.position.set(x, 0.14, z);
    ch.rotation.y = ry;
    group.add(ch);
  };
  makeLoungeChair(-3.38, 3.45, 0.65);
  makeLoungeChair(-0.32, 3.25, -0.78);

  // Warm sculpted floor lamp beside panoramic window
  const fLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.58, 10), metalMat);
  fLampPole.position.set(-0.08, 0.84, 3.85);
  group.add(fLampPole);
  const fLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 18), metalMat);
  fLampBase.position.set(-0.08, 0.17, 3.85);
  group.add(fLampBase);
  const fLampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 20, 1, true), lampGlowMat);
  fLampShade.material = lampGlowMat.clone();
  fLampShade.material.side = THREE.DoubleSide;
  fLampShade.position.set(-0.08, 1.62, 3.85);
  group.add(fLampShade);

  // Sculptural olive tree planter in corner
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.44, 16), slabMat);
  pot.position.set(-4.3, 0.36, 3.55);
  group.add(pot);
  const trk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.1, 8), woodMat);
  trk.position.set(-4.3, 0.98, 3.55);
  group.add(trk);
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#6b8252',
    map: textures.foliageMap,
    normalMap: textures.foliageNormal,
    roughness: 0.9,
  });
  const can = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), leafMat);
  can.position.set(-4.3, 1.68, 3.55);
  can.scale.set(1.15, 0.82, 1.0);
  group.add(can);

  // ── 5. DINING AREA (Sculptural oval stone table & 6 chairs) ──────────────────
  const dTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.07, 32), slabMat);
  dTop.scale.set(1.4, 1, 0.72);
  dTop.position.set(-2.55, 0.78, -0.95);
  dTop.castShadow = true;
  group.add(dTop);
  for (const px of [-3.35, -1.75]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.74, 16), woodMat);
    leg.position.set(px, 0.41, -0.95);
    group.add(leg);
  }
  for (let i = 0; i < 6; i++) {
    const cx = -3.45 + (i % 3) * 0.9;
    const cz = i < 3 ? -1.78 : -0.12;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.44), sofaMat);
    ch.position.set(cx, 0.34, cz);
    group.add(ch);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.08), woodMat);
    b.position.set(cx, 0.68, cz + (i < 3 ? -0.19 : 0.19));
    group.add(b);
  }

  // ── 6. KITCHEN (Waterfall veined-marble island & fluted walnut cabinetry) ────
  const kBackCab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.94, 0.72), woodMat);
  kBackCab.position.set(-3.4, 0.51, -4.35);
  group.add(kBackCab);
  const kBackTop = new THREE.Mesh(new THREE.BoxGeometry(4.46, 0.08, 0.78), marbleMat);
  kBackTop.position.set(-3.4, 1.0, -4.35);
  group.add(kBackTop);
  const island = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.94, 1.05), marbleMat);
  island.position.set(-3.35, 0.51, -2.95);
  island.castShadow = true;
  group.add(island);
  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 10), metalMat);
  faucet.position.set(-3.35, 1.15, -3.15);
  group.add(faucet);

  // ── 7. PRIMARY BEDROOM SUITE (King upholstered bed, warm bedside lamps) ──────
  const bedRug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.025, 3.0), rugMat);
  bedRug.position.set(2.35, 0.155, -2.55);
  group.add(bedRug);
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.28, 2.35), woodMat);
  bedBase.position.set(2.35, 0.18, -3.05);
  bedBase.castShadow = true;
  group.add(bedBase);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.28, 2.2), porcelainMat);
  mattress.position.set(2.35, 0.46, -3.05);
  group.add(mattress);
  const throwBlanket = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.14, 0.85), accentMat);
  throwBlanket.position.set(2.35, 0.56, -2.42);
  group.add(throwBlanket);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.25, 0.16), sofaMat);
  headboard.position.set(2.35, 0.68, -4.25);
  group.add(headboard);
  for (const nx of [1.05, 3.65]) {
    const ns = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.46), woodMat);
    ns.position.set(nx, 0.28, -4.15);
    group.add(ns);
    const lShade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 16), lampGlowMat);
    lShade.position.set(nx, 0.72, -4.15);
    group.add(lShade);
  }

  // ── 8. SPA BATHROOM (Sculpted freestanding soaking tub + travertine vanity) ──
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.62, 24), porcelainMat);
  tub.scale.set(1.65, 1, 0.95);
  tub.position.set(5.25, 0.35, -3.95);
  tub.castShadow = true;
  group.add(tub);
  const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.82, 0.58), woodMat);
  vanity.position.set(5.0, 0.45, -1.85);
  group.add(vanity);
  const vanTop = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.62), marbleMat);
  vanTop.position.set(5.0, 0.88, -1.85);
  group.add(vanTop);

  // ── 9. STUDY DESK (Quiet corner near curved window) ──────────────────────────
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.78), woodMat);
  desk.position.set(-5.05, 0.78, 1.15);
  group.add(desk);
  for (const dx of [-5.75, -4.35]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.64), darkBronzeMat);
    leg.position.set(dx, 0.41, 1.15);
    group.add(leg);
  }

  // ── 10. CEILING CANOPY & COVE LIGHTING (Shown during Walk Mode!) ─────────────
  const ceilingGroup = new THREE.Group();
  const ceilGeo = new THREE.ExtrudeGeometry(floorShape, { depth: 0.14, bevelEnabled: false });
  ceilGeo.rotateX(Math.PI / 2);
  const ceiling = new THREE.Mesh(ceilGeo, wallMat);
  ceiling.position.y = 3.02;
  ceilingGroup.add(ceiling);

  // Warm recessed linear LED cove strips
  for (const [cx, cz, cw, cd] of [
    [-2.0, 2.2, 3.8, 0.12],
    [-2.5, -1.2, 3.4, 0.12],
    [2.35, -2.5, 2.8, 0.12],
    [5.0, -3.5, 1.8, 0.12],
  ]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.05, cd), coveLightMat);
    strip.position.set(cx, 2.84, cz);
    ceilingGroup.add(strip);
  }
  ceilingGroup.visible = false;
  group.add(ceilingGroup);

  // Real physical warm interior point lights
  const roomLights: THREE.PointLight[] = [];
  for (const [lx, ly, lz] of [
    [-1.95, 2.35, 2.2],
    [-2.8, 2.45, -2.2],
    [2.35, 2.35, -2.6],
    [5.1, 2.35, -3.5],
  ]) {
    const pl = new THREE.PointLight('#ffcb82', 0.2, 12, 1.6);
    pl.position.set(lx, ly, lz);
    group.add(pl);
    roomLights.push(pl);
  }

  return {
    group,
    ceilingGroup,
    panoramaCurtainGroup,
    floorMat,
    wallMat,
    sofaMat,
    accentMat,
    woodMat,
    metalMat,
    lampGlowMat,
    coveLightMat,
    roomLights,
    applyStyle(style: InteriorStylePreset, floorColor?: string, sofaColor?: string) {
      wallMat.color.set(style.wall);
      floorMat.color.set(floorColor ?? style.floor);
      sofaMat.color.set(sofaColor ?? style.sofa);
      accentMat.color.set(style.accent);
      woodMat.color.set(style.wood);
      metalMat.color.set(style.metal);
    },
    setLightsOn(on: boolean, isNight: boolean) {
      const strong = on;
      const intensity = strong ? (isNight ? 2.1 : 1.15) : isNight ? 0.65 : 0.12;
      roomLights.forEach((l) => (l.intensity = intensity));
      lampGlowMat.emissiveIntensity = strong ? (isNight ? 1.55 : 0.95) : isNight ? 0.6 : 0.18;
      coveLightMat.emissiveIntensity = strong ? (isNight ? 1.25 : 0.65) : isNight ? 0.45 : 0.14;
    },
    setMode(mode: 'cutaway' | 'walk') {
      const isWalk = mode === 'walk';
      ceilingGroup.visible = isWalk;
      panoramaCurtainGroup.visible = isWalk;
    },
  };
}
