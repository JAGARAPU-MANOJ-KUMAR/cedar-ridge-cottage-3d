import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CAMERA_PRESETS,
  FINISH_PRESETS,
  HOUSE,
  LIGHTING_PRESETS,
  SEAT_SPOTS,
  TOUR_KEYFRAMES,
  computeSolarState,
  computeSunPosition,
  type CameraPresetId,
  type FinishPresetId,
  type LightingPresetId,
  type NavigationMode,
  type RenderQuality,
  type SeatSpot,
} from './dimensions';
import { createProceduralTextures, type TextureBundle } from './textures';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { buildStructure } from './buildStructure';
import { buildRoof } from './buildRoof';
import { buildInterior } from './buildInterior';
import { buildDimensionOverlay, buildLandscape } from './buildLandscape';
import { createPhysicalSkyDome, createSunPathOverlay, type SkyDomeHandle, type SunPathOverlayHandle } from './shaders';

export type RoofMode = 'full' | 'cutaway' | 'exploded';

export interface HoverHint {
  label: string;
  sublabel: string;
  x: number;
  y: number;
}

export interface CameraPose {
  x: number;
  z: number;
  yawRad: number;
  fovDeg: number;
}

export interface EngineTelemetry {
  fps: number;
  drawCalls: number;
  triangles: number;
  gpuName: string;
  isSoftwareGl: boolean;
}

export interface EngineCallbacks {
  onRoomSelect?: (roomId: CameraPresetId) => void;
  onSeatChange?: (seat: SeatSpot | null) => void;
  onNavModeChange?: (mode: NavigationMode) => void;
  onDoorChange?: (state: { front: boolean; patio: boolean }) => void;
  onHoverChange?: (hint: HoverHint | null) => void;
  onPoseUpdate?: (pose: CameraPose) => void;
  onTelemetry?: (t: EngineTelemetry) => void;
  onWebGLContextLost?: () => void;
  onWebGLContextRestored?: () => void;
}

// Pre-allocated scratch vectors for zero GC inside render frames
const _tmpTargetPos = new THREE.Vector3();
const _tmpTargetLook = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectGpuInfo(): { isSoftware: boolean; name: string } {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return { isSoftware: true, name: 'Software Fallback' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const raw = String(gl.getParameter(param) ?? 'WebGL2 GPU');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(raw);
  const cleaned = raw.replace(/ANGLE \(|, Direct3D.*|\)/gi, '').trim().slice(0, 32);
  return { isSoftware, name: cleaned || 'WebGL2 GPU' };
}

function getFloorHeightAt(x: number, z: number): number {
  const insideLeftWing = x >= HOUSE.leftX0 + 0.1 && x <= HOUSE.leftX1 && z >= HOUSE.backZ + 0.1 && z <= HOUSE.frontZ - 0.1;
  const insideMain = x >= HOUSE.leftX1 && x <= HOUSE.rightX1 - 0.1 && z >= HOUSE.backZ + 0.1 && z <= HOUSE.frontZ + 0.05;
  if (insideLeftWing || insideMain) {
    return HOUSE.floorY + 0.02;
  }
  // Front porch steps smooth ramp
  if (x >= HOUSE.porchStepX0 && x <= HOUSE.porchStepX1 && z > HOUSE.frontZ && z <= HOUSE.porchStepZ1) {
    const t = 1 - (z - HOUSE.frontZ) / (HOUSE.porchStepZ1 - HOUSE.frontZ);
    return THREE.MathUtils.clamp(t, 0, 1) * HOUSE.floorY;
  }
  // Rear wood deck step
  if (x >= -4.15 && x <= -1.75 && z < HOUSE.backZ && z >= HOUSE.backZ - 0.85) {
    const t = 1 - (HOUSE.backZ - z) / 0.85;
    return 0.08 + t * 0.24;
  }
  return 0;
}

export class HouseSceneEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private gpuName: string;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: TextureBundle;
  private mats: MaterialLibrary;
  private skyDome: SkyDomeHandle;
  private sunPathOverlay: SunPathOverlayHandle;
  private windTimeUniform = { value: 0 };
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private practicalLights: THREE.PointLight[] = [];
  private roofGroup: THREE.Group;
  private ceilingFixtures: THREE.Group;
  private fanBlades: THREE.Group[];
  private dimensionOverlay: THREE.Group;
  private frontDoorPivot: THREE.Group;
  private patioDoorPanel: THREE.Group;
  private doorHitMeshes: THREE.Mesh[];
  private seatHitMeshes: THREE.Mesh[];
  private roomHitZones: THREE.Mesh[];
  private hoverRing: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private envRenderTarget: THREE.WebGLRenderTarget;

  // Render quality & cinema tour spline
  private renderQuality: RenderQuality = 'studio';
  private tourPosCurve: THREE.CatmullRomCurve3;
  private tourTargetCurve: THREE.CatmullRomCurve3;
  private tourProgress = 0;
  private tourPaused = false;

  // Solar state tracking
  private currentHour = 12.5;
  private currentDayOfYear = 172;
  private currentNightFactor = 0;
  private animClockSec = 0;
  private lastTelemetryTime = 0;
  private lastPoseTime = 0;
  private frameCounter = 0;
  private currentLensFov = 44;

  // Animation & demand-render state
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastTickTime = performance.now();
  private disposed = false;

  // Smooth transition state
  private cameraGoalPos: THREE.Vector3 | null = null;
  private cameraGoalTarget: THREE.Vector3 | null = null;
  private targetRoofY = 0;
  private currentRoofY = 0;
  private roofMode: RoofMode = 'full';

  // Interactive doors & lights state
  private frontDoorOpen = false;
  private patioDoorOpen = false;
  private lightsOverride: boolean | null = null;
  private currentAutoPractical = 0.15;
  private fansSpinning = true;

  // Navigation mode state ('orbit' | 'walk' | 'seat')
  private navMode: NavigationMode = 'orbit';
  private previousModeBeforeSeat: 'orbit' | 'walk' = 'orbit';
  private activeSeat: SeatSpot | null = null;

  // First-person look & movement state
  private fpYaw = 0;
  private fpPitch = 0;
  private seatBaseYaw = 0;
  private seatBasePitch = 0;
  private lookDragging = false;
  private lastDragPos = { x: 0, y: 0 };
  private pointerDownPos = { x: 0, y: 0 };
  private walkVel = new THREE.Vector3();
  private keysPressed = new Set<string>();
  private lastHoverTime = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    const gpuInfo = detectGpuInfo();
    this.isSoftwareGl = gpuInfo.isSoftware;
    this.gpuName = gpuInfo.name;
    this.renderQuality = this.isSoftwareGl ? 'draft' : 'studio';

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dbe6ee');
    // Slight atmospheric richness on software WebGL too by tuning default fog color
    this.scene.fog = new THREE.Fog('#cddce7', 34, 108);

    // Closed Catmull-Rom curves for Cinema Auto-Tour presentation
    this.tourPosCurve = new THREE.CatmullRomCurve3(
      TOUR_KEYFRAMES.map((k) => new THREE.Vector3(...k.pos)),
      true,
      'centripetal'
    );
    this.tourTargetCurve = new THREE.CatmullRomCurve3(
      TOUR_KEYFRAMES.map((k) => new THREE.Vector3(...k.target)),
      true,
      'centripetal'
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.12, 260);
    const hero = CAMERA_PRESETS[0];
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    // Pull portrait viewports gracefully back so the full elevation stays cleanly framed
    const aspect = width / height;
    const aspectScale = aspect < 1 ? Math.min(2.38, 1.18 / Math.max(0.42, aspect)) : 1;
    const hTargetX = aspect < 1 ? -0.35 : hero.target[0];
    this.camera.position.set(
      hero.pos[0] * aspectScale,
      hero.pos[1] * (1 + (aspectScale - 1) * 0.45),
      hero.pos[2] * aspectScale
    );
    this.controls.target.set(hTargetX, hero.target[1], hero.target[2]);
    // Re-attach GPU Post-Processing Composer after OrbitControls init
    if (!this.isSoftwareGl && !this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setSize(width, height);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.14, 0.46, 1.25);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 36.0;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      if (this.navMode === 'orbit') {
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      }
    });
    this.controls.addEventListener('change', () => {
      if (this.navMode === 'orbit') {
        this.requestRender();
      }
    });

    // Procedural Textures & PBR Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mats = createMaterialLibrary(this.textures, FINISH_PRESETS[0], this.isSoftwareGl);

    // Physical GLSL Atmospheric Sky Dome
    this.skyDome = createPhysicalSkyDome();
    this.scene.add(this.skyDome.mesh);

    // Build Complete 3D Architecture
    const structure = buildStructure(this.mats);
    this.scene.add(structure.group);
    this.frontDoorPivot = structure.frontDoorPivot;
    this.patioDoorPanel = structure.patioDoorPanel;
    this.doorHitMeshes = structure.doorHitMeshes;

    this.roofGroup = buildRoof(this.mats);
    this.scene.add(this.roofGroup);

    const interior = buildInterior(this.mats);
    this.scene.add(interior.group);
    this.roomHitZones = interior.hitZones;
    this.seatHitMeshes = interior.seatHitMeshes;
    this.ceilingFixtures = interior.ceilingFixtures;
    this.fanBlades = interior.fanBlades;

    const landscape = buildLandscape(this.mats, this.textures, this.windTimeUniform);
    this.scene.add(landscape);

    this.dimensionOverlay = buildDimensionOverlay();
    this.scene.add(this.dimensionOverlay);

    this.sunPathOverlay = createSunPathOverlay((h, d) => computeSunPosition(h, d, 26));
    this.scene.add(this.sunPathOverlay.group);

    // Subtle glowing selection ring shown beneath hovered chairs/sofas/bed
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.4, 32),
      new THREE.MeshBasicMaterial({
        color: '#e8a978',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.visible = false;
    this.hoverRing.renderOrder = 8;
    this.scene.add(this.hoverRing);

    // Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#9ec4e6', '#5d6b47', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6e8', 2.85);
    this.sunLight.position.set(11, 18, 13);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const sd = 16;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 55;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#bfd7f0', 0.62);
    this.fillLight.position.set(-14, 9, 10);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#eef3f8', 0.4);
    this.rimLight.position.set(-8, 11, -14);
    this.scene.add(this.rimLight);

    for (const p of structure.porchLightPositions) {
      const pl = new THREE.PointLight('#ffca82', 0.15, 8.0, 1.7);
      pl.position.copy(p);
      this.scene.add(pl);
      this.practicalLights.push(pl);
    }
    for (const p of interior.interiorLightPositions) {
      const pl = new THREE.PointLight('#ffd69a', 0.15, 9.0, 1.5);
      pl.position.copy(p);
      this.scene.add(pl);
      this.practicalLights.push(pl);
    }

    // Add subtle glowing pool light near solar walkway bollards
    for (const bz of [6.75, 9.45]) {
      const pl = new THREE.PointLight('#ffbe70', 0.1, 6.0, 1.8);
      pl.position.set(0.15, 0.75, bz);
      this.scene.add(pl);
      this.practicalLights.push(pl);
    }

    this.setLighting('daylight');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.raycaster.layers.set(1);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.requestRender();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.callbacks.onWebGLContextLost?.();
  };

  private handleContextRestored = () => {
    this.callbacks.onWebGLContextRestored?.();
    this.requestRender();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    this.requestRender();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      this.keysPressed.add(code);
      if (this.navMode === 'walk') {
        this.requestRender();
      }
    }
    if (code === 'Escape' && this.navMode === 'seat') {
      this.standUp();
    }
    if (code === 'KeyE') {
      this.setDoorsOpen(!(this.frontDoorOpen && this.patioDoorOpen));
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    this.lastDragPos.x = e.clientX;
    this.lastDragPos.y = e.clientY;
    if (this.navMode === 'walk' || this.navMode === 'seat') {
      this.lookDragging = true;
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    // Handle smooth drag-to-look in First-Person Walk or Seated POV mode
    if (this.lookDragging && (this.navMode === 'walk' || this.navMode === 'seat')) {
      const dx = e.clientX - this.lastDragPos.x;
      const dy = e.clientY - this.lastDragPos.y;
      this.lastDragPos.x = e.clientX;
      this.lastDragPos.y = e.clientY;

      const sens = 0.0042;
      this.fpYaw -= dx * sens;
      this.fpPitch -= dy * sens;

      if (this.navMode === 'seat' && this.activeSeat) {
        const maxY = THREE.MathUtils.degToRad(this.activeSeat.maxYawDeg ?? 85);
        const maxP = THREE.MathUtils.degToRad(this.activeSeat.maxPitchDeg ?? 52);
        this.fpYaw = THREE.MathUtils.clamp(this.fpYaw, this.seatBaseYaw - maxY, this.seatBaseYaw + maxY);
        this.fpPitch = THREE.MathUtils.clamp(this.fpPitch, this.seatBasePitch - maxP, this.seatBasePitch + maxP);
      } else {
        this.fpPitch = THREE.MathUtils.clamp(this.fpPitch, -1.2, 1.25);
      }
      this.requestRender();
      return;
    }

    // Throttled hover raycast on layer 1 for interactive chairs, beds & doors
    const now = performance.now();
    if (now - this.lastHoverTime < 45) return;
    this.lastHoverTime = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointerNdc, this.camera);

    // Check seats & doors first (skip seat boxes when exterior roof hides interior seats except porch!)
    const seatTargets = this.roofMode === 'full' && this.navMode === 'orbit'
      ? this.seatHitMeshes.filter((m) => String(m.userData.seatId).startsWith('porch-'))
      : this.seatHitMeshes;

    const priorityHits = this.raycaster.intersectObjects([...seatTargets, ...this.doorHitMeshes], false);
    if (priorityHits.length > 0) {
      const obj = priorityHits[0].object;
      if (obj.userData.interactiveType === 'seat') {
        const seat = SEAT_SPOTS.find((s) => s.id === obj.userData.seatId);
        if (seat) {
          this.hoverRing.position.set(seat.hitCenter[0], Math.max(0.03, seat.hitCenter[1] - seat.hitSize[1] / 2 + 0.04), seat.hitCenter[2]);
          const rScale = seat.id === 'bed-recline' ? 2.4 : seat.id === 'sofa-center' ? 1.85 : 1.0;
          this.hoverRing.scale.setScalar(rScale);
          this.hoverRing.visible = true;
          this.renderer.domElement.style.cursor = 'pointer';
          this.callbacks.onHoverChange?.({
            label: seat.actionLabel,
            sublabel: `${seat.roomLabel} · Click to preview ${seat.posture === 'lie' ? 'lying' : 'seated'} view`,
            x: e.clientX,
            y: e.clientY,
          });
          this.requestRender();
          return;
        }
      }
      if (obj.userData.interactiveType === 'door') {
        const isFront = obj.userData.doorId === 'front';
        const isOpen = isFront ? this.frontDoorOpen : this.patioDoorOpen;
        this.hoverRing.visible = false;
        this.renderer.domElement.style.cursor = 'pointer';
        this.callbacks.onHoverChange?.({
          label: `${isOpen ? 'Close' : 'Open'} ${isFront ? 'Front Entry Door' : 'Patio Sliding Door'}`,
          sublabel: 'Click or press E to toggle doors',
          x: e.clientX,
          y: e.clientY,
        });
        this.requestRender();
        return;
      }
    }

    if (this.hoverRing.visible) {
      this.hoverRing.visible = false;
      this.requestRender();
    }
    this.renderer.domElement.style.cursor = this.navMode === 'orbit' ? 'grab' : 'grab';
    this.callbacks.onHoverChange?.(null);
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.lookDragging = false;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    // Only react to clicks on the canvas itself
    if (e.target !== this.renderer.domElement) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointerNdc, this.camera);

    const seatTargets = this.roofMode === 'full' && this.navMode === 'orbit'
      ? this.seatHitMeshes.filter((m) => String(m.userData.seatId).startsWith('porch-'))
      : this.seatHitMeshes;

    const priorityHits = this.raycaster.intersectObjects([...seatTargets, ...this.doorHitMeshes], false);
    if (priorityHits.length > 0) {
      const obj = priorityHits[0].object;
      if (obj.userData.interactiveType === 'seat') {
        this.sitAt(obj.userData.seatId as string);
        return;
      }
      if (obj.userData.interactiveType === 'door') {
        this.toggleDoor(obj.userData.doorId as 'front' | 'patio');
        return;
      }
    }

    // Room floor click-to-focus when in Cutaway/Exploded orbit view
    if (this.navMode === 'orbit' && this.roofMode !== 'full') {
      const roomHits = this.raycaster.intersectObjects(this.roomHitZones, false);
      if (roomHits.length > 0) {
        const roomId = roomHits[0].object.userData.roomId as CameraPresetId | undefined;
        if (roomId) this.callbacks.onRoomSelect?.(roomId);
      }
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private clampWalkPosition(x: number, z: number): [number, number] {
    // Keep within yard perimeter
    const cx = THREE.MathUtils.clamp(x, -11.5, 11.5);
    const cz = THREE.MathUtils.clamp(z, -8.5, 13.5);
    return [cx, cz];
  }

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
      const dt = Math.min((now - this.lastTickTime) / 1000, 0.08);
      this.lastTickTime = now;

      let stillAnimating = false;

      // 1. Animate Front Entry Door swing & Rear Patio Door slide
      const frontTargetRot = this.frontDoorOpen ? Math.PI * 0.48 : 0;
      if (Math.abs(this.frontDoorPivot.rotation.y - frontTargetRot) > 0.005) {
        this.frontDoorPivot.rotation.y = THREE.MathUtils.damp(
          this.frontDoorPivot.rotation.y,
          frontTargetRot,
          7.5,
          dt
        );
        stillAnimating = true;
      } else {
        this.frontDoorPivot.rotation.y = frontTargetRot;
      }

      const patioClosedX = 0.375;
      const patioTargetX = this.patioDoorOpen ? -0.32 : patioClosedX;
      if (Math.abs(this.patioDoorPanel.position.x - patioTargetX) > 0.004) {
        this.patioDoorPanel.position.x = THREE.MathUtils.damp(
          this.patioDoorPanel.position.x,
          patioTargetX,
          7.0,
          dt
        );
        stillAnimating = true;
      } else {
        this.patioDoorPanel.position.x = patioTargetX;
      }

      // 2. Smooth roof elevation animation
      if (Math.abs(this.currentRoofY - this.targetRoofY) > 0.01) {
        this.currentRoofY = THREE.MathUtils.damp(this.currentRoofY, this.targetRoofY, 7.0, dt);
        this.roofGroup.position.y = this.currentRoofY;
        stillAnimating = true;
      } else {
        this.currentRoofY = this.targetRoofY;
        this.roofGroup.position.y = this.currentRoofY;
      }
      const hideRoof = this.roofMode === 'cutaway' && this.currentRoofY > 5.0;
      this.roofGroup.visible = !hideRoof;
      // Show ceiling fans & dining pendant nicely in full/walk/seat modes (hide in top-down plan cutaway)
      this.ceilingFixtures.visible = !hideRoof || this.navMode !== 'orbit';

      // 3. Real-time atmospheric sky clouds, GPU foliage wind sway & ceiling fans (hardware GPU)
      if (!this.isSoftwareGl) {
        this.animClockSec += dt;
        this.windTimeUniform.value = this.animClockSec;
        this.skyDome.update(this.animClockSec, this.sunLight.position, this.currentNightFactor);
        stillAnimating = true;
      } else {
        this.skyDome.update(this.animClockSec, this.sunLight.position, this.currentNightFactor);
      }

      if (this.fansSpinning && this.ceilingFixtures.visible && !this.isSoftwareGl) {
        for (const blades of this.fanBlades) {
          blades.rotation.y += dt * 1.4;
        }
        stillAnimating = true;
      }

      // 4. Camera mode updates
      if (this.navMode === 'tour') {
        if (!this.tourPaused) {
          this.tourProgress = (this.tourProgress + dt * 0.022) % 1.0;
          stillAnimating = true;
        }
        const p = this.tourPosCurve.getPointAt(this.tourProgress);
        const t = this.tourTargetCurve.getPointAt(this.tourProgress);
        this.camera.position.copy(p);
        this.controls.target.copy(t);
        this.camera.lookAt(t);
      } else if (this.navMode === 'orbit') {
        if (this.cameraGoalPos && this.cameraGoalTarget) {
          const lambda = 6.5;
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraGoalPos.x, lambda, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraGoalPos.y, lambda, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraGoalPos.z, lambda, dt);

          this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.cameraGoalTarget.x, lambda, dt);
          this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.cameraGoalTarget.y, lambda, dt);
          this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.cameraGoalTarget.z, lambda, dt);

          if (
            this.camera.position.distanceTo(this.cameraGoalPos) < 0.025 &&
            this.controls.target.distanceTo(this.cameraGoalTarget) < 0.025
          ) {
            this.camera.position.copy(this.cameraGoalPos);
            this.controls.target.copy(this.cameraGoalTarget);
            this.cameraGoalPos = null;
            this.cameraGoalTarget = null;
          } else {
            stillAnimating = true;
          }
        }
        if (this.controls.update() && !this.isSoftwareGl) {
          stillAnimating = true;
        }
      } else if (this.navMode === 'walk') {
        // Apply smooth camera orientation from yaw/pitch
        _lookEuler.set(this.fpPitch, this.fpYaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(_lookEuler);

        // Compute horizontal WASD / Arrow movement
        let moveF = 0;
        let moveR = 0;
        if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) moveF += 1;
        if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) moveF -= 1;
        if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) moveR += 1;
        if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) moveR -= 1;

        _forward.set(0, 0, -1).applyAxisAngle(_up, this.fpYaw);
        _right.set(1, 0, 0).applyAxisAngle(_up, this.fpYaw);
        _moveDir.set(0, 0, 0);
        if (moveF !== 0) _moveDir.addScaledVector(_forward, moveF);
        if (moveR !== 0) _moveDir.addScaledVector(_right, moveR);
        if (_moveDir.lengthSq() > 0) _moveDir.normalize();

        const walkSpeed = 3.2;
        this.walkVel.x = THREE.MathUtils.damp(this.walkVel.x, _moveDir.x * walkSpeed, 10, dt);
        this.walkVel.z = THREE.MathUtils.damp(this.walkVel.z, _moveDir.z * walkSpeed, 10, dt);

        if (this.walkVel.lengthSq() > 0.0005 || this.keysPressed.size > 0) {
          const [nx, nz] = this.clampWalkPosition(
            this.camera.position.x + this.walkVel.x * dt,
            this.camera.position.z + this.walkVel.z * dt
          );
          this.camera.position.x = nx;
          this.camera.position.z = nz;
          stillAnimating = true;

          // Auto-open front door politely when walking right up onto porch welcome mat!
          if (!this.frontDoorOpen && nx > -1.2 && nx < 0.2 && nz > 1.7 && nz < 3.1) {
            this.setDoorState('front', true);
          }
          // Auto-open rear patio door when stepping onto rear deck threshold
          if (!this.patioDoorOpen && nx > -3.9 && nx < -2.0 && nz < -3.6 && nz > -4.9) {
            this.setDoorState('patio', true);
          }
        }

        // Smoothly glide camera eye height up/down porch steps
        const targetEyeY = getFloorHeightAt(this.camera.position.x, this.camera.position.z) + 1.62;
        if (Math.abs(this.camera.position.y - targetEyeY) > 0.005) {
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetEyeY, 10, dt);
          stillAnimating = true;
        } else {
          this.camera.position.y = targetEyeY;
        }

        // Initial glide into walk start spot
        if (this.cameraGoalPos) {
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraGoalPos.x, 6.5, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraGoalPos.z, 6.5, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraGoalPos.y, 6.5, dt);
          if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.04) {
            this.cameraGoalPos = null;
          } else {
            stillAnimating = true;
          }
        }
      } else if (this.navMode === 'seat') {
        // Seated / reclining eye perspective with free clamped head-turn
        if (this.cameraGoalPos) {
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraGoalPos.x, 6.5, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraGoalPos.y, 6.5, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraGoalPos.z, 6.5, dt);
          if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.02) {
            this.camera.position.copy(this.cameraGoalPos);
            this.cameraGoalPos = null;
          } else {
            stillAnimating = true;
          }
        }
        _lookEuler.set(this.fpPitch, this.fpYaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(_lookEuler);
      }

      if (this.composer && this.renderQuality === 'studio' && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      // Throttled live pose update for 2D SVG architectural floor plan mini-map
      if (now - this.lastPoseTime > 75) {
        this.lastPoseTime = now;
        this.camera.getWorldDirection(_forward);
        const yawRad = Math.atan2(_forward.x, -_forward.z);
        this.callbacks.onPoseUpdate?.({
          x: this.camera.position.x,
          z: this.camera.position.z,
          yawRad,
          fovDeg: this.camera.fov,
        });
      }

      // Throttled GPU / FPS telemetry update for workstation inspector
      this.frameCounter++;
      if (now - this.lastTelemetryTime > 900) {
        const elapsed = Math.max(0.001, (now - this.lastTelemetryTime) / 1000);
        const fps = this.lastTelemetryTime === 0 ? 60 : Math.min(144, Math.round(this.frameCounter / elapsed));
        this.frameCounter = 0;
        this.lastTelemetryTime = now;
        this.callbacks.onTelemetry?.({
          fps: this.isSoftwareGl ? Math.max(1, fps) : fps,
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
          gpuName: this.gpuName,
          isSoftwareGl: this.isSoftwareGl,
        });
      }

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty || stillAnimating) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) this.afterDraw(done);
      else done();
    });
  };

  private setEulerToward(from: [number, number, number], to: [number, number, number]) {
    const dir = _tmpTargetLook.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    this.fpYaw = Math.atan2(-dir.x, -dir.z);
    this.fpPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95));
  }

  public enterOrbitMode(presetId?: CameraPresetId) {
    this.navMode = 'orbit';
    this.activeSeat = null;
    this.controls.enabled = true;
    this.hoverRing.visible = false;
    this.camera.fov = this.currentLensFov;
    this.camera.updateProjectionMatrix();
    this.callbacks.onSeatChange?.(null);
    this.callbacks.onNavModeChange?.('orbit');
    if (presetId) this.setCameraPreset(presetId);
    this.requestRender();
  }

  public enterTourMode() {
    this.navMode = 'tour';
    this.activeSeat = null;
    this.tourPaused = false;
    this.controls.enabled = false;
    this.hoverRing.visible = false;
    this.roofMode = 'full';
    this.roofGroup.visible = true;
    this.targetRoofY = 0;
    this.currentRoofY = 0;
    this.roofGroup.position.y = 0;
    this.ceilingFixtures.visible = true;
    this.camera.fov = 39;
    this.camera.updateProjectionMatrix();
    const p = this.tourPosCurve.getPointAt(this.tourProgress);
    const t = this.tourTargetCurve.getPointAt(this.tourProgress);
    this.camera.position.copy(p);
    this.camera.lookAt(t);
    this.callbacks.onSeatChange?.(null);
    this.callbacks.onNavModeChange?.('tour');
    this.requestRender();
  }

  public setTourPaused(paused: boolean) {
    this.tourPaused = paused;
    if (!paused) this.requestRender();
  }

  public setLensFov(fovDeg: number) {
    this.currentLensFov = fovDeg;
    if (this.navMode === 'orbit') {
      this.camera.fov = fovDeg;
      this.camera.updateProjectionMatrix();
      this.requestRender();
    }
  }

  public setRenderQuality(quality: RenderQuality) {
    this.renderQuality = quality;
    if (this.isSoftwareGl) {
      this.requestRender();
      return;
    }
    if (quality === 'draft') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.scene.environmentIntensity = 0.45;
    } else if (quality === 'standard') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.scene.environmentIntensity = 0.58;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.scene.environmentIntensity = 0.65;
    }
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
  }

  public setSunPathVisible(visible: boolean) {
    this.sunPathOverlay.group.visible = visible;
    if (visible) {
      this.sunPathOverlay.update(
        this.currentHour,
        this.currentDayOfYear,
        this.sunLight.position,
        this.currentNightFactor > 0.45
      );
    }
    this.requestRender();
  }

  public setRoofTint(hex: string) {
    this.mats.terracottaRoof.color.set(hex);
    this.requestRender();
  }

  public setTimberColor(hex: string) {
    this.mats.cedarPost.color.set(hex);
    this.requestRender();
  }

  public setStuccoColor(hex: string) {
    this.mats.stucco.color.set(hex);
    this.mats.gableStucco.color.set(hex);
    this.requestRender();
  }

  public enterWalkMode(startPos?: [number, number, number], lookAt?: [number, number, number]) {
    this.navMode = 'walk';
    this.activeSeat = null;
    this.controls.enabled = false;
    this.hoverRing.visible = false;
    this.roofMode = 'full';
    this.roofGroup.visible = true;
    this.targetRoofY = 0;
    this.currentRoofY = 0;
    this.roofGroup.position.y = 0;
    this.ceilingFixtures.visible = true;

    // Wider comfortable human interior FOV
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();

    const sp: [number, number, number] = startPos ?? [0.1, 1.62, 8.2];
    const lp: [number, number, number] = lookAt ?? [-0.45, 1.85, 2.2];
    this.setEulerToward(sp, lp);
    if (this.isSoftwareGl) {
      this.camera.position.set(...sp);
      this.cameraGoalPos = null;
    } else {
      this.cameraGoalPos = new THREE.Vector3(...sp);
    }

    // Open front door slightly so walking straight inside feels effortless
    this.setDoorState('front', true);
    this.callbacks.onSeatChange?.(null);
    this.callbacks.onNavModeChange?.('walk');
    this.requestRender();
  }

  public sitAt(seatId: string) {
    const spot = SEAT_SPOTS.find((s) => s.id === seatId);
    if (!spot) return;

    if (this.navMode !== 'seat') {
      this.previousModeBeforeSeat = this.navMode === 'walk' ? 'walk' : 'orbit';
    }
    this.navMode = 'seat';
    this.activeSeat = spot;
    this.controls.enabled = false;
    this.hoverRing.visible = false;

    // Keep roof closed so sitting/lying down looks authentically sheltered inside!
    this.roofMode = 'full';
    this.roofGroup.visible = true;
    this.targetRoofY = 0;
    this.currentRoofY = 0;
    this.roofGroup.position.y = 0;
    this.ceilingFixtures.visible = true;

    this.camera.fov = spot.posture === 'lie' ? 62 : 56;
    this.camera.updateProjectionMatrix();

    this.setEulerToward(spot.eyePos, spot.lookTarget);
    this.seatBaseYaw = this.fpYaw;
    this.seatBasePitch = this.fpPitch;

    if (this.isSoftwareGl) {
      this.camera.position.set(...spot.eyePos);
      this.cameraGoalPos = null;
    } else {
      this.cameraGoalPos = new THREE.Vector3(...spot.eyePos);
    }

    this.callbacks.onNavModeChange?.('seat');
    this.callbacks.onSeatChange?.(spot);
    this.requestRender();
  }

  public standUp() {
    if (!this.activeSeat) {
      this.enterOrbitMode('hero');
      return;
    }
    const prev = this.activeSeat;
    if (this.previousModeBeforeSeat === 'walk') {
      this.enterWalkMode(prev.standPos, prev.lookTarget);
    } else {
      this.enterOrbitMode('plan');
      this.setRoofMode('cutaway');
    }
  }

  public cycleSeat(dir: 1 | -1) {
    const idx = this.activeSeat ? SEAT_SPOTS.findIndex((s) => s.id === this.activeSeat!.id) : -1;
    const nextIdx = (idx + dir + SEAT_SPOTS.length) % SEAT_SPOTS.length;
    this.sitAt(SEAT_SPOTS[nextIdx].id);
  }

  public setCameraPreset(id: CameraPresetId) {
    if (this.navMode !== 'orbit') {
      this.navMode = 'orbit';
      this.activeSeat = null;
      this.controls.enabled = true;
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.callbacks.onSeatChange?.(null);
      this.callbacks.onNavModeChange?.('orbit');
    }
    const preset = CAMERA_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    _tmpTargetPos.set(...preset.pos);
    _tmpTargetLook.set(...preset.target);

    if (this.isSoftwareGl) {
      this.camera.position.copy(_tmpTargetPos);
      this.controls.target.copy(_tmpTargetLook);
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
      this.controls.update();
    } else {
      this.cameraGoalPos = _tmpTargetPos.clone();
      this.cameraGoalTarget = _tmpTargetLook.clone();
    }
    this.requestRender();
  }

  public setRoofMode(mode: RoofMode, explodeSlider = 0.6) {
    this.roofMode = mode;
    if (mode === 'full') {
      this.roofGroup.visible = true;
      this.targetRoofY = 0;
    } else if (mode === 'cutaway') {
      this.roofGroup.visible = false;
      this.targetRoofY = 5.5;
      this.currentRoofY = 5.5;
      this.roofGroup.position.y = 5.5;
    } else {
      this.roofGroup.visible = true;
      this.targetRoofY = Math.max(0.4, explodeSlider * 4.4);
    }
    if (this.isSoftwareGl) {
      this.currentRoofY = this.targetRoofY;
      this.roofGroup.position.y = this.currentRoofY;
    }
    this.requestRender();
  }

  public setExplodeAmount(amount: number) {
    const clamped = THREE.MathUtils.clamp(amount, 0, 1);
    if (clamped > 0.02) {
      this.roofMode = 'exploded';
      this.roofGroup.visible = true;
      this.targetRoofY = clamped * 4.4;
    } else {
      this.roofMode = 'full';
      this.roofGroup.visible = true;
      this.targetRoofY = 0;
    }
    if (this.isSoftwareGl) {
      this.currentRoofY = this.targetRoofY;
      this.roofGroup.position.y = this.currentRoofY;
    }
    this.requestRender();
  }

  public setFinish(id: FinishPresetId) {
    const preset = FINISH_PRESETS.find((f) => f.id === id);
    if (!preset) return;
    this.mats.applyFinish(preset);
    this.requestRender();
  }

  public setLighting(id: LightingPresetId) {
    const preset = LIGHTING_PRESETS.find((l) => l.id === id);
    if (!preset) return;
    this.currentNightFactor = id === 'evening' ? 0.95 : id === 'golden' ? 0.2 : 0.0;
    this.currentHour = id === 'morning' ? 8.2 : id === 'daylight' ? 12.5 : id === 'golden' ? 17.6 : 20.1;
    this.skyDome.uniforms.uTopColor.value.set(preset.skyTop);
    this.skyDome.uniforms.uHorizonColor.value.set(preset.skyHorizon);
    this.skyDome.uniforms.uSunColor.value.set(preset.sunColor);
    this.scene.background = new THREE.Color(preset.skyHorizon);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(preset.fogColor);
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    }
    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(...preset.sunPos);
    this.skyDome.update(this.animClockSec, this.sunLight.position, this.currentNightFactor);
    this.sunPathOverlay.update(this.currentHour, this.currentDayOfYear, this.sunLight.position, this.currentNightFactor > 0.45);
    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.fillLight.color.set(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;
    this.rimLight.color.set(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;
    this.renderer.toneMappingExposure = preset.exposure;
    this.scene.environmentIntensity = preset.envIntensity;

    this.currentAutoPractical = preset.practicalIntensity;
    this.applyPracticalLights();
    this.requestRender();
  }

  public setSunHour(hour: number, dayOfYear = this.currentDayOfYear) {
    this.currentHour = hour;
    this.currentDayOfYear = dayOfYear;
    const s = computeSolarState(hour, dayOfYear);
    this.currentNightFactor = s.nightFactor;
    this.skyDome.uniforms.uTopColor.value.set(s.skyTop);
    this.skyDome.uniforms.uHorizonColor.value.set(s.skyHorizon);
    this.skyDome.uniforms.uSunColor.value.set(s.sunColor);
    this.scene.background = new THREE.Color(s.skyHorizon);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(s.fogColor);
    }
    this.sunLight.color.set(s.sunColor);
    this.sunLight.intensity = s.sunIntensity;
    this.sunLight.position.set(...s.sunPos);
    this.skyDome.update(this.animClockSec, this.sunLight.position, s.nightFactor);
    this.sunPathOverlay.update(hour, dayOfYear, this.sunLight.position, s.nightFactor > 0.45);
    this.hemiLight.color.set(s.hemiSky);
    this.hemiLight.groundColor.set(s.hemiGround);
    this.hemiLight.intensity = s.hemiIntensity;
    this.renderer.toneMappingExposure = s.exposure;
    this.scene.environmentIntensity = s.envIntensity;

    this.currentAutoPractical = s.practicalAuto;
    this.applyPracticalLights();
    this.requestRender();
    return s;
  }

  private applyPracticalLights() {
    const intensity =
      this.lightsOverride === null
        ? this.currentAutoPractical
        : this.lightsOverride
        ? Math.max(2.6, this.currentAutoPractical)
        : 0.0;
    for (const pl of this.practicalLights) {
      pl.intensity = intensity;
    }
    this.mats.setPracticalGlow(intensity);
  }

  public setLightsOverride(on: boolean | null) {
    this.lightsOverride = on;
    this.applyPracticalLights();
    this.requestRender();
  }

  public setDoorState(doorId: 'front' | 'patio', open: boolean) {
    if (doorId === 'front') this.frontDoorOpen = open;
    else this.patioDoorOpen = open;
    this.callbacks.onDoorChange?.({ front: this.frontDoorOpen, patio: this.patioDoorOpen });
    if (this.isSoftwareGl) {
      this.frontDoorPivot.rotation.y = this.frontDoorOpen ? Math.PI * 0.48 : 0;
      this.patioDoorPanel.position.x = this.patioDoorOpen ? -0.32 : 0.375;
    }
    this.requestRender();
  }

  public toggleDoor(doorId: 'front' | 'patio') {
    this.setDoorState(doorId, doorId === 'front' ? !this.frontDoorOpen : !this.patioDoorOpen);
  }

  public setDoorsOpen(open: boolean) {
    this.frontDoorOpen = open;
    this.patioDoorOpen = open;
    this.callbacks.onDoorChange?.({ front: open, patio: open });
    if (this.isSoftwareGl) {
      this.frontDoorPivot.rotation.y = open ? Math.PI * 0.48 : 0;
      this.patioDoorPanel.position.x = open ? -0.32 : 0.375;
    }
    this.requestRender();
  }

  public setDimensionsVisible(visible: boolean) {
    this.dimensionOverlay.visible = visible;
    this.requestRender();
  }

  public setCeilingFansSpinning(spinning: boolean) {
    this.fansSpinning = spinning;
    this.requestRender();
  }

  public captureSnapshot(): string {
    if (this.composer && this.renderQuality === 'studio' && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    if (this.composer) {
      this.composer.dispose();
    }
    this.envRenderTarget.dispose();
    this.skyDome.material.dispose();
    this.skyDome.mesh.geometry.dispose();
    this.mats.dispose();
    this.textures.all.forEach((t) => t.dispose());

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
