import * as THREE from 'three';
import type { ProjectId, ProjectSpec } from './catalog';
import { createAnimatedWater, createFacadeTextureSet, type AnimatedWaterHandle } from './skylineShaders';
import type { TextureBundle } from './textures';

export interface BuiltProject {
  group: THREE.Group;
  totalHeight: number;
  floorWorldStep: number;
  podiumHeight: number;
  facadeMats: THREE.MeshStandardMaterial[];
  accentMats: THREE.MeshStandardMaterial[];
  glassMats: THREE.MeshStandardMaterial[];
  waterHandles: AnimatedWaterHandle[];
  floorSlices: THREE.Object3D[];
}

export interface FloorplateDrawerHandle {
  group: THREE.Group;
  floorMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  sofaMat: THREE.MeshStandardMaterial;
  lightGlowMat: THREE.MeshStandardMaterial;
  pointLight: THREE.PointLight;
}

export interface ConstructionRigHandle {
  group: THREE.Group;
  jibPivot: THREE.Group;
  trolley: THREE.Mesh;
  cable: THREE.Mesh;
  hook: THREE.Mesh;
  setProgress: (pct: number, totalHeight: number, floorW: number, floorD: number) => void;
}

function makePlinthGround(radius: number, color: string): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.04 })
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/**
 * Generates contextual surrounding skyline blocks so high-rise towers feel grounded
 * inside an authentic urban metropolis (no floating buildings in an empty void).
 */
function buildContextSkyline(
  contextTex: ReturnType<typeof createFacadeTextureSet>,
  excludeRadius: number,
  seed: number
): { group: THREE.Group; glassMats: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#788896',
    map: contextTex.map,
    emissive: '#ffcf8a',
    emissiveMap: contextTex.emissiveMap,
    emissiveIntensity: 0.0,
    roughnessMap: contextTex.roughnessMap,
    roughness: 0.45,
    metalness: 0.32,
  });

  const capMat = new THREE.MeshStandardMaterial({ color: '#39434d', roughness: 0.8, metalness: 0.2 });

  const count = 28;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    // Keep front camera corridor (+Z/+X hero quadrant) completely open so no tower blocks the view!
    if (angle > 0.32 && angle < 1.85) continue;
    const dist = excludeRadius + 16 + rand() * 52;
    const bw = 7.5 + rand() * 9;
    const bd = 7.5 + rand() * 9;
    const bh = 14 + rand() * 32 * (dist > excludeRadius + 28 ? 1.12 : 0.72);
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), glassMat);
    body.position.set(Math.cos(angle) * dist, bh / 2, Math.sin(angle) * dist);
    body.rotation.y = Math.round(rand() * 3) * (Math.PI / 2) * 0.5;
    body.receiveShadow = true;
    group.add(body);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.88, 0.9, bd * 0.88), capMat);
    cap.position.set(body.position.x, bh + 0.45, body.position.z);
    cap.rotation.y = body.rotation.y;
    group.add(cap);
  }

  return { group, glassMats: [glassMat] };
}

/**
 * Builds the detailed furnished slide-out Floorplate Drawer that slides smoothly
 * out of the selected tower floor for real-world unit inspection & design customization.
 */
export function createFloorplateDrawer(): FloorplateDrawerHandle {
  const group = new THREE.Group();
  group.name = 'FloorplateDrawer';
  group.visible = false;

  const w = 15.2;
  const d = 10.6;
  const slabMat = new THREE.MeshStandardMaterial({ color: '#d8dee4', roughness: 0.7, metalness: 0.08 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#c8ab8a', roughness: 0.55, metalness: 0.03 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#eceff2', roughness: 0.86, metalness: 0.0 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: '#76828e', roughness: 0.88, metalness: 0.0 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: '#242b33', roughness: 0.45, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.52 });
  const glassRail = new THREE.MeshPhysicalMaterial({
    color: '#9fd0db',
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const lightGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff4da',
    emissive: '#ffc973',
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });

  // Structural base slab & warm interior floor finish
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), slabMat);
  slab.position.y = -0.22;
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.08, d - 2.2), floorMat);
  floor.position.set(0, 0.04, -0.8);
  floor.receiveShadow = true;
  group.add(floor);

  // Exterior panoramic balcony deck + glass balustrade
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.1, 1.9), slabMat);
  balcony.position.set(0, 0.03, d / 2 - 1.0);
  group.add(balcony);

  const railFront = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, 1.1), glassRail);
  railFront.position.set(0, 0.62, d / 2 - 0.08);
  group.add(railFront);
  const railCap = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.08, 0.12), darkTrim);
  railCap.position.set(0, 1.2, d / 2 - 0.08);
  group.add(railCap);

  // Low cutaway interior walls (2.05m high so top-down & isometric views stay unobstructed!)
  const wH = 2.05;
  const addWall = (lx: number, lz: number, lw: number, ld: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(lw, wH, ld), wallMat);
    m.position.set(lx, wH / 2, lz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  };
  addWall(0, -d / 2 + 0.16, w - 0.4, 0.3); // Rear core wall
  addWall(-w / 2 + 0.16, -0.85, 0.3, d - 2.1); // Left wall
  addWall(w / 2 - 0.16, -0.85, 0.3, d - 2.1); // Right wall
  addWall(-0.9, -1.0, 0.22, 6.2); // Living / Primary Suite divider
  addWall(3.2, -2.55, 0.22, 3.8); // Suite / Ensuite divider

  // Furnished Living Room (Left zone)
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.05, 3.2),
    new THREE.MeshStandardMaterial({ color: '#cfd4d8', roughness: 0.95 })
  );
  rug.position.set(-4.2, 0.1, 0.5);
  group.add(rug);

  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 1.25), sofaMat);
  sofaBase.position.set(-4.2, 0.34, 1.55);
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 0.28), sofaMat);
  sofaBack.position.set(-4.2, 0.72, 2.06);
  group.add(sofaBack);

  const coffee = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 0.95), woodMat);
  coffee.position.set(-4.2, 0.24, 0.35);
  group.add(coffee);

  // Dining Table & Kitchen Island (Center-left rear)
  const diningTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.15), woodMat);
  diningTop.position.set(-4.2, 0.78, -2.7);
  group.add(diningTop);
  const kitchenIsland = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.92, 1.05), slabMat);
  kitchenIsland.position.set(-4.1, 0.5, -4.2);
  group.add(kitchenIsland);

  // Primary Bedroom Suite (Right zone)
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.38, 2.6), woodMat);
  bedFrame.position.set(1.25, 0.25, -2.55);
  group.add(bedFrame);
  const duvet = new THREE.Mesh(
    new THREE.BoxGeometry(2.25, 0.28, 2.1),
    new THREE.MeshStandardMaterial({ color: '#eff2f5', roughness: 0.9 })
  );
  duvet.position.set(1.25, 0.55, -2.35);
  group.add(duvet);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.1, 0.22), sofaMat);
  headboard.position.set(1.25, 0.62, -3.86);
  group.add(headboard);

  // Ensuite Bath (Far-right corner)
  const tub = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.58, 1.05),
    new THREE.MeshStandardMaterial({ color: '#edf2f5', roughness: 0.2 })
  );
  tub.position.set(5.4, 0.34, -3.4);
  group.add(tub);

  // Glowing ceiling light fixture strips & interior warm point light
  for (const lx of [-4.2, 1.25, 5.1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.16), lightGlowMat);
    strip.position.set(lx, 1.98, lx === -4.2 ? 0.5 : -2.2);
    group.add(strip);
  }
  const pointLight = new THREE.PointLight('#ffd28c', 0, 26, 1.4);
  pointLight.position.set(-0.5, 2.8, 0);
  group.add(pointLight);

  // Subtle glowing accent ring beneath drawer edge
  const edgeGlow = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.18, 0.08, d + 0.18),
    new THREE.MeshBasicMaterial({ color: '#46a6a0', transparent: true, opacity: 0.65 })
  );
  edgeGlow.position.y = -0.42;
  group.add(edgeGlow);

  return { group, floorMat, wallMat, sofaMat, lightGlowMat, pointLight };
}

/**
 * Animated 3D tower construction crane mounted atop rising floorplates during Build Timeline mode.
 */
export function createConstructionRig(): ConstructionRigHandle {
  const group = new THREE.Group();
  group.name = 'ConstructionRig';
  group.visible = false;

  const yellow = new THREE.MeshStandardMaterial({ color: '#d89b2b', roughness: 0.5, metalness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.6, metalness: 0.55 });

  // Vertical mast
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14, 1.1), yellow);
  mast.position.y = 7;
  mast.castShadow = true;
  group.add(mast);

  // Slewing jib pivot at mast top
  const jibPivot = new THREE.Group();
  jibPivot.position.y = 14.2;
  group.add(jibPivot);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.6), dark);
  jibPivot.add(cab);

  const jib = new THREE.Mesh(new THREE.BoxGeometry(18, 0.75, 0.85), yellow);
  jib.position.set(7.5, 0.55, 0);
  jib.castShadow = true;
  jibPivot.add(jib);

  const counterJib = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.6, 0.85), yellow);
  counterJib.position.set(-4.2, 0.5, 0);
  jibPivot.add(counterJib);

  const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 1.5), dark);
  counterWeight.position.set(-6.4, 0.25, 0);
  jibPivot.add(counterWeight);

  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.9), dark);
  trolley.position.set(11.5, 0.05, 0);
  jibPivot.add(trolley);

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 6), dark);
  cable.position.set(11.5, -4, 0);
  jibPivot.add(cable);

  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), yellow);
  hook.position.set(11.5, -8, 0);
  jibPivot.add(hook);

  return {
    group,
    jibPivot,
    trolley,
    cable,
    hook,
    setProgress(pct: number, totalHeight: number, floorW: number, _floorD: number) {
      const clamped = Math.max(0.04, Math.min(1, pct / 100));
      group.visible = pct < 99.5;
      group.position.set(floorW * 0.5 + 2.8, Math.max(0, clamped * totalHeight - 5), 1.5);
    },
  };
}

/**
 * Builds any of the 5 new skyline towers / modern villa archetypes cleanly.
 * (Cedar Ridge Cottage is loaded seamlessly via its existing high-detail builders!)
 */
export function buildProjectModel(
  spec: ProjectSpec,
  textures: TextureBundle
): BuiltProject {
  const group = new THREE.Group();
  group.name = `Project_${spec.id}`;
  const facadeMats: THREE.MeshStandardMaterial[] = [];
  const accentMats: THREE.MeshStandardMaterial[] = [];
  const glassMats: THREE.MeshStandardMaterial[] = [];
  const waterHandles: AnimatedWaterHandle[] = [];
  const floorSlices: THREE.Object3D[] = [];

  const podiumHeight = spec.category === 'house' ? 0 : 4.2;
  const floorWorldStep =
    spec.id === 'aurelia-tower'
      ? 1.05
      : spec.id === 'marina-crest'
      ? 1.02
      : spec.id === 'vertex-plaza'
      ? 1.15
      : spec.id === 'verdant-rise'
      ? 1.12
      : 3.1;
  const totalHeight = podiumHeight + spec.totalFloors * floorWorldStep;

  const trackFacade = (m: THREE.MeshStandardMaterial) => {
    facadeMats.push(m);
    return m;
  };
  const trackAccent = (m: THREE.MeshStandardMaterial) => {
    accentMats.push(m);
    return m;
  };
  const trackGlass = (m: THREE.MeshStandardMaterial) => {
    glassMats.push(m);
    return m;
  };

  if (spec.id === 'aurelia-tower') {
    const texSet = createFacadeTextureSet('curtain');
    const contextTex = createFacadeTextureSet('context');

    // Urban plaza ground + surrounding metropolis skyline
    group.add(makePlinthGround(130, '#1e242b'));
    const ctx = buildContextSkyline(contextTex, 26, 404);
    group.add(ctx.group);
    ctx.glassMats.forEach(trackGlass);

    // Podium base with recessed glass lobby band, perimeter colonnade & plaza deck
    const podMat = trackFacade(new THREE.MeshStandardMaterial({ color: '#d0d7de', roughness: 0.68, metalness: 0.12 }));
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.5, 28),
      new THREE.MeshStandardMaterial({ color: '#8f98a2', roughness: 0.88 })
    );
    plaza.position.y = 0.25;
    plaza.receiveShadow = true;
    group.add(plaza);

    const lobbyGlass = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, podiumHeight - 0.9, 16.4),
      new THREE.MeshStandardMaterial({ color: '#5c7c92', roughness: 0.18, metalness: 0.55 })
    );
    lobbyGlass.position.y = podiumHeight / 2;
    group.add(lobbyGlass);

    const podiumRoof = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.95, 18.6), podMat);
    podiumRoof.position.y = podiumHeight - 0.35;
    podiumRoof.castShadow = true;
    podiumRoof.receiveShadow = true;
    group.add(podiumRoof);

    // Perimeter architectural colonnade columns
    for (let cx = -11; cx <= 11; cx += 4.4) {
      for (const cz of [-8.8, 8.8]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, podiumHeight, 0.55), podMat);
        col.position.set(cx, podiumHeight / 2, cz);
        group.add(col);
      }
    }

    // Landscaped podium plaza trees
    const plazaLeaf = new THREE.MeshStandardMaterial({
      color: '#6b8e52',
      map: textures.foliageMap,
      normalMap: textures.foliageNormal,
      roughness: 0.9,
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4636', roughness: 0.9 });
    for (const [tx, tz] of [[-14.5, 10.5], [14.5, 10.5], [-14.5, -10.5], [14.5, -10.5], [-6, 11.2], [6, 11.2]]) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8), trunkMat);
      tr.position.set(tx, 1.35, tz);
      group.add(tr);
      const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), plazaLeaf);
      cn.position.set(tx, 3.0, tz);
      cn.scale.set(1.1, 0.85, 1.1);
      cn.castShadow = true;
      group.add(cn);
    }

    const glassMat = trackGlass(
      new THREE.MeshStandardMaterial({
        color: '#bdd2e0',
        map: texSet.map,
        emissive: '#ffd088',
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: 0.0,
        roughnessMap: texSet.roughnessMap,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    const finMat = trackAccent(new THREE.MeshStandardMaterial({ color: '#3b4956', roughness: 0.34, metalness: 0.72 }));

    // Build discrete floor-slices so Construction Timeline & Floor Highlight work authentically!
    for (let i = 0; i < spec.totalFloors; i++) {
      const fGroup = new THREE.Group();
      const taper = 1 - Math.max(0, (i - 24) / 22) * 0.22;
      const fw = spec.footprint[0] * taper;
      const fd = spec.footprint[1] * taper;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(fw, floorWorldStep * 0.94, fd), glassMat);
      slab.castShadow = true;
      slab.receiveShadow = true;
      fGroup.add(slab);

      // Horizontal architectural slab trim band every floor
      const band = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.38, 0.16, fd + 0.38), podMat);
      band.position.y = floorWorldStep * 0.48;
      fGroup.add(band);

      // Corner vertical fluted fins
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, floorWorldStep, 0.42), finMat);
          fin.position.set(sx * (fw / 2 + 0.08), 0, sz * (fd / 2 + 0.08));
          fGroup.add(fin);
        }
      }

      fGroup.position.y = podiumHeight + i * floorWorldStep + floorWorldStep / 2;
      group.add(fGroup);
      floorSlices.push(fGroup);
    }

    // Crown parapet & slender spire
    const crown = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.2, 8.6), finMat);
    crown.position.y = totalHeight + 1.1;
    group.add(crown);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.65, 11, 12), finMat);
    spire.position.y = totalHeight + 7.2;
    group.add(spire);
    floorSlices.push(crown, spire);
  } else if (spec.id === 'marina-crest') {
    const texSet = createFacadeTextureSet('residential');
    const contextTex = createFacadeTextureSet('context');

    // Animated GLSL Harbor Water Basin extending around waterfront tower!
    const water = createAnimatedWater(240, 240, { deep: '#16384d', shallow: '#2e6f85', opacity: 0.96 });
    water.mesh.position.y = -0.35;
    group.add(water.mesh);
    waterHandles.push(water);

    // Concrete seawall promenade peninsula
    const quay = new THREE.Mesh(
      new THREE.BoxGeometry(40, 1.4, 34),
      trackFacade(new THREE.MeshStandardMaterial({ color: '#c8cfd4', roughness: 0.85 }))
    );
    quay.position.y = 0.2;
    quay.receiveShadow = true;
    group.add(quay);

    const ctx = buildContextSkyline(contextTex, 28, 808);
    ctx.group.position.set(0, 0, -28);
    group.add(ctx.group);
    ctx.glassMats.forEach(trackGlass);

    const podMat = trackFacade(new THREE.MeshStandardMaterial({ color: '#dce2e7', roughness: 0.65 }));
    const podium = new THREE.Mesh(new THREE.BoxGeometry(22, podiumHeight, 16), podMat);
    podium.position.y = podiumHeight / 2;
    podium.castShadow = true;
    group.add(podium);

    const glassMat = trackGlass(
      new THREE.MeshStandardMaterial({
        color: '#8fb4c7',
        map: texSet.map,
        emissive: '#ffd18e',
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: 0.14,
        roughnessMap: texSet.roughnessMap,
        roughness: 0.24,
        metalness: 0.52,
      })
    );
    const waveMat = trackAccent(new THREE.MeshStandardMaterial({ color: '#eef2f5', roughness: 0.55 }));

    for (let i = 0; i < spec.totalFloors; i++) {
      const fGroup = new THREE.Group();
      const wave = Math.sin(i * 0.42) * 1.1;
      const core = new THREE.Mesh(new THREE.BoxGeometry(spec.footprint[0], floorWorldStep * 0.92, spec.footprint[1]), glassMat);
      core.castShadow = true;
      fGroup.add(core);

      // Sculptural cantilevered wave balcony slab
      const balc = new THREE.Mesh(
        new THREE.BoxGeometry(spec.footprint[0] + 1.8 + wave * 0.5, 0.24, spec.footprint[1] + 1.8 - wave * 0.4),
        waveMat
      );
      balc.position.y = -floorWorldStep * 0.36;
      balc.castShadow = true;
      balc.receiveShadow = true;
      fGroup.add(balc);

      fGroup.position.y = podiumHeight + i * floorWorldStep + floorWorldStep / 2;
      group.add(fGroup);
      floorSlices.push(fGroup);
    }

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 9.5), waveMat);
    roofCap.position.y = totalHeight + 0.7;
    group.add(roofCap);
    floorSlices.push(roofCap);
  } else if (spec.id === 'vertex-plaza') {
    const texSet = createFacadeTextureSet('diagrid');
    const contextTex = createFacadeTextureSet('context');

    group.add(makePlinthGround(130, '#20262d'));
    const ctx = buildContextSkyline(contextTex, 26, 909);
    group.add(ctx.group);
    ctx.glassMats.forEach(trackGlass);

    const podMat = trackFacade(new THREE.MeshStandardMaterial({ color: '#39434d', roughness: 0.58, metalness: 0.45 }));
    const podium = new THREE.Mesh(new THREE.BoxGeometry(25, podiumHeight, 19), podMat);
    podium.position.y = podiumHeight / 2;
    podium.castShadow = true;
    group.add(podium);

    const glassMat = trackGlass(
      new THREE.MeshStandardMaterial({
        color: '#95adc2',
        map: texSet.map,
        emissive: '#ffd59c',
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: 0.14,
        roughnessMap: texSet.roughnessMap,
        roughness: 0.22,
        metalness: 0.68,
      })
    );
    const steelMat = trackAccent(new THREE.MeshStandardMaterial({ color: '#c4cdd6', roughness: 0.38, metalness: 0.75 }));

    for (let i = 0; i < spec.totalFloors; i++) {
      const fGroup = new THREE.Group();
      const fw = spec.footprint[0];
      const fd = spec.footprint[1];
      const body = new THREE.Mesh(new THREE.BoxGeometry(fw, floorWorldStep * 0.96, fd), glassMat);
      body.castShadow = true;
      fGroup.add(body);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.3, 0.18, fd + 0.3), steelMat);
      belt.position.y = floorWorldStep * 0.48;
      fGroup.add(belt);

      fGroup.position.y = podiumHeight + i * floorWorldStep + floorWorldStep / 2;
      group.add(fGroup);
      floorSlices.push(fGroup);
    }

    const mechCrown = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.5, 11.4), podMat);
    mechCrown.position.y = totalHeight + 1.25;
    group.add(mechCrown);
    floorSlices.push(mechCrown);
  } else if (spec.id === 'verdant-rise') {
    const texSet = createFacadeTextureSet('residential');
    const contextTex = createFacadeTextureSet('context');

    group.add(makePlinthGround(130, '#2a3629'));
    const ctx = buildContextSkyline(contextTex, 26, 1212);
    group.add(ctx.group);
    ctx.glassMats.forEach(trackGlass);

    const timberMat = trackAccent(new THREE.MeshStandardMaterial({ color: '#8a6544', roughness: 0.72 }));
    const stuccoMat = trackFacade(new THREE.MeshStandardMaterial({ color: '#d6d1c8', roughness: 0.85 }));
    const glassMat = trackGlass(
      new THREE.MeshStandardMaterial({
        color: '#9db8ad',
        map: texSet.map,
        emissive: '#ffd28e',
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: 0.1,
        roughnessMap: texSet.roughnessMap,
        roughness: 0.32,
        metalness: 0.38,
      })
    );
    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#6c8d52',
      map: textures.foliageMap,
      normalMap: textures.foliageNormal,
      roughness: 0.9,
    });

    const podium = new THREE.Mesh(new THREE.BoxGeometry(20, podiumHeight, 17), stuccoMat);
    podium.position.y = podiumHeight / 2;
    podium.castShadow = true;
    group.add(podium);

    for (let i = 0; i < spec.totalFloors; i++) {
      const fGroup = new THREE.Group();
      const stepOffset = Math.floor(i / 4) * 1.1;
      const fw = Math.max(9.5, spec.footprint[0] - stepOffset);
      const fd = Math.max(8.5, spec.footprint[1] - stepOffset * 0.7);
      const body = new THREE.Mesh(new THREE.BoxGeometry(fw, floorWorldStep * 0.88, fd), glassMat);
      body.castShadow = true;
      fGroup.add(body);

      const terrace = new THREE.Mesh(new THREE.BoxGeometry(fw + 1.4, 0.28, fd + 1.4), timberMat);
      terrace.position.y = -floorWorldStep * 0.4;
      terrace.castShadow = true;
      fGroup.add(terrace);

      // Planted biophilic terrace greenery clusters on alternating corners
      for (const sx of [-1, 1]) {
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), foliageMat);
        bush.position.set(sx * (fw / 2 + 0.25), -0.02, (i % 2 === 0 ? 1 : -1) * (fd / 2 + 0.18));
        bush.scale.set(1.3, 0.72, 1.0);
        fGroup.add(bush);
      }

      fGroup.position.y = podiumHeight + i * floorWorldStep + floorWorldStep / 2;
      group.add(fGroup);
      floorSlices.push(fGroup);
    }
  } else if (spec.id === 'solstice-villa') {
    // Landscaped Hillside Estate Lawn
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: '#6b804e', map: textures.grassMap, roughness: 0.94 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.receiveShadow = true;
    group.add(lawn);

    const concreteMat = trackFacade(new THREE.MeshStandardMaterial({ color: '#d7dadf', roughness: 0.78 }));
    const darkSteel = trackAccent(new THREE.MeshStandardMaterial({ color: '#242a31', roughness: 0.35, metalness: 0.7 }));
    const cedarSoffit = new THREE.MeshStandardMaterial({ color: '#8f6340', map: textures.woodGrainMap, roughness: 0.65 });
    const glassMat = trackGlass(
      new THREE.MeshPhysicalMaterial({
        color: '#a8ccd8',
        transparent: true,
        opacity: 0.52,
        roughness: 0.08,
        metalness: 0.15,
        emissive: '#ffd28e',
        emissiveIntensity: 0.08,
      })
    );

    // Stone terrace deck
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 16), concreteMat);
    terrace.position.set(0, 0.17, 1.0);
    terrace.receiveShadow = true;
    group.add(terrace);

    // Animated GLSL Infinity Lap Pool
    const poolFrame = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.42, 4.4), darkSteel);
    poolFrame.position.set(-1.5, 0.21, 6.2);
    group.add(poolFrame);
    const water = createAnimatedWater(10.2, 3.8, { deep: '#16617a', shallow: '#39a0b8', opacity: 0.95 });
    water.mesh.position.set(-1.5, 0.45, 6.2);
    group.add(water.mesh);
    waterHandles.push(water);

    // Ground Floor volume (Floor Slice 1)
    const gf = new THREE.Group();
    const gfCore = new THREE.Mesh(new THREE.BoxGeometry(13.2, 3.0, 7.6), concreteMat);
    gfCore.position.set(-1.0, 1.85, -1.6);
    gfCore.castShadow = true;
    gfCore.receiveShadow = true;
    gf.add(gfCore);
    const gfGlass = new THREE.Mesh(new THREE.BoxGeometry(10.2, 2.7, 0.24), glassMat);
    gfGlass.position.set(-1.2, 1.75, 2.25);
    gf.add(gfGlass);
    const gfMullion = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.28, 8.8), darkSteel);
    gfMullion.position.set(-1.0, 3.35, -1.2);
    gf.add(gfMullion);
    group.add(gf);
    floorSlices.push(gf);

    // Cantilevered Upper Suite volume (Floor Slice 2)
    const uf = new THREE.Group();
    const ufBody = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.9, 6.8), concreteMat);
    ufBody.position.set(1.8, 4.9, -0.6);
    ufBody.castShadow = true;
    uf.add(ufBody);
    const ufSoffit = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 6.7), cedarSoffit);
    ufSoffit.position.set(1.8, 3.45, -0.6);
    uf.add(ufSoffit);
    const ufGlass = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.5, 0.24), glassMat);
    ufGlass.position.set(1.8, 4.88, 2.84);
    uf.add(ufGlass);
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.32, 7.9), darkSteel);
    roofSlab.position.set(1.8, 6.42, -0.5);
    roofSlab.castShadow = true;
    uf.add(roofSlab);
    group.add(uf);
    floorSlices.push(uf);

    // Architectural garden shrubs flanking terrace
    const shrubMat = new THREE.MeshStandardMaterial({
      color: '#769658',
      map: textures.foliageMap,
      normalMap: textures.foliageNormal,
      roughness: 0.9,
    });
    for (const [sx, sz, r] of [
      [-8.5, 3.2, 0.95],
      [-7.8, 1.5, 0.72],
      [7.6, 4.2, 0.9],
      [8.2, 2.0, 1.15],
      [8.8, -1.2, 1.0],
      [-8.8, -2.5, 1.18],
    ]) {
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), shrubMat);
      sh.position.set(sx, r * 0.55, sz);
      sh.castShadow = true;
      group.add(sh);
    }
  }

  return {
    group,
    totalHeight,
    floorWorldStep,
    podiumHeight,
    facadeMats,
    accentMats,
    glassMats,
    waterHandles,
    floorSlices,
  };
}

export type { ProjectId };
