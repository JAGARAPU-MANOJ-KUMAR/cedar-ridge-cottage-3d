import * as THREE from 'three';
import type { LuxuryProperty } from './luxuryCatalog';
import { createAnimatedWater, createFacadeTextureSet, type AnimatedWaterHandle } from './skylineShaders';
import type { TextureBundle } from './textures';

/**
 * Generates a rounded organic super-ellipse / stadium architectural floorplate shape
 * matching the signature curved cantilevered luxury towers in Dubai / Miami / London.
 */
export function createCurvedSlabShape(rx: number, rz: number, lobe = 0.08): THREE.Shape {
  const shape = new THREE.Shape();
  const segs = 48;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const mod = 1 + Math.cos(a * 2) * lobe;
    const x = Math.cos(a) * rx * mod;
    const y = Math.sin(a) * rz * (1 - lobe * 0.4 * Math.sin(a * 2));
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export interface LuxuryTowerBuilt {
  group: THREE.Group;
  floorGroups: THREE.Group[];
  floorStep: number;
  baseY: number;
  totalHeight: number;
  slabMat: THREE.MeshStandardMaterial;
  ribMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  interiorGlowMat: THREE.MeshStandardMaterial;
  contextGlassMat: THREE.MeshStandardMaterial;
  mistGroup: THREE.Group;
  mistMats: THREE.MeshBasicMaterial[];
  waterHandles: AnimatedWaterHandle[];
  updateFloorEmphasis: (
    selectedFloor: number,
    mode: 'explore' | 'floors' | 'cutaway' | 'build' | 'reserve' | 'walk',
    buildPct: number
  ) => void;
}

/**
 * Soft radial mist sprite/plane texture so towers emerge organically out of warm morning/golden fog.
 */
function createMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0, 'rgba(244, 236, 224, 0.85)');
  g.addColorStop(0.55, 'rgba(235, 226, 214, 0.35)');
  g.addColorStop(1, 'rgba(235, 226, 214, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Builds one sculptural cantilevered travertine high-rise tower (or Solstice Villa)
 * surrounded by dreamy atmospheric mist and varied architectural skyline context.
 */
export function buildLuxuryTower(
  prop: LuxuryProperty,
  textures: TextureBundle
): LuxuryTowerBuilt {
  const group = new THREE.Group();
  group.name = `Luxury_${prop.id}`;
  const waterHandles: AnimatedWaterHandle[] = [];
  const mistMats: THREE.MeshBasicMaterial[] = [];
  const floorGroups: THREE.Group[] = [];

  const slabMat = new THREE.MeshStandardMaterial({
    color: prop.slabPalette.slab,
    map: textures.stuccoMap,
    normalMap: textures.stuccoNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.72,
    metalness: 0.06,
  });

  const ribMat = new THREE.MeshStandardMaterial({
    color: prop.slabPalette.rib,
    roughness: 0.36,
    metalness: 0.72,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: prop.slabPalette.glass,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.56,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const interiorGlowMat = new THREE.MeshStandardMaterial({
    color: '#f2d0a0',
    emissive: prop.slabPalette.interiorGlow,
    emissiveIntensity: 0.28,
    roughness: 0.82,
  });

  const warmWallMat = new THREE.MeshStandardMaterial({
    color: '#d4c5b0',
    roughness: 0.88,
  });

  const balcRailMat = new THREE.MeshPhysicalMaterial({
    color: '#cfe0e8',
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });

  const ctxTex = createFacadeTextureSet('context');
  const contextGlassMat = new THREE.MeshStandardMaterial({
    color: '#b8b1a7',
    map: ctxTex.map,
    emissive: '#ffcf88',
    emissiveMap: ctxTex.emissiveMap,
    emissiveIntensity: 0.15,
    roughnessMap: ctxTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.35,
  });

  // Base urban ground or animated GLSL harbor water
  const isVilla = prop.kind === 'Villa';
  const baseY = isVilla ? 0.3 : 3.4;
  const floorStep = isVilla ? 3.5 : prop.id === 'aurelia' ? 1.55 : prop.id === 'marina' ? 1.6 : 1.75;
  const totalHeight = baseY + prop.totalFloors * floorStep;

  if (prop.hasWater && !isVilla) {
    const water = createAnimatedWater(280, 280, { deep: '#1e3e52', shallow: '#467c90', opacity: 0.94 });
    water.mesh.position.y = -0.35;
    group.add(water.mesh);
    waterHandles.push(water);
  } else {
    const gMat = new THREE.MeshStandardMaterial({
      color: isVilla ? '#6b7e50' : '#aba49a',
      map: isVilla ? textures.grassMap : textures.paverMap,
      roughness: 0.92,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(180, 64), gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);
  }

  // Dreamy soft atmospheric mist planes framing the tower base (signature visual poetry from video!)
  const mistGroup = new THREE.Group();
  if (!isVilla) {
    const mistTex = createMistTexture();
    const mistCoords: [number, number, number, number][] = [
      [-16, 4.2, 16, 46],
      [18, 5.5, -14, 52],
      [0, 3.4, 24, 56],
      [-26, 6.2, -10, 50],
      [26, 7.0, 12, 48],
    ];
    for (const [mx, my, mz, sz] of mistCoords) {
      const mat = new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz * 0.46), mat);
      pl.position.set(mx, my, mz);
      pl.lookAt(mx * 0.2, my, mz + 24);
      mistGroup.add(pl);
      mistMats.push(mat);
    }
    group.add(mistGroup);
  }

  // Context Skyline Towers (soft warm limestone/glass silhouettes, keeping front camera clear!)
  const walkSkylineGroup = new THREE.Group();
  walkSkylineGroup.visible = false;
  if (!isVilla) {
    let seed = prop.id === 'aurelia' ? 101 : prop.id === 'marina' ? 202 : 303;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const capMat = new THREE.MeshStandardMaterial({ color: '#9c9286', roughness: 0.8 });
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      // Keep generous foreground corridor open (+Z / slight +X) so hero view is spotless
      if (ang > 0.35 && ang < 2.15) continue;
      const dist = 34 + rand() * 58;
      const bw = 6.5 + rand() * 9.5;
      const bd = 6.5 + rand() * 9.5;
      const bh = 16 + rand() * 44;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), contextGlassMat);
      b.position.set(Math.cos(ang) * dist, bh / 2, Math.sin(ang) * dist);
      b.rotation.y = rand() * 0.6;
      group.add(b);
      if (rand() > 0.45) {
        // Stepped crown for believable real-world skyline silhouettes
        const step = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.7, bh * 0.18, bd * 0.7), capMat);
        step.position.set(b.position.x, bh + bh * 0.09, b.position.z);
        step.rotation.y = b.rotation.y;
        group.add(step);
      }
    }

    // Scenic distant +Z skyline ring shown exclusively during first-person panoramic Walk Mode
    // so looking out floor 31's curved glass wall reveals a breathtaking glowing metropolis!
    for (let i = 0; i < 18; i++) {
      const ang = 0.25 + (i / 17) * (Math.PI - 0.5);
      const dist = 56 + rand() * 52;
      const bw = 6.5 + rand() * 8.5;
      const bd = 6.5 + rand() * 8.5;
      const bh = 38 + rand() * 34;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), contextGlassMat);
      b.position.set(Math.cos(ang) * dist, bh / 2, Math.sin(ang) * dist);
      b.rotation.y = (rand() - 0.5) * 0.35;
      walkSkylineGroup.add(b);
      if (rand() > 0.4) {
        const crown = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.58, 4 + rand() * 6, bd * 0.58), capMat);
        crown.position.set(b.position.x, bh + crown.geometry.parameters.height / 2, b.position.z);
        crown.rotation.y = b.rotation.y;
        walkSkylineGroup.add(crown);
      }
    }
    group.add(walkSkylineGroup);
  }

  if (isVilla) {
    // ── SOLSTICE VILLA — Sculptural Limestone, Cedar Soffit & GLSL Infinity Pool ──
    const poolBase = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.45, 5.2), ribMat);
    poolBase.position.set(-1.6, 0.22, 6.2);
    group.add(poolBase);
    const water = createAnimatedWater(10.8, 4.4, { deep: '#1f5e75', shallow: '#4c9eb5', opacity: 0.96 });
    water.mesh.position.set(-1.6, 0.47, 6.2);
    group.add(water.mesh);
    waterHandles.push(water);

    const terrace = new THREE.Mesh(new THREE.BoxGeometry(22, 0.38, 17), slabMat);
    terrace.position.set(0, 0.19, 1.0);
    terrace.receiveShadow = true;
    group.add(terrace);

    const gf = new THREE.Group();
    const gfVol = new THREE.Mesh(new THREE.BoxGeometry(13.8, 3.2, 8.0), slabMat);
    gfVol.position.set(-1.2, 1.9, -1.6);
    gfVol.castShadow = true;
    gf.add(gfVol);
    const gfGlaze = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.9, 0.28), glassMat);
    gfGlaze.position.set(-1.2, 1.8, 2.42);
    gf.add(gfGlaze);
    const gfGlow = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.4, 1.8), interiorGlowMat);
    gfGlow.position.set(-1.2, 1.65, 1.3);
    gf.add(gfGlow);
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.3, 9.6), ribMat);
    soffit.position.set(-1.2, 3.55, -1.0);
    gf.add(soffit);
    group.add(gf);
    floorGroups.push(gf);

    const uf = new THREE.Group();
    const ufVol = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.0, 7.2), slabMat);
    ufVol.position.set(1.8, 5.15, -0.5);
    ufVol.castShadow = true;
    uf.add(ufVol);
    const ufGlaze = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.6, 0.28), glassMat);
    ufGlaze.position.set(1.8, 5.12, 3.12);
    uf.add(ufGlaze);
    const ufGlow = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.2, 1.8), interiorGlowMat);
    ufGlow.position.set(1.8, 4.95, 2.0);
    uf.add(ufGlow);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.34, 8.6), ribMat);
    roof.position.set(1.8, 6.72, -0.35);
    roof.castShadow = true;
    uf.add(roof);
    group.add(uf);
    floorGroups.push(uf);

    // Architectural olive planters framing the terrace
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#6b8252',
      map: textures.foliageMap,
      normalMap: textures.foliageNormal,
      roughness: 0.9,
    });
    for (const [bx, bz, r] of [[-9.2, 3.8, 1.15], [-8.4, 1.5, 0.85], [8.6, 4.5, 1.1], [9.2, 1.4, 1.3], [9.6, -2.5, 1.15]]) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), leafMat);
      bush.position.set(bx, r * 0.58, bz);
      bush.castShadow = true;
      group.add(bush);
    }
  } else {
    // ── SCULPTURAL CANTILEVERED LUXURY TOWER (EXACT ORGANIC POETIC FORM FROM VIDEO!) ──
    const baseShape = createCurvedSlabShape(8.4, 6.2, 0.08);
    const coreShape = createCurvedSlabShape(6.2, 4.6, 0.06);
    const podGeo = new THREE.ExtrudeGeometry(createCurvedSlabShape(11.6, 8.6, 0.06), {
      depth: baseY,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.25,
      bevelThickness: 0.18,
    });
    podGeo.rotateX(Math.PI / 2);
    const podium = new THREE.Mesh(podGeo, slabMat);
    podium.position.y = baseY;
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    // Warm bronze base ring trim
    const podRibGeo = new THREE.ExtrudeGeometry(createCurvedSlabShape(11.8, 8.8, 0.06), {
      depth: 0.28,
      bevelEnabled: false,
    });
    podRibGeo.rotateX(Math.PI / 2);
    const podRib = new THREE.Mesh(podRibGeo, ribMat);
    podRib.position.y = baseY - 0.18;
    group.add(podRib);

    // Shared curved floorplate geometries for silky fast 60fps rendering across 40 floors!
    const slabGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.12,
      bevelThickness: 0.06,
    });
    slabGeo.rotateX(Math.PI / 2);

    const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
      depth: floorStep - 0.3,
      bevelEnabled: false,
    });
    coreGeo.rotateX(Math.PI / 2);

    const glowGeo = new THREE.ExtrudeGeometry(createCurvedSlabShape(5.6, 4.0, 0.05), {
      depth: floorStep - 0.42,
      bevelEnabled: false,
    });
    glowGeo.rotateX(Math.PI / 2);

    const railGeo = new THREE.ExtrudeGeometry(createCurvedSlabShape(8.25, 6.08, 0.08), {
      depth: 0.56,
      bevelEnabled: false,
    });
    railGeo.rotateX(Math.PI / 2);

    const leafMat = new THREE.MeshStandardMaterial({
      color: '#6d8a55',
      map: textures.foliageMap,
      normalMap: textures.foliageNormal,
      roughness: 0.9,
    });

    for (let i = 0; i < prop.totalFloors; i++) {
      const fGroup = new THREE.Group();
      const y = baseY + i * floorStep;

      // Sculptural alternating organic floorplate cantilevers (exact visual magic of the Dubai video tower!)
      let sx = 1.0;
      let sz = 1.0;
      let rotY = 0;
      let shiftX = 0;
      if (prop.id === 'aurelia') {
        rotY = Math.sin(i * 0.34) * 0.16;
        shiftX = Math.sin(i * 0.55) * 0.95;
        sx = 0.92 + Math.sin(i * 0.46) * 0.11;
        sz = 0.94 + Math.cos(i * 0.42) * 0.09;
      } else if (prop.id === 'marina') {
        rotY = Math.sin(i * 0.25) * 0.12;
        shiftX = Math.sin(i * 0.32) * 1.45;
        sx = 0.96 + Math.cos(i * 0.4) * 0.12;
      } else if (prop.id === 'horizon') {
        rotY = (Math.floor(i / 4) % 2 === 0 ? 1 : -1) * 0.09;
        shiftX = Math.floor(i / 4) % 2 === 0 ? -0.65 : 0.65;
        sx = 1.04 - (i / prop.totalFloors) * 0.12;
      } else if (prop.id === 'verdant') {
        const taper = 1 - Math.floor(i / 4) * 0.06;
        sx = taper;
        sz = taper;
        rotY = Math.sin(i * 0.38) * 0.18;
      }

      // Main travertine slab
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.scale.set(sx, 1, sz);
      slab.castShadow = i % 2 === 0;
      slab.receiveShadow = true;
      fGroup.add(slab);

      // Warm glowing interior core pocket (visible softly through glazed curtain wall!)
      const inner = new THREE.Mesh(glowGeo, (i + Math.floor(i / 3)) % 3 === 0 ? warmWallMat : interiorGlowMat);
      inner.position.y = floorStep - 0.16;
      inner.scale.set(sx * 0.92, 1, sz * 0.92);
      fGroup.add(inner);

      // Curved floor-to-ceiling tinted glass skin
      const glaze = new THREE.Mesh(coreGeo, glassMat);
      glaze.position.y = floorStep - 0.02;
      glaze.scale.set(sx, 1, sz);
      fGroup.add(glaze);

      // Glass balcony balustrade
      const rail = new THREE.Mesh(railGeo, balcRailMat);
      rail.position.y = 0.56;
      rail.scale.set(sx, 1, sz);
      fGroup.add(rail);

      // Slender brushed-bronze vertical structural mullions around curved facade
      const mullCount = 8;
      for (let m = 0; m < mullCount; m++) {
        const ma = (m / mullCount) * Math.PI * 2;
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.14, floorStep - 0.1, 0.14), ribMat);
        mul.position.set(Math.cos(ma) * 6.45 * sx, floorStep * 0.5, Math.sin(ma) * 4.75 * sz);
        fGroup.add(mul);
      }

      // Biophilic greenery clusters on Verdant Terrace & select Aurelia sky-gardens
      if (prop.id === 'verdant' || (prop.id === 'aurelia' && i % 6 === 3)) {
        for (const s of [-1, 1]) {
          const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), leafMat);
          bush.position.set(s * 7.2 * sx, 0.44, (i % 2 === 0 ? 1 : -1) * 2.2);
          bush.scale.set(1.25, 0.65, 1.0);
          fGroup.add(bush);
        }
      }

      fGroup.position.set(shiftX, y, 0);
      fGroup.rotation.y = rotY;
      fGroup.userData.baseX = shiftX;
      fGroup.userData.baseY = y;
      fGroup.userData.baseRotY = rotY;
      group.add(fGroup);
      floorGroups.push(fGroup);
    }

    // Refined crown ring parapet (clean architectural finish, NO cheesy giant spike!)
    const crownSlab = new THREE.Mesh(slabGeo, slabMat);
    crownSlab.position.y = totalHeight;
    crownSlab.scale.set(0.88, 1.4, 0.88);
    group.add(crownSlab);
    const crownRib = new THREE.Mesh(podRibGeo, ribMat);
    crownRib.position.y = totalHeight + 0.25;
    crownRib.scale.set(0.65, 1, 0.65);
    group.add(crownRib);
  }

  const updateFloorEmphasis = (
    selectedFloor: number,
    mode: 'explore' | 'floors' | 'cutaway' | 'build' | 'reserve' | 'walk',
    buildPct: number
  ) => {
    const idxSelected = selectedFloor - 1;
    const builtCount = Math.max(1, Math.round((buildPct / 100) * floorGroups.length));

    // Hide ground mist planes during interior panoramic walk so skyline view stays razor crisp
    mistGroup.visible = mode !== 'walk';
    walkSkylineGroup.visible = mode === 'walk';

    floorGroups.forEach((fg, i) => {
      if (mode === 'build') {
        fg.visible = i < builtCount;
        fg.position.y = fg.userData.baseY ?? fg.position.y;
        return;
      }
      const baseY0 = fg.userData.baseY as number | undefined;
      if (baseY0 === undefined) return;

      if (mode === 'walk') {
        // Hide the occupied tower floor slice so the detailed residence sits cleanly inside!
        fg.visible = i !== idxSelected;
        // Lift upper stories slightly above the suite ceiling (y=3.02) so no slab intersects
        fg.position.y = i > idxSelected ? baseY0 + 1.85 : baseY0;
      } else if (mode === 'reserve') {
        fg.visible = true;
        // Iconic floating gap effect from reference video 00:28
        const gap = 2.6;
        if (i < idxSelected) fg.position.y = baseY0;
        else if (i === idxSelected) fg.position.y = baseY0 + gap * 0.5;
        else fg.position.y = baseY0 + gap;
      } else if (mode === 'floors' || mode === 'cutaway') {
        fg.visible = true;
        const subtleGap = i > idxSelected ? 0.55 : 0;
        fg.position.y = baseY0 + subtleGap;
      } else {
        fg.visible = true;
        fg.position.y = baseY0;
      }
    });
  };

  return {
    group,
    floorGroups,
    floorStep,
    baseY,
    totalHeight,
    slabMat,
    ribMat,
    glassMat,
    interiorGlowMat,
    contextGlassMat,
    mistGroup,
    mistMats,
    waterHandles,
    updateFloorEmphasis,
  };
}
