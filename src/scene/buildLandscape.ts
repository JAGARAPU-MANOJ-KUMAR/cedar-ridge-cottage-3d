import * as THREE from 'three';
import { HOUSE } from './dimensions';
import type { MaterialLibrary } from './materials';
import type { TextureBundle } from './textures';
import { applyWindShader } from './shaders';

function seededRand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Perturbs icosahedron vertices deterministically to break spherical silhouettes
 * into believable organic foliage clusters.
 */
function makeOrganicClusterGeo(radius: number, detail: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 3.7 + seed) * Math.cos(y * 4.1 + seed * 0.7) * 0.12 +
      Math.sin(z * 5.3 - seed * 1.1) * 0.08;
    const sc = 1 + n;
    pos.setXYZ(i, x * sc, y * (sc * 0.92), z * sc);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-branch composite deciduous tree with textured trunk and layered organic canopy.
 */
function createTree(
  mats: MaterialLibrary,
  foliageMatA: THREE.Material,
  foliageMatB: THREE.Material,
  seed: number,
  heightScale = 1.0
): THREE.Group {
  const rng = seededRand(seed);
  const g = new THREE.Group();

  const trunkH = 2.6 * heightScale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * heightScale, 0.26 * heightScale, trunkH, 10),
    mats.bark
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Subtle forked secondary branches for silhouette authenticity
  for (let b = 0; b < 3; b++) {
    const ang = (b / 3) * Math.PI * 2 + rng() * 0.6;
    const br = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05 * heightScale, 0.1 * heightScale, 1.5 * heightScale, 7),
      mats.bark
    );
    br.position.set(
      Math.cos(ang) * 0.35 * heightScale,
      trunkH * 0.85,
      Math.sin(ang) * 0.35 * heightScale
    );
    br.rotation.z = -Math.cos(ang) * 0.55;
    br.rotation.x = Math.sin(ang) * 0.55;
    br.castShadow = true;
    g.add(br);
  }

  // Layered crown clusters (organic vertex-displaced botanical geometry)
  const clusterCount = 11;
  for (let i = 0; i < clusterCount; i++) {
    const isTop = i === 0;
    const rad = (isTop ? 1.25 : 0.72 + rng() * 0.45) * heightScale;
    const geo = makeOrganicClusterGeo(rad, 2, seed * 1.7 + i * 2.3);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? foliageMatA : foliageMatB);
    const ang = (i / (clusterCount - 1)) * Math.PI * 2 + rng() * 0.65;
    const dist = isTop ? 0 : (0.75 + rng() * 0.85) * heightScale;
    mesh.position.set(
      Math.cos(ang) * dist,
      trunkH + (isTop ? 2.05 : 0.72 + rng() * 1.28) * heightScale,
      Math.sin(ang) * dist
    );
    mesh.scale.set(1.0 + rng() * 0.3, 0.72 + rng() * 0.24, 1.0 + rng() * 0.3);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  return g;
}

/**
 * Natural sky dome gradient shader (zero external image files / 404s).
 */
export function createSkyDome() {
  const uniforms = {
    uTopColor: { value: new THREE.Color('#6394c4') },
    uHorizonColor: { value: new THREE.Color('#dbe6ee') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = smoothstep(-0.04, 0.62, h);
        vec3 col = mix(uHorizonColor, uTopColor, t);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), mat);
  mesh.name = 'SkyDome';
  return { mesh, uniforms, material: mat };
}

export function buildLandscape(
  mats: MaterialLibrary,
  tex: TextureBundle,
  windTimeUniform: { value: number } = { value: 0 }
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Landscape';

  // 1. Continuous lawn ground extending cleanly to horizon fog
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), mats.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  group.add(ground);

  // Soft radial contact shadow directly beneath house footprint for grounded weight
  const contactPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 13.0),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    })
  );
  contactPlane.rotation.x = -Math.PI / 2;
  contactPlane.position.set(0, 0.008, 0.3);
  group.add(contactPlane);

  // 2. Interlocking grey-taupe paver walkway + left patio/drive pad (exact match to photo!)
  // Right entry walkway straight from porch steps toward foreground street
  const walkW = 2.65;
  const walkL = 8.4;
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(walkW, 0.04, walkL), mats.paver);
  walkway.position.set(0.1, 0.02, HOUSE.porchStepZ1 + walkL / 2 - 0.12);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Left wider stone patio / driveway apron in front of left gable wing
  const driveW = 4.45;
  const driveL = 7.9;
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(driveW, 0.04, driveL), mats.paver);
  driveway.position.set(-3.58, 0.02, HOUSE.frontZ + 0.42 + driveL / 2);
  driveway.receiveShadow = true;
  group.add(driveway);

  // Subtle dark expansion seam between left drive pad and entry walkway (visible in photo!)
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.046, driveL + 0.1), mats.soil);
  seam.position.set(-1.29, 0.02, HOUSE.frontZ + 0.42 + driveL / 2);
  group.add(seam);

  // Subtle recessed border edging along walkway right side
  const curbRight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, walkL), mats.curbStone);
  curbRight.position.set(0.1 + walkW / 2 + 0.07, 0.026, HOUSE.porchStepZ1 + walkL / 2 - 0.12);
  curbRight.receiveShadow = true;
  group.add(curbRight);

  // Rear stepping stone path from backyard deck into lawn
  for (let i = 0; i < 4; i++) {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.036, 0.46), mats.paver);
    stone.position.set(-2.95 + (i % 2 === 0 ? -0.1 : 0.1), 0.018, HOUSE.backZ - 1.35 - i * 0.78);
    stone.receiveShadow = true;
    group.add(stone);
  }

  // 3. Instanced lush botanical garden shrubs with normal-mapped leaf clusters & GPU wind sway
  const rng = seededRand(777);
  const shrubGeo = makeOrganicClusterGeo(0.42, 2, 14.3);
  const shrubMat = applyWindShader(
    new THREE.MeshStandardMaterial({
      color: '#dce4d4',
      map: tex.foliageMap,
      normalMap: tex.foliageNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.92,
      metalness: 0.0,
    }),
    windTimeUniform,
    0.028,
    1.9
  );

  const shrubSpecs: { x: number; z: number; sx: number; sy: number; sz: number; hex: string }[] = [];

  // Low clipped boxwood row across the front base of the left gable wing
  for (let i = 0; i < 8; i++) {
    const x = -5.0 + i * 0.54;
    shrubSpecs.push({
      x,
      z: HOUSE.frontZ + 0.36 + (rng() - 0.5) * 0.12,
      sx: 0.85 + rng() * 0.22,
      sy: 0.62 + rng() * 0.2,
      sz: 0.8 + rng() * 0.22,
      hex: i % 2 === 0 ? '#7f9e60' : '#93b170',
    });
  }

  // Lush curving garden bed flanking the right side of the walkway & porch knee wall
  const rightBed: [number, number, number][] = [
    [1.95, 4.78, 0.95],
    [2.68, 4.75, 1.15],
    [3.52, 4.72, 1.05],
    [4.4, 4.65, 1.2],
    [5.25, 4.55, 1.0],
    [2.15, 5.55, 1.1],
    [2.72, 6.28, 1.28],
    [2.32, 7.22, 1.38],
    [2.68, 8.2, 1.48],
    [3.12, 5.52, 0.92],
    [3.88, 5.38, 1.05],
    [4.75, 5.2, 0.95],
    // Side foundation greenery wrapping around right and left sides
    [5.75, 3.1, 1.12],
    [5.78, 1.9, 0.96],
    [5.78, 0.4, 1.0],
    [5.78, -1.6, 1.1],
    [-5.78, 3.0, 1.05],
    [-5.78, 1.4, 0.98],
    [-5.78, -0.8, 1.08],
    [-5.78, -2.6, 1.05],
    // Backyard foundation shrubs
    [-4.5, -4.75, 0.95],
    [-1.1, -4.75, 1.1],
    [0.8, -4.78, 0.96],
    [2.1, -4.75, 1.1],
    [4.35, -4.75, 1.05],
  ];
  for (const [rx, rz, sc] of rightBed) {
    shrubSpecs.push({
      x: rx,
      z: rz,
      sx: sc * (0.95 + rng() * 0.25),
      sy: sc * (0.68 + rng() * 0.24),
      sz: sc * (0.95 + rng() * 0.22),
      hex: rng() > 0.45 ? '#7c9b5d' : rng() > 0.5 ? '#8fad6d' : '#69884f',
    });
  }

  const instShrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubSpecs.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  shrubSpecs.forEach((s, idx) => {
    dummy.position.set(s.x, 0.28 * s.sy, s.z);
    dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    instShrubs.setMatrixAt(idx, dummy.matrix);
    color.set(s.hex);
    instShrubs.setColorAt(idx, color);
  });
  instShrubs.instanceMatrix.needsUpdate = true;
  if (instShrubs.instanceColor) instShrubs.instanceColor.needsUpdate = true;
  instShrubs.computeBoundingSphere();
  instShrubs.castShadow = true;
  instShrubs.receiveShadow = true;
  group.add(instShrubs);

  // Subtle decorative mulch/soil bed beneath the right shrub cluster
  const mulchRight = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 1.4), mats.soil);
  mulchRight.position.set(3.6, 0.014, 4.95);
  mulchRight.receiveShadow = true;
  group.add(mulchRight);

  // 4. Framing deciduous trees in yard perimeter with botanical normal-mapped leaf canopies & GPU wind sway
  const leafA = applyWindShader(
    new THREE.MeshStandardMaterial({
      color: '#9db58b',
      map: tex.foliageMap,
      normalMap: tex.foliageNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.92,
    }),
    windTimeUniform,
    0.068,
    1.35
  );
  const leafB = applyWindShader(
    new THREE.MeshStandardMaterial({
      color: '#b6cb9f',
      map: tex.foliageMap,
      normalMap: tex.foliageNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.9,
    }),
    windTimeUniform,
    0.082,
    1.6
  );
  const leafC = applyWindShader(
    new THREE.MeshStandardMaterial({
      color: '#829c72',
      map: tex.foliageMap,
      normalMap: tex.foliageNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.94,
    }),
    windTimeUniform,
    0.058,
    1.15
  );

  const treeSpecs: [number, number, number, number][] = [
    [-11.5, -8.2, 1.35, 11],
    [-4.8, -11.8, 1.55, 22],
    [3.8, -11.2, 1.48, 33],
    [11.2, -7.8, 1.38, 44],
    [12.8, -1.0, 1.18, 55],
    [-12.6, -1.5, 1.2, 66],
    [14.5, 6.2, 1.08, 77],
    [-14.8, 6.5, 1.12, 88],
    [0.5, -16.2, 1.65, 99],
    [-9.5, -14.8, 1.35, 110],
    [9.8, -14.5, 1.42, 121],
  ];
  for (const [tx, tz, sc, seed] of treeSpecs) {
    const t = createTree(mats, seed % 2 === 0 ? leafA : leafC, leafB, seed, sc);
    t.position.set(tx, 0, tz);
    group.add(t);
  }

  // 5. Low horizontal wooden garden fence along rear & outer lot perimeter
  const fenceGroup = new THREE.Group();
  const buildFenceSegment = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(z1 - z0, x1 - x0);
    const seg = new THREE.Group();
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), mats.cedarPost);
    railTop.position.set(len / 2, 1.18, 0);
    seg.add(railTop);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), mats.cedarPost);
    railMid.position.set(len / 2, 0.58, 0);
    seg.add(railMid);

    const posts = Math.floor(len / 2.6) + 1;
    for (let i = 0; i <= posts; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.32, 0.12), mats.cedarPost);
      p.position.set((i / posts) * len, 0.66, 0);
      p.castShadow = true;
      seg.add(p);
    }
    seg.position.set(x0, 0, z0);
    seg.rotation.y = -ang;
    fenceGroup.add(seg);
  };
  buildFenceSegment(-10.2, -9.2, 10.2, -9.2);
  buildFenceSegment(-10.2, -9.2, -10.2, 2.2);
  buildFenceSegment(10.2, -9.2, 10.2, 2.2);
  group.add(fenceGroup);

  // 6. Real-World Solar Pathway Bollard Lights lining the interlocking stone walkway
  for (const bz of [5.85, 7.65, 9.45]) {
    for (const bx of [-1.25, 1.56]) {
      const bollard = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 10), mats.blackMetal);
      post.position.y = 0.21;
      post.castShadow = true;
      bollard.add(post);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 10), mats.sconceGlow);
      lens.position.y = 0.44;
      bollard.add(lens);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.025, 10), mats.blackMetal);
      cap.position.y = 0.5;
      bollard.add(cap);
      bollard.position.set(bx, 0, bz);
      group.add(bollard);
    }
  }

  // 7. Modern Cedar & Black-Steel Curbside Mailbox near end of front walkway
  const mailbox = new THREE.Group();
  const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.08, 0.11), mats.cedarPost);
  mbPost.position.y = 0.54;
  mbPost.castShadow = true;
  mailbox.add(mbPost);
  const mbArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.11), mats.cedarPost);
  mbArm.position.set(-0.16, 1.04, 0);
  mailbox.add(mbArm);
  const mbBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.46), mats.blackMetal);
  mbBox.position.set(-0.28, 1.18, 0);
  mbBox.castShadow = true;
  mailbox.add(mbBox);
  mailbox.position.set(2.12, 0, 10.65);
  group.add(mailbox);

  return group;
}

function makeTextLabelSprite(text: string, bg = 'rgba(24,22,20,0.82)'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(16, 20, 480, 88, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,245,232,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f8f4ee';
  ctx.font = '600 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.58, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/**
 * Toggleable CAD-style dimension guide overlay showing real exterior footprint
 * and interior room labels/dimensions for client review.
 */
export function buildDimensionOverlay(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'DimensionOverlay';
  g.visible = false;

  const lineMat = new THREE.LineBasicMaterial({
    color: '#f5efe6',
    transparent: true,
    opacity: 0.85,
  });

  const addLine = (a: [number, number, number], b: [number, number, number]) => {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...a),
      new THREE.Vector3(...b),
    ]);
    const line = new THREE.Line(geo, lineMat);
    line.renderOrder = 9;
    g.add(line);
  };

  // Overall width dimension line along back edge
  const dy = 0.25;
  addLine([HOUSE.leftX0, dy, HOUSE.backZ - 1.5], [HOUSE.rightX1, dy, HOUSE.backZ - 1.5]);
  addLine([HOUSE.leftX0, dy, HOUSE.backZ - 1.2], [HOUSE.leftX0, dy, HOUSE.backZ - 1.8]);
  addLine([HOUSE.rightX1, dy, HOUSE.backZ - 1.2], [HOUSE.rightX1, dy, HOUSE.backZ - 1.8]);
  const wLabel = makeTextLabelSprite('10.40 m Overall Width');
  wLabel.position.set(0, 0.55, HOUSE.backZ - 1.5);
  g.add(wLabel);

  // Overall depth dimension line along left edge
  addLine([HOUSE.leftX0 - 1.35, dy, HOUSE.backZ], [HOUSE.leftX0 - 1.35, dy, HOUSE.frontZ]);
  addLine([HOUSE.leftX0 - 1.05, dy, HOUSE.backZ], [HOUSE.leftX0 - 1.65, dy, HOUSE.backZ]);
  addLine([HOUSE.leftX0 - 1.05, dy, HOUSE.frontZ], [HOUSE.leftX0 - 1.65, dy, HOUSE.frontZ]);
  const dLabel = makeTextLabelSprite('8.45 m Wing Depth');
  dLabel.position.set(HOUSE.leftX0 - 2.35, 0.55, 0);
  g.add(dLabel);

  // Subtle room tags inside cutaway view
  const roomTags: [string, number, number][] = [
    ['Living · 3.8×3.5m', -3.1, -2.2],
    ['Dining · 3.8×2.2m', -3.1, 0.6],
    ['Kitchen · 3.8×2.4m', -3.1, 2.9],
    ['Bath · 2.5×3.0m', 0.25, -2.5],
    ['Bedroom · 3.6×5.8m', 3.4, -1.2],
    ['Porch · 6.4×2.1m', 2.0, 3.2],
  ];
  for (const [text, rx, rz] of roomTags) {
    const sp = makeTextLabelSprite(text, 'rgba(28,24,20,0.78)');
    sp.position.set(rx, HOUSE.floorY + 2.35, rz);
    sp.scale.set(2.05, 0.52, 1);
    g.add(sp);
  }

  return g;
}
