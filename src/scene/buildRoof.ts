import * as THREE from 'three';
import { HOUSE } from './dimensions';
import type { MaterialLibrary } from './materials';

/**
 * Builds the removable/animatable dual-roof assembly matching the reference elevation:
 *  - Left Wing: Front-facing gabled roof with dimensional grey-taupe shingles, white fascia,
 *    stucco gable triangle, soffits, and subtle dark ridge trim.
 *  - Right Wing / Porch: Sloped warm terracotta Spanish clay tile main roof covering the
 *    entire bathroom, bedroom, and front covered porch overhang, complete with white fascia,
 *    porch beadboard soffit ceiling, timber header beam, and aluminum gutters.
 */
export function buildRoof(mats: MaterialLibrary): THREE.Group {
  const roofGroup = new THREE.Group();
  roofGroup.name = 'HouseRoof';

  const baseY = HOUSE.wallTopY;
  const ov = HOUSE.eaveOverhang;

  // ── 1. Interior flat ceiling slab (keeps exterior view dark/realistic inside windows)
  const leftCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.leftX1 - HOUSE.leftX0 - 0.06, 0.08, HOUSE.frontZ - HOUSE.backZ - 0.06),
    mats.ceiling
  );
  leftCeiling.position.set(
    (HOUSE.leftX0 + HOUSE.leftX1) / 2,
    baseY - 0.04,
    (HOUSE.backZ + HOUSE.frontZ) / 2
  );
  roofGroup.add(leftCeiling);

  const mainCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.rightX1 - HOUSE.leftX1 - 0.04, 0.08, HOUSE.porchWallZ - HOUSE.backZ - 0.06),
    mats.ceiling
  );
  mainCeiling.position.set(
    (HOUSE.leftX1 + HOUSE.rightX1) / 2,
    baseY - 0.04,
    (HOUSE.backZ + HOUSE.porchWallZ) / 2
  );
  roofGroup.add(mainCeiling);

  // Porch soffit ceiling (visible from beneath when standing at street / porch!)
  const porchSoffit = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.rightX1 - HOUSE.leftX1 + ov * 0.6, 0.08, HOUSE.frontZ - HOUSE.porchWallZ + ov),
    mats.whiteTrim
  );
  porchSoffit.position.set(
    (HOUSE.leftX1 + HOUSE.rightX1) / 2 + ov * 0.3,
    baseY - 0.04,
    (HOUSE.porchWallZ + HOUSE.frontZ + ov) / 2
  );
  porchSoffit.castShadow = true;
  porchSoffit.receiveShadow = true;
  roofGroup.add(porchSoffit);

  // Dark horizontal porch eave beam spanning across top of cedar posts (distinct silhouette line from photo!)
  const porchBeam = new THREE.Mesh(
    new THREE.BoxGeometry(HOUSE.rightX1 - HOUSE.leftX1 + ov + 0.14, 0.14, 0.18),
    mats.cedarPost
  );
  porchBeam.position.set(
    (HOUSE.leftX1 + HOUSE.rightX1) / 2 + ov * 0.35,
    baseY - 0.1,
    HOUSE.frontZ - 0.1
  );
  porchBeam.castShadow = true;
  roofGroup.add(porchBeam);

  // Recessed porch ceiling LED pucks
  for (const px of [0.1, 2.2, 4.1]) {
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16), mats.sconceGlow);
    puck.position.set(px, baseY - 0.085, 3.15);
    roofGroup.add(puck);
  }

  // ── 2. LEFT WING FRONT-FACING GABLE ROOF (shingled)
  const gableZ0 = HOUSE.backZ - ov;
  const gableZ1 = HOUSE.frontZ + ov + 0.12;
  const gableDepth = gableZ1 - gableZ0;
  const halfSpan = (HOUSE.leftX1 - HOUSE.leftX0) / 2 + ov;
  const rise = HOUSE.gableRidgeY - baseY;
  const slopeLen = Math.hypot(halfSpan, rise);
  const slopeAngle = Math.atan2(rise, halfSpan);

  // Front & back stucco gable triangular infill walls
  const triShape = new THREE.Shape();
  triShape.moveTo(HOUSE.leftX0, 0);
  triShape.lineTo(HOUSE.leftX1, 0);
  triShape.lineTo(HOUSE.gableRidgeX, rise);
  triShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.2, bevelEnabled: false });
  const frontTri = new THREE.Mesh(gableGeo, mats.gableStucco);
  frontTri.position.set(0, baseY, HOUSE.frontZ - 0.2);
  frontTri.castShadow = true;
  frontTri.receiveShadow = true;
  roofGroup.add(frontTri);

  const backTri = new THREE.Mesh(gableGeo, mats.gableStucco);
  backTri.position.set(0, baseY, HOUSE.backZ);
  backTri.castShadow = true;
  backTri.receiveShadow = true;
  roofGroup.add(backTri);

  // Left & Right sloped shingled roof planes
  for (const side of [-1, 1]) {
    const plane = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen + 0.08, 0.14, gableDepth),
      mats.shingleRoof
    );
    plane.position.set(
      HOUSE.gableRidgeX + side * (halfSpan / 2),
      baseY + rise / 2 + 0.05,
      (gableZ0 + gableZ1) / 2
    );
    plane.rotation.z = -side * slopeAngle;
    plane.castShadow = true;
    plane.receiveShadow = true;
    roofGroup.add(plane);

    // Crisp white sloped fascia rake board at the front gable overhang
    const fasciaF = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen + 0.14, 0.18, 0.06),
      mats.whiteTrim
    );
    fasciaF.position.set(
      HOUSE.gableRidgeX + side * (halfSpan / 2),
      baseY + rise / 2 + 0.03,
      gableZ1 - 0.02
    );
    fasciaF.rotation.z = -side * slopeAngle;
    roofGroup.add(fasciaF);

    const fasciaB = fasciaF.clone();
    fasciaB.position.z = gableZ0 + 0.02;
    roofGroup.add(fasciaB);

    // Dark slim drip edge along rake top
    const drip = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen + 0.16, 0.04, gableDepth + 0.04),
      mats.windowFrame
    );
    drip.position.set(
      HOUSE.gableRidgeX + side * (halfSpan / 2),
      baseY + rise / 2 + 0.12,
      (gableZ0 + gableZ1) / 2
    );
    drip.rotation.z = -side * slopeAngle;
    // Actually keep drip just at rake front/back edges so shingle texture shines on top
    drip.scale.set(1, 1, 0.02);
    drip.position.z = gableZ1 + 0.01;
    roofGroup.add(drip);
  }

  // Left gable ridge cap
  const gRidge = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.1, gableDepth + 0.08),
    mats.windowFrame
  );
  gRidge.position.set(HOUSE.gableRidgeX, HOUSE.gableRidgeY + 0.08, (gableZ0 + gableZ1) / 2);
  gRidge.castShadow = true;
  roofGroup.add(gRidge);

  // Subtle triangular architectural louver vent centered in the front gable peak
  const ventFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 3), mats.whiteTrim);
  ventFrame.rotation.x = Math.PI / 2;
  ventFrame.rotation.y = Math.PI;
  ventFrame.position.set(HOUSE.gableRidgeX, baseY + 0.56, HOUSE.frontZ + 0.03);
  roofGroup.add(ventFrame);

  // ── 3. MAIN RIGHT WING TERRACOTTA TILE ROOF (spanning Bathroom, Bedroom & Front Porch!)
  const mainX0 = HOUSE.leftX1 - 0.55; // Tucks neatly under the left gable intersection
  const mainX1 = HOUSE.rightX1 + ov + 0.18;
  const mainW = mainX1 - mainX0;
  const mainCenterX = (mainX0 + mainX1) / 2;

  const frontSpanZ = HOUSE.frontZ + ov - HOUSE.mainRidgeZ;
  const backSpanZ = HOUSE.mainRidgeZ - (HOUSE.backZ - ov);
  const mainRise = HOUSE.mainRidgeY - baseY;

  // Front terracotta slope (prominent hero view above covered porch!)
  const frontLen = Math.hypot(frontSpanZ, mainRise);
  const frontAng = Math.atan2(mainRise, frontSpanZ);
  const mainFrontSlope = new THREE.Mesh(
    new THREE.BoxGeometry(mainW, 0.15, frontLen + 0.1),
    mats.terracottaRoof
  );
  mainFrontSlope.position.set(
    mainCenterX,
    baseY + mainRise / 2 + 0.03,
    HOUSE.mainRidgeZ + frontSpanZ / 2
  );
  mainFrontSlope.rotation.x = frontAng;
  mainFrontSlope.castShadow = true;
  mainFrontSlope.receiveShadow = true;
  roofGroup.add(mainFrontSlope);

  // Back terracotta slope
  const backLen = Math.hypot(backSpanZ, mainRise);
  const backAng = Math.atan2(mainRise, backSpanZ);
  const mainBackSlope = new THREE.Mesh(
    new THREE.BoxGeometry(mainW, 0.15, backLen + 0.1),
    mats.terracottaRoof
  );
  mainBackSlope.position.set(
    mainCenterX,
    baseY + mainRise / 2 + 0.03,
    HOUSE.mainRidgeZ - backSpanZ / 2
  );
  mainBackSlope.rotation.x = -backAng;
  mainBackSlope.castShadow = true;
  mainBackSlope.receiveShadow = true;
  roofGroup.add(mainBackSlope);

  // Terracotta ridge tile cap along X axis
  const mainRidge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, mainW + 0.08, 12, 1, false, 0, Math.PI),
    mats.ridgeCap
  );
  mainRidge.rotation.z = Math.PI / 2;
  mainRidge.position.set(mainCenterX, HOUSE.mainRidgeY + 0.08, HOUSE.mainRidgeZ);
  mainRidge.castShadow = true;
  roofGroup.add(mainRidge);

  // Right-side stucco gable infill triangle closing the Bedroom side
  const sideTriShape = new THREE.Shape();
  sideTriShape.moveTo(HOUSE.backZ, 0);
  sideTriShape.lineTo(HOUSE.frontZ, 0);
  sideTriShape.lineTo(HOUSE.mainRidgeZ, mainRise);
  sideTriShape.closePath();

  const sideTriGeo = new THREE.ExtrudeGeometry(sideTriShape, { depth: 0.2, bevelEnabled: false });
  const rightSideTri = new THREE.Mesh(sideTriGeo, mats.gableStucco);
  rightSideTri.rotation.y = -Math.PI / 2;
  rightSideTri.position.set(HOUSE.rightX1, baseY, 0);
  rightSideTri.castShadow = true;
  rightSideTri.receiveShadow = true;
  roofGroup.add(rightSideTri);

  // Crisp white fascia board & gutter along front porch overhang (extends slightly past right edge just like photo!)
  const frontFascia = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.12, 0.18, 0.08),
    mats.whiteTrim
  );
  frontFascia.position.set(mainCenterX, baseY - 0.02, HOUSE.frontZ + ov + 0.04);
  frontFascia.castShadow = true;
  roofGroup.add(frontFascia);

  const frontGutter = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.14, 0.09, 0.1),
    mats.gutterMetal
  );
  frontGutter.position.set(mainCenterX, baseY - 0.06, HOUSE.frontZ + ov + 0.11);
  roofGroup.add(frontGutter);

  // Back fascia & gutter
  const backFascia = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.1, 0.18, 0.08),
    mats.whiteTrim
  );
  backFascia.position.set(mainCenterX, baseY - 0.02, HOUSE.backZ - ov - 0.02);
  roofGroup.add(backFascia);

  // Left eave gutter
  const leftGutter = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.09, gableDepth + 0.04),
    mats.gutterMetal
  );
  leftGutter.position.set(HOUSE.leftX0 - ov - 0.04, baseY - 0.05, (gableZ0 + gableZ1) / 2);
  roofGroup.add(leftGutter);

  // Right gable white sloped rake fascia boards
  const rightFasciaF = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.18, frontLen + 0.14),
    mats.whiteTrim
  );
  rightFasciaF.position.set(mainX1, baseY + mainRise / 2 + 0.01, HOUSE.mainRidgeZ + frontSpanZ / 2);
  rightFasciaF.rotation.x = frontAng;
  roofGroup.add(rightFasciaF);

  const rightFasciaB = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.18, backLen + 0.14),
    mats.whiteTrim
  );
  rightFasciaB.position.set(mainX1, baseY + mainRise / 2 + 0.01, HOUSE.mainRidgeZ - backSpanZ / 2);
  rightFasciaB.rotation.x = -backAng;
  roofGroup.add(rightFasciaB);

  // Subtle rainwater downspout at far left corner of gable & right rear corner
  for (const [dx, dz] of [
    [HOUSE.leftX0 - 0.04, HOUSE.frontZ - 0.06],
    [HOUSE.rightX1 + 0.04, HOUSE.backZ + 0.06],
  ]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, baseY - 0.08, 10),
      mats.gutterMetal
    );
    pipe.position.set(dx, (baseY - 0.08) / 2, dz);
    roofGroup.add(pipe);
  }

  // Slight decorative solar vent / chimney cap on rear slope for architectural realism
  const stackBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.38), mats.whiteTrim);
  stackBase.position.set(-0.2, HOUSE.mainRidgeY - 0.35, -2.1);
  stackBase.castShadow = true;
  roofGroup.add(stackBase);
  const stackCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), mats.windowFrame);
  stackCap.position.set(-0.2, HOUSE.mainRidgeY - 0.09, -2.1);
  roofGroup.add(stackCap);

  return roofGroup;
}
