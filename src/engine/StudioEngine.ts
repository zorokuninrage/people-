import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CastGroup,
  CharacterId,
  ExportOptions,
  getCastSpec,
  HERO_CAST_SPECS,
  isHeroCastId,
  isNpcCastId,
  LEAD_CAST_SPECS,
  NPC_CAST_SPECS,
  NpcCastId,
  NpcFabricSwatchId,
  NpcVariantConfig,
  PoseMode,
  PropId,
  ViewMode,
} from '../types/character';
import { updateCharacterAnimation } from './animator';
import { exportCharacterGlb, exportKazeGlb, exportStandalonePropGlb } from './exporter';
import {
  createContactShadowPlane,
  createHeightRulerTexture,
  createTurntableGridTexture,
} from './materials';
import { CharacterRigInstance, setRigJointHelpersVisible } from './rigBuilder';
import { attachPropToCharacter, buildHeroCharacter, detachPropFromCharacter } from '../cast/heroCast';
import { buildKaze, buildPino, KazeVehicleInstance } from '../cast/pinoAndKaze';
import { buildTownNpc, getDefaultNpcVariant, randomizeNpcVariant } from '../cast/townNpcs';
import { buildProp } from '../cast/props';

// Pre-allocated camera transition targets (zero-GC loop)
const _camGoalPos = new THREE.Vector3(0.9, 1.32, 3.25);
const _camGoalTarget = new THREE.Vector3(0, 0.94, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function createOvercastSkyPmrem(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 256;
  skyCanvas.height = 128;
  const ctx = skyCanvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#7c8fa3');
  grad.addColorStop(0.38, '#95a5b5');
  grad.addColorStop(0.52, '#a7b4bf');
  grad.addColorStop(0.62, '#5c646c');
  grad.addColorStop(1.0, '#2c3138');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const cloudGrad = ctx.createRadialGradient(128, 22, 6, 128, 22, 68);
  cloudGrad.addColorStop(0, 'rgba(225, 232, 238, 0.45)');
  cloudGrad.addColorStop(1, 'rgba(225, 232, 238, 0)');
  ctx.fillStyle = cloudGrad;
  ctx.fillRect(0, 0, 256, 95);

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }),
  );
  envScene.add(dome);

  const rt = pmrem.fromScene(envScene, 0.06);
  dome.geometry.dispose();
  (dome.material as THREE.Material).dispose();
  skyTex.dispose();
  pmrem.dispose();
  return rt.texture;
}

export interface StudioEngineCallbacks {
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class StudioEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private timer: THREE.Timer;
  private envMap: THREE.Texture;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private frameId = 0;
  private disposed = false;
  private cameraTransitionActive = false;

  // Stage elements (all excluded from GLB export)
  private stageGroup: THREE.Group;
  private singleRulerMesh: THREE.Mesh;
  private lineupRulerMesh: THREE.Mesh;
  private turntableRing: THREE.Mesh;

  // Cast, Vehicle & Prop instances
  private castMap = new Map<CharacterId, CharacterRigInstance>();
  private kazeInstance: KazeVehicleInstance | null = null;
  private npcVariants = new Map<NpcCastId, NpcVariantConfig>();
  private propContainer: THREE.Group;
  private activeStandaloneProp: THREE.Group | null = null;
  private propContactShadow: THREE.Mesh;

  // Live state mirrors
  private viewMode: ViewMode = 'single';
  private castGroup: CastGroup = 'hero';
  private activeCastId: CharacterId = 'CHAR_GUARD';
  private activePropId: PropId = 'PROP_RIFLE';
  private poseMode: PoseMode = 'idle';
  private isPlaying = true;
  private attachProp = true;
  private overridePropId: PropId | null = null;
  private showJoints = false;
  private animTimeSec = 0;

  private resizeObserver: ResizeObserver;
  private onContextLostHandler: (e: Event) => void;
  private onContextRestoredHandler: () => void;

  constructor(container: HTMLElement, callbacks?: StudioEngineCallbacks) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.timer = new THREE.Timer();

    // Seed default NPC variants cleanly
    for (const spec of NPC_CAST_SPECS) {
      const id = spec.id as NpcCastId;
      this.npcVariants.set(id, getDefaultNpcVariant(id));
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.onContextLostHandler = (e: Event) => {
      e.preventDefault();
      callbacks?.onContextLost?.();
    };
    this.onContextRestoredHandler = () => {
      callbacks?.onContextRestored?.();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostHandler);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredHandler);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#27313d');
    this.scene.fog = new THREE.FogExp2('#27313d', 0.048);

    this.envMap = createOvercastSkyPmrem(this.renderer);
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 0.58;

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.05, 60);
    this.camera.position.copy(_camGoalPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.45;
    this.controls.maxDistance = 14.0;
    this.controls.target.copy(_camGoalTarget);
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    const hemi = new THREE.HemisphereLight('#a9bfd4', '#383d44', 0.92);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2e0', 1.65);
    keyLight.position.set(3.4, 5.2, 4.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 16.0;
    keyLight.shadow.camera.left = -5.2;
    keyLight.shadow.camera.right = 5.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#9ec2e6', 0.85);
    rimLight.position.set(-3.8, 3.6, -4.4);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#c4d4e4', 0.42);
    fillLight.position.set(-4.0, 2.2, 2.8);
    this.scene.add(fillLight);

    this.stageGroup = new THREE.Group();
    this.stageGroup.name = 'StudioLookDevStage';
    this.stageGroup.userData.excludeFromGlbExport = true;
    this.scene.add(this.stageGroup);

    const gridTex = createTurntableGridTexture(this.maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    floorMesh.userData.excludeFromGlbExport = true;
    this.stageGroup.add(floorMesh);

    const ringGeo = new THREE.RingGeometry(0.68, 0.71, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#d9a45b',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.turntableRing = new THREE.Mesh(ringGeo, ringMat);
    this.turntableRing.position.y = 0.003;
    this.turntableRing.userData.excludeFromGlbExport = true;
    this.stageGroup.add(this.turntableRing);

    const singleRulerTex = createHeightRulerTexture(3.0, 2.2, this.maxAnisotropy);
    this.singleRulerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 2.2),
      new THREE.MeshBasicMaterial({
        map: singleRulerTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.singleRulerMesh.position.set(0, 1.1, -1.05);
    this.singleRulerMesh.userData.excludeFromGlbExport = true;
    this.stageGroup.add(this.singleRulerMesh);

    const lineupRulerTex = createHeightRulerTexture(10.8, 2.2, this.maxAnisotropy);
    this.lineupRulerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(10.8, 2.2),
      new THREE.MeshBasicMaterial({
        map: lineupRulerTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.lineupRulerMesh.position.set(0, 1.1, -1.05);
    this.lineupRulerMesh.visible = false;
    this.lineupRulerMesh.userData.excludeFromGlbExport = true;
    this.stageGroup.add(this.lineupRulerMesh);

    this.propContainer = new THREE.Group();
    this.propContainer.name = 'StandalonePropStage';
    this.propContainer.visible = false;
    this.scene.add(this.propContainer);

    this.propContactShadow = createContactShadowPlane(0.42, 0.24, 0.42);
    this.propContainer.add(this.propContactShadow);

    this.ensureCharacterBuilt(this.activeCastId);
    this.syncSceneLayout(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.tick();
  }

  private ensureKazeBuilt(): KazeVehicleInstance {
    if (!this.kazeInstance) {
      this.kazeInstance = buildKaze(this.maxAnisotropy);
      this.scene.add(this.kazeInstance.root);
    }
    return this.kazeInstance;
  }

  private ensureCharacterBuilt(id: CharacterId): CharacterRigInstance | null {
    if (id === 'CHAR_KAZE') {
      this.ensureKazeBuilt();
      return null;
    }
    let rig = this.castMap.get(id);
    if (!rig) {
      if (id === 'CHAR_PINO') {
        rig = buildPino(this.maxAnisotropy);
      } else if (isHeroCastId(id)) {
        rig = buildHeroCharacter(id, this.maxAnisotropy);
      } else if (isNpcCastId(id)) {
        const variant = this.npcVariants.get(id) ?? getDefaultNpcVariant(id);
        rig = buildTownNpc(id, variant, this.maxAnisotropy);
      } else {
        return null;
      }

      if (this.attachProp && rig.defaultPropId) {
        attachPropToCharacter(rig, rig.defaultPropId, rig.defaultHandSide, this.maxAnisotropy);
      }
      setRigJointHelpersVisible(rig, this.showJoints);
      this.scene.add(rig.root);
      this.castMap.set(id, rig);
    }
    return rig;
  }

  private rebuildNpcRig(id: NpcCastId, variant: NpcVariantConfig): void {
    this.npcVariants.set(id, variant);
    const old = this.castMap.get(id);
    if (old) {
      old.root.removeFromParent();
      old.dispose();
      this.castMap.delete(id);
    }
    this.ensureCharacterBuilt(id);
    this.syncSceneLayout(false);
  }

  private rebuildStandaloneProp(): void {
    if (this.activeStandaloneProp) {
      this.activeStandaloneProp.removeFromParent();
      this.disposeObjectTree(this.activeStandaloneProp);
      this.activeStandaloneProp = null;
    }
    const built = buildProp(this.activePropId, this.maxAnisotropy, true);
    this.activeStandaloneProp = built.group;
    this.propContainer.add(built.group);

    const box = new THREE.Box3().setFromObject(built.group);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    this.propContactShadow.scale.set(
      Math.max(0.45, sz.x * 1.4),
      1,
      Math.max(0.45, sz.z * 1.4),
    );
  }

  private hideAllCastAndVehicle(): void {
    this.castMap.forEach((rig) => {
      rig.root.visible = false;
    });
    if (this.kazeInstance) {
      this.kazeInstance.root.visible = false;
    }
  }

  private syncSceneLayout(snapCamera = false): void {
    const isLineup = this.viewMode === 'lineup';
    const isProp = this.viewMode === 'prop';

    this.singleRulerMesh.visible = this.viewMode === 'single';
    this.lineupRulerMesh.visible = isLineup;
    this.turntableRing.visible = !isLineup;
    this.propContainer.visible = isProp;

    this.hideAllCastAndVehicle();

    if (isProp) {
      this.rebuildStandaloneProp();
      const propBox = this.activeStandaloneProp
        ? new THREE.Box3().setFromObject(this.activeStandaloneProp)
        : new THREE.Box3(new THREE.Vector3(-0.2, 0, -0.2), new THREE.Vector3(0.2, 0.3, 0.2));
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      propBox.getSize(size);
      propBox.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.24);
      const dist = maxDim * 2.15;
      _camGoalTarget.set(0, Math.max(0.1, center.y), 0);
      _camGoalPos.set(dist * 0.45, center.y + dist * 0.32, dist * 0.96);
    } else if (isLineup) {
      if (this.castGroup === 'leads') {
        const pino = this.ensureCharacterBuilt('CHAR_PINO')!;
        const kaze = this.ensureKazeBuilt();
        pino.root.visible = true;
        pino.root.position.set(-0.95, 0, 0.15);
        pino.root.rotation.set(0, 0.18, 0);
        this.syncCharacterProp(pino, false);
        setRigJointHelpersVisible(pino, this.showJoints);

        kaze.root.visible = true;
        kaze.root.position.set(0.85, 0, -0.05);
        kaze.root.rotation.set(0, -Math.PI * 0.38, 0);

        _camGoalTarget.set(0, 0.85, 0);
        _camGoalPos.set(0.4, 1.38, 4.55);
      } else {
        const specs = this.castGroup === 'npc' ? NPC_CAST_SPECS : HERO_CAST_SPECS;
        const count = specs.length;
        const spacing = 1.5;
        const startX = -((count - 1) * spacing) * 0.5;

        specs.forEach((spec, idx) => {
          const rig = this.ensureCharacterBuilt(spec.id)!;
          rig.root.visible = true;
          rig.root.position.set(startX + idx * spacing, 0, 0);
          rig.root.rotation.set(0, 0, 0);
          this.syncCharacterProp(rig, false);
          setRigJointHelpersVisible(rig, this.showJoints);
        });

        _camGoalTarget.set(0, 0.94, 0);
        _camGoalPos.set(0, 1.44, this.castGroup === 'npc' ? 7.6 : 9.85);
      }
    } else {
      // Single Inspection View
      if (this.activeCastId === 'CHAR_KAZE') {
        const kaze = this.ensureKazeBuilt();
        kaze.root.visible = true;
        kaze.root.position.set(0, 0, 0);
        kaze.root.rotation.set(0, Math.PI * 0.36, 0);
        _camGoalTarget.set(0, 0.62, 0);
        _camGoalPos.set(1.65, 1.18, 2.75);
      } else {
        const activeRig = this.ensureCharacterBuilt(this.activeCastId)!;
        activeRig.root.visible = true;
        activeRig.root.position.set(0, 0, 0);
        activeRig.root.rotation.set(0, 0, 0);
        this.syncCharacterProp(activeRig, true);
        setRigJointHelpersVisible(activeRig, this.showJoints);

        const spec = getCastSpec(this.activeCastId);
        _camGoalTarget.set(0, spec.heightM * 0.52, 0);
        _camGoalPos.set(0.86, spec.heightM * 0.68, 3.15);
      }
    }

    if (snapCamera) {
      this.camera.position.copy(_camGoalPos);
      this.controls.target.copy(_camGoalTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
  }

  private syncCharacterProp(rig: CharacterRigInstance, allowOverride: boolean): void {
    if (!this.attachProp) {
      detachPropFromCharacter(rig);
      return;
    }
    const desiredProp = allowOverride && this.overridePropId ? this.overridePropId : rig.defaultPropId;
    if (!desiredProp) {
      detachPropFromCharacter(rig);
      return;
    }

    const handSide =
      desiredProp === 'PROP_RIFLE'
        ? 'twoHanded'
        : desiredProp === 'PROP_CROWBAR' || desiredProp === 'PROP_BROOM'
          ? 'right'
          : desiredProp === 'PROP_CRATE' || desiredProp === 'PROP_BASKET'
            ? 'left'
            : rig.defaultHandSide === 'twoHanded' || rig.defaultHandSide === 'none'
              ? 'left'
              : rig.defaultHandSide;

    if (rig.attachedPropId !== desiredProp) {
      attachPropToCharacter(rig, desiredProp, handSide, this.maxAnisotropy);
    }
  }

  // ============================================================================
  // Public State Control Methods
  // ============================================================================

  public setViewMode(mode: ViewMode): void {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    this.syncSceneLayout(false);
  }

  public setCastGroup(group: CastGroup): void {
    this.castGroup = group;
    const groupList =
      group === 'leads' ? LEAD_CAST_SPECS : group === 'npc' ? NPC_CAST_SPECS : HERO_CAST_SPECS;
    if (!groupList.some((c) => c.id === this.activeCastId)) {
      this.activeCastId = groupList[0].id;
      this.overridePropId = null;
    }
    if (this.viewMode === 'prop') {
      this.viewMode = 'single';
    }
    this.syncSceneLayout(false);
  }

  public setActiveCast(id: CharacterId): void {
    const spec = getCastSpec(id);
    this.castGroup = spec.group;
    this.activeCastId = id;
    this.overridePropId = null;
    if (this.viewMode !== 'single') {
      this.viewMode = 'single';
    }
    this.syncSceneLayout(false);
  }

  public setActiveProp(id: PropId): void {
    this.activePropId = id;
    if (this.viewMode !== 'prop') {
      this.viewMode = 'prop';
    }
    this.syncSceneLayout(false);
  }

  public setNpcSwatch(id: NpcCastId, swatchId: NpcFabricSwatchId): NpcVariantConfig {
    const cur = this.npcVariants.get(id) ?? getDefaultNpcVariant(id);
    const next: NpcVariantConfig = { ...cur, swatchId };
    this.rebuildNpcRig(id, next);
    return next;
  }

  public randomizeNpc(id: NpcCastId, nextSeed: number): NpcVariantConfig {
    const next = randomizeNpcVariant(nextSeed);
    this.rebuildNpcRig(id, next);
    return next;
  }

  public getNpcVariant(id: NpcCastId): NpcVariantConfig {
    return this.npcVariants.get(id) ?? getDefaultNpcVariant(id);
  }

  public setPoseMode(mode: PoseMode): void {
    this.poseMode = mode;
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
  }

  public setAttachProp(attach: boolean): void {
    this.attachProp = attach;
    this.castMap.forEach((rig) => {
      if (rig.root.visible) {
        this.syncCharacterProp(rig, this.viewMode === 'single');
      }
    });
  }

  public setOverrideProp(propId: PropId | null): void {
    this.overridePropId = propId;
    const rig = this.castMap.get(this.activeCastId);
    if (rig && this.viewMode === 'single') {
      this.syncCharacterProp(rig, true);
    }
  }

  public setShowJoints(show: boolean): void {
    this.showJoints = show;
    this.castMap.forEach((rig) => setRigJointHelpersVisible(rig, show));
  }

  public resetCamera(): void {
    this.syncSceneLayout(false);
  }

  public async exportActiveGlb(options: ExportOptions): Promise<string> {
    if (this.viewMode === 'prop' && this.activeStandaloneProp) {
      return exportStandalonePropGlb(this.activeStandaloneProp, this.activePropId);
    }
    if (this.activeCastId === 'CHAR_KAZE') {
      const kaze = this.ensureKazeBuilt();
      return exportKazeGlb(kaze, options, this.poseMode, this.animTimeSec);
    }
    const rig = this.ensureCharacterBuilt(this.activeCastId)!;
    const variantSuffix = isNpcCastId(this.activeCastId)
      ? `${this.getNpcVariant(this.activeCastId).swatchId}_v${this.getNpcVariant(this.activeCastId).hatVariant}`
      : '';
    return exportCharacterGlb(rig, options, this.poseMode, this.animTimeSec, variantSuffix);
  }

  // ============================================================================
  // Frame Loop & Software WebGL Fence Pacing (Rule #11)
  // ============================================================================

  private afterDraw(cb: () => void): void {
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

  private tick = (): void => {
    if (this.disposed) return;

    this.timer.update();
    const rawDelta = this.timer.getDelta();
    const dt = Math.min(rawDelta, 0.1);

    if (this.isPlaying) {
      this.animTimeSec += dt;
    }

    if (this.viewMode === 'prop') {
      if (this.activeStandaloneProp && this.isPlaying) {
        this.activeStandaloneProp.rotation.y += dt * 0.42;
      }
    } else {
      this.castMap.forEach((rig) => {
        if (rig.root.visible) {
          updateCharacterAnimation(rig, this.poseMode, this.animTimeSec);
        }
      });
      if (this.kazeInstance && this.kazeInstance.root.visible) {
        this.kazeInstance.updateAnimation(this.poseMode, this.animTimeSec);
      }
    }

    if (this.cameraTransitionActive) {
      const dampLambda = 7.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, dampLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, dampLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, dampLambda, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, dampLambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, dampLambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, dampLambda, dt);

      if (
        this.camera.position.distanceToSquared(_camGoalPos) < 0.0004 &&
        this.controls.target.distanceToSquared(_camGoalTarget) < 0.0004
      ) {
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        seenGeo.add(obj.geometry);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          seenMat.add(m);
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) seenTex.add(std.map);
          if (std.normalMap) seenTex.add(std.normalMap);
          if (std.roughnessMap) seenTex.add(std.roughnessMap);
        }
      }
    });
    seenGeo.forEach((g) => g.dispose());
    seenMat.forEach((m) => m.dispose());
    seenTex.forEach((t) => t.dispose());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostHandler);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredHandler);

    this.castMap.forEach((rig) => rig.dispose());
    this.castMap.clear();
    if (this.kazeInstance) {
      this.kazeInstance.dispose();
      this.kazeInstance = null;
    }
    if (this.activeStandaloneProp) {
      this.disposeObjectTree(this.activeStandaloneProp);
    }
    this.disposeObjectTree(this.stageGroup);
    this.disposeObjectTree(this.propContactShadow);
    this.envMap.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
