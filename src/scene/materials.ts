import * as THREE from 'three';
import type { FinishPreset } from './dimensions';
import type { TextureBundle } from './textures';

export interface MaterialLibrary {
  stucco: THREE.MeshStandardMaterial;
  trimBand: THREE.MeshStandardMaterial;
  gableStucco: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  plinthStone: THREE.MeshStandardMaterial;
  interiorWall: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  shingleRoof: THREE.MeshStandardMaterial;
  ridgeCap: THREE.MeshStandardMaterial;
  gutterMetal: THREE.MeshStandardMaterial;
  windowFrame: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshPhysicalMaterial;
  showerGlass: THREE.MeshPhysicalMaterial;
  cedarPost: THREE.MeshStandardMaterial;
  frontDoorWood: THREE.MeshStandardMaterial;
  interiorDoor: THREE.MeshStandardMaterial;
  blackMetal: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  oakFloor: THREE.MeshStandardMaterial;
  porchDeck: THREE.MeshStandardMaterial;
  tileFloor: THREE.MeshStandardMaterial;
  showerMosaic: THREE.MeshStandardMaterial;
  paver: THREE.MeshStandardMaterial;
  curbStone: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  walnut: THREE.MeshStandardMaterial;
  cabinetCream: THREE.MeshStandardMaterial;
  quartzTop: THREE.MeshStandardMaterial;
  sofaFabric: THREE.MeshStandardMaterial;
  accentFabric: THREE.MeshStandardMaterial;
  curtainLinen: THREE.MeshStandardMaterial;
  bedDuvet: THREE.MeshStandardMaterial;
  bedThrow: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshStandardMaterial;
  mirror: THREE.MeshStandardMaterial;
  tvScreen: THREE.MeshStandardMaterial;
  sconceGlow: THREE.MeshStandardMaterial;
  interiorGlow: THREE.MeshStandardMaterial;
  artworkLiving: THREE.MeshStandardMaterial;
  artworkBedroom: THREE.MeshStandardMaterial;
  rattan: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  terracottaPot: THREE.MeshStandardMaterial;
  applyFinish: (preset: FinishPreset) => void;
  setPracticalGlow: (intensity: number) => void;
  dispose: () => void;
}

export function createMaterialLibrary(
  tex: TextureBundle,
  initialFinish: FinishPreset,
  isSoftwareGl: boolean
): MaterialLibrary {
  const stucco = new THREE.MeshStandardMaterial({
    color: initialFinish.stuccoColor,
    map: tex.stuccoMap,
    normalMap: tex.stuccoNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    metalness: 0.0,
  });

  const trimBand = new THREE.MeshStandardMaterial({
    color: initialFinish.trimBandColor,
    map: tex.stuccoMap,
    normalMap: tex.stuccoNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.8,
    metalness: 0.0,
  });

  const gableStucco = new THREE.MeshStandardMaterial({
    color: initialFinish.gableColor,
    map: tex.stuccoMap,
    normalMap: tex.stuccoNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    metalness: 0.0,
  });

  const whiteTrim = new THREE.MeshStandardMaterial({
    color: '#eeebe5',
    roughness: 0.56,
    metalness: 0.0,
  });

  const plinthStone = new THREE.MeshStandardMaterial({
    color: '#c9c4bb',
    map: tex.stuccoMap,
    bumpMap: tex.stuccoBump,
    bumpScale: 0.018,
    roughness: 0.86,
    metalness: 0.0,
  });

  const interiorWall = new THREE.MeshStandardMaterial({
    color: '#ede7dd',
    roughness: 0.9,
    metalness: 0.0,
  });

  const ceiling = new THREE.MeshStandardMaterial({
    color: '#f2efe9',
    roughness: 0.92,
    metalness: 0.0,
  });

  const terracottaRoof = new THREE.MeshStandardMaterial({
    color: initialFinish.roofTileTint,
    map: tex.terracottaMap,
    normalMap: tex.terracottaNormal,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughness: 0.64,
    metalness: 0.06,
  });

  const shingleRoof = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.shingleMap,
    normalMap: tex.shingleNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.84,
    metalness: 0.02,
  });

  const ridgeCap = new THREE.MeshStandardMaterial({
    color: '#9c5a42',
    roughness: 0.66,
    metalness: 0.05,
  });

  const gutterMetal = new THREE.MeshStandardMaterial({
    color: '#e3ded6',
    roughness: 0.36,
    metalness: 0.65,
  });

  const windowFrame = new THREE.MeshStandardMaterial({
    color: initialFinish.windowFrameColor,
    roughness: 0.42,
    metalness: 0.25,
  });

  const windowGlass = new THREE.MeshPhysicalMaterial({
    color: '#dce9f2',
    metalness: 0.05,
    roughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 0.42,
    transmission: isSoftwareGl ? 0 : 0.48,
    ior: 1.52,
    reflectivity: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const showerGlass = new THREE.MeshPhysicalMaterial({
    color: '#d4edf5',
    metalness: 0.02,
    roughness: 0.08,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const cedarPost = new THREE.MeshStandardMaterial({
    color: initialFinish.postColor,
    map: tex.woodGrainMap,
    roughness: 0.68,
    metalness: 0.0,
  });

  const frontDoorWood = new THREE.MeshStandardMaterial({
    color: '#8e623f',
    map: tex.woodGrainMap,
    roughness: 0.48,
    metalness: 0.02,
  });

  const interiorDoor = new THREE.MeshStandardMaterial({
    color: '#e5ddd2',
    roughness: 0.58,
    metalness: 0.0,
  });

  const blackMetal = new THREE.MeshStandardMaterial({
    color: '#22211f',
    roughness: 0.34,
    metalness: 0.82,
  });

  const brushedSteel = new THREE.MeshStandardMaterial({
    color: '#cfd4d8',
    roughness: 0.26,
    metalness: 0.88,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: '#e2e6ea',
    roughness: 0.14,
    metalness: 0.96,
  });

  const oakFloor = new THREE.MeshStandardMaterial({
    color: '#d8be9e',
    map: tex.oakFloorMap,
    normalMap: tex.oakFloorNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.44,
    metalness: 0.03,
  });

  const porchDeck = new THREE.MeshStandardMaterial({
    color: '#c9a37e',
    map: tex.porchDeckMap,
    normalMap: tex.porchDeckNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.7,
    metalness: 0.0,
  });

  const tileFloor = new THREE.MeshStandardMaterial({
    color: '#e6e1d9',
    map: tex.tileFloorMap,
    normalMap: tex.tileFloorNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.3,
    metalness: 0.05,
  });

  const showerMosaic = new THREE.MeshStandardMaterial({
    color: '#e2f2f8',
    map: tex.showerMosaicMap,
    roughness: 0.28,
    metalness: 0.05,
  });

  const paver = new THREE.MeshStandardMaterial({
    color: '#cbc6be',
    map: tex.paverMap,
    normalMap: tex.paverNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.84,
    metalness: 0.0,
  });

  const curbStone = new THREE.MeshStandardMaterial({
    color: '#d4cfc6',
    roughness: 0.84,
    metalness: 0.0,
  });

  const grass = new THREE.MeshStandardMaterial({
    color: '#9db178',
    map: tex.grassMap,
    bumpMap: tex.grassBump,
    bumpScale: 0.03,
    roughness: 0.94,
    metalness: 0.0,
  });

  const bark = new THREE.MeshStandardMaterial({
    color: '#6b5645',
    map: tex.barkMap,
    roughness: 0.92,
    metalness: 0.0,
  });

  const rug = new THREE.MeshStandardMaterial({
    color: '#e2d7c8',
    map: tex.rugMap,
    roughness: 0.96,
    metalness: 0.0,
  });

  const walnut = new THREE.MeshStandardMaterial({
    color: '#735036',
    map: tex.woodGrainMap,
    roughness: 0.48,
    metalness: 0.04,
  });

  const cabinetCream = new THREE.MeshStandardMaterial({
    color: '#ebe4d8',
    roughness: 0.52,
    metalness: 0.02,
  });

  const quartzTop = new THREE.MeshStandardMaterial({
    color: '#f2efe9',
    roughness: 0.24,
    metalness: 0.04,
  });

  const sofaFabric = new THREE.MeshStandardMaterial({
    color: '#b8aa98',
    roughness: 0.92,
    metalness: 0.0,
  });

  const accentFabric = new THREE.MeshStandardMaterial({
    color: '#6e7b6b',
    roughness: 0.9,
    metalness: 0.0,
  });

  const curtainLinen = new THREE.MeshStandardMaterial({
    color: '#ede9e2',
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const bedDuvet = new THREE.MeshStandardMaterial({
    color: '#efeae2',
    roughness: 0.9,
    metalness: 0.0,
  });

  const bedThrow = new THREE.MeshStandardMaterial({
    color: '#9c8b78',
    roughness: 0.94,
    metalness: 0.0,
  });

  const porcelain = new THREE.MeshStandardMaterial({
    color: '#f4f2ee',
    roughness: 0.16,
    metalness: 0.04,
  });

  const mirror = new THREE.MeshStandardMaterial({
    color: '#dce4ea',
    roughness: 0.06,
    metalness: 0.94,
  });

  const tvScreen = new THREE.MeshStandardMaterial({
    color: '#111316',
    roughness: 0.12,
    metalness: 0.25,
  });

  const sconceGlow = new THREE.MeshStandardMaterial({
    color: '#fff0d0',
    emissive: '#ffbe6b',
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.0,
  });

  const interiorGlow = new THREE.MeshStandardMaterial({
    color: '#fff2d8',
    emissive: '#ffca7f',
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.0,
  });

  const artworkLiving = new THREE.MeshStandardMaterial({
    map: tex.artworkLivingMap,
    roughness: 0.65,
    metalness: 0.0,
  });

  const artworkBedroom = new THREE.MeshStandardMaterial({
    map: tex.artworkBedroomMap,
    roughness: 0.65,
    metalness: 0.0,
  });

  const rattan = new THREE.MeshStandardMaterial({
    color: '#9e7c58',
    roughness: 0.85,
    metalness: 0.0,
  });

  const soil = new THREE.MeshStandardMaterial({
    color: '#3f3227',
    roughness: 0.98,
    metalness: 0.0,
  });

  const terracottaPot = new THREE.MeshStandardMaterial({
    color: '#a86446',
    roughness: 0.82,
    metalness: 0.0,
  });

  const allMaterials: THREE.Material[] = [
    stucco,
    trimBand,
    gableStucco,
    whiteTrim,
    plinthStone,
    interiorWall,
    ceiling,
    terracottaRoof,
    shingleRoof,
    ridgeCap,
    gutterMetal,
    windowFrame,
    windowGlass,
    showerGlass,
    cedarPost,
    frontDoorWood,
    interiorDoor,
    blackMetal,
    brushedSteel,
    chrome,
    oakFloor,
    porchDeck,
    tileFloor,
    showerMosaic,
    paver,
    curbStone,
    grass,
    bark,
    rug,
    walnut,
    cabinetCream,
    quartzTop,
    sofaFabric,
    accentFabric,
    curtainLinen,
    bedDuvet,
    bedThrow,
    porcelain,
    mirror,
    tvScreen,
    sconceGlow,
    interiorGlow,
    artworkLiving,
    artworkBedroom,
    rattan,
    soil,
    terracottaPot,
  ];

  return {
    stucco,
    trimBand,
    gableStucco,
    whiteTrim,
    plinthStone,
    interiorWall,
    ceiling,
    terracottaRoof,
    shingleRoof,
    ridgeCap,
    gutterMetal,
    windowFrame,
    windowGlass,
    showerGlass,
    cedarPost,
    frontDoorWood,
    interiorDoor,
    blackMetal,
    brushedSteel,
    chrome,
    oakFloor,
    porchDeck,
    tileFloor,
    showerMosaic,
    paver,
    curbStone,
    grass,
    bark,
    rug,
    walnut,
    cabinetCream,
    quartzTop,
    sofaFabric,
    accentFabric,
    curtainLinen,
    bedDuvet,
    bedThrow,
    porcelain,
    mirror,
    tvScreen,
    sconceGlow,
    interiorGlow,
    artworkLiving,
    artworkBedroom,
    rattan,
    soil,
    terracottaPot,
    applyFinish(preset: FinishPreset) {
      stucco.color.set(preset.stuccoColor);
      trimBand.color.set(preset.trimBandColor);
      gableStucco.color.set(preset.gableColor);
      terracottaRoof.color.set(preset.roofTileTint);
      windowFrame.color.set(preset.windowFrameColor);
      cedarPost.color.set(preset.postColor);
    },
    setPracticalGlow(intensity: number) {
      sconceGlow.emissiveIntensity = Math.max(0.18, intensity * 0.95);
      interiorGlow.emissiveIntensity = Math.max(0.22, intensity * 0.85);
    },
    dispose() {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
