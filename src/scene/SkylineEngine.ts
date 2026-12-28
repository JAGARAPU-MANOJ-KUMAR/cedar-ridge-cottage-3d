import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  PROJECTS,
  type DesignPreset,
  type ProjectId,
  type ProjectSpec,
  type SkyMood,
} from './catalog';
import { FINISH_PRESETS, computeSolarState } from './dimensions';
import { createProceduralTextures, type TextureBundle } from './textures';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { createPhysicalSkyDome, type SkyDomeHandle } from './shaders';
import { buildStructure } from './buildStructure';
import { buildRoof } from './buildRoof';
import { buildInterior } from './buildInterior';
import { buildLandscape } from './buildLandscape';
import {
  buildProjectModel,
  createConstructionRig,
  createFloorplateDrawer,
  type BuiltProject,
  type ConstructionRigHandle,
  type FloorplateDrawerHandle,
} from './buildSkylineWorld';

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

export class SkylineEngine {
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

  // Built projects cached inside one single live world
  private projectCache = new Map<ProjectId, BuiltProject>();
  private cottageGroup: THREE.Group;
  private cottageRoof: THREE.Group;
  private cottageLights: THREE.PointLight[] = [];
  private activeProjectId: ProjectId = 'aurelia-tower';
  private activeSpec: ProjectSpec = PROJECTS[0];

  // Shared interactive 3D overlays
  private floorHighlightBand: THREE.Mesh;
  private drawer: FloorplateDrawerHandle;
  private craneRig: ConstructionRigHandle;

  // State
  private selectedFloor = 24;
  private drawerOpen = false;
  private buildProgressPct = 100;
  private lightsOn = false;
  private sunHour = 13.5;
  private currentNightFactor = 0;
  private animClock = 0;
  private disposed = false;
  private frameId = 0;
  private lastTime = performance.now();
  private renderBusy = false;
  private renderDirty = false;
  private cottageRoofTargetY = 0;

  // Camera transition targets
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private drawerGoalZ = 0;

  constructor(container: HTMLElement) {
    this.container = container;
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
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#c8d9e6');
    this.scene.fog = new THREE.Fog('#c8d9e6', 75, 220);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.56;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 420);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 120;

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
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.44, 1.2));
      this.composer.addPass(new OutputPass());
    }

    // Physical GLSL Atmospheric Sky Dome scaled for skylines
    this.skyDome = createPhysicalSkyDome();
    this.skyDome.mesh.scale.setScalar(2.1);
    this.scene.add(this.skyDome.mesh);

    // Core Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#94bee3', '#495341', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff4e2', 2.25);
    this.sunLight.position.set(36, 48, 42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const sd = 42;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#adc8e4', 0.48);
    this.fillLight.position.set(-40, 22, 28);
    this.scene.add(this.fillLight);

    // Procedural PBR Texture Bundle (shared across villas, towers & cottage)
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.cottageMats = createMaterialLibrary(this.textures, FINISH_PRESETS[0], this.isSoftwareGl);

    // Build Cedar Ridge Cottage (preserved full-detail model!)
    this.cottageGroup = new THREE.Group();
    this.cottageGroup.name = 'Project_cedar-ridge';
    const structure = buildStructure(this.cottageMats);
    this.cottageRoof = buildRoof(this.cottageMats);
    const interior = buildInterior(this.cottageMats);
    const landscape = buildLandscape(this.cottageMats, this.textures, this.windTimeUniform);
    this.cottageGroup.add(structure.group, this.cottageRoof, interior.group, landscape);
    for (const lp of [...structure.porchLightPositions, ...interior.interiorLightPositions]) {
      const pl = new THREE.PointLight('#ffca7f', 0.15, 10, 1.6);
      pl.position.copy(lp);
      this.cottageGroup.add(pl);
      this.cottageLights.push(pl);
    }
    this.cottageGroup.visible = false;
    this.scene.add(this.cottageGroup);

    // Floor selection glowing highlight frame
    this.floorHighlightBand = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({
        color: '#46a6a0',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    this.floorHighlightBand.visible = false;
    this.scene.add(this.floorHighlightBand);

    // Shared slide-out furnished tower floorplate drawer
    this.drawer = createFloorplateDrawer();
    this.scene.add(this.drawer.group);

    // Shared animated construction tower crane rig
    this.craneRig = createConstructionRig();
    this.scene.add(this.craneRig.group);

    // Load initial hero skyline tower immediately
    this.selectProject('aurelia-tower', true);
    this.setSunHour(13.5);

    window.addEventListener('resize', this.handleResize);
    this.requestRender();
  }

  private getOrCreateProject(id: ProjectId): BuiltProject | null {
    if (id === 'cedar-ridge') return null;
    const existing = this.projectCache.get(id);
    if (existing) return existing;
    const spec = PROJECTS.find((p) => p.id === id)!;
    const built = buildProjectModel(spec, this.textures);
    built.group.visible = false;
    this.scene.add(built.group);
    this.projectCache.set(id, built);
    return built;
  }

  private fitCameraForAspect(pos: [number, number, number], target: [number, number, number]) {
    const aspect = Math.max(0.42, this.camera.aspect);
    const scale = aspect < 1 ? Math.min(2.15, 1.15 / aspect) : 1.0;
    const dx = pos[0] - target[0];
    const dy = pos[1] - target[1];
    const dz = pos[2] - target[2];
    const offsetTargetX = aspect >= 1.15 ? dx * 0.04 : 0;
    return {
      pos: new THREE.Vector3(target[0] + dx * scale, target[1] + dy * (0.7 + 0.3 * scale), target[2] + dz * scale),
      target: new THREE.Vector3(target[0] + offsetTargetX, target[1], target[2]),
    };
  }

  public selectProject(id: ProjectId, instant = false) {
    this.activeProjectId = id;
    this.activeSpec = PROJECTS.find((p) => p.id === id)!;
    this.drawerOpen = false;
    this.drawer.group.visible = false;
    this.floorHighlightBand.visible = false;
    this.craneRig.group.visible = false;
    this.buildProgressPct = 100;

    // Hide all cached projects
    this.projectCache.forEach((b) => {
      b.group.visible = false;
    });
    this.cottageGroup.visible = false;

    // Adjust fog range smoothly between metropolis skylines vs residential homes
    if (this.scene.fog instanceof THREE.Fog) {
      if (this.activeSpec.category === 'house') {
        this.scene.fog.near = 32;
        this.scene.fog.far = 112;
        this.sunLight.shadow.camera.left = -22;
        this.sunLight.shadow.camera.right = 22;
        this.sunLight.shadow.camera.top = 22;
        this.sunLight.shadow.camera.bottom = -22;
      } else {
        this.scene.fog.near = 82;
        this.scene.fog.far = 235;
        this.sunLight.shadow.camera.left = -48;
        this.sunLight.shadow.camera.right = 48;
        this.sunLight.shadow.camera.top = 48;
        this.sunLight.shadow.camera.bottom = -48;
      }
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    if (id === 'cedar-ridge') {
      this.cottageGroup.visible = true;
      this.cottageRoof.visible = true;
      this.cottageRoof.position.y = 0;
      this.cottageRoofTargetY = 0;
    } else {
      const built = this.getOrCreateProject(id)!;
      built.group.visible = true;
      built.floorSlices.forEach((s) => {
        s.visible = true;
      });
    }

    const fit = this.fitCameraForAspect(this.activeSpec.defaultCamera.pos, this.activeSpec.defaultCamera.target);
    if (instant || this.isSoftwareGl) {
      this.camera.position.copy(fit.pos);
      this.controls.target.copy(fit.target);
      this.camGoalPos = null;
      this.camGoalTarget = null;
      this.controls.update();
    } else {
      this.camGoalPos = fit.pos;
      this.camGoalTarget = fit.target;
    }
    this.requestRender();
  }

  public focusFloor(floor: number, slideOutDrawer: boolean) {
    this.selectedFloor = Math.max(1, Math.min(this.activeSpec.totalFloors, floor));
    this.drawerOpen = slideOutDrawer;
    this.craneRig.group.visible = false;

    if (this.activeProjectId === 'cedar-ridge') {
      this.floorHighlightBand.visible = false;
      this.drawer.group.visible = false;
      this.cottageRoofTargetY = slideOutDrawer ? 6.0 : 0;
      if (slideOutDrawer) {
        const fit = this.fitCameraForAspect([0.6, 12.2, 6.2], [0, 0.8, 0]);
        this.setGoal(fit.pos, fit.target);
      } else {
        const fit = this.fitCameraForAspect(this.activeSpec.defaultCamera.pos, this.activeSpec.defaultCamera.target);
        this.setGoal(fit.pos, fit.target);
      }
      this.requestRender();
      return;
    }

    const built = this.getOrCreateProject(this.activeProjectId)!;
    // Restore full floors when picking units
    built.floorSlices.forEach((s) => (s.visible = true));

    if (this.activeSpec.id === 'solstice-villa') {
      this.floorHighlightBand.visible = false;
      this.drawer.group.visible = slideOutDrawer;
      const fy = (this.selectedFloor - 1) * 3.1 + 0.5;
      this.drawer.group.position.set(0, fy, 0);
      this.drawerGoalZ = slideOutDrawer ? 12.5 : 0;
      if (slideOutDrawer) {
        const fit = this.fitCameraForAspect([14, fy + 13, 28], [0, fy, 11]);
        this.setGoal(fit.pos, fit.target);
      }
      this.requestRender();
      return;
    }

    const fy = built.podiumHeight + (this.selectedFloor - 1) * built.floorWorldStep + built.floorWorldStep * 0.5;
    const [fw, fd] = this.activeSpec.footprint;
    this.floorHighlightBand.scale.set(fw + 2.4, built.floorWorldStep * 1.15, fd + 2.4);
    this.floorHighlightBand.position.set(0, fy, 0);
    this.floorHighlightBand.visible = true;

    if (slideOutDrawer) {
      this.drawer.group.visible = true;
      this.drawer.group.position.set(0, fy, this.drawer.group.visible ? this.drawer.group.position.z : 0);
      this.drawerGoalZ = fd * 0.82 + 7.2;
      const fit = this.fitCameraForAspect([15, fy + 14.5, this.drawerGoalZ + 18.5], [0, fy, this.drawerGoalZ * 0.9]);
      this.setGoal(fit.pos, fit.target);
    } else {
      this.drawer.group.visible = false;
      this.drawerGoalZ = 0;
      const fit = this.fitCameraForAspect([fw * 2.2, fy + 9, fd * 3.1], [0, fy, 0]);
      this.setGoal(fit.pos, fit.target);
    }
    this.requestRender();
  }

  public setBuildProgress(pct: number) {
    this.buildProgressPct = Math.max(4, Math.min(100, pct));
    this.drawer.group.visible = false;
    this.floorHighlightBand.visible = false;

    if (this.activeProjectId === 'cedar-ridge') {
      this.cottageRoof.visible = this.buildProgressPct >= 75;
      this.cottageRoofTargetY = this.buildProgressPct >= 95 ? 0 : (1 - this.buildProgressPct / 100) * 5.0;
      this.craneRig.group.visible = false;
      this.requestRender();
      return;
    }

    const built = this.getOrCreateProject(this.activeProjectId)!;
    const count = built.floorSlices.length;
    const showCount = Math.max(1, Math.round((this.buildProgressPct / 100) * count));
    built.floorSlices.forEach((slice, idx) => {
      slice.visible = idx < showCount;
    });

    const curHeight = built.podiumHeight + Math.min(this.activeSpec.totalFloors, showCount) * built.floorWorldStep;
    this.craneRig.setProgress(this.buildProgressPct, built.totalHeight, this.activeSpec.footprint[0], this.activeSpec.footprint[1]);
    this.craneRig.group.position.y = Math.max(0, curHeight - 3);
    this.requestRender();
  }

  public applyDesignPreset(preset: DesignPreset, floorColor?: string, sofaColor?: string) {
    if (this.activeProjectId === 'cedar-ridge') {
      this.cottageMats.stucco.color.set(preset.facadeColor);
      this.cottageMats.gableStucco.color.set(preset.facadeColor);
      this.cottageMats.windowFrame.color.set(preset.accentColor);
      if (floorColor) this.cottageMats.oakFloor.color.set(floorColor);
      if (sofaColor) this.cottageMats.sofaFabric.color.set(sofaColor);
    } else {
      const built = this.getOrCreateProject(this.activeProjectId);
      if (built) {
        built.facadeMats.forEach((m) => m.color.set(preset.facadeColor));
        built.accentMats.forEach((m) => m.color.set(preset.accentColor));
      }
    }
    this.drawer.floorMat.color.set(floorColor ?? preset.floorColor);
    this.drawer.wallMat.color.set(preset.wallColor);
    this.drawer.sofaMat.color.set(sofaColor ?? preset.sofaColor);
    this.requestRender();
  }

  public setInteriorLights(on: boolean) {
    this.lightsOn = on;
    this.syncPracticalLights();
    this.requestRender();
  }

  private syncPracticalLights() {
    const isDark = this.currentNightFactor > 0.35;
    const emissiveBoost = this.lightsOn ? 1.55 : isDark ? 1.15 : 0.0;
    this.drawer.lightGlowMat.emissiveIntensity = this.lightsOn ? 2.2 : 0.25;
    this.drawer.pointLight.intensity = this.lightsOn || this.currentNightFactor > 0.45 ? 14 : 0;

    this.projectCache.forEach((built) => {
      built.glassMats.forEach((m) => {
        m.emissiveIntensity = emissiveBoost * 0.65;
      });
    });

    const cIntensity = this.lightsOn ? 3.2 : this.currentNightFactor > 0.45 ? 2.5 : 0.14;
    this.cottageLights.forEach((pl) => {
      pl.intensity = cIntensity;
    });
    this.cottageMats.setPracticalGlow(cIntensity);
  }

  public setSkyMood(mood: SkyMood) {
    const map: Record<SkyMood, number> = {
      morning: 7.8,
      daylight: 13.5,
      golden: 17.7,
      night: 20.4,
    };
    this.setSunHour(map[mood]);
  }

  public setSunHour(hour: number) {
    this.sunHour = hour;
    const s = computeSolarState(hour, 172);
    this.currentNightFactor = s.nightFactor;

    this.skyDome.uniforms.uTopColor.value.set(s.skyTop);
    this.skyDome.uniforms.uHorizonColor.value.set(s.skyHorizon);
    this.skyDome.uniforms.uSunColor.value.set(s.sunColor);

    this.scene.background = new THREE.Color(s.skyHorizon);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(s.fogColor);
    }

    const scale = 2.6;
    this.sunLight.position.set(s.sunPos[0] * scale, Math.max(8, s.sunPos[1] * scale), s.sunPos[2] * scale);
    this.sunLight.color.set(s.sunColor);
    this.sunLight.intensity = s.sunIntensity * 0.9;
    this.hemiLight.color.set(s.hemiSky);
    this.hemiLight.groundColor.set(s.hemiGround);
    this.hemiLight.intensity = s.hemiIntensity * 0.92;
    this.renderer.toneMappingExposure = s.exposure * 0.93;
    this.scene.environmentIntensity = s.envIntensity * 0.95;

    this.skyDome.update(this.animClock, this.sunLight.position, s.nightFactor);
    this.syncPracticalLights();
    this.requestRender();
    return s;
  }

  public setOverviewView() {
    this.drawerOpen = false;
    this.drawer.group.visible = false;
    this.floorHighlightBand.visible = false;
    this.craneRig.group.visible = false;
    if (this.activeProjectId === 'cedar-ridge') {
      this.cottageRoofTargetY = 0;
    } else {
      const built = this.projectCache.get(this.activeProjectId);
      built?.floorSlices.forEach((s) => (s.visible = true));
    }
    const fit = this.fitCameraForAspect(this.activeSpec.defaultCamera.pos, this.activeSpec.defaultCamera.target);
    this.setGoal(fit.pos, fit.target);
    this.requestRender();
  }

  private setGoal(pos: THREE.Vector3, target: THREE.Vector3) {
    if (this.isSoftwareGl) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.camGoalPos = null;
      this.camGoalTarget = null;
    } else {
      this.camGoalPos = pos;
      this.camGoalTarget = target;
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
        const built = this.projectCache.get(this.activeProjectId);
        built?.waterHandles.forEach((wh) => wh.update(this.animClock, this.sunLight.position, this.sunLight.color));
        if (this.craneRig.group.visible) {
          this.craneRig.jibPivot.rotation.y += dt * 0.22;
        }
        keepGoing = true;
      }

      // Smooth slide-out drawer animation
      if (this.drawer.group.visible && Math.abs(this.drawer.group.position.z - this.drawerGoalZ) > 0.04) {
        this.drawer.group.position.z = THREE.MathUtils.damp(this.drawer.group.position.z, this.drawerGoalZ, 6.2, dt);
        keepGoing = true;
      }

      // Smooth cottage roof lift animation
      if (Math.abs(this.cottageRoof.position.y - this.cottageRoofTargetY) > 0.03) {
        this.cottageRoof.position.y = THREE.MathUtils.damp(this.cottageRoof.position.y, this.cottageRoofTargetY, 6.5, dt);
        keepGoing = true;
      }
      this.cottageRoof.visible = this.cottageRoof.position.y < 5.2 && (this.activeProjectId !== 'cedar-ridge' || this.buildProgressPct >= 75);

      // Smooth camera transition
      if (this.camGoalPos && this.camGoalTarget) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, 5.8, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, 5.8, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, 5.8, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, 5.8, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, 5.8, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, 5.8, dt);
        if (this.camera.position.distanceTo(this.camGoalPos) < 0.08) {
          this.camera.position.copy(this.camGoalPos);
          this.controls.target.copy(this.camGoalTarget);
          this.camGoalPos = null;
          this.camGoalTarget = null;
        } else {
          keepGoing = true;
        }
      }

      if (this.controls.update() && !this.isSoftwareGl) keepGoing = true;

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
