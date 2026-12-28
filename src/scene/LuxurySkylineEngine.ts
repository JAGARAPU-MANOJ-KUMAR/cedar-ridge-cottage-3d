import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  LUXURY_PROPERTIES,
  ROOM_STOPS,
  type AppScreen,
  type InteriorStylePreset,
  type LuxuryProperty,
  type LuxuryPropertyId,
  type RoomId,
} from './luxuryCatalog';
import { FINISH_PRESETS } from './dimensions';
import { createProceduralTextures, type TextureBundle } from './textures';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { createPhysicalSkyDome, type SkyDomeHandle } from './shaders';
import { buildLuxuryTower, type LuxuryTowerBuilt } from './buildLuxuryTower';
import { buildLuxuryResidence, type LuxuryResidenceHandle } from './buildLuxuryRooms';
import { createConstructionRig, type ConstructionRigHandle } from './buildSkylineWorld';
import { buildStructure } from './buildStructure';
import { buildRoof } from './buildRoof';
import { buildInterior } from './buildInterior';
import { buildLandscape } from './buildLandscape';

export interface WalkPose {
  x: number;
  z: number;
  yaw: number;
}

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const raw = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(raw);
}

function lerpHex(a: string, b: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const rr = Math.round(((ah >> 16) & 255) + (((bh >> 16) & 255) - ((ah >> 16) & 255)) * c);
  const rg = Math.round(((ah >> 8) & 255) + (((bh >> 8) & 255) - ((ah >> 8) & 255)) * c);
  const rb = Math.round((ah & 255) + ((bh & 255) - (ah & 255)) * c);
  return `#${((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1)}`;
}

export class LuxurySkylineEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget;
  private skyDome: SkyDomeHandle;
  private textures: TextureBundle;
  private cottageMats: MaterialLibrary;
  private windTimeUniform = { value: 0 };

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;

  private towerCache = new Map<LuxuryPropertyId, LuxuryTowerBuilt>();
  private cottageGroup: THREE.Group;
  private cottageRoof: THREE.Group;
  private cottageLights: THREE.PointLight[] = [];
  private residence: LuxuryResidenceHandle;
  private craneRig: ConstructionRigHandle;

  // State
  private activeProp: LuxuryProperty = LUXURY_PROPERTIES[0];
  private screen: AppScreen = 'explore';
  private selectedFloor = 31;
  private activeRoomId: RoomId = 'living';
  private buildPct = 72;
  private sunHour = 17.4; // Default golden-hour warm elegance straight from video!
  private lightsOn = true;
  private currentNightFactor = 0.25;
  private animClock = 0;
  private disposed = false;
  private frameId = 0;
  private lastTime = performance.now();
  private renderBusy = false;
  private renderDirty = false;

  // Camera transition + first-person look state
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private walkYaw = 0;
  private walkPitch = 0;
  private isDraggingLook = false;
  private lastPointer = { x: 0, y: 0 };
  private lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private onWalkPose?: (pose: WalkPose) => void;

  constructor(container: HTMLElement, onWalkPose?: (pose: WalkPose) => void) {
    this.container = container;
    this.onWalkPose = onWalkPose;
    this.isSoftwareGl = detectSoftwareWebGL();
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dfd5c7');
    this.scene.fog = new THREE.Fog('#dfd5c7', 58, 195);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.14, 460);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 4.0;
    this.controls.maxDistance = 150;

    this.controls.addEventListener('start', () => {
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });
    this.controls.addEventListener('change', () => this.requestRender());

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setSize(w, h);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.11, 0.42, 1.15));
      this.composer.addPass(new OutputPass());
    }

    this.skyDome = createPhysicalSkyDome();
    this.skyDome.mesh.scale.setScalar(2.4);
    this.scene.add(this.skyDome.mesh);

    this.hemiLight = new THREE.HemisphereLight('#c4d3e3', '#5c4e3e', 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffe4bc', 1.82);
    this.sunLight.position.set(32, 34, 38);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const sd = 42;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#b7cde3', 0.5);
    this.fillLight.position.set(-34, 18, 28);
    this.scene.add(this.fillLight);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.cottageMats = createMaterialLibrary(this.textures, FINISH_PRESETS[0], this.isSoftwareGl);

    // Preserved detailed Cedar Ridge Cottage
    this.cottageGroup = new THREE.Group();
    const st = buildStructure(this.cottageMats);
    this.cottageRoof = buildRoof(this.cottageMats);
    const int = buildInterior(this.cottageMats);
    const land = buildLandscape(this.cottageMats, this.textures, this.windTimeUniform);
    this.cottageGroup.add(st.group, this.cottageRoof, int.group, land);
    for (const p of [...st.porchLightPositions, ...int.interiorLightPositions]) {
      const pl = new THREE.PointLight('#ffcb82', 0.5, 10, 1.5);
      pl.position.copy(p);
      this.cottageGroup.add(pl);
      this.cottageLights.push(pl);
    }
    this.cottageGroup.visible = false;
    this.scene.add(this.cottageGroup);

    // Museum-grade curved travertine residence (cutaway + first-person walk!)
    this.residence = buildLuxuryResidence(this.textures);
    this.residence.group.visible = false;
    this.scene.add(this.residence.group);

    // Animated tower crane rig for Build Timeline mode
    this.craneRig = createConstructionRig();
    this.scene.add(this.craneRig.group);

    // Mount initial sculptural tower Aurelia Residences in warm atmospheric light
    this.setProperty('aurelia', true);
    this.setSunHour(17.25);
    this.applyScreenCamera('explore', true);

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.handleResize);
    this.requestRender();
  }

  private getOrBuildTower(prop: LuxuryProperty): LuxuryTowerBuilt | null {
    if (prop.id === 'cedar-ridge') return null;
    const hit = this.towerCache.get(prop.id);
    if (hit) return hit;
    const built = buildLuxuryTower(prop, this.textures);
    built.group.visible = false;
    this.scene.add(built.group);
    this.towerCache.set(prop.id, built);
    return built;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (this.screen !== 'walk') return;
    this.isDraggingLook = true;
    this.lastPointer.x = e.clientX;
    this.lastPointer.y = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingLook || this.screen !== 'walk') return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer.x = e.clientX;
    this.lastPointer.y = e.clientY;
    this.walkYaw -= dx * 0.0042;
    this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - dy * 0.0038, -0.75, 0.72);
    this.emitWalkPose();
    this.requestRender();
  };

  private onPointerUp = () => {
    this.isDraggingLook = false;
    this.renderer.domElement.style.cursor = this.screen === 'walk' ? 'grab' : 'default';
  };

  private emitWalkPose() {
    this.onWalkPose?.({
      x: this.camera.position.x,
      z: this.camera.position.z,
      yaw: this.walkYaw,
    });
  }

  public setProperty(id: LuxuryPropertyId, instant = false) {
    this.activeProp = LUXURY_PROPERTIES.find((p) => p.id === id)!;
    this.selectedFloor = this.activeProp.totalFloors > 3 ? Math.round(this.activeProp.totalFloors * 0.72) : 1;
    this.buildPct = this.activeProp.completionPct;

    this.towerCache.forEach((b) => (b.group.visible = false));
    this.cottageGroup.visible = false;

    if (id === 'cedar-ridge') {
      this.cottageGroup.visible = true;
      this.cottageRoof.visible = true;
      this.cottageRoof.position.y = 0;
    } else {
      const built = this.getOrBuildTower(this.activeProp)!;
      built.group.visible = true;
    }
    this.applyScreenCamera(this.screen, instant);
    this.requestRender();
  }

  public setScreen(screen: AppScreen) {
    this.screen = screen;
    this.applyScreenCamera(screen, false);
    this.requestRender();
  }

  public setSelectedFloor(floor: number) {
    this.selectedFloor = Math.max(1, Math.min(this.activeProp.totalFloors, floor));
    if (this.screen === 'floors' || this.screen === 'cutaway' || this.screen === 'reserve') {
      this.applyScreenCamera(this.screen, false);
    } else if (this.screen === 'walk') {
      // Shift live suite height so city skyline parallax shifts outside the window!
      const built = this.getOrBuildTower(this.activeProp);
      if (built) {
        built.updateFloorEmphasis(this.selectedFloor, 'walk', 100);
        const wy = built.baseY + (this.selectedFloor - 1) * built.floorStep;
        this.residence.group.position.set(0, wy, 0);
        this.setRoom(this.activeRoomId, true);
      }
    }
    this.requestRender();
  }

  public setRoom(roomId: RoomId, instant = false) {
    this.activeRoomId = roomId;
    const stop = ROOM_STOPS.find((r) => r.id === roomId) ?? ROOM_STOPS[0];
    const baseY = this.residence.group.position.y;
    const eye = new THREE.Vector3(stop.eyePos[0], baseY + stop.eyePos[1], stop.eyePos[2]);
    const look = new THREE.Vector3(stop.lookAt[0], baseY + stop.lookAt[1], stop.lookAt[2]);
    const dir = look.clone().sub(eye).normalize();
    this.walkYaw = Math.atan2(-dir.x, -dir.z);
    this.walkPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.7, 0.7));
    this.camera.fov = stop.fov;
    this.camera.updateProjectionMatrix();

    if (instant || this.isSoftwareGl) {
      this.camera.position.copy(eye);
      this.camGoalPos = null;
    } else {
      this.camGoalPos = eye;
    }
    this.emitWalkPose();
    this.requestRender();
  }

  public setBuildPct(pct: number) {
    this.buildPct = Math.max(8, Math.min(100, pct));
    const built = this.getOrBuildTower(this.activeProp);
    if (built) {
      built.updateFloorEmphasis(this.selectedFloor, 'build', this.buildPct);
      const shownH = built.baseY + Math.max(1, Math.round((this.buildPct / 100) * built.floorGroups.length)) * built.floorStep;
      this.craneRig.group.visible = this.buildPct < 99;
      this.craneRig.group.position.set(11.5, Math.max(0, shownH - 4), 2.0);
    } else {
      this.cottageRoof.visible = this.buildPct >= 75;
      this.cottageRoof.position.y = this.buildPct >= 95 ? 0 : (1 - this.buildPct / 100) * 4.5;
      this.craneRig.group.visible = false;
    }
    this.requestRender();
  }

  public applyInteriorStyle(style: InteriorStylePreset, floorColor?: string, sofaColor?: string) {
    this.residence.applyStyle(style, floorColor, sofaColor);
    const built = this.getOrBuildTower(this.activeProp);
    if (built) {
      built.slabMat.color.set(style.wall);
      built.ribMat.color.set(style.metal);
    }
    if (this.activeProp.id === 'cedar-ridge') {
      this.cottageMats.stucco.color.set(style.wall);
      if (floorColor) this.cottageMats.oakFloor.color.set(floorColor);
      if (sofaColor) this.cottageMats.sofaFabric.color.set(sofaColor);
    }
    this.requestRender();
  }

  public setLightsOn(on: boolean) {
    this.lightsOn = on;
    this.syncLights();
    this.requestRender();
  }

  private syncLights() {
    const isNight = this.currentNightFactor > 0.35;
    this.residence.setLightsOn(this.lightsOn, isNight);
    this.towerCache.forEach((b) => {
      b.interiorGlowMat.emissiveIntensity = this.lightsOn || isNight ? 1.05 : 0.22;
      b.contextGlassMat.emissiveIntensity = isNight ? 0.92 : this.currentNightFactor > 0.15 ? 0.32 : 0.04;
    });
    const cInt = this.lightsOn || isNight ? 2.8 : 0.16;
    this.cottageLights.forEach((l) => (l.intensity = cInt));
    this.cottageMats.setPracticalGlow(cInt);
  }

  public setSunHour(hour: number) {
    this.sunHour = Math.max(5.5, Math.min(21.5, hour));
    const h = this.sunHour;

    // Curated Architectural Digest atmospheric palette curve (warm mist day -> amber dusk -> luxury night!)
    let skyTop = '#8baac6';
    let skyHorizon = '#e8dfd3';
    let fogCol = '#e4dbd0';
    let sunCol = '#fff2de';
    let sunInt = 1.82;
    let hemiSky = '#b8cde0';
    let hemiGnd = '#6c5d4c';
    let hemiInt = 0.58;
    let nightF = 0.0;
    let mistOp = 0.52;
    let mistHex = '#efe7dc';
    let exposure = 0.9;

    if (h >= 18.8) {
      // Deep luxury evening / midnight skyline (`00:24` & `00:28`!)
      const t = Math.min(1, (h - 18.8) / 1.8);
      skyTop = lerpHex('#354463', '#0a101d', t);
      skyHorizon = lerpHex('#736370', '#162033', t);
      fogCol = lerpHex('#4f4754', '#121a29', t);
      sunCol = lerpHex('#f0b68c', '#8ca4c9', t);
      sunInt = 0.85 - t * 0.45;
      hemiSky = lerpHex('#626d8a', '#2d3b54', t);
      hemiGnd = '#201b17';
      hemiInt = 0.36 - t * 0.14;
      nightF = 0.5 + t * 0.5;
      mistOp = 0.16;
      mistHex = '#222b3d';
      exposure = 0.96;
    } else if (h >= 16.0) {
      // Warm champagne golden hour (`00:02` & `00:18`!)
      const t = (h - 16.0) / 2.8;
      skyTop = lerpHex('#7e9cb8', '#3e4f70', t);
      skyHorizon = lerpHex('#e8d9c4', '#dfa378', t);
      fogCol = lerpHex('#e2d6c6', '#c49675', t);
      sunCol = lerpHex('#ffebd0', '#ffba78', t);
      sunInt = 1.9 - t * 0.55;
      hemiSky = lerpHex('#a8bdd4', '#85809c', t);
      hemiGnd = '#5e4b3c';
      hemiInt = 0.58 - t * 0.16;
      nightF = t * 0.4;
      mistOp = 0.48 - t * 0.16;
      mistHex = lerpHex('#ede3d5', '#d9ad8c', t);
      exposure = 0.92;
    }

    this.currentNightFactor = nightF;
    this.skyDome.uniforms.uTopColor.value.set(skyTop);
    this.skyDome.uniforms.uHorizonColor.value.set(skyHorizon);
    this.skyDome.uniforms.uSunColor.value.set(sunCol);
    this.scene.background = new THREE.Color(skyHorizon);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(fogCol);
    }

    const az = ((h - 12.5) / 8.0) * 1.45;
    const el = Math.max(0.18, Math.cos((az * 0.85)) * 0.95);
    this.sunLight.position.set(-Math.sin(az) * 48, el * 46, Math.cos(az) * 42);
    this.sunLight.color.set(sunCol);
    this.sunLight.intensity = sunInt;
    this.hemiLight.color.set(hemiSky);
    this.hemiLight.groundColor.set(hemiGnd);
    this.hemiLight.intensity = hemiInt;
    this.renderer.toneMappingExposure = exposure;

    this.towerCache.forEach((b) => {
      b.mistMats.forEach((mm) => {
        mm.opacity = mistOp;
        mm.color.set(mistHex);
      });
    });

    this.skyDome.update(this.animClock, this.sunLight.position, nightF);
    this.syncLights();
    this.requestRender();
  }

  private applyScreenCamera(screen: AppScreen, instant: boolean) {
    const built = this.getOrBuildTower(this.activeProp);
    const aspect = Math.max(0.42, this.camera.aspect);
    const portraitScale = aspect < 1 ? Math.min(1.65, 1.05 / aspect) : 1.0;

    this.craneRig.group.visible = false;

    if (screen === 'walk' && this.activeProp.id !== 'cedar-ridge') {
      // Full-screen panoramic suite floating high above real 3D skyline!
      const wy = built ? built.baseY + (this.selectedFloor - 1) * built.floorStep : 24;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grab';
      this.residence.group.visible = true;
      this.residence.group.position.set(0, wy, 0);
      this.residence.setMode('walk');
      if (built) {
        built.group.visible = true;
        built.updateFloorEmphasis(this.selectedFloor, 'walk', 100);
      }
      this.syncLights();
      this.setRoom(this.activeRoomId, instant);
      return;
    }

    // Re-enable orbit for exterior, floors, cutaway, design, build, reserve
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'default';
    this.camera.fov = 42;
    this.camera.updateProjectionMatrix();

    if (this.activeProp.id === 'cedar-ridge') {
      this.residence.group.visible = false;
      const isCut = screen === 'cutaway' || screen === 'design';
      this.cottageRoof.visible = !isCut;
      this.cottageRoof.position.y = isCut ? 6.5 : 0;
      const pos = isCut ? new THREE.Vector3(0.5, 13.5 * portraitScale, 8.2 * portraitScale) : new THREE.Vector3(11.6 * portraitScale, 5.1, 15.8 * portraitScale);
      const tgt = isCut ? new THREE.Vector3(0, 0.7, 0) : new THREE.Vector3(0, 1.85, 0.2);
      this.moveCam(pos, tgt, instant);
      return;
    }

    if (!built) return;
    built.group.visible = true;
    const isVilla = this.activeProp.kind === 'Villa';

    if (screen === 'explore') {
      this.residence.group.visible = false;
      built.updateFloorEmphasis(this.selectedFloor, 'explore', 100);
      const h = built.totalHeight;
      // Fit full tower height gracefully across desktop (1440px), tablet (768px) & mobile (390px)
      const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const fitDist = (h * 0.62) / Math.tan(vFovRad * 0.5);
      const dist = isVilla ? 22 * portraitScale : Math.max(fitDist, 48) * (aspect < 1 ? 1.16 : 1.0);
      const pos = new THREE.Vector3(dist * 0.48, h * 0.52 + 6, dist * 0.88);
      const tgt = new THREE.Vector3(0, h * 0.48, 0);
      this.moveCam(pos, tgt, instant);
    } else if (screen === 'floors') {
      // Iconic video layout (`00:12`–`00:14`): tower gracefully offset to RIGHT so giant numeral floats in pure air on LEFT!
      this.residence.group.visible = false;
      built.updateFloorEmphasis(this.selectedFloor, 'floors', 100);
      const fy = built.baseY + (this.selectedFloor - 1) * built.floorStep;
      const leftOffset = aspect >= 1 ? -7.2 : -2.2;
      const dist = isVilla ? 22 : 41;
      const pos = new THREE.Vector3(dist * 0.36 * portraitScale, fy + 6.5, dist * 0.94 * portraitScale);
      const tgt = new THREE.Vector3(leftOffset, fy + 1.8, 0);
      this.moveCam(pos, tgt, instant);
    } else if (screen === 'cutaway' || screen === 'design') {
      // Overhead / isometric luxury curved floorplate floating smoothly over misty tower (`00:18` & `00:26`!)
      const fy = built.baseY + (this.selectedFloor - 1) * built.floorStep;
      built.updateFloorEmphasis(this.selectedFloor, 'cutaway', 100);
      this.residence.group.visible = true;
      this.residence.setMode('cutaway');
      this.residence.group.position.set(0, fy, 11.5);
      const pos = new THREE.Vector3(-3.8 * portraitScale, fy + 14.5 * portraitScale, 24.5 * portraitScale);
      const tgt = new THREE.Vector3(0, fy + 0.3, 10.2);
      this.moveCam(pos, tgt, instant);
    } else if (screen === 'reserve') {
      // Moody twilight floating-floor split showcase (`00:28`–`00:30`!)
      this.residence.group.visible = false;
      built.updateFloorEmphasis(this.selectedFloor, 'reserve', 100);
      const fy = built.baseY + (this.selectedFloor - 1) * built.floorStep + 1.3;
      const pos = new THREE.Vector3(18 * portraitScale, fy + 3.0, 34 * portraitScale);
      const tgt = new THREE.Vector3(0, fy - 4.0, 0);
      this.moveCam(pos, tgt, instant);
    } else if (screen === 'build') {
      this.residence.group.visible = false;
      this.setBuildPct(this.buildPct);
      const h = built.totalHeight;
      const pos = new THREE.Vector3(42 * portraitScale, h * 0.62, 56 * portraitScale);
      const tgt = new THREE.Vector3(0, h * 0.42, 0);
      this.moveCam(pos, tgt, instant);
    }
  }

  private moveCam(pos: THREE.Vector3, tgt: THREE.Vector3, instant: boolean) {
    if (instant || this.isSoftwareGl) {
      this.camera.position.copy(pos);
      this.controls.target.copy(tgt);
      this.controls.update();
      this.camGoalPos = null;
      this.camGoalTarget = null;
    } else {
      this.camGoalPos = pos;
      this.camGoalTarget = tgt;
    }
  }

  public captureSnapshot(): string {
    if (this.composer && !this.isSoftwareGl) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    this.requestRender();
  };

  public requestRender = () => {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.06);
      this.lastTime = now;

      let keepGoing = false;

      if (!this.isSoftwareGl) {
        this.animClock += dt;
        this.windTimeUniform.value = this.animClock;
        this.skyDome.update(this.animClock, this.sunLight.position, this.currentNightFactor);
        const built = this.towerCache.get(this.activeProp.id);
        built?.waterHandles.forEach((wh) => wh.update(this.animClock, this.sunLight.position, this.sunLight.color));
        if (this.craneRig.group.visible) {
          this.craneRig.jibPivot.rotation.y += dt * 0.22;
        }
        keepGoing = true;
      }

      if (this.screen === 'walk' && this.activeProp.id !== 'cedar-ridge') {
        if (this.camGoalPos) {
          this.camera.position.lerp(this.camGoalPos, 1 - Math.exp(-6.5 * dt));
          if (this.camera.position.distanceTo(this.camGoalPos) < 0.04) {
            this.camera.position.copy(this.camGoalPos);
            this.camGoalPos = null;
          } else {
            keepGoing = true;
          }
        }
        this.lookEuler.set(this.walkPitch, this.walkYaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(this.lookEuler);
      } else {
        if (this.camGoalPos && this.camGoalTarget) {
          const alpha = 1 - Math.exp(-5.4 * dt);
          this.camera.position.lerp(this.camGoalPos, alpha);
          this.controls.target.lerp(this.camGoalTarget, alpha);
          if (this.camera.position.distanceTo(this.camGoalPos) < 0.1) {
            this.camera.position.copy(this.camGoalPos);
            this.controls.target.copy(this.camGoalTarget);
            this.camGoalPos = null;
            this.camGoalTarget = null;
          } else {
            keepGoing = true;
          }
        }
        if (this.controls.update() && !this.isSoftwareGl) keepGoing = true;
      }

      if (this.composer && !this.isSoftwareGl) this.composer.render();
      else this.renderer.render(this.scene, this.camera);

      this.renderBusy = false;
      if (this.renderDirty || keepGoing) this.requestRender();
    });
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    this.composer?.dispose();
    this.envRT.dispose();
    this.skyDome.material.dispose();
    this.skyDome.mesh.geometry.dispose();
    this.cottageMats.dispose();
    this.textures.all.forEach((t) => t.dispose());
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
