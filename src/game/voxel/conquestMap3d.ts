import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getActiveTradeRoutes } from '../cityData';
import { KINGDOMS, KINGDOM_ORDER, isKingdomAttackable } from '../conquestData';
import type { ConquestState, KingdomId, WeatherKind } from '../conquestTypes';
import {
  _v3a,
  addVoxelBox,
  afterDraw,
  createVoxelRenderer,
  createVoxelWeather,
  disposeObject3D,
  getVoxelMaterial,
  type FlutterBannerHandle,
  type VoxelRendererBundle,
  type VoxelWeatherKind,
} from './voxelCore';
import { buildCypressVoxel, buildFortressMiniVoxel, buildPalmTreeVoxel } from './voxelModels';

interface MapNode3D {
  id: KingdomId;
  pos: THREE.Vector3;
  group: THREE.Group;
  banner: FlutterBannerHandle;
  ring: THREE.Mesh;
  raidFlag: THREE.Mesh;
  owner: 'player' | 'enemy';
  hitMesh: THREE.Mesh;
}

const WORLD_W = 54;
const WORLD_D = 32;

function mapToWorld(mapX: number, mapY: number, elevation = 1.2): THREE.Vector3 {
  const x = (mapX / 100 - 0.5) * WORLD_W;
  const z = (mapY / 100 - 0.5) * WORLD_D;
  return new THREE.Vector3(x, elevation, z);
}

function terrainElevation(terrain: string): number {
  switch (terrain) {
    case 'mountain':
      return 2.6;
    case 'snow':
      return 2.9;
    case 'foundry':
      return 2.0;
    case 'coast':
      return 0.7;
    case 'imperial':
      return 1.8;
    case 'steppe':
      return 1.6;
    case 'garden':
      return 1.25;
    case 'desert_ruin':
      return 1.3;
    default:
      return 1.35;
  }
}

export class ConquestMap3D {
  private bundle: VoxelRendererBundle | null;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private nodes = new Map<KingdomId, MapNode3D>();
  private pickables: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private weather: ReturnType<typeof createVoxelWeather>;
  private waterMesh: THREE.Mesh | null = null;
  private cancelNext: (() => void) | null = null;
  private disposed = false;
  private lastTs = 0;
  private elapsed = 0;
  private state: ConquestState;
  private selectedId: KingdomId;
  private hoveredId: KingdomId | null = null;
  private weatherKind: VoxelWeatherKind = 'sandstorm';
  private flyTarget: THREE.Vector3 | null = null;
  private flyCamPos: THREE.Vector3 | null = null;
  private clouds: Array<{ mesh: THREE.Group; speed: number }> = [];
  private cloudMat = new THREE.MeshBasicMaterial({ color: 0xf0ebe2, transparent: true, opacity: 0.58 });
  private boats: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  private caravansGroup = new THREE.Group();
  private caravans: Array<{ mesh: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; t: number; speed: number; dir: 1 | -1 }> = [];
  private caravanSig = '';
  private roadMarkers = new Map<string, THREE.Mesh[]>();
  private roadDefaultMat = getVoxelMaterial('#E2C594', { pattern: 'cobble', roughness: 0.9 });
  private roadTradeMat = getVoxelMaterial('#F2C16B', { pattern: 'tile', emissive: '#B87B1E', emissiveIntensity: 0.45, roughness: 0.6 });
  private roadRaidMat = getVoxelMaterial('#E64848', { pattern: 'stone', emissive: '#A81E1E', emissiveIntensity: 0.55, roughness: 0.6 });
  private raidBeaconsGroup = new THREE.Group();
  private raidBeacons: Array<{ mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; phase: number }> = [];
  private downPos = { x: 0, y: 0 };
  private resizeObs: ResizeObserver | null = null;

  constructor(
    private container: HTMLElement,
    private labelCanvas: HTMLCanvasElement | null,
    initialState: ConquestState,
    initialSelected: KingdomId,
    private onSelect: (id: KingdomId) => void,
  ) {
    this.state = initialState;
    this.selectedId = initialSelected;
    this.bundle = createVoxelRenderer(container, {
      antialias: false,
      shadows: true,
      bgColor: 0x1e2c36,
      exposure: 1.08,
      fogColor: 0x263540,
      fogNear: 48,
      fogFar: 135,
    });

    const w = Math.max(1, container.clientWidth || 960);
    const h = Math.max(1, container.clientHeight || 540);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 240);
    this.camera.position.set(0, 31, 31);

    this.weather = createVoxelWeather(this.bundle?.isSoftwareGl ? 140 : 340);

    if (this.bundle) {
      this.controls = new OrbitControls(this.camera, this.bundle.renderer.domElement);
      this.controls.enableDamping = !this.bundle.isSoftwareGl;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 12;
      this.controls.maxDistance = 68;
      this.controls.maxPolarAngle = Math.PI * 0.44;
      this.controls.minPolarAngle = 0.28;
      this.controls.target.set(0, 1.0, 0.5);
      this.controls.addEventListener('start', () => {
        this.flyTarget = null;
        this.flyCamPos = null;
      });
      this.controls.update();

      this.buildWorld(this.bundle.scene);
      this.syncState(initialState, initialSelected);

      const dom = this.bundle.renderer.domElement;
      dom.addEventListener('pointerdown', this.onPointerDown);
      dom.addEventListener('pointerup', this.onPointerUp);
      dom.addEventListener('pointermove', this.onPointerMove);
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

  public resetCamera() {
    this.flyTarget = new THREE.Vector3(0, 1.0, 0.5);
    this.flyCamPos = new THREE.Vector3(0, 31, 31);
  }

  public focusKingdom(id: KingdomId) {
    const node = this.nodes.get(id);
    if (node) {
      this.flyTarget = node.pos.clone();
    }
  }

  public syncState(state: ConquestState, selectedId: KingdomId, overrideWeather?: WeatherKind) {
    this.state = state;
    this.selectedId = selectedId;
    const selRt = state.kingdoms[selectedId];
    const w = overrideWeather ?? selRt?.weather ?? 'sandstorm';
    this.weatherKind = w === 'clear' ? 'sandstorm' : (w as VoxelWeatherKind);

    for (const id of KINGDOM_ORDER) {
      const node = this.nodes.get(id);
      const rt = state.kingdoms[id];
      if (!node || !rt) continue;
      const def = KINGDOMS[id];
      const ownerColor = rt.owner === 'player' ? '#C93B3B' : def.bannerColor;
      const accentColor = rt.owner === 'player' ? '#F2C16B' : def.accentColor;
      if (node.owner !== rt.owner) {
        node.owner = rt.owner;
        node.banner.setColors(ownerColor, accentColor);
      }
      const isSel = id === selectedId;
      const isHov = id === this.hoveredId;
      const attackable = isKingdomAttackable(id, state);
      const ringMat = node.ring.material as THREE.MeshBasicMaterial;
      if (isSel) {
        ringMat.color.set('#F5C45E');
        ringMat.opacity = 0.92;
        node.ring.scale.setScalar(1.25);
      } else if (rt.raidCountdown > 0 && rt.owner === 'enemy') {
        ringMat.color.set('#E64848');
        ringMat.opacity = 0.85;
        node.ring.scale.setScalar(1.15);
      } else if (isHov) {
        ringMat.color.set('#FFFFFF');
        ringMat.opacity = 0.72;
        node.ring.scale.setScalar(1.12);
      } else if (attackable) {
        ringMat.color.set('#D98A2B');
        ringMat.opacity = 0.55;
        node.ring.scale.setScalar(1.02);
      } else if (rt.owner === 'player') {
        ringMat.color.set('#38B2AC');
        ringMat.opacity = 0.5;
        node.ring.scale.setScalar(1.0);
      } else {
        ringMat.color.set('#7A6655');
        ringMat.opacity = 0.25;
        node.ring.scale.setScalar(0.95);
      }
      node.raidFlag.visible = rt.owner === 'enemy' && rt.raidCountdown > 0;
    }

    this.syncRoutesAndRaids(state);
  }

  private buildCaravanMesh(kind: 'empire' | 'truce'): THREE.Group {
    const g = new THREE.Group();
    const hull = getVoxelMaterial('#8C5A32', { pattern: 'wood' });
    const canopy = getVoxelMaterial(kind === 'empire' ? '#F2C16B' : '#62E2DA', {
      emissive: kind === 'empire' ? '#A86D14' : '#1E827C',
      emissiveIntensity: 0.4,
      roughness: 0.5,
    });
    const camel = getVoxelMaterial('#D6A76C', { pattern: 'sand' });
    addVoxelBox(g, 0.46, 0.24, 0.68, 0, 0.14, 0, hull, true, true);
    addVoxelBox(g, 0.44, 0.28, 0.54, 0, 0.38, -0.02, canopy, false, false);
    addVoxelBox(g, 0.2, 0.34, 0.24, 0, 0.12, 0.46, camel, false, false);
    addVoxelBox(g, 0.14, 0.16, 0.16, 0, 0.42, 0.56, camel, false, false);
    return g;
  }

  private syncRoutesAndRaids(state: ConquestState) {
    const routes = getActiveTradeRoutes(state);
    const tradeEdges = new Set<string>();
    for (const r of routes) {
      tradeEdges.add(r.from < r.to ? `${r.from}-${r.to}` : `${r.to}-${r.from}`);
    }

    const raidEdges = new Set<string>();
    const activeRaids: Array<{ from: KingdomId; to: KingdomId }> = [];
    for (const id of KINGDOM_ORDER) {
      const rt = state.kingdoms[id];
      if (rt && rt.owner === 'enemy' && rt.raidCountdown > 0 && rt.raidTarget) {
        const nb = rt.raidTarget;
        raidEdges.add(id < nb ? `${id}-${nb}` : `${nb}-${id}`);
        activeRaids.push({ from: id, to: nb });
      }
    }

    for (const [key, meshes] of this.roadMarkers.entries()) {
      const mat = raidEdges.has(key)
        ? this.roadRaidMat
        : tradeEdges.has(key)
          ? this.roadTradeMat
          : this.roadDefaultMat;
      for (const m of meshes) m.material = mat;
    }

    const sig =
      routes.map((r) => `${r.from}:${r.to}:${r.kind}`).join('|') +
      '#' +
      activeRaids.map((r) => `${r.from}>${r.to}`).join('|');
    if (sig === this.caravanSig) return;
    this.caravanSig = sig;

    disposeObject3D(this.caravansGroup);
    this.caravansGroup.clear();
    this.caravans = [];

    routes.forEach((r, idx) => {
      const na = this.nodes.get(r.from);
      const nb = this.nodes.get(r.to);
      if (!na || !nb) return;
      const mesh = this.buildCaravanMesh(r.kind);
      this.caravansGroup.add(mesh);
      this.caravans.push({
        mesh,
        from: na.pos.clone(),
        to: nb.pos.clone(),
        t: (idx * 0.37) % 1,
        speed: 0.14 + (idx % 3) * 0.025,
        dir: idx % 2 === 0 ? 1 : -1,
      });
    });

    disposeObject3D(this.raidBeaconsGroup);
    this.raidBeaconsGroup.clear();
    this.raidBeacons = [];

    activeRaids.forEach((r, idx) => {
      const na = this.nodes.get(r.from);
      const nb = this.nodes.get(r.to);
      if (!na || !nb) return;
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshBasicMaterial({ color: '#FF3B3B' }),
      );
      this.raidBeaconsGroup.add(mesh);
      this.raidBeacons.push({
        mesh,
        from: na.pos.clone(),
        to: nb.pos.clone(),
        phase: idx * 0.45,
      });
    });
  }

  private handleResize() {
    if (!this.bundle || this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || 960);
    const h = Math.max(1, this.container.clientHeight || 540);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.bundle.resize(w, h);
    if (this.labelCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.labelCanvas.width = Math.floor(w * dpr);
      this.labelCanvas.height = Math.floor(h * dpr);
    }
  }

  private updateRay(e: PointerEvent): KingdomId | null {
    if (!this.bundle) return null;
    const rect = this.bundle.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0) {
      return (hits[0].object.userData.kingdomId as KingdomId) ?? null;
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.downPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    const hit = this.updateRay(e);
    if (hit !== this.hoveredId) {
      this.hoveredId = hit;
      if (this.bundle) {
        this.bundle.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
      this.syncState(this.state, this.selectedId);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
    if (moved > 6) return;
    const hit = this.updateRay(e);
    if (hit) {
      this.onSelect(hit);
    }
  };

  private buildWorld(scene: THREE.Scene) {
    const hemi = new THREE.HemisphereLight(0xffe0b2, 0x263848, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcb88, 2.0);
    sun.position.set(22, 42, 24);
    sun.castShadow = !this.bundle?.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 110;
    const d = 34;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7ec2e8, 0.55);
    rim.position.set(-24, 18, -22);
    scene.add(rim);

    // Wide turquoise-slate ocean reaching horizon fog
    const oceanMat = getVoxelMaterial('#1F6373', { pattern: 'water', roughness: 0.25, metalness: 0.1 });
    this.waterMesh = addVoxelBox(scene, 240, 1.0, 240, 0, -1.0, 0, oceanMat, false, true);

    // Sculpted voxel continent slabs
    const sand = getVoxelMaterial('#C89E68', { pattern: 'sand' });
    const sandWarm = getVoxelMaterial('#B88450', { pattern: 'sand' });
    const steppe = getVoxelMaterial('#879458', { pattern: 'grass' });
    const garden = getVoxelMaterial('#5B8E52', { pattern: 'grass' });
    const highland = getVoxelMaterial('#7A7068', { pattern: 'stone' });
    const foundry = getVoxelMaterial('#63473A', { pattern: 'ash' });
    const snow = getVoxelMaterial('#E4EEF5', { pattern: 'snow' });
    const cliff = getVoxelMaterial('#6B4C35', { pattern: 'stone' });

    // Main continental mass & biome plateaus
    addVoxelBox(scene, 58, 0.9, 34, 0, -0.35, -1.0, cliff, false, true);
    addVoxelBox(scene, 55, 0.55, 29, 0, 0.5, -1.8, sand, false, true);
    // Southern coastal shelf
    addVoxelBox(scene, 42, 0.45, 9, 2, 0.12, 10.5, sandWarm, false, true);
    // Western oasis / gardens around ABSaras & Shiraz
    addVoxelBox(scene, 20, 0.28, 16, -15, 1.0, 2.0, garden, false, true);
    // Northern mountain & snow spine (Alamut, Bukhara)
    addVoxelBox(scene, 30, 1.25, 10, -4, 1.0, -11.5, highland, false, true);
    addVoxelBox(scene, 14, 0.95, 7, 1, 2.15, -13.0, snow, false, true);
    // Northeast steppe (Samarkand, Merv)
    addVoxelBox(scene, 24, 0.6, 12, 14, 1.0, -9.5, steppe, false, true);
    // Central-east copper ridge (Kerman, Bam)
    addVoxelBox(scene, 18, 0.85, 12, 11, 1.0, 2.5, foundry, false, true);
    // Far-east imperial plateau (Ctesiphon, Persepolis)
    addVoxelBox(scene, 15, 0.75, 18, 22, 1.0, -1.5, sandWarm, false, true);

    // Decorative voxel mountain peaks & desert mesas
    const peaks: Array<[number, number, number, boolean]> = [
      [-14, -12, 2.6, false], [-9, -14, 3.8, true], [-3, -15, 4.4, true],
      [4, -14.5, 4.0, true], [11, -14, 3.2, false], [19, -13, 3.0, false],
      [14, 4.5, 2.4, false], [19, 8.5, 2.0, false], [-22, -6, 2.2, false],
    ];
    for (const [px, pz, ph, isSnow] of peaks) {
      addVoxelBox(scene, 3.8, ph, 3.8, px, 1.6, pz, highland, true, true);
      addVoxelBox(scene, 2.4, ph * 0.65, 2.4, px, 1.6 + ph, pz, isSnow ? snow : highland, true, true);
      addVoxelBox(scene, 1.2, ph * 0.4, 1.2, px, 1.6 + ph * 1.65, pz, isSnow ? snow : highland, false, true);
    }

    // Scattered miniature palms & cypresses
    for (let i = 0; i < 28; i++) {
      const rx = -24 + ((i * 19.7) % 48);
      const rz = -12 + ((i * 11.3) % 22);
      if (KINGDOM_ORDER.some((id) => {
        const p = mapToWorld(KINGDOMS[id].mapX, KINGDOMS[id].mapY, 0);
        return Math.hypot(p.x - rx, p.z - rz) < 3.4;
      })) continue;
      const isPalm = rz > -2;
      const tree = isPalm ? buildPalmTreeVoxel(0.52) : buildCypressVoxel(0.52);
      tree.position.set(rx, rz < -8 ? 2.2 : 1.05, rz);
      scene.add(tree);
    }

    // 3D Road lines connecting neighboring realms
    const drawnEdges = new Set<string>();
    for (const id of KINGDOM_ORDER) {
      const a = KINGDOMS[id];
      const pa = mapToWorld(a.mapX, a.mapY, terrainElevation(a.terrain));
      for (const nb of a.neighbors) {
        const key = id < nb ? `${id}-${nb}` : `${nb}-${id}`;
        if (drawnEdges.has(key)) continue;
        drawnEdges.add(key);
        const b = KINGDOMS[nb];
        const pb = mapToWorld(b.mapX, b.mapY, terrainElevation(b.terrain));
        const steps = 8;
        const stones: THREE.Mesh[] = [];
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const x = pa.x + (pb.x - pa.x) * t;
          const z = pa.z + (pb.z - pa.z) * t;
          const y = Math.min(pa.y, pb.y) + Math.abs(pb.y - pa.y) * t * 0.7;
          stones.push(addVoxelBox(scene, 0.55, 0.14, 0.55, x, y - 0.1, z, this.roadDefaultMat, false, true));
        }
        this.roadMarkers.set(key, stones);
      }
    }

    // 12 Miniature Voxel Kingdom Fortresses + Fluttering Royal Banners
    const ringGeo = new THREE.RingGeometry(1.75, 2.25, 24);
    ringGeo.rotateX(-Math.PI / 2);

    for (const id of KINGDOM_ORDER) {
      const def = KINGDOMS[id];
      const elev = terrainElevation(def.terrain);
      const pos = mapToWorld(def.mapX, def.mapY, elev);
      const rt = this.state.kingdoms[id];
      const ownerColor = rt?.owner === 'player' ? '#C93B3B' : def.bannerColor;
      const accentColor = rt?.owner === 'player' ? '#F2C16B' : def.accentColor;

      // Ground plinth underneath fortress
      addVoxelBox(scene, 3.6, elev + 0.4, 3.6, pos.x, -0.4, pos.z, cliff, false, true);

      const { group, banner } = buildFortressMiniVoxel(
        def.tier,
        def.terrain,
        ownerColor,
        accentColor,
        id === 'absaras',
      );
      group.position.copy(pos);
      scene.add(group);

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: '#F5C45E', transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
      );
      ring.position.set(pos.x, pos.y + 0.06, pos.z);
      scene.add(ring);

      const raidFlag = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.9, 0.42),
        new THREE.MeshBasicMaterial({ color: '#FF3B3B' }),
      );
      raidFlag.position.set(pos.x, pos.y + 5.2, pos.z);
      raidFlag.visible = false;
      scene.add(raidFlag);

      // Invisible generous click cylinder
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 5.2, 3.8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(pos.x, pos.y + 2.2, pos.z);
      hitMesh.userData.kingdomId = id;
      scene.add(hitMesh);
      this.pickables.push(hitMesh);

      this.nodes.set(id, {
        id,
        pos,
        group,
        banner,
        ring,
        raidFlag,
        owner: rt?.owner ?? 'enemy',
        hitMesh,
      });
    }

    // Drifting blocky voxel clouds
    this.cloudMat.userData.shared = true;
    const cloudSpecs: Array<[number, number, number, number, number]> = [
      [-26, 13.5, -10, 1.2, 0.62],
      [-10, 14.8, 4, 1.0, 0.48],
      [6, 12.8, -14, 1.35, 0.55],
      [18, 15.2, 2, 0.95, 0.44],
      [-4, 13.6, 14, 1.1, 0.52],
      [28, 14.0, -4, 1.05, 0.58],
    ];
    for (const [cx, cy, cz, sc, speed] of cloudSpecs) {
      const cg = new THREE.Group();
      addVoxelBox(cg, 4.6, 0.75, 2.2, 0, 0, 0, this.cloudMat, false, false);
      addVoxelBox(cg, 2.8, 0.65, 1.7, -0.7, 0.68, 0.1, this.cloudMat, false, false);
      addVoxelBox(cg, 2.2, 0.52, 1.4, 1.1, 0.62, -0.1, this.cloudMat, false, false);
      cg.scale.setScalar(sc);
      cg.position.set(cx, cy, cz);
      scene.add(cg);
      this.clouds.push({ mesh: cg, speed });
    }

    // Bobbing miniature voxel dhow sailboats in the southern turquoise sea
    const hullMat = getVoxelMaterial('#6E4326', { pattern: 'wood' });
    const sailMat = getVoxelMaterial('#F6EFE2', { roughness: 0.85 });
    const boatCoords: Array<[number, number, number]> = [
      [-12, 17.5, 0.2],
      [4, 19.2, 2.1],
      [19, 17.0, 4.0],
    ];
    for (const [bx, bz, phase] of boatCoords) {
      const bg = new THREE.Group();
      addVoxelBox(bg, 1.5, 0.32, 0.62, 0, 0, 0, hullMat, false, true);
      addVoxelBox(bg, 0.1, 1.35, 0.1, 0, 0.3, 0, hullMat, false, false);
      addVoxelBox(bg, 0.95, 0.82, 0.1, 0.18, 0.65, 0, sailMat, false, false);
      addVoxelBox(bg, 0.55, 0.38, 0.1, 0.02, 1.35, 0, sailMat, false, false);
      bg.position.set(bx, -0.05, bz);
      scene.add(bg);
      this.boats.push({ mesh: bg, baseX: bx, baseZ: bz, phase });
    }

    scene.add(this.caravansGroup, this.raidBeaconsGroup);
    scene.add(this.weather.points);
  }

  private drawLabels() {
    if (!this.labelCanvas || !this.bundle) return;
    const ctx = this.labelCanvas.getContext('2d');
    if (!ctx) return;
    const cw = this.labelCanvas.width;
    const ch = this.labelCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cw / dpr;
    const h = ch / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const id of KINGDOM_ORDER) {
      const node = this.nodes.get(id);
      const rt = this.state.kingdoms[id];
      if (!node || !rt) continue;
      const def = KINGDOMS[id];

      _v3a.set(node.pos.x, node.pos.y + 4.3 + def.tier * 0.28, node.pos.z);
      _v3a.project(this.camera);
      if (_v3a.z > 1) continue;

      const sx = (_v3a.x * 0.5 + 0.5) * w;
      const sy = (-_v3a.y * 0.5 + 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) continue;

      const isSel = id === this.selectedId;
      const isPlayer = rt.owner === 'player';
      const label = def.name.replace('Oasis of ', '').replace('Port of ', '').replace('Fortress of ', '').replace('Mines of ', '').replace('Citadel of ', '').replace('Imperium of ', '').replace('Gardens of ', '').replace('Dunes of ', '').replace('Peaks of ', '').replace('Ruins of ', '').replace('Oasis ', '');
      ctx.font = isSel ? '700 12px "Cinzel", serif' : '600 11px "Cinzel", serif';
      const tw = ctx.measureText(label).width;
      const padX = 8;
      const boxW = tw + padX * 2;
      const boxH = 20;

      ctx.fillStyle = isSel ? 'rgba(20, 15, 12, 0.94)' : 'rgba(20, 15, 12, 0.78)';
      ctx.fillRect(sx - boxW * 0.5, sy - boxH * 0.5, boxW, boxH);
      ctx.strokeStyle = isSel
        ? '#F5C45E'
        : rt.raidCountdown > 0 && !isPlayer
          ? '#E64848'
          : isPlayer
            ? '#D98A2B'
            : '#5A4537';
      ctx.lineWidth = isSel ? 1.6 : 1;
      ctx.strokeRect(sx - boxW * 0.5, sy - boxH * 0.5, boxW, boxH);

      ctx.fillStyle = isSel ? '#FFF4DF' : isPlayer ? '#F2C16B' : '#E5D8C7';
      ctx.fillText(label, sx, sy + 0.5);

      // Tiny status tag if raiding, truce, or unrest
      let tag = '';
      let tagCol = '#E9A045';
      if (!isPlayer && rt.raidCountdown > 0) {
        tag = `RAID ${rt.raidCountdown}T`;
        tagCol = '#FF6B6B';
      } else if (!isPlayer && rt.truceTurns > 0) {
        tag = `TRUCE ${rt.truceTurns}T`;
        tagCol = '#62E2DA';
      } else if (isPlayer && rt.unrestTurns > 0) {
        tag = 'UNREST';
        tagCol = '#F2B866';
      } else if (isPlayer && id === 'absaras') {
        tag = 'CAPITAL';
        tagCol = '#F2C16B';
      }
      if (tag) {
        ctx.font = '600 9px "IBM Plex Mono", monospace';
        ctx.fillStyle = tagCol;
        ctx.fillText(tag, sx, sy - 15);
      }
    }
  }

  private tick = (now: number) => {
    if (this.disposed || !this.bundle) return;
    const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.elapsed += dt;

    if (!this.bundle.contextLost) {
      const dampK = 1 - Math.exp(-5 * dt);
      if (this.flyTarget && this.controls) {
        this.controls.target.lerp(this.flyTarget, dampK);
        if (this.controls.target.distanceTo(this.flyTarget) < 0.08) {
          this.flyTarget = null;
        }
      }
      if (this.flyCamPos) {
        this.camera.position.lerp(this.flyCamPos, dampK);
        if (this.camera.position.distanceTo(this.flyCamPos) < 0.12) {
          this.flyCamPos = null;
        }
      }
      this.controls?.update();

      if (this.waterMesh) {
        this.waterMesh.position.y = -0.5 + Math.sin(this.elapsed * 0.9) * 0.05;
      }

      for (const c of this.clouds) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 40) c.mesh.position.x = -40;
      }
      for (const b of this.boats) {
        b.mesh.position.x = b.baseX + Math.sin(this.elapsed * 0.25 + b.phase) * 2.4;
        b.mesh.position.y = -0.04 + Math.sin(this.elapsed * 2.1 + b.phase) * 0.08;
        b.mesh.rotation.z = Math.sin(this.elapsed * 1.7 + b.phase) * 0.08;
        b.mesh.rotation.y = Math.cos(this.elapsed * 0.25 + b.phase) >= 0 ? 0 : Math.PI;
      }
      for (const cv of this.caravans) {
        cv.t += cv.speed * cv.dir * dt;
        if (cv.t >= 0.92) { cv.t = 0.92; cv.dir = -1; }
        else if (cv.t <= 0.08) { cv.t = 0.08; cv.dir = 1; }
        const x = cv.from.x + (cv.to.x - cv.from.x) * cv.t;
        const z = cv.from.z + (cv.to.z - cv.from.z) * cv.t;
        const y = Math.min(cv.from.y, cv.to.y) + Math.abs(cv.to.y - cv.from.y) * cv.t * 0.72 + 0.08;
        cv.mesh.position.set(x, y, z);
        const dx = (cv.to.x - cv.from.x) * cv.dir;
        const dz = (cv.to.z - cv.from.z) * cv.dir;
        cv.mesh.rotation.y = Math.atan2(dx, dz);
      }
      for (const rb of this.raidBeacons) {
        const u = (this.elapsed * 0.45 + rb.phase) % 1;
        const x = rb.from.x + (rb.to.x - rb.from.x) * u;
        const z = rb.from.z + (rb.to.z - rb.from.z) * u;
        const y = Math.max(rb.from.y, rb.to.y) + 1.1 + Math.sin(u * Math.PI) * 1.2;
        rb.mesh.position.set(x, y, z);
        rb.mesh.rotation.y = this.elapsed * 4.2;
        rb.mesh.scale.setScalar(0.85 + Math.sin(this.elapsed * 8 + rb.phase) * 0.2);
      }

      const windForce =
        this.weatherKind === 'sandstorm'
          ? 2.2
          : this.weatherKind === 'wind_east'
            ? 1.9
            : this.weatherKind === 'wind_west'
              ? -1.9
              : this.weatherKind === 'dusk_rain'
                ? 1.5
                : 1.1;

      let idx = 0;
      for (const node of this.nodes.values()) {
        node.banner.update(this.elapsed, windForce, idx * 0.73);
        if (node.raidFlag.visible) {
          node.raidFlag.position.y = node.pos.y + 5.1 + Math.sin(this.elapsed * 6) * 0.25;
          node.raidFlag.rotation.y = this.elapsed * 3;
        }
        idx += 1;
      }

      this.weather.update(dt, this.weatherKind, 0, 8, 0, 66, 18, 42);
      this.bundle.renderer.render(this.bundle.scene, this.camera);
      this.drawLabels();
    }

    this.cancelNext = afterDraw(this.bundle.renderer, this.bundle.isSoftwareGl, () => {
      this.tick(performance.now());
    });
  };

  public dispose() {
    this.disposed = true;
    this.cancelNext?.();
    this.resizeObs?.disconnect();
    if (this.bundle) {
      const dom = this.bundle.renderer.domElement;
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('pointerup', this.onPointerUp);
      dom.removeEventListener('pointermove', this.onPointerMove);
    }
    this.cloudMat.dispose();
    this.controls?.dispose();
    this.weather.dispose();
    this.bundle?.dispose();
    this.bundle = null;
  }
}
