import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BUILDINGS,
  OFFICIALS,
  canMoveBuildingAt,
  canPlaceBuildingAt,
  getBuildingSynergy,
} from '../cityData';
import {
  CITY_GRID_SIZE,
  type CityBuildingType,
  type CityState,
  type OfficialId,
  type OfficialState,
  type TimeOfDay,
} from '../cityTypes';
import type { ArmyCounts, TerrainKind, UnitClass, WeatherKind } from '../conquestTypes';
import {
  _v3a,
  addVoxelBox,
  afterDraw,
  createVoxelRenderer,
  createVoxelWeather,
  disposeObject3D,
  getSharedBoxGeometry,
  getVoxelMaterial,
  type FlutterBannerHandle,
  type VoxelRendererBundle,
  type VoxelWeatherKind,
} from './voxelCore';
import {
  animateHumanoid,
  buildCitizenVoxel,
  buildCityBuildingVoxel,
  buildCypressVoxel,
  buildOfficialVoxel,
  buildPalmTreeVoxel,
  buildPrinceVoxel,
  buildUnitVoxel,
  type HumanoidRig,
} from './voxelModels';

const CELL = 2;
const HALF_SPAN = (CITY_GRID_SIZE * CELL) / 2;

function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: -HALF_SPAN + (gx + 0.5) * CELL,
    z: -HALF_SPAN + (gz + 0.5) * CELL,
  };
}

function worldToGrid(x: number, z: number): { gx: number; gz: number } {
  return {
    gx: Math.floor((x + HALF_SPAN) / CELL),
    gz: Math.floor((z + HALF_SPAN) / CELL),
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function isTypingTarget(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

interface BuildingVisual {
  id: string;
  key: string;
  gx: number;
  gz: number;
  group: THREE.Group;
  banners: FlutterBannerHandle[];
  windowMeshes: THREE.Mesh[];
  spawnAge: number;
}

interface Agent3D {
  rig: HumanoidRig;
  kind: 'citizen' | 'official' | 'soldier';
  officialId?: OfficialId;
  x: number;
  z: number;
  tx: number;
  tz: number;
  speed: number;
  phase: number;
  atkCd: number;
}

interface TradeCart3D {
  mesh: THREE.Group;
  gx: number;
  gz: number;
  ngx: number;
  ngz: number;
  t: number;
  speed: number;
  prevKey: string;
}

interface Raider3D {
  rig: HumanoidRig;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  atkCd: number;
  hurtTimer: number;
  phase: number;
}

interface Arrow3D {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  target: Raider3D;
  dmg: number;
  life: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

const CITIZEN_GREETINGS = [
  'Peace upon your crown, Prince!',
  'The bazaar bustles with saffron today.',
  'Our fountains keep the courtyard cool.',
  'May ABSaras endure a thousand springs.',
  'New artisans arrived by the south road.',
  'The watchtowers make our nights safe.',
];

export type CityBuilderTool = CityBuildingType | 'select' | 'demolish' | 'move';
export type CityCameraPreset = 'overview' | 'isometric' | 'street' | 'walk';

export interface CityHoverInfo {
  gx: number;
  gz: number;
  buildingId: string | null;
  synergyLabels: string[];
  valid: boolean;
  reason?: string;
}

export interface CityBuilderCallbacks {
  onTileAction: (gx: number, gz: number) => void;
  onHoverChange?: (info: CityHoverInfo | null) => void;
  onRaidComplete?: (result: { victory: boolean; isDrill: boolean }) => void;
  onRaidHpChange?: (active: boolean, hp: number, maxHp: number, remaining: number) => void;
  onWalkGreet?: (message: string) => void;
}

export class CityBuilder3D {
  private bundle: VoxelRendererBundle | null;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private sunMoonDisc: THREE.Mesh | null = null;
  private terrainGroup = new THREE.Group();
  private buildingsGroup = new THREE.Group();
  private agentsGroup = new THREE.Group();
  private cartsGroup = new THREE.Group();
  private raidersGroup = new THREE.Group();
  private arrowsGroup = new THREE.Group();
  private burstsGroup = new THREE.Group();
  private groundPlane: THREE.Mesh;
  private ghostGroup = new THREE.Group();
  private hoverTile: THREE.Mesh;
  private selectionTile: THREE.Mesh;
  private synergyRings: THREE.Mesh[] = [];
  private synergyRingGeo: THREE.RingGeometry;
  private clouds: Array<{ mesh: THREE.Group; speed: number }> = [];
  private cloudMat: THREE.MeshBasicMaterial;
  private coastBoat: THREE.Group | null = null;
  private buildingVisuals = new Map<string, BuildingVisual>();
  private agents: Agent3D[] = [];
  private agentSignature = '';
  private carts: TradeCart3D[] = [];
  private cartRoadSig = '';
  private raiders: Raider3D[] = [];
  private arrows: Arrow3D[] = [];
  private towerCooldowns = new Map<string, number>();
  private raidActive = false;
  private raidIsDrill = false;
  private raidPalaceHp = 100;
  private raidMaxHp = 100;
  private bursts: BurstParticle[] = [];
  private popups: FloatingPopup[] = [];
  private currentBiome: TerrainKind = 'oasis';
  private timeOfDay: TimeOfDay = 'day';
  private weatherKind: VoxelWeatherKind = 'clear';
  private weather: ReturnType<typeof createVoxelWeather>;
  private city: CityState;
  private officials: OfficialState[] = [];
  private army: ArmyCounts = { swordsman: 0, archer: 0, shieldbearer: 0, cavalry: 0, catapult: 0 };
  private armorTier = 0;
  private cityDefense = 100;
  private activeTool: CityBuilderTool = 'select';
  private ghostType: CityBuildingType | null = null;
  private ghostRotation: 0 | 1 | 2 | 3 = 0;
  private selectedBuildingId: string | null = null;
  private movingBuildingId: string | null = null;
  private hoverCell: { gx: number; gz: number } | null = null;
  private lastHoverKey = '';
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private downPos = { x: 0, y: 0 };
  private isDraggingPaint = false;
  private lastPaintedKey = '';
  private flyPos: THREE.Vector3 | null = null;
  private flyTarget: THREE.Vector3 | null = null;
  private walkMode = false;
  private princeRig: HumanoidRig | null = null;
  private princeArmorBuilt = -1;
  private princePos = new THREE.Vector3(0, 0.08, 4);
  private princeVelY = 0;
  private princeYaw = 0;
  private princeSlashTimer = 0;
  private princeGreetCd = 0;
  private keys = new Set<string>();
  private cancelNext: (() => void) | null = null;
  private disposed = false;
  private lastTs = 0;
  private elapsed = 0;
  private resizeObs: ResizeObserver | null = null;
  private arrowGeo: THREE.BoxGeometry;
  private arrowMat: THREE.MeshBasicMaterial;
  private greetIndex = 0;

  constructor(
    private container: HTMLElement,
    initialCity: CityState,
    biome: TerrainKind,
    private callbacks: CityBuilderCallbacks,
    private labelCanvas: HTMLCanvasElement | null = null,
  ) {
    this.city = initialCity;
    this.currentBiome = biome;

    this.bundle = createVoxelRenderer(container, {
      antialias: false,
      shadows: true,
      bgColor: 0x6ea0b8,
      exposure: 1.08,
      fogColor: 0xb9c9c8,
      fogNear: 46,
      fogFar: 138,
    });

    const w = Math.max(1, container.clientWidth || 1000);
    const h = Math.max(1, container.clientHeight || 620);
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.3, 240);
    this.camera.position.set(22, 22, 24);

    this.weather = createVoxelWeather(this.bundle?.isSoftwareGl ? 110 : 240);

    this.cloudMat = new THREE.MeshBasicMaterial({ color: 0xf4efe6, transparent: true, opacity: 0.62 });
    this.cloudMat.userData.shared = true;

    this.arrowGeo = new THREE.BoxGeometry(0.12, 0.12, 0.72);
    this.arrowGeo.userData.shared = true;
    this.arrowMat = new THREE.MeshBasicMaterial({ color: '#FFE07A' });
    this.arrowMat.userData.shared = true;

    this.groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_GRID_SIZE * CELL, CITY_GRID_SIZE * CELL),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.groundPlane.rotation.x = -Math.PI / 2;

    this.hoverTile = new THREE.Mesh(
      new THREE.PlaneGeometry(CELL - 0.08, CELL - 0.08),
      new THREE.MeshBasicMaterial({ color: '#62E2DA', transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
    );
    this.hoverTile.rotation.x = -Math.PI / 2;
    this.hoverTile.position.y = 0.04;
    this.hoverTile.visible = false;

    this.selectionTile = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.25, 4),
      new THREE.MeshBasicMaterial({ color: '#F5C45E', transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    this.selectionTile.rotation.x = -Math.PI / 2;
    this.selectionTile.rotation.z = Math.PI / 4;
    this.selectionTile.position.y = 0.08;
    this.selectionTile.visible = false;

    this.synergyRingGeo = new THREE.RingGeometry(0.86, 1.18, 4);
    this.synergyRingGeo.userData.shared = true;
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        this.synergyRingGeo,
        new THREE.MeshBasicMaterial({
          color: '#62E2DA',
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      r.rotation.x = -Math.PI / 2;
      r.rotation.z = Math.PI / 4;
      r.position.y = 0.09;
      r.visible = false;
      this.synergyRings.push(r);
    }

    if (this.bundle) {
      const scene = this.bundle.scene;
      this.hemiLight = new THREE.HemisphereLight(0xfff0d4, 0x504030, 1.0);
      scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xffe1b0, 2.1);
      this.sunLight.position.set(24, 38, 22);
      this.sunLight.castShadow = !this.bundle.isSoftwareGl;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 4;
      this.sunLight.shadow.camera.far = 110;
      const d = 26;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
      scene.add(this.sunLight);

      this.rimLight = new THREE.DirectionalLight(0x88c8eb, 0.52);
      this.rimLight.position.set(-24, 18, -22);
      scene.add(this.rimLight);

      this.sunMoonDisc = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 5.6, 1.1),
        new THREE.MeshBasicMaterial({ color: '#FFF0B8', fog: false }),
      );
      scene.add(this.sunMoonDisc);

      // Drifting blocky voxel clouds
      const cloudSpecs: Array<[number, number, number, number, number]> = [
        [-38, 22, -18, 1.25, 0.72],
        [-14, 24.5, 10, 1.05, 0.56],
        [8, 21.5, -26, 1.4, 0.64],
        [24, 25, 4, 1.0, 0.5],
        [-2, 22.8, 26, 1.15, 0.58],
        [40, 23.2, -12, 1.1, 0.66],
      ];
      for (const [cx, cy, cz, sc, speed] of cloudSpecs) {
        const cg = new THREE.Group();
        addVoxelBox(cg, 6.2, 0.95, 2.8, 0, 0, 0, this.cloudMat, false, false);
        addVoxelBox(cg, 3.6, 0.85, 2.2, -1.0, 0.85, 0.1, this.cloudMat, false, false);
        addVoxelBox(cg, 2.8, 0.72, 1.8, 1.4, 0.78, -0.1, this.cloudMat, false, false);
        cg.scale.setScalar(sc);
        cg.position.set(cx, cy, cz);
        scene.add(cg);
        this.clouds.push({ mesh: cg, speed });
      }

      scene.add(
        this.terrainGroup,
        this.buildingsGroup,
        this.agentsGroup,
        this.cartsGroup,
        this.raidersGroup,
        this.arrowsGroup,
        this.burstsGroup,
        this.groundPlane,
        this.hoverTile,
        this.selectionTile,
        this.ghostGroup,
        ...this.synergyRings,
      );
      scene.add(this.weather.points);

      this.controls = new OrbitControls(this.camera, this.bundle.renderer.domElement);
      this.controls.enableDamping = !this.bundle.isSoftwareGl;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 8;
      this.controls.maxDistance = 62;
      this.controls.maxPolarAngle = Math.PI * 0.46;
      this.controls.minPolarAngle = 0.25;
      this.controls.target.set(0, 0.8, 0);
      this.controls.addEventListener('start', () => {
        this.flyPos = null;
        this.flyTarget = null;
      });
      this.controls.update();

      this.rebuildTerrain(biome);
      this.applyTimeOfDay('day');

      const dom = this.bundle.renderer.domElement;
      dom.addEventListener('pointerdown', this.onPointerDown);
      dom.addEventListener('pointermove', this.onPointerMove);
      dom.addEventListener('pointerup', this.onPointerUp);
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
      this.resizeObs = new ResizeObserver(() => this.handleResize());
      this.resizeObs.observe(container);
      this.handleResize();

      this.lastTs = performance.now();
      this.tick(this.lastTs);
    }
  }

  public isReady(): boolean {
    return this.bundle !== null;
  }

  public isRaidActive(): boolean {
    return this.raidActive;
  }

  public isWalkMode(): boolean {
    return this.walkMode;
  }

  public setCameraPreset(preset: CityCameraPreset) {
    if (preset === 'walk') {
      this.setWalkMode(true);
      return;
    }
    if (this.walkMode) this.setWalkMode(false);
    if (preset === 'overview') {
      this.flyPos = new THREE.Vector3(0, 38, 28);
      this.flyTarget = new THREE.Vector3(0, 0.5, 0);
    } else if (preset === 'isometric') {
      this.flyPos = new THREE.Vector3(22, 22, 24);
      this.flyTarget = new THREE.Vector3(0, 0.8, 0);
    } else {
      const palace = this.city.buildings.find((b) => b.type === 'palace');
      const p = palace ? gridToWorld(palace.gx, palace.gz) : { x: 0, z: 0 };
      this.flyPos = new THREE.Vector3(p.x + 8, 6.5, p.z + 10);
      this.flyTarget = new THREE.Vector3(p.x, 1.4, p.z);
    }
  }

  public setWalkMode(enabled: boolean) {
    if (!this.bundle || this.walkMode === enabled) return;
    this.walkMode = enabled;
    if (enabled) {
      if (this.controls) this.controls.enabled = false;
      this.flyPos = null;
      this.flyTarget = null;
      this.hoverTile.visible = false;
      this.ghostGroup.visible = false;
      this.hideSynergyRings();
      this.ensurePrinceRig();
      const palace = this.city.buildings.find((b) => b.type === 'palace');
      const spawn = palace ? gridToWorld(palace.gx, Math.min(CITY_GRID_SIZE - 1, palace.gz + 1)) : { x: 0, z: 4 };
      this.princePos.set(spawn.x, 0.08, spawn.z);
      this.princeVelY = 0;
      this.princeYaw = 0;
      if (this.princeRig) {
        this.princeRig.root.visible = true;
        this.princeRig.root.position.copy(this.princePos);
      }
      this.spawnPopupWorld(spawn.x, 2.2, spawn.z, 'Walk Mode: WASD · Space Slash · E Greet', '#62E2DA', 2.2);
    } else {
      if (this.princeRig) this.princeRig.root.visible = false;
      if (this.controls) {
        this.controls.enabled = true;
        this.controls.target.set(this.princePos.x, 0.8, this.princePos.z);
      }
      this.flyPos = new THREE.Vector3(this.princePos.x + 18, 20, this.princePos.z + 20);
      this.flyTarget = new THREE.Vector3(this.princePos.x, 0.8, this.princePos.z);
    }
  }

  private ensurePrinceRig() {
    if (!this.bundle) return;
    if (this.princeRig && this.princeArmorBuilt === this.armorTier) return;
    if (this.princeRig) {
      this.bundle.scene.remove(this.princeRig.root);
      disposeObject3D(this.princeRig.root);
    }
    this.princeRig = buildPrinceVoxel(this.armorTier, '#F2C16B');
    this.princeRig.root.scale.setScalar(0.56);
    this.princeRig.root.visible = this.walkMode;
    this.bundle.scene.add(this.princeRig.root);
    this.princeArmorBuilt = this.armorTier;
  }

  public spawnFloatingText(gx: number, gz: number, text: string, color = '#F5ECE0', yOffset = 2.6) {
    const pos = gridToWorld(gx, gz);
    this.spawnPopupWorld(pos.x, yOffset, pos.z, text, color, 1.5);
  }

  private spawnPopupWorld(x: number, y: number, z: number, text: string, color: string, duration = 1.45) {
    this.popups.push({ x, y, z, text, color, age: 0, duration });
    if (this.popups.length > 24) this.popups.shift();
  }

  public spawnBurst(gx: number, gz: number, colorHex = '#E8C58E', count = 12) {
    const pos = gridToWorld(gx, gz);
    this.spawnBurstWorld(pos.x, 0.8, pos.z, colorHex, count);
  }

  private spawnBurstWorld(x: number, y: number, z: number, colorHex: string, count = 10) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(getSharedBoxGeometry(), mat.clone());
      const sz = 0.14 + Math.random() * 0.14;
      mesh.scale.setScalar(sz);
      mesh.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
      this.burstsGroup.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.bursts.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 2.6 + Math.random() * 3.4,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.32,
      });
    }
    mat.dispose();
  }

  public startRaidWave(raiderCount = 5, bannerColor = '#C93B3B', accentColor = '#F2C16B', isDrill = false) {
    if (this.raidActive || !this.bundle) return;
    this.clearRaidEntities();
    this.raidActive = true;
    this.raidIsDrill = isDrill;
    this.raidMaxHp = 100;
    this.raidPalaceHp = 100;
    this.towerCooldowns.clear();

    const side = Math.floor(Math.random() * 4);
    const classes: UnitClass[] = ['swordsman', 'shieldbearer', 'archer', 'swordsman'];
    for (let i = 0; i < raiderCount; i++) {
      const cls = classes[i % classes.length];
      const rig = buildUnitVoxel(cls, 'enemy', bannerColor, accentColor);
      rig.root.scale.setScalar(0.52);
      const spread = (i - (raiderCount - 1) * 0.5) * 2.4;
      let rx = 0;
      let rz = 0;
      if (side === 0) { rx = -HALF_SPAN - 1.2; rz = spread; }
      else if (side === 1) { rx = HALF_SPAN + 1.2; rz = spread; }
      else if (side === 2) { rx = spread; rz = -HALF_SPAN - 1.2; }
      else { rx = spread; rz = HALF_SPAN + 1.2; }
      rig.root.position.set(rx, 0.1, rz);
      this.raidersGroup.add(rig.root);
      const maxHp = (isDrill ? 62 : 80) + (i % 3) * 16;
      this.raiders.push({
        rig,
        x: rx,
        z: rz,
        hp: maxHp,
        maxHp,
        speed: cls === 'shieldbearer' ? 1.35 : 1.75 + (i % 2) * 0.25,
        atkCd: 0.6,
        hurtTimer: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const palace = this.city.buildings.find((b) => b.type === 'palace');
    if (palace) {
      this.spawnFloatingText(palace.gx, palace.gz, isDrill ? 'Raid Drill Begun!' : 'Raiders at the Gates!', '#FF6B6B', 3.8);
    }
    this.callbacks.onRaidHpChange?.(true, this.raidPalaceHp, this.raidMaxHp, this.raiders.length);
  }

  private clearRaidEntities() {
    disposeObject3D(this.raidersGroup);
    this.raidersGroup.clear();
    this.raiders = [];
    for (const a of this.arrows) this.arrowsGroup.remove(a.mesh);
    this.arrows = [];
  }

  public sync(params: {
    city: CityState;
    biome: TerrainKind;
    officials: OfficialState[];
    army: ArmyCounts;
    armorTier?: number;
    cityDefense?: number;
    activeTool: CityBuilderTool;
    rotation: 0 | 1 | 2 | 3;
    selectedBuildingId: string | null;
    movingBuildingId?: string | null;
    timeOfDay: TimeOfDay;
    weather: WeatherKind;
  }) {
    const cityChanged = params.city.kingdomId !== this.city.kingdomId;
    this.city = params.city;
    this.officials = params.officials;
    this.army = params.army;
    this.armorTier = params.armorTier ?? 0;
    this.cityDefense = params.cityDefense ?? 100;
    this.activeTool = params.activeTool;
    this.ghostRotation = params.rotation;
    this.selectedBuildingId = params.selectedBuildingId;
    this.movingBuildingId = params.movingBuildingId ?? null;
    this.weatherKind = params.weather as VoxelWeatherKind;

    if (cityChanged && this.raidActive) {
      this.raidActive = false;
      this.clearRaidEntities();
      this.callbacks.onRaidHpChange?.(false, 100, 100, 0);
    }

    if (params.biome !== this.currentBiome) {
      this.currentBiome = params.biome;
      this.rebuildTerrain(params.biome);
      for (const v of this.buildingVisuals.values()) {
        this.buildingsGroup.remove(v.group);
        disposeObject3D(v.group);
      }
      this.buildingVisuals.clear();
    }

    if (params.timeOfDay !== this.timeOfDay) {
      this.timeOfDay = params.timeOfDay;
      this.applyTimeOfDay(params.timeOfDay);
    }

    if (this.walkMode) this.ensurePrinceRig();

    this.syncBuildings();
    this.syncAgents();
    this.syncTradeCarts();
    this.syncSelectionRing();
    this.syncGhost();
    this.refreshSynergyHighlight();
  }

  private applyTimeOfDay(tod: TimeOfDay) {
    if (!this.bundle || !this.hemiLight || !this.sunLight) return;
    const scene = this.bundle.scene;
    let winGlow = 0.25;
    if (tod === 'day') {
      scene.background = new THREE.Color(0x76a8c0);
      scene.fog = new THREE.Fog(0xc6d3cf, 48, 138);
      this.hemiLight.color.set(0xfff2dc);
      this.hemiLight.groundColor.set(0x5e4a36);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.set(0xffe4b8);
      this.sunLight.intensity = 2.1;
      this.sunLight.position.set(24, 38, 22);
      if (this.sunMoonDisc) {
        this.sunMoonDisc.position.set(42, 60, -48);
        (this.sunMoonDisc.material as THREE.MeshBasicMaterial).color.set('#FFF2BE');
      }
      winGlow = 0.18;
    } else if (tod === 'dusk') {
      scene.background = new THREE.Color(0x3a2220);
      scene.fog = new THREE.Fog(0x523026, 40, 122);
      this.hemiLight.color.set(0xffbe88);
      this.hemiLight.groundColor.set(0x2d2233);
      this.hemiLight.intensity = 0.82;
      this.sunLight.color.set(0xff944d);
      this.sunLight.intensity = 1.9;
      this.sunLight.position.set(32, 16, 18);
      if (this.sunMoonDisc) {
        this.sunMoonDisc.position.set(58, 26, -42);
        (this.sunMoonDisc.material as THREE.MeshBasicMaterial).color.set('#FF8B42');
      }
      winGlow = 1.35;
    } else {
      scene.background = new THREE.Color(0x101828);
      scene.fog = new THREE.Fog(0x141d30, 34, 108);
      this.hemiLight.color.set(0x6e8ec4);
      this.hemiLight.groundColor.set(0x141018);
      this.hemiLight.intensity = 0.55;
      this.sunLight.color.set(0x9ec0f5);
      this.sunLight.intensity = 0.9;
      this.sunLight.position.set(-20, 30, -16);
      if (this.sunMoonDisc) {
        this.sunMoonDisc.position.set(-46, 52, -52);
        (this.sunMoonDisc.material as THREE.MeshBasicMaterial).color.set('#D8E8FF');
      }
      winGlow = 2.2;
    }
    this.sunMoonDisc?.lookAt(0, 0, 0);
    for (const v of this.buildingVisuals.values()) {
      for (const wm of v.windowMeshes) {
        (wm.material as THREE.MeshStandardMaterial).emissiveIntensity = winGlow;
      }
    }
  }

  private rebuildTerrain(biome: TerrainKind) {
    disposeObject3D(this.terrainGroup);
    this.terrainGroup.clear();
    this.coastBoat = null;

    const groundHex =
      biome === 'garden'
        ? '#6D9E58'
        : biome === 'steppe'
          ? '#96A05C'
          : biome === 'foundry'
            ? '#6D5446'
            : biome === 'mountain'
              ? '#8B8279'
              : biome === 'snow'
                ? '#DCE8F2'
                : biome === 'coast'
                  ? '#D4BA8A'
                  : '#C99E6B';
    const pattern =
      biome === 'garden' || biome === 'steppe'
        ? 'grass'
        : biome === 'foundry'
          ? 'ash'
          : biome === 'snow'
            ? 'snow'
            : biome === 'mountain'
              ? 'stone'
              : 'sand';

    const outerMat = getVoxelMaterial(groundHex, { pattern, roughness: 0.94 });
    const plateauMat = getVoxelMaterial(biome === 'snow' ? '#E5EEF5' : '#D5B58A', { pattern, roughness: 0.92 });
    const rimMat = getVoxelMaterial('#7A5B3E', { pattern: 'stone' });

    addVoxelBox(this.terrainGroup, 260, 2, 260, 0, -2.5, 0, outerMat, false, true);
    addVoxelBox(this.terrainGroup, CITY_GRID_SIZE * CELL + 1.2, 0.55, CITY_GRID_SIZE * CELL + 1.2, 0, -0.55, 0, rimMat, false, true);
    addVoxelBox(this.terrainGroup, CITY_GRID_SIZE * CELL, 0.08, CITY_GRID_SIZE * CELL, 0, -0.06, 0, plateauMat, false, true);

    const grid = new THREE.GridHelper(CITY_GRID_SIZE * CELL, CITY_GRID_SIZE, 0x5c4632, 0x8b6e50);
    grid.position.y = 0.025;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.28;
    this.terrainGroup.add(grid);

    const waterMat = getVoxelMaterial('#288894', { pattern: 'water', roughness: 0.22 });
    if (biome === 'coast') {
      addVoxelBox(this.terrainGroup, 140, 0.18, 90, 0, -0.58, HALF_SPAN + 47, waterMat, false, true);
      // Wooden harbor pier + bobbing dhow
      const pierMat = getVoxelMaterial('#6E472B', { pattern: 'wood' });
      addVoxelBox(this.terrainGroup, 3.2, 0.45, 11, 2, -0.45, HALF_SPAN + 5.5, pierMat, true, true);
      for (const pz of [2, 6, 10]) {
        addVoxelBox(this.terrainGroup, 0.4, 1.4, 0.4, 0.7, -1.0, HALF_SPAN + pz, pierMat, false, false);
        addVoxelBox(this.terrainGroup, 0.4, 1.4, 0.4, 3.3, -1.0, HALF_SPAN + pz, pierMat, false, false);
      }
      const boat = new THREE.Group();
      const sailMat = getVoxelMaterial('#F6EFE2', { roughness: 0.85 });
      addVoxelBox(boat, 3.8, 0.8, 1.6, 0, 0, 0, pierMat, true, true);
      addVoxelBox(boat, 0.22, 3.6, 0.22, 0, 0.7, 0, pierMat, false, false);
      addVoxelBox(boat, 2.4, 2.1, 0.18, 0.4, 1.6, 0, sailMat, false, false);
      boat.position.set(10, -0.3, HALF_SPAN + 11);
      this.terrainGroup.add(boat);
      this.coastBoat = boat;
    } else {
      addVoxelBox(this.terrainGroup, 7.5, 0.16, 180, -HALF_SPAN - 7.5, -0.58, 0, waterMat, false, true);
    }

    // Biome-specific landmarks outside the plateau
    if (biome === 'oasis' || biome === 'garden') {
      const aqMat = getVoxelMaterial('#B89668', { pattern: 'brick' });
      for (let i = 0; i < 4; i++) {
        addVoxelBox(this.terrainGroup, 1.6, 4.5, 1.6, HALF_SPAN + 10, -0.5, -12 + i * 7, aqMat, true, true);
      }
      addVoxelBox(this.terrainGroup, 1.9, 1.2, 24, HALF_SPAN + 10, 4.0, -1.5, aqMat, true, true);
      addVoxelBox(this.terrainGroup, 0.9, 0.35, 24, HALF_SPAN + 10, 5.2, -1.5, waterMat, false, false);
    } else if (biome === 'foundry') {
      const basalt = getVoxelMaterial('#3C2F2A', { pattern: 'ash' });
      const ember = getVoxelMaterial('#FF7B29', { emissive: '#FF4E00', emissiveIntensity: 1.6 });
      for (const [fx, fz] of [[HALF_SPAN + 11, -10], [HALF_SPAN + 12, 8]]) {
        addVoxelBox(this.terrainGroup, 3.6, 8.5, 3.6, fx, -0.5, fz, basalt, true, true);
        addVoxelBox(this.terrainGroup, 2.2, 0.8, 2.2, fx, 8.0, fz, ember, false, false);
      }
    } else if (biome === 'desert_ruin' || biome === 'imperial') {
      const sandStone = getVoxelMaterial('#C8A26A', { pattern: 'brick' });
      addVoxelBox(this.terrainGroup, 2.2, 9.5, 2.2, HALF_SPAN + 10, -0.5, -8, sandStone, true, true);
      addVoxelBox(this.terrainGroup, 1.3, 1.6, 1.3, HALF_SPAN + 10, 9.0, -8, getVoxelMaterial('#E9B84E', { pattern: 'metal' }), false, false);
      for (let i = 0; i < 3; i++) {
        addVoxelBox(this.terrainGroup, 1.4, 2.2 + i * 0.9, 1.4, HALF_SPAN + 9, -0.5, 5 + i * 4.2, sandStone, true, true);
      }
    } else if (biome === 'steppe') {
      const felt = getVoxelMaterial('#EAE2D3', { roughness: 0.9 });
      const roof = getVoxelMaterial('#9E4638', { roughness: 0.85 });
      for (const [yx, yz] of [[HALF_SPAN + 8, -7], [HALF_SPAN + 11, 2], [HALF_SPAN + 7, 10]]) {
        addVoxelBox(this.terrainGroup, 3.2, 1.8, 3.2, yx, -0.5, yz, felt, true, true);
        addVoxelBox(this.terrainGroup, 2.4, 1.0, 2.4, yx, 1.3, yz, roof, true, true);
      }
    } else if (biome === 'snow') {
      const ice = getVoxelMaterial('#A9C4DC', { pattern: 'stone' });
      const cap = getVoxelMaterial('#F4F9FD', { pattern: 'snow' });
      for (const [sx, sz, sh] of [[HALF_SPAN + 11, -12, 7.5], [HALF_SPAN + 13, 6, 6.2]]) {
        addVoxelBox(this.terrainGroup, 5.2, sh, 5.2, sx, -0.5, sz, ice, false, true);
        addVoxelBox(this.terrainGroup, 3.2, sh * 0.55, 3.2, sx, -0.5 + sh, sz, cap, false, true);
      }
    }

    const hillMat = getVoxelMaterial(biome === 'snow' ? '#B9CBE0' : biome === 'foundry' ? '#4F3B32' : '#A97C50', { pattern: 'stone' });
    const hills: Array<[number, number, number, number]> = [
      [-34, -30, 16, 5.5], [0, -38, 28, 7.2], [32, -32, 18, 6.0], [38, 4, 16, 4.5], [-38, 18, 14, 3.8],
    ];
    for (const [hx, hz, hw, hh] of hills) {
      addVoxelBox(this.terrainGroup, hw, hh, hw * 0.8, hx, -0.5, hz, hillMat, false, true);
      addVoxelBox(this.terrainGroup, hw * 0.6, hh * 0.6, hw * 0.5, hx + 1, -0.5 + hh, hz, outerMat, false, true);
    }

    const usePalm = biome === 'oasis' || biome === 'coast' || biome === 'desert_ruin' || biome === 'imperial';
    for (let i = 0; i < 24; i++) {
      const side = i % 4;
      let tx = 0;
      let tz = 0;
      if (side === 0) { tx = -HALF_SPAN - 2.5 - (i % 3) * 2.5; tz = -HALF_SPAN + ((i * 5) % (CITY_GRID_SIZE * CELL)); }
      else if (side === 1) { tx = HALF_SPAN + 3 + (i % 4) * 3; tz = -HALF_SPAN + ((i * 7) % (CITY_GRID_SIZE * CELL)); }
      else if (side === 2) { tx = -HALF_SPAN + ((i * 6) % (CITY_GRID_SIZE * CELL)); tz = -HALF_SPAN - 3 - (i % 3) * 2.5; }
      else { tx = -HALF_SPAN + ((i * 8) % (CITY_GRID_SIZE * CELL)); tz = HALF_SPAN + 3.5 + (i % 2) * 3; }
      if (biome === 'coast' && tz > HALF_SPAN + 1) continue;
      if (Math.abs(tx - (-HALF_SPAN - 7.5)) < 4) continue;
      const tree = usePalm ? buildPalmTreeVoxel(0.95) : buildCypressVoxel(1.0);
      tree.position.set(tx, -0.5, tz);
      this.terrainGroup.add(tree);
    }
  }

  private syncBuildings() {
    const keepIds = new Set<string>();
    const winGlow = this.timeOfDay === 'night' ? 2.2 : this.timeOfDay === 'dusk' ? 1.35 : 0.18;

    for (const b of this.city.buildings) {
      keepIds.add(b.id);
      const key = `${b.type}|${b.level}|${b.rotation}|${this.currentBiome}`;
      const existing = this.buildingVisuals.get(b.id);
      if (existing && existing.key === key) {
        if (existing.gx !== b.gx || existing.gz !== b.gz) {
          const pos = gridToWorld(b.gx, b.gz);
          existing.group.position.set(pos.x, 0.02, pos.z);
          existing.gx = b.gx;
          existing.gz = b.gz;
          existing.spawnAge = 0.25;
        }
        continue;
      }
      if (existing) {
        this.buildingsGroup.remove(existing.group);
        disposeObject3D(existing.group);
      }
      const built = buildCityBuildingVoxel(b.type, b.level, this.currentBiome);
      const pos = gridToWorld(b.gx, b.gz);
      built.group.position.set(pos.x, 0.02, pos.z);
      built.group.rotation.y = (b.rotation * Math.PI) / 2;
      built.windowMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = winGlow;
      });
      this.buildingsGroup.add(built.group);
      this.buildingVisuals.set(b.id, {
        id: b.id,
        key,
        gx: b.gx,
        gz: b.gz,
        group: built.group,
        banners: built.banners,
        windowMeshes: built.windowMeshes,
        spawnAge: existing ? 0.25 : 0,
      });
    }

    for (const [id, vis] of this.buildingVisuals.entries()) {
      if (!keepIds.has(id)) {
        this.buildingsGroup.remove(vis.group);
        disposeObject3D(vis.group);
        this.buildingVisuals.delete(id);
      }
    }
  }

  private getRoadMap(): Map<string, { gx: number; gz: number }> {
    const m = new Map<string, { gx: number; gz: number }>();
    for (const b of this.city.buildings) {
      if (b.type === 'road') m.set(`${b.gx},${b.gz}`, { gx: b.gx, gz: b.gz });
    }
    return m;
  }

  private pickNextRoad(gx: number, gz: number, prevKey: string): { gx: number; gz: number } {
    const roads = this.getRoadMap();
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const opts: Array<{ gx: number; gz: number }> = [];
    const fallback: Array<{ gx: number; gz: number }> = [];
    for (const [dx, dz] of dirs) {
      const k = `${gx + dx},${gz + dz}`;
      const hit = roads.get(k);
      if (hit) {
        fallback.push(hit);
        if (k !== prevKey) opts.push(hit);
      }
    }
    const pool = opts.length > 0 ? opts : fallback;
    if (pool.length === 0) return { gx, gz };
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private syncTradeCarts() {
    const roads = this.city.buildings.filter((b) => b.type === 'road');
    const sig = `${this.city.kingdomId}|${roads.length >= 2 ? 2 : 0}`;
    if (sig === this.cartRoadSig) return;
    this.cartRoadSig = sig;
    disposeObject3D(this.cartsGroup);
    this.cartsGroup.clear();
    this.carts = [];
    if (roads.length < 2) return;

    const wood = getVoxelMaterial('#7A4D2A', { pattern: 'wood' });
    const canopyCols = ['#E9A842', '#38B2AC'];
    const count = Math.min(2, Math.floor(roads.length / 2));
    for (let i = 0; i < count; i++) {
      const start = roads[Math.floor((i * roads.length) / count)];
      const next = this.pickNextRoad(start.gx, start.gz, '');
      const g = new THREE.Group();
      addVoxelBox(g, 0.56, 0.24, 0.86, 0, 0.18, 0, wood, true, true);
      addVoxelBox(g, 0.52, 0.34, 0.66, 0, 0.42, -0.04, getVoxelMaterial(canopyCols[i % 2], { roughness: 0.65 }), true, false);
      const wp = gridToWorld(start.gx, start.gz);
      g.position.set(wp.x, 0.08, wp.z);
      this.cartsGroup.add(g);
      this.carts.push({
        mesh: g,
        gx: start.gx,
        gz: start.gz,
        ngx: next.gx,
        ngz: next.gz,
        t: i * 0.4,
        speed: 0.55 + i * 0.12,
        prevKey: '',
      });
    }
  }

  private pickWalkTarget(kind: Agent3D['kind']): { x: number; z: number } {
    const roads = this.city.buildings.filter((b) => b.type === 'road' || b.type === 'fountain' || b.type === 'bazaar');
    const palace = this.city.buildings.find((b) => b.type === 'palace');
    const mil = this.city.buildings.filter((b) => b.type === 'barracks' || b.type === 'watchtower' || b.type === 'stables');

    if (kind === 'official' && palace) {
      const p = gridToWorld(palace.gx, palace.gz);
      return { x: p.x + (Math.random() - 0.5) * 6, z: p.z + (Math.random() - 0.5) * 6 };
    }
    if (kind === 'soldier' && mil.length > 0 && Math.random() < 0.7) {
      const m = mil[Math.floor(Math.random() * mil.length)];
      const p = gridToWorld(m.gx, m.gz);
      return { x: p.x + (Math.random() - 0.5) * 7, z: p.z + (Math.random() - 0.5) * 7 };
    }
    if (roads.length > 0 && Math.random() < 0.78) {
      const r = roads[Math.floor(Math.random() * roads.length)];
      const p = gridToWorld(r.gx, r.gz);
      return { x: p.x + (Math.random() - 0.5) * 1.4, z: p.z + (Math.random() - 0.5) * 1.4 };
    }
    return { x: (Math.random() - 0.5) * 18, z: (Math.random() - 0.5) * 18 };
  }

  private syncAgents() {
    const maxCit = this.bundle?.isSoftwareGl ? 8 : 20;
    const desiredCit = Math.min(maxCit, Math.max(4, Math.floor(this.city.population / 10)));
    const hiredOfficials = this.officials.filter((o) => o.hired).map((o) => o.id);
    const totalSoldiers =
      this.army.swordsman + this.army.archer + this.army.shieldbearer + this.army.cavalry;
    const desiredSoldiers = Math.min(this.bundle?.isSoftwareGl ? 4 : 8, Math.max(0, Math.ceil(totalSoldiers / 5)));

    const sig = `${desiredCit}|${hiredOfficials.join(',')}|${desiredSoldiers}|${this.city.kingdomId}`;
    if (sig === this.agentSignature) return;
    this.agentSignature = sig;

    disposeObject3D(this.agentsGroup);
    this.agentsGroup.clear();
    this.agents = [];

    for (let i = 0; i < desiredCit; i++) {
      const rig = buildCitizenVoxel(i);
      const start = this.pickWalkTarget('citizen');
      rig.root.position.set(start.x, 0.1, start.z);
      this.agentsGroup.add(rig.root);
      const tgt = this.pickWalkTarget('citizen');
      this.agents.push({
        rig,
        kind: 'citizen',
        x: start.x,
        z: start.z,
        tx: tgt.x,
        tz: tgt.z,
        speed: 0.9 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        atkCd: 0,
      });
    }

    for (const offId of hiredOfficials) {
      const rig = buildOfficialVoxel(offId);
      const start = this.pickWalkTarget('official');
      rig.root.position.set(start.x, 0.1, start.z);
      this.agentsGroup.add(rig.root);
      const tgt = this.pickWalkTarget('official');
      this.agents.push({
        rig,
        kind: 'official',
        officialId: offId,
        x: start.x,
        z: start.z,
        tx: tgt.x,
        tz: tgt.z,
        speed: 0.85,
        phase: Math.random() * Math.PI * 2,
        atkCd: 0,
      });
    }

    const classes: UnitClass[] = ['swordsman', 'shieldbearer', 'archer', 'cavalry'];
    for (let i = 0; i < desiredSoldiers; i++) {
      const cls = classes[i % classes.length];
      const rig = buildUnitVoxel(cls, 'player', '#C93B3B', '#F2C16B');
      rig.root.scale.setScalar(cls === 'cavalry' ? 0.42 : 0.48);
      const start = this.pickWalkTarget('soldier');
      rig.root.position.set(start.x, 0.1, start.z);
      this.agentsGroup.add(rig.root);
      const tgt = this.pickWalkTarget('soldier');
      this.agents.push({
        rig,
        kind: 'soldier',
        x: start.x,
        z: start.z,
        tx: tgt.x,
        tz: tgt.z,
        speed: cls === 'cavalry' ? 1.8 : 1.15,
        phase: Math.random() * Math.PI * 2,
        atkCd: 0,
      });
    }
  }

  private hideSynergyRings() {
    for (const r of this.synergyRings) r.visible = false;
  }

  private showSynergyRings(coords: Array<{ gx: number; gz: number }>) {
    for (let i = 0; i < this.synergyRings.length; i++) {
      const r = this.synergyRings[i];
      const c = coords[i];
      if (c) {
        const wp = gridToWorld(c.gx, c.gz);
        r.position.set(wp.x, 0.1, wp.z);
        r.visible = true;
      } else {
        r.visible = false;
      }
    }
  }

  private refreshSynergyHighlight() {
    if (this.walkMode) {
      this.hideSynergyRings();
      return;
    }
    if (this.hoverCell && this.activeTool !== 'select' && this.activeTool !== 'demolish') {
      const { gx, gz } = this.hoverCell;
      if (this.activeTool === 'move' && this.movingBuildingId) {
        const moving = this.city.buildings.find((b) => b.id === this.movingBuildingId);
        if (moving && canMoveBuildingAt(this.city, moving.id, gx, gz).ok) {
          const syn = getBuildingSynergy(this.city, moving.type, gx, gz, moving.level, moving.id);
          this.showSynergyRings(syn.linkedCoords);
          return;
        }
      } else if (this.activeTool !== 'move') {
        if (canPlaceBuildingAt(this.city, this.activeTool, gx, gz).ok) {
          const syn = getBuildingSynergy(this.city, this.activeTool, gx, gz, 1);
          this.showSynergyRings(syn.linkedCoords);
          return;
        }
      }
      this.hideSynergyRings();
      return;
    }
    if (this.selectedBuildingId) {
      const b = this.city.buildings.find((x) => x.id === this.selectedBuildingId);
      if (b) {
        const syn = getBuildingSynergy(this.city, b.type, b.gx, b.gz, b.level, b.id);
        this.showSynergyRings(syn.linkedCoords);
        return;
      }
    }
    this.hideSynergyRings();
  }

  private syncSelectionRing() {
    if (!this.selectedBuildingId || this.walkMode) {
      this.selectionTile.visible = false;
      return;
    }
    const b = this.city.buildings.find((x) => x.id === this.selectedBuildingId);
    if (!b) {
      this.selectionTile.visible = false;
      return;
    }
    const pos = gridToWorld(b.gx, b.gz);
    this.selectionTile.position.set(pos.x, 0.1, pos.z);
    this.selectionTile.visible = true;
  }

  private getGhostBuildingType(): CityBuildingType | null {
    if (this.activeTool === 'select' || this.activeTool === 'demolish') return null;
    if (this.activeTool === 'move') {
      if (!this.movingBuildingId) return null;
      return this.city.buildings.find((b) => b.id === this.movingBuildingId)?.type ?? null;
    }
    return this.activeTool;
  }

  private syncGhost() {
    const bType = this.getGhostBuildingType();
    if (!bType || this.walkMode) {
      this.ghostGroup.visible = false;
      return;
    }
    if (this.ghostType !== bType) {
      disposeObject3D(this.ghostGroup);
      this.ghostGroup.clear();
      const built = buildCityBuildingVoxel(bType, 1, this.currentBiome);
      built.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          obj.material = new THREE.MeshBasicMaterial({
            color: '#62E2DA',
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          });
        }
      });
      this.ghostGroup.add(built.group);
      this.ghostType = bType;
    }
    this.ghostGroup.rotation.y = (this.ghostRotation * Math.PI) / 2;
    this.ghostGroup.visible = this.hoverCell !== null;
  }

  private updateHoverFromEvent(e: PointerEvent): { gx: number; gz: number } | null {
    if (!this.bundle || this.walkMode) return null;
    const rect = this.bundle.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.groundPlane, false);
    if (hits.length === 0) return null;
    const cell = worldToGrid(hits[0].point.x, hits[0].point.z);
    if (cell.gx < 0 || cell.gz < 0 || cell.gx >= CITY_GRID_SIZE || cell.gz >= CITY_GRID_SIZE) return null;
    return cell;
  }

  private emitHover(info: CityHoverInfo | null) {
    if (!this.callbacks.onHoverChange) return;
    const key = info
      ? `${info.gx},${info.gz},${info.buildingId ?? ''},${info.valid},${info.synergyLabels.join('|')},${this.activeTool}`
      : 'null';
    if (key === this.lastHoverKey) return;
    this.lastHoverKey = key;
    this.callbacks.onHoverChange(info);
  }

  private onPointerDown = (e: PointerEvent) => {
    if (this.walkMode) return;
    this.downPos = { x: e.clientX, y: e.clientY };
    if (
      e.button === 0 &&
      this.activeTool !== 'select' &&
      this.activeTool !== 'demolish' &&
      this.activeTool !== 'move' &&
      BUILDINGS[this.activeTool]?.paintable
    ) {
      this.isDraggingPaint = true;
      this.lastPaintedKey = '';
      if (this.controls) this.controls.enabled = false;
      const cell = this.updateHoverFromEvent(e);
      if (cell) {
        this.lastPaintedKey = `${cell.gx},${cell.gz}`;
        this.callbacks.onTileAction(cell.gx, cell.gz);
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.walkMode) return;
    const cell = this.updateHoverFromEvent(e);
    this.hoverCell = cell;
    if (!cell) {
      this.hoverTile.visible = false;
      this.ghostGroup.visible = false;
      this.refreshSynergyHighlight();
      this.emitHover(null);
      return;
    }
    const pos = gridToWorld(cell.gx, cell.gz);
    this.hoverTile.position.set(pos.x, 0.05, pos.z);
    this.hoverTile.visible = true;

    const occ = this.city.buildings.find((b) => b.gx === cell.gx && b.gz === cell.gz) ?? null;
    const tileMat = this.hoverTile.material as THREE.MeshBasicMaterial;
    let valid = true;
    let reason: string | undefined;
    let synergyLabels: string[] = [];

    if (this.activeTool === 'demolish') {
      valid = Boolean(occ && !BUILDINGS[occ.type].cannotDemolish);
      tileMat.color.set(valid ? '#E64848' : '#7A6655');
      this.ghostGroup.visible = false;
      this.hideSynergyRings();
    } else if (this.activeTool === 'select') {
      tileMat.color.set('#F2C16B');
      this.ghostGroup.visible = false;
      this.refreshSynergyHighlight();
    } else if (this.activeTool === 'move') {
      if (!this.movingBuildingId) {
        valid = Boolean(occ);
        tileMat.color.set(valid ? '#F5C45E' : '#7A6655');
        this.ghostGroup.visible = false;
        this.hideSynergyRings();
      } else {
        const moving = this.city.buildings.find((b) => b.id === this.movingBuildingId);
        const check = canMoveBuildingAt(this.city, this.movingBuildingId, cell.gx, cell.gz);
        valid = check.ok;
        reason = check.reason;
        tileMat.color.set(check.ok ? '#52D17C' : '#E64848');
        this.ghostGroup.position.set(pos.x, 0.04, pos.z);
        this.ghostGroup.visible = Boolean(moving);
        this.tintGhost(check.ok);
        if (check.ok && moving) {
          const syn = getBuildingSynergy(this.city, moving.type, cell.gx, cell.gz, moving.level, moving.id);
          synergyLabels = syn.labels;
          this.showSynergyRings(syn.linkedCoords);
        } else {
          this.hideSynergyRings();
        }
      }
    } else {
      const check = canPlaceBuildingAt(this.city, this.activeTool, cell.gx, cell.gz);
      valid = check.ok;
      reason = check.reason;
      tileMat.color.set(check.ok ? '#52D17C' : '#E64848');
      this.ghostGroup.position.set(pos.x, 0.04, pos.z);
      this.ghostGroup.visible = true;
      this.tintGhost(check.ok);
      if (check.ok) {
        const syn = getBuildingSynergy(this.city, this.activeTool, cell.gx, cell.gz, 1);
        synergyLabels = syn.labels;
        this.showSynergyRings(syn.linkedCoords);
      } else {
        this.hideSynergyRings();
      }

      if (this.isDraggingPaint) {
        const key = `${cell.gx},${cell.gz}`;
        if (key !== this.lastPaintedKey && check.ok) {
          this.lastPaintedKey = key;
          this.callbacks.onTileAction(cell.gx, cell.gz);
        }
      }
    }

    this.emitHover({
      gx: cell.gx,
      gz: cell.gz,
      buildingId: occ?.id ?? null,
      synergyLabels,
      valid,
      reason,
    });
  };

  private tintGhost(ok: boolean) {
    this.ghostGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        (obj.material as THREE.MeshBasicMaterial).color.set(ok ? '#62E2DA' : '#E64848');
      }
    });
  }

  private onPointerUp = (e: PointerEvent) => {
    if (this.walkMode) return;
    if (this.isDraggingPaint) {
      this.isDraggingPaint = false;
      if (this.controls) this.controls.enabled = true;
      return;
    }
    if (e.button !== 0) return;
    const moved = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
    if (moved > 6) return;
    const cell = this.updateHoverFromEvent(e);
    if (cell) {
      this.callbacks.onTileAction(cell.gx, cell.gz);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(document.activeElement)) return;
    const code = e.code;
    this.keys.add(code);
    if (this.walkMode) {
      if (code === 'Space') {
        e.preventDefault();
        if (this.princePos.y <= 0.12) this.princeVelY = 5.4;
        if (this.princeSlashTimer <= 0) {
          this.princeSlashTimer = 0.28;
          this.performPrinceSlash();
        }
      } else if (code === 'KeyE' && this.princeGreetCd <= 0) {
        this.princeGreetCd = 1.2;
        this.performPrinceGreet();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private performPrinceSlash() {
    this.spawnBurstWorld(
      this.princePos.x + Math.sin(this.princeYaw) * 0.9,
      0.85,
      this.princePos.z + Math.cos(this.princeYaw) * 0.9,
      '#F5C45E',
      7,
    );
    if (!this.raidActive) return;
    let hits = 0;
    for (const r of this.raiders) {
      if (Math.hypot(r.x - this.princePos.x, r.z - this.princePos.z) <= 2.3) {
        r.hp -= 48;
        r.hurtTimer = 0.22;
        hits += 1;
        this.spawnBurstWorld(r.x, 0.9, r.z, '#FF8B42', 8);
      }
    }
    if (hits > 0) {
      this.spawnPopupWorld(this.princePos.x, 2.0, this.princePos.z, `Royal Strike ×${hits}!`, '#F5C45E', 1.0);
    }
  }

  private performPrinceGreet() {
    let bestDist = 3.8;
    let bestOfficial: OfficialId | null = null;
    let bestKind: Agent3D['kind'] | null = null;
    for (const a of this.agents) {
      const d = Math.hypot(a.x - this.princePos.x, a.z - this.princePos.z);
      if (d < bestDist) {
        bestDist = d;
        bestKind = a.kind;
        bestOfficial = a.officialId ?? null;
      }
    }
    if (bestOfficial) {
      const def = OFFICIALS[bestOfficial];
      const msg = `${def.holderName} (${def.office}): "${def.effectLabel}."`;
      this.spawnPopupWorld(this.princePos.x, 2.1, this.princePos.z, def.holderName, '#F5C45E', 1.4);
      this.callbacks.onWalkGreet?.(msg);
      return;
    }
    if (bestKind === 'soldier') {
      const msg = 'City Guard: "Blades sharp and ramparts watched, Your Highness!"';
      this.spawnPopupWorld(this.princePos.x, 2.1, this.princePos.z, 'At your command!', '#62E2DA', 1.3);
      this.callbacks.onWalkGreet?.(msg);
      return;
    }
    if (bestKind === 'citizen') {
      const line = CITIZEN_GREETINGS[this.greetIndex % CITIZEN_GREETINGS.length];
      this.greetIndex += 1;
      this.spawnPopupWorld(this.princePos.x, 2.1, this.princePos.z, 'Hail the Prince!', '#F5ECE0', 1.3);
      this.callbacks.onWalkGreet?.(`Citizen: "${line}"`);
      return;
    }
    // Nearest building
    const cell = worldToGrid(this.princePos.x, this.princePos.z);
    let nearB = this.city.buildings.find((b) => Math.abs(b.gx - cell.gx) <= 1 && Math.abs(b.gz - cell.gz) <= 1);
    if (nearB) {
      const def = BUILDINGS[nearB.type];
      const syn = getBuildingSynergy(this.city, nearB.type, nearB.gx, nearB.gz, nearB.level, nearB.id);
      const extra = syn.labels.length > 0 ? ` · ${syn.labels[0]}` : '';
      this.spawnPopupWorld(this.princePos.x, 2.1, this.princePos.z, `${def.shortName} Lv.${nearB.level}`, '#F2C16B', 1.4);
      this.callbacks.onWalkGreet?.(`${def.name} (Lv.${nearB.level}): ${def.summary}${extra}`);
    }
  }

  private updateWalkMode(dt: number) {
    if (!this.princeRig) return;
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iz);
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const spd = sprint ? 6.0 : 3.6;
    if (mag > 0) {
      ix /= mag;
      iz /= mag;
      this.princePos.x = clamp(this.princePos.x + ix * spd * dt, -HALF_SPAN + 0.6, HALF_SPAN - 0.6);
      this.princePos.z = clamp(this.princePos.z + iz * spd * dt, -HALF_SPAN + 0.6, HALF_SPAN - 0.6);
      const targetYaw = Math.atan2(ix, iz);
      let diff = targetYaw - this.princeYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.princeYaw += diff * (1 - Math.exp(-12 * dt));
    }
    this.princeVelY -= 16 * dt;
    this.princePos.y += this.princeVelY * dt;
    if (this.princePos.y < 0.08) {
      this.princePos.y = 0.08;
      this.princeVelY = 0;
    }
    if (this.princeSlashTimer > 0) this.princeSlashTimer = Math.max(0, this.princeSlashTimer - dt);
    if (this.princeGreetCd > 0) this.princeGreetCd = Math.max(0, this.princeGreetCd - dt);

    this.princeRig.root.position.copy(this.princePos);
    this.princeRig.root.rotation.y = this.princeYaw;
    animateHumanoid(this.princeRig, {
      time: this.elapsed,
      speedNorm: mag > 0 ? (sprint ? 1.0 : 0.68) : 0,
      airborne: this.princePos.y > 0.14,
      attacking: this.princeSlashTimer > 0,
      slashVisible: this.princeSlashTimer > 0.08,
    });

    const dampK = 1 - Math.exp(-7 * dt);
    _v3a.set(this.princePos.x + 1.8, this.princePos.y + 4.9, this.princePos.z + 6.8);
    this.camera.position.lerp(_v3a, dampK);
    this.camera.lookAt(this.princePos.x, this.princePos.y + 1.1, this.princePos.z);
  }

  private updateCameraPan(dt: number) {
    if (!this.controls || this.walkMode) return;
    let px = 0;
    let pz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) pz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) pz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) px -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) px += 1;
    if (px === 0 && pz === 0) return;
    this.flyPos = null;
    this.flyTarget = null;
    const len = Math.hypot(px, pz);
    px /= len;
    pz /= len;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 0.001) forward.normalize();
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const speed = 16 * dt;
    const dx = (right.x * px - forward.x * pz) * speed;
    const dz = (right.z * px - forward.z * pz) * speed;
    const nx = clamp(this.controls.target.x + dx, -18, 18);
    const nz = clamp(this.controls.target.z + dz, -18, 18);
    const adx = nx - this.controls.target.x;
    const adz = nz - this.controls.target.z;
    this.controls.target.x = nx;
    this.controls.target.z = nz;
    this.camera.position.x += adx;
    this.camera.position.z += adz;
  }

  private updateRaid(dt: number) {
    if (!this.raidActive) return;
    const palace = this.city.buildings.find((b) => b.type === 'palace');
    const goal = palace ? gridToWorld(palace.gx, palace.gz) : { x: 0, z: 0 };

    // Watchtower volley fire
    for (const b of this.city.buildings) {
      if (b.type !== 'watchtower' && b.type !== 'palace') continue;
      let cd = (this.towerCooldowns.get(b.id) ?? 0.3) - dt;
      if (cd <= 0 && this.raiders.length > 0) {
        const bp = gridToWorld(b.gx, b.gz);
        const range = b.type === 'watchtower' ? 12.5 : 8.5;
        let target: Raider3D | null = null;
        let bestD = range;
        for (const r of this.raiders) {
          if (r.hp <= 0) continue;
          const d = Math.hypot(r.x - bp.x, r.z - bp.z);
          if (d < bestD) { bestD = d; target = r; }
        }
        if (target) {
          const sx = bp.x;
          const sy = b.type === 'palace' ? 3.8 : 3.1;
          const sz = bp.z;
          const flight = Math.max(0.28, bestD / 14);
          const mesh = new THREE.Mesh(this.arrowGeo, this.arrowMat);
          mesh.position.set(sx, sy, sz);
          this.arrowsGroup.add(mesh);
          this.arrows.push({
            mesh,
            x: sx,
            y: sy,
            z: sz,
            vx: (target.x - sx) / flight,
            vy: (0.8 - sy) / flight,
            vz: (target.z - sz) / flight,
            target,
            dmg: b.type === 'watchtower' ? 24 + b.level * 8 : 16,
            life: flight + 0.12,
          });
          cd = b.type === 'watchtower' ? Math.max(0.55, 1.15 - b.level * 0.16) : 1.45;
        }
      }
      this.towerCooldowns.set(b.id, Math.max(0, cd));
    }

    // Update arrows
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
      a.mesh.position.set(a.x, a.y, a.z);
      a.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
      const hit = a.target.hp > 0 && Math.hypot(a.target.x - a.x, a.target.z - a.z) < 0.75;
      if (hit) {
        a.target.hp -= a.dmg;
        a.target.hurtTimer = 0.18;
        this.spawnBurstWorld(a.x, 0.85, a.z, '#FFE07A', 5);
      }
      if (hit || a.life <= 0) {
        this.arrowsGroup.remove(a.mesh);
        this.arrows.splice(i, 1);
      }
    }

    // Update raiders
    const prevCount = this.raiders.length;
    const prevHp = this.raidPalaceHp;
    const dmgPerHit = Math.max(4, Math.round(13 - this.cityDefense / 48));
    for (let i = this.raiders.length - 1; i >= 0; i--) {
      const r = this.raiders[i];
      if (r.hp <= 0) {
        this.spawnBurstWorld(r.x, 0.9, r.z, '#E64848', 10);
        this.raidersGroup.remove(r.rig.root);
        disposeObject3D(r.rig.root);
        this.raiders.splice(i, 1);
        continue;
      }
      if (r.hurtTimer > 0) r.hurtTimer = Math.max(0, r.hurtTimer - dt);
      const dx = goal.x - r.x;
      const dz = goal.z - r.z;
      const dist = Math.hypot(dx, dz);
      let attacking = false;
      if (dist > 2.2) {
        r.x += (dx / dist) * r.speed * dt;
        r.z += (dz / dist) * r.speed * dt;
      } else {
        r.atkCd -= dt;
        if (r.atkCd <= 0) {
          r.atkCd = 1.25;
          attacking = true;
          this.raidPalaceHp = Math.max(0, this.raidPalaceHp - dmgPerHit);
          this.spawnBurstWorld(goal.x, 1.4, goal.z, '#FF6B6B', 6);
        }
      }
      r.rig.root.position.set(r.x, 0.1, r.z);
      r.rig.root.rotation.y = Math.atan2(dx, dz);
      animateHumanoid(r.rig, {
        time: this.elapsed + r.phase,
        speedNorm: dist > 2.2 ? 0.92 : 0,
        attacking,
        hurt: r.hurtTimer > 0,
      });
    }

    if (this.raiders.length === 0) {
      const wasDrill = this.raidIsDrill;
      this.raidActive = false;
      this.clearRaidEntities();
      this.spawnPopupWorld(goal.x, 3.8, goal.z, wasDrill ? 'Drill Cleared!' : 'Raid Repelled!', '#52D17C', 2.0);
      this.callbacks.onRaidHpChange?.(false, this.raidPalaceHp, this.raidMaxHp, 0);
      this.callbacks.onRaidComplete?.({ victory: true, isDrill: wasDrill });
    } else if (this.raidPalaceHp <= 0) {
      const wasDrill = this.raidIsDrill;
      this.raidActive = false;
      this.clearRaidEntities();
      this.spawnPopupWorld(goal.x, 3.8, goal.z, wasDrill ? 'Palace Breached!' : 'Raiders Plundered!', '#FF6B6B', 2.0);
      this.callbacks.onRaidHpChange?.(false, 0, this.raidMaxHp, 0);
      this.callbacks.onRaidComplete?.({ victory: false, isDrill: wasDrill });
    } else if (this.raiders.length !== prevCount || this.raidPalaceHp !== prevHp) {
      this.callbacks.onRaidHpChange?.(true, this.raidPalaceHp, this.raidMaxHp, this.raiders.length);
    }
  }

  private drawPopups() {
    if (!this.labelCanvas || !this.bundle) return;
    const ctx = this.labelCanvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.labelCanvas.width / dpr;
    const h = this.labelCanvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (this.popups.length === 0) return;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';

    for (const p of this.popups) {
      const u = p.age / p.duration;
      _v3a.set(p.x, p.y + u * 2.1, p.z);
      _v3a.project(this.camera);
      if (_v3a.z > 1) continue;
      const sx = (_v3a.x * 0.5 + 0.5) * w;
      const sy = (-_v3a.y * 0.5 + 0.5) * h;
      ctx.save();
      ctx.globalAlpha = u > 0.7 ? Math.max(0, 1 - (u - 0.7) / 0.3) : 1;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(12, 9, 7, 0.92)';
      ctx.strokeText(p.text, sx, sy);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, sy);
      ctx.restore();
    }
  }

  private handleResize() {
    if (!this.bundle || this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || 1000);
    const h = Math.max(1, this.container.clientHeight || 620);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.bundle.resize(w, h);
    if (this.labelCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.labelCanvas.width = Math.floor(w * dpr);
      this.labelCanvas.height = Math.floor(h * dpr);
    }
  }

  private tick = (now: number) => {
    if (this.disposed || !this.bundle) return;
    const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.elapsed += dt;

    if (!this.bundle.contextLost) {
      if (this.walkMode) {
        this.updateWalkMode(dt);
      } else {
        this.updateCameraPan(dt);
        if (this.flyPos && this.flyTarget && this.controls) {
          const dampK = 1 - Math.exp(-6 * dt);
          this.camera.position.lerp(this.flyPos, dampK);
          this.controls.target.lerp(this.flyTarget, dampK);
          if (this.camera.position.distanceTo(this.flyPos) < 0.14) {
            this.flyPos = null;
            this.flyTarget = null;
          }
        }
        this.controls?.update();
      }

      for (const c of this.clouds) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 58) c.mesh.position.x = -58;
      }
      if (this.coastBoat) {
        this.coastBoat.position.y = -0.3 + Math.sin(this.elapsed * 2.0) * 0.12;
        this.coastBoat.rotation.z = Math.sin(this.elapsed * 1.5) * 0.06;
      }

      for (let i = 0; i < this.synergyRings.length; i++) {
        const r = this.synergyRings[i];
        if (r.visible) {
          r.scale.setScalar(0.96 + Math.sin(this.elapsed * 5 + i) * 0.06);
        }
      }

      let bIdx = 0;
      for (const vis of this.buildingVisuals.values()) {
        if (vis.spawnAge < 1) {
          vis.spawnAge = Math.min(1, vis.spawnAge + dt * 5);
          const sc = 0.2 + 0.8 * Math.sin(vis.spawnAge * Math.PI * 0.5);
          vis.group.scale.set(1, sc, 1);
        }
        for (const banner of vis.banners) {
          banner.update(this.elapsed, 1.2, bIdx * 0.8);
          bIdx += 1;
        }
      }

      // Trade carts rolling along roads
      for (const ct of this.carts) {
        ct.t += ct.speed * dt;
        if (ct.t >= 1) {
          ct.t -= 1;
          ct.prevKey = `${ct.gx},${ct.gz}`;
          ct.gx = ct.ngx;
          ct.gz = ct.ngz;
          const next = this.pickNextRoad(ct.gx, ct.gz, ct.prevKey);
          ct.ngx = next.gx;
          ct.ngz = next.gz;
        }
        const a = gridToWorld(ct.gx, ct.gz);
        const b = gridToWorld(ct.ngx, ct.ngz);
        ct.mesh.position.set(a.x + (b.x - a.x) * ct.t, 0.08, a.z + (b.z - a.z) * ct.t);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (Math.hypot(dx, dz) > 0.01) ct.mesh.rotation.y = Math.atan2(dx, dz);
      }

      // Citizens, officials, and intercepting soldiers
      for (const a of this.agents) {
        let attacking = false;
        if (a.kind === 'soldier' && this.raidActive && this.raiders.length > 0) {
          let near: Raider3D | null = null;
          let bestD = Infinity;
          for (const r of this.raiders) {
            const d = Math.hypot(r.x - a.x, r.z - a.z);
            if (d < bestD) { bestD = d; near = r; }
          }
          if (near) {
            a.tx = near.x;
            a.tz = near.z;
            if (bestD < 1.25) {
              a.atkCd -= dt;
              if (a.atkCd <= 0) {
                a.atkCd = 0.85;
                attacking = true;
                near.hp -= 24;
                near.hurtTimer = 0.16;
                this.spawnBurstWorld(near.x, 0.8, near.z, '#F5C45E', 4);
              }
            }
          }
        }
        const dx = a.tx - a.x;
        const dz = a.tz - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.22 && !(a.kind === 'soldier' && this.raidActive)) {
          const next = this.pickWalkTarget(a.kind);
          a.tx = next.x;
          a.tz = next.z;
        } else if (dist > 0.65 || !(a.kind === 'soldier' && this.raidActive)) {
          const spd = a.kind === 'soldier' && this.raidActive ? a.speed * 1.45 : a.speed;
          a.x += (dx / Math.max(0.001, dist)) * spd * dt;
          a.z += (dz / Math.max(0.001, dist)) * spd * dt;
        }
        a.rig.root.position.set(a.x, 0.1, a.z);
        if (dist > 0.05) a.rig.root.rotation.y = Math.atan2(dx, dz);
        animateHumanoid(a.rig, { time: this.elapsed + a.phase, speedNorm: dist > 0.4 ? 0.72 : 0, attacking });
      }

      this.updateRaid(dt);

      // Burst particles
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const bp = this.bursts[i];
        bp.life += dt;
        if (bp.life >= bp.maxLife) {
          this.burstsGroup.remove(bp.mesh);
          (bp.mesh.material as THREE.Material).dispose();
          this.bursts.splice(i, 1);
          continue;
        }
        bp.vy -= 11 * dt;
        bp.mesh.position.x += bp.vx * dt;
        bp.mesh.position.y = Math.max(0.06, bp.mesh.position.y + bp.vy * dt);
        bp.mesh.position.z += bp.vz * dt;
        const rem = 1 - bp.life / bp.maxLife;
        bp.mesh.scale.setScalar(0.2 * rem);
      }

      // Floating popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        this.popups[i].age += dt;
        if (this.popups[i].age >= this.popups[i].duration) {
          this.popups.splice(i, 1);
        }
      }

      this.weather.update(dt, this.weatherKind, 0, 7, 0, 48, 16, 48);
      this.bundle.renderer.render(this.bundle.scene, this.camera);
      this.drawPopups();
    }

    this.cancelNext = afterDraw(this.bundle.renderer, this.bundle.isSoftwareGl, () => {
      this.tick(performance.now());
    });
  };

  public dispose() {
    this.disposed = true;
    this.cancelNext?.();
    this.resizeObs?.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    if (this.bundle) {
      const dom = this.bundle.renderer.domElement;
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('pointermove', this.onPointerMove);
      dom.removeEventListener('pointerup', this.onPointerUp);
    }
    if (this.princeRig) {
      disposeObject3D(this.princeRig.root);
      this.princeRig = null;
    }
    this.clearRaidEntities();
    for (const bp of this.bursts) (bp.mesh.material as THREE.Material).dispose();
    this.bursts = [];
    this.synergyRingGeo.dispose();
    this.cloudMat.dispose();
    this.arrowGeo.dispose();
    this.arrowMat.dispose();
    this.controls?.dispose();
    this.weather.dispose();
    this.bundle?.dispose();
    this.bundle = null;
  }
}
