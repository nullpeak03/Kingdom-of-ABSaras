import * as THREE from 'three';
import type { BackdropKey } from '../assets';
import type { RenderContextData } from '../renderer';
import { STANCES } from '../skills';
import {
  COLS,
  ROOM_H,
  ROOM_W,
  ROWS,
  TILE,
  roomKeyOf,
  type EnemyTier,
  type LinkColor,
  type RoomDef,
  type StageDef,
} from '../types';
import {
  _c,
  _m4,
  _q,
  _v3a,
  _v3b,
  addVoxelBox,
  createFlutterBanner,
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
  buildEnemyVoxel,
  buildNpcVoxel,
  buildPrinceVoxel,
  buildPrincessVoxel,
  type HumanoidRig,
} from './voxelModels';

const SCALE = 1 / TILE; // 1 tile (80px) = 1 world unit
const LINK_HEX: Record<LinkColor, string> = {
  turquoise: '#38B2AC',
  amber: '#E9A045',
  crimson: '#D94B4B',
};

const STAGE_BG: Record<BackdropKey, { bg: number; fog: number; weather: VoxelWeatherKind }> = {
  cistern: { bg: 0x16110e, fog: 0x1e1612, weather: 'mist' },
  colonnade: { bg: 0x1b1e24, fog: 0x2a231c, weather: 'sandstorm' },
  gardens: { bg: 0x102224, fog: 0x1b342d, weather: 'petals' },
  foundry: { bg: 0x1f0f0b, fog: 0x361810, weather: 'embers' },
  observatory: { bg: 0x0c1226, fog: 0x172242, weather: 'dawn' },
  aqueduct: { bg: 0x2b1d12, fog: 0x452d1a, weather: 'wind_east' },
  obsidian: { bg: 0x180a0d, fog: 0x301216, weather: 'embers' },
  catacombs: { bg: 0x151f22, fog: 0x203134, weather: 'mist' },
  bazaar: { bg: 0x301a14, fog: 0x4e291c, weather: 'sandstorm' },
  minaret: { bg: 0x162230, fog: 0x24364a, weather: 'snow' },
  ziggurat: { bg: 0x220c10, fog: 0x3b1318, weather: 'embers' },
  sanctum: { bg: 0x181729, fog: 0x321f24, weather: 'dawn' },
};

const OUTDOOR_BACKDROPS = new Set<BackdropKey>([
  'colonnade',
  'gardens',
  'aqueduct',
  'bazaar',
  'minaret',
  'observatory',
  'sanctum',
]);

function wxTo3D(px: number): number {
  return px * SCALE;
}
function wyTo3D(py: number): number {
  return -py * SCALE;
}

export type PlatformerCameraMode = 'side3d' | 'angled3d';

interface PoolEntry {
  mesh: THREE.Object3D;
  key?: string;
}

export class PlatformerVoxelRenderer {
  private bundle: VoxelRendererBundle | null;
  private camera: THREE.PerspectiveCamera;
  private cameraMode: PlatformerCameraMode = 'side3d';
  private staticGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private builtStageIndex = -1;
  private banners: FlutterBannerHandle[] = [];
  private torchFlames: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private torchWorldPositions: Array<{ x: number; y: number }> = [];
  private torchLight: THREE.PointLight | null = null;
  private roomTorches: THREE.PointLight[] = [];
  private hemiLight: THREE.HemisphereLight | null = null;
  private dirLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;

  private princeRig: HumanoidRig | null = null;
  private princeKey = '';
  private princessRig: HumanoidRig | null = null;
  private enemyRigs = new Map<string, { rig: HumanoidRig; tier: EnemyTier }>();
  private enemyTelegraphs = new Map<string, THREE.Mesh>();
  private npcRigs = new Map<string, HumanoidRig>();
  private dynMeshes = new Map<string, PoolEntry>();
  private shadowGeo: THREE.CircleGeometry;
  private shadowMat: THREE.MeshBasicMaterial;
  private telegraphGeo: THREE.OctahedronGeometry;
  private parryDome: THREE.Mesh | null = null;
  private currentFov = 34;
  private camLookAhead = 0;
  private particleInst: THREE.InstancedMesh | null = null;
  private maxParticles = 320;
  private weather: ReturnType<typeof createVoxelWeather>;
  private lastTime = 0;

  constructor(private container: HTMLElement) {
    this.bundle = createVoxelRenderer(container, {
      antialias: false,
      shadows: true,
      bgColor: 0x16110e,
      exposure: 1.15,
      fogColor: 0x1e1612,
      fogNear: 14,
      fogFar: 46,
    });

    const aspect = ROOM_W / ROOM_H;
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.2, 120);
    this.camera.position.set(8, -4.5, 16.5);

    this.shadowGeo = new THREE.CircleGeometry(0.42, 12);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowGeo.userData.shared = true;
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x090604,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.shadowMat.userData.shared = true;
    this.telegraphGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.telegraphGeo.userData.shared = true;

    this.weather = createVoxelWeather(this.bundle?.isSoftwareGl ? 90 : 200);

    if (this.bundle) {
      const scene = this.bundle.scene;
      this.hemiLight = new THREE.HemisphereLight(0xffdfb8, 0x26202c, 0.92);
      scene.add(this.hemiLight);

      this.dirLight = new THREE.DirectionalLight(0xffd29a, 1.65);
      this.dirLight.position.set(8, 12, 14);
      this.dirLight.castShadow = !this.bundle.isSoftwareGl;
      this.dirLight.shadow.mapSize.set(2048, 2048);
      this.dirLight.shadow.camera.near = 1;
      this.dirLight.shadow.camera.far = 42;
      this.dirLight.shadow.camera.left = -14;
      this.dirLight.shadow.camera.right = 14;
      this.dirLight.shadow.camera.top = 9;
      this.dirLight.shadow.camera.bottom = -9;
      this.dirLight.shadow.bias = -0.0005;
      this.dirLight.shadow.normalBias = 0.02;
      scene.add(this.dirLight);
      scene.add(this.dirLight.target);

      this.rimLight = new THREE.DirectionalLight(0x7ec2e8, 0.55);
      this.rimLight.position.set(-8, 8, -14);
      scene.add(this.rimLight);

      this.torchLight = new THREE.PointLight(0xff9f40, 2.2, 10, 1.4);
      scene.add(this.torchLight);

      for (let i = 0; i < 2; i++) {
        const pt = new THREE.PointLight(0xff9b3d, 2.4, 7.5, 1.6);
        pt.visible = false;
        scene.add(pt);
        this.roomTorches.push(pt);
      }

      this.parryDome = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.8, 16),
        new THREE.MeshBasicMaterial({
          color: '#62E2DA',
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      this.parryDome.visible = false;
      scene.add(this.parryDome);

      scene.add(this.staticGroup, this.dynamicGroup);
      scene.add(this.weather.points);

      const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      this.particleInst = new THREE.InstancedMesh(getSharedBoxGeometry(), pMat, this.maxParticles);
      this.particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.particleInst.frustumCulled = false;
      this.particleInst.count = 0;
      scene.add(this.particleInst);
    }
  }

  public isReady(): boolean {
    return this.bundle !== null;
  }

  public isSoftwareGl(): boolean {
    return this.bundle?.isSoftwareGl ?? false;
  }

  public getRenderer(): THREE.WebGLRenderer | null {
    return this.bundle?.renderer ?? null;
  }

  public setCameraMode(mode: PlatformerCameraMode): void {
    this.cameraMode = mode;
  }

  public getCameraMode(): PlatformerCameraMode {
    return this.cameraMode;
  }

  private clearStageVisuals() {
    disposeObject3D(this.staticGroup);
    this.staticGroup.clear();
    this.banners = [];
    this.torchFlames = [];
    this.torchWorldPositions = [];
    for (const v of this.enemyRigs.values()) {
      this.dynamicGroup.remove(v.rig.root);
      disposeObject3D(v.rig.root);
    }
    this.enemyRigs.clear();
    for (const tm of this.enemyTelegraphs.values()) {
      this.dynamicGroup.remove(tm);
      disposeObject3D(tm);
    }
    this.enemyTelegraphs.clear();
    for (const r of this.npcRigs.values()) {
      this.dynamicGroup.remove(r.root);
      disposeObject3D(r.root);
    }
    this.npcRigs.clear();
    for (const p of this.dynMeshes.values()) {
      this.dynamicGroup.remove(p.mesh);
      disposeObject3D(p.mesh);
    }
    this.dynMeshes.clear();
    if (this.princessRig) {
      this.dynamicGroup.remove(this.princessRig.root);
      disposeObject3D(this.princessRig.root);
      this.princessRig = null;
    }
  }

  private buildStageStatic(stage: StageDef) {
    if (!this.bundle) return;
    this.clearStageVisuals();
    this.builtStageIndex = stage.index;

    const bgInfo = STAGE_BG[stage.backdrop] ?? STAGE_BG.cistern;
    this.bundle.scene.background = new THREE.Color(bgInfo.bg);
    this.bundle.scene.fog = new THREE.Fog(bgInfo.fog, 16, 48);

    const pal = stage.palette;
    const solidMat = getVoxelMaterial(pal.stoneBase, { pattern: 'brick', roughness: 0.88 });
    const rimMat = getVoxelMaterial(pal.stoneRim, { pattern: 'stone', roughness: 0.78 });
    const ledgeMat = getVoxelMaterial(pal.trim, { pattern: 'wood', roughness: 0.74 });
    const backWallMat = getVoxelMaterial(pal.stoneDark, { pattern: 'stone', roughness: 0.94 });
    const pillarMat = getVoxelMaterial(pal.arch, { pattern: 'brick', roughness: 0.86 });
    const flameMat = getVoxelMaterial('#FFB347', {
      emissive: '#FF6B1A',
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const sconceMat = getVoxelMaterial('#4A3628', { pattern: 'metal' });

    // Count solids & ledges across all rooms for fast InstancedMesh batching
    const solidPositions: Array<[number, number, boolean]> = [];
    const ledgePositions: Array<[number, number]> = [];
    const roomMap = new Map<string, RoomDef>(stage.rooms.map((r) => [roomKeyOf(r.rx, r.ry), r]));

    const isSolidAt = (rx: number, ry: number, c: number, r: number): boolean => {
      let nrx = rx;
      let nry = ry;
      let nc = c;
      let nr = r;
      if (nc < 0) { nrx -= 1; nc += COLS; }
      else if (nc >= COLS) { nrx += 1; nc -= COLS; }
      if (nr < 0) { nry -= 1; nr += ROWS; }
      else if (nr >= ROWS) { nry += 1; nr -= ROWS; }
      const rm = roomMap.get(roomKeyOf(nrx, nry));
      if (!rm) return true;
      return rm.grid[nr][nc] === '#';
    };

    const friezeMat = getVoxelMaterial(pal.trim, { pattern: 'tile', roughness: 0.55 });
    const capMat = getVoxelMaterial(pal.stoneRim, { pattern: 'stone', roughness: 0.72 });
    const isOutdoor = OUTDOOR_BACKDROPS.has(stage.backdrop);
    const slitMat = getVoxelMaterial(isOutdoor ? '#FFE0A3' : '#6A8EA0', {
      emissive: isOutdoor ? '#F5A642' : '#2C5266',
      emissiveIntensity: isOutdoor ? 1.15 : 0.42,
      roughness: 0.25,
    });

    for (const room of stage.rooms) {
      const ox = room.rx * COLS;
      const oy = room.ry * ROWS;

      // Recessed architectural back wall for each room (depth Z = -1.6)
      addVoxelBox(this.staticGroup, COLS, ROWS, 0.3, ox + COLS * 0.5, -(oy + ROWS), -1.65, backWallMat, false, true);

      // Decorative Persian arches / columns with bases, capitals, and stepped spandrels
      const cols = [2.5, 6.5, 10.5, 14.0];
      for (const pc of cols) {
        addVoxelBox(this.staticGroup, 0.55, ROWS - 1.2, 0.55, ox + pc, -(oy + ROWS - 0.6), -1.25, pillarMat, false, true);
        addVoxelBox(this.staticGroup, 0.86, 0.36, 0.72, ox + pc, -(oy + ROWS - 0.6), -1.22, capMat, false, true);
        addVoxelBox(this.staticGroup, 0.86, 0.32, 0.72, ox + pc, -(oy + 2.42), -1.22, capMat, false, true);
      }
      // Stepped arch spandrels between pillars & recessed glowing window slits
      for (let i = 0; i < cols.length - 1; i++) {
        const mid = (cols[i] + cols[i + 1]) * 0.5;
        const span = cols[i + 1] - cols[i];
        addVoxelBox(this.staticGroup, span * 0.42, 0.42, 0.34, ox + cols[i] + span * 0.24, -(oy + 2.68), -1.32, pillarMat, false, true);
        addVoxelBox(this.staticGroup, span * 0.42, 0.42, 0.34, ox + cols[i + 1] - span * 0.24, -(oy + 2.68), -1.32, pillarMat, false, true);
        addVoxelBox(this.staticGroup, 0.42, 1.55, 0.14, ox + mid, -(oy + 5.6), -1.48, slitMat, false, false);
        addVoxelBox(this.staticGroup, 0.68, 0.16, 0.24, ox + mid, -(oy + 5.72), -1.44, capMat, false, false);
      }
      // Arched lintel beam + mosaic frieze strip
      addVoxelBox(this.staticGroup, COLS - 1.2, 0.45, 0.4, ox + COLS * 0.5, -(oy + 2.1), -1.2, pillarMat, false, true);
      addVoxelBox(this.staticGroup, COLS - 1.4, 0.18, 0.46, ox + COLS * 0.5, -(oy + 1.62), -1.16, friezeMat, false, false);

      // Fluttering decorative royal wall banners
      for (const bc of [4.5, 12.0]) {
        const b = createFlutterBanner(pal.banner, pal.trim, {
          bannerWidth: 0.72,
          bannerHeight: 1.9,
          segments: 4,
          wallMounted: true,
        });
        b.group.position.set(ox + bc, -(oy + 2.3), -1.12);
        this.staticGroup.add(b.group);
        this.banners.push(b);
      }

      // Sanctuary sunlit arch glow
      if (room.isSanctuary) {
        addVoxelBox(
          this.staticGroup, 5.5, 5.2, 0.2, ox + 10, -(oy + 7.4), -1.45,
          getVoxelMaterial('#FFE8B6', { emissive: '#FFCC70', emissiveIntensity: 1.3 }),
          false, false,
        );
      }

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = room.grid[r][c];
          const wx = ox + c + 0.5;
          const wy = -(oy + r + 0.5);
          if (ch === '#') {
            const topExposed = !isSolidAt(room.rx, room.ry, c, r - 1);
            solidPositions.push([wx, wy, topExposed]);
          } else if (ch === '=') {
            ledgePositions.push([wx, wy]);
          }
        }
      }

      // Wall torches
      for (const t of room.torches ?? []) {
        const tx = ox + t.col + 0.5;
        const ty = -(oy + t.row + 0.65);
        addVoxelBox(this.staticGroup, 0.16, 0.48, 0.22, tx, ty - 0.15, -0.92, sconceMat, false, false);
        const flame = addVoxelBox(this.staticGroup, 0.22, 0.3, 0.22, tx, ty + 0.32, -0.92, flameMat, false, false);
        this.torchFlames.push({ mesh: flame, baseY: ty + 0.47, phase: tx * 1.7 + ty * 2.3 });
        this.torchWorldPositions.push({ x: tx, y: ty + 0.45 });
      }
    }

    // Batch solid voxel blocks
    if (solidPositions.length > 0) {
      const box = getSharedBoxGeometry();
      const inst = new THREE.InstancedMesh(box, solidMat, solidPositions.length);
      inst.castShadow = !this.bundle.isSoftwareGl;
      inst.receiveShadow = true;
      const topRims: Array<[number, number]> = [];
      solidPositions.forEach(([x, y, exposed], i) => {
        _v3a.set(x, y, 0);
        _v3b.set(1.0, 1.0, 2.0);
        _m4.compose(_v3a, _q, _v3b);
        inst.setMatrixAt(i, _m4);
        if (exposed) topRims.push([x, y]);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.staticGroup.add(inst);

      if (topRims.length > 0) {
        const rimInst = new THREE.InstancedMesh(box, rimMat, topRims.length);
        rimInst.receiveShadow = true;
        topRims.forEach(([x, y], i) => {
          _v3a.set(x, y + 0.44, 0);
          _v3b.set(1.02, 0.14, 2.08);
          _m4.compose(_v3a, _q, _v3b);
          rimInst.setMatrixAt(i, _m4);
        });
        rimInst.instanceMatrix.needsUpdate = true;
        rimInst.computeBoundingSphere();
        this.staticGroup.add(rimInst);
      }
    }

    if (ledgePositions.length > 0) {
      const inst = new THREE.InstancedMesh(getSharedBoxGeometry(), ledgeMat, ledgePositions.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      ledgePositions.forEach(([x, y], i) => {
        _v3a.set(x, y + 0.36, 0);
        _v3b.set(1.02, 0.24, 1.55);
        _m4.compose(_v3a, _q, _v3b);
        inst.setMatrixAt(i, _m4);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.staticGroup.add(inst);
    }
  }

  private getOrCreateDyn(id: string, key: string, factory: () => THREE.Object3D): THREE.Object3D {
    const existing = this.dynMeshes.get(id);
    if (existing && existing.key === key) {
      existing.mesh.visible = true;
      return existing.mesh;
    }
    if (existing) {
      this.dynamicGroup.remove(existing.mesh);
      disposeObject3D(existing.mesh);
    }
    const mesh = factory();
    this.dynamicGroup.add(mesh);
    this.dynMeshes.set(id, { mesh, key });
    return mesh;
  }

  public render(data: RenderContextData): void {
    if (!this.bundle || this.bundle.contextLost) return;

    const w = Math.max(1, this.container.clientWidth || ROOM_W);
    const h = Math.max(1, this.container.clientHeight || ROOM_H);
    if (
      Math.abs(this.bundle.renderer.domElement.width - Math.floor(w * this.bundle.renderer.getPixelRatio())) > 4 ||
      Math.abs(this.bundle.renderer.domElement.height - Math.floor(h * this.bundle.renderer.getPixelRatio())) > 4
    ) {
      this.bundle.resize(w, h);
    }

    if (this.builtStageIndex !== data.stage.index) {
      this.buildStageStatic(data.stage);
    }

    const dt = Math.min(0.08, Math.max(0.001, data.time - this.lastTime || 1 / 60));
    this.lastTime = data.time;
    const t = data.time;

    // Update camera to frame the exact 16x9 virtual viewport centered on camX/camY
    const cx = wxTo3D(data.camX + ROOM_W * 0.5 + data.shakeX);
    const cy = wyTo3D(data.camY + ROOM_H * 0.5 + data.shakeY);
    const baseDist = (ROWS * 0.5) / Math.tan((34 * Math.PI) / 360);
    const pRef = data.player;
    const targetAhead = this.cameraMode === 'angled3d' ? pRef.facing * 1.15 : 0;
    this.camLookAhead = THREE.MathUtils.damp(this.camLookAhead, targetAhead, 4.5, dt);
    const shakeMag = Math.hypot(data.shakeX, data.shakeY);
    const targetFov = shakeMag > 1.8 ? 32.8 : pRef.action === 'slash' ? 33.4 : 34;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 10, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.01) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
    if (this.cameraMode === 'angled3d') {
      this.camera.position.set(cx - 2.1 + this.camLookAhead * 0.65, cy + 1.85, baseDist * 1.03);
    } else {
      this.camera.position.set(cx, cy + 0.65, baseDist * 0.99);
    }
    this.camera.lookAt(cx + this.camLookAhead * 0.45, cy, 0);

    if (this.dirLight) {
      this.dirLight.position.set(cx + 6, cy + 11, 14);
      this.dirLight.target.position.set(cx, cy, 0);
    }

    // Snap 2 reusable warm point lights to the nearest wall torches
    if (this.roomTorches.length > 0 && this.torchWorldPositions.length > 0) {
      let best0 = -1;
      let best1 = -1;
      let d0 = Infinity;
      let d1 = Infinity;
      for (let i = 0; i < this.torchWorldPositions.length; i++) {
        const tp = this.torchWorldPositions[i];
        const dd = (tp.x - cx) * (tp.x - cx) + (tp.y - cy) * (tp.y - cy);
        if (dd < d0) {
          d1 = d0;
          best1 = best0;
          d0 = dd;
          best0 = i;
        } else if (dd < d1) {
          d1 = dd;
          best1 = i;
        }
      }
      const picks = [best0, best1];
      for (let i = 0; i < this.roomTorches.length; i++) {
        const pt = this.roomTorches[i];
        const idx = picks[i];
        if (idx >= 0) {
          const tp = this.torchWorldPositions[idx];
          pt.visible = true;
          pt.position.set(tp.x, tp.y, -0.35);
          pt.intensity = 2.2 + Math.sin(t * 13 + idx * 2.1) * 0.35;
        } else {
          pt.visible = false;
        }
      }
    }

    // Hide all dynamic meshes; mark used ones visible
    for (const p of this.dynMeshes.values()) p.mesh.visible = false;

    const pal = data.stage.palette;

    // Loose tiles
    for (const lt of data.looseTiles) {
      if (lt.status === 'broken') continue;
      const m = this.getOrCreateDyn(`lt_${lt.key}`, pal.stoneLight, () =>
        addVoxelBox(new THREE.Group(), 0.96, 0.28, 1.5, 0, -0.14, 0, getVoxelMaterial(pal.stoneLight, { pattern: 'brick' })),
      );
      const jitter = lt.status === 'shaking' ? Math.sin(t * 55) * 0.06 : 0;
      m.position.set(wxTo3D(lt.wx + TILE * 0.5) + jitter, wyTo3D(lt.wy + 12), 0);
    }

    // Cracked walls
    for (const cw of data.crackedWalls) {
      if (cw.broken) continue;
      const m = this.getOrCreateDyn(`cw_${cw.key}`, pal.stoneRim, () =>
        addVoxelBox(new THREE.Group(), 0.98, 0.98, 1.9, 0, -0.49, 0, getVoxelMaterial(pal.stoneLight, { pattern: 'ash' })),
      );
      m.position.set(wxTo3D(cw.wx + TILE * 0.5), wyTo3D(cw.wy + TILE * 0.5), 0);
    }

    // Spikes
    for (const sp of data.spikes) {
      if (sp.extension < 0.05) continue;
      const g = this.getOrCreateDyn(`sp_${sp.key}`, 'spike', () => {
        const grp = new THREE.Group();
        const mat = getVoxelMaterial('#B8C2CC', { pattern: 'metal', roughness: 0.25 });
        for (const ox of [-0.3, 0, 0.3]) {
          addVoxelBox(grp, 0.1, 0.65, 0.1, ox, 0, 0, mat);
        }
        return grp;
      });
      g.position.set(wxTo3D(sp.wx + TILE * 0.5), wyTo3D(sp.wy + TILE), 0);
      g.scale.set(1, Math.max(0.08, sp.extension), 1);
    }

    // Chompers
    for (const ch of data.chompers) {
      const g = this.getOrCreateDyn(`ch_${ch.id}`, 'chomper', () => {
        const grp = new THREE.Group();
        const metal = getVoxelMaterial('#7A828A', { pattern: 'metal' });
        addVoxelBox(grp, 0.88, 0.28, 1.1, 0, 0, 0, metal);
        addVoxelBox(grp, 0.88, 0.28, 1.1, 0, 0.72, 0, metal);
        return grp;
      });
      g.position.set(wxTo3D(ch.wx + TILE * 0.5), wyTo3D(ch.wy + TILE), 0);
      const top = g.children[1];
      if (top) top.position.y = 0.86 - ch.closeness * 0.56;
    }

    // Pendulums
    for (const pd of data.pendulums) {
      const g = this.getOrCreateDyn(`pd_${pd.id}`, `${pd.length}`, () => {
        const grp = new THREE.Group();
        const chain = getVoxelMaterial('#626A73', { pattern: 'metal' });
        const blade = getVoxelMaterial('#DCE3EA', { pattern: 'metal', roughness: 0.2 });
        const len = pd.length * SCALE;
        addVoxelBox(grp, 0.08, len, 0.08, 0, -len, 0, chain);
        addVoxelBox(grp, 0.9, 0.34, 0.14, 0, -len - 0.16, 0, blade);
        return grp;
      });
      g.position.set(wxTo3D(pd.pivotX), wyTo3D(pd.pivotY), 0);
      g.rotation.z = pd.angle;
    }

    // Moving platforms
    for (const mp of data.platforms) {
      const w3 = mp.w * SCALE;
      const m = this.getOrCreateDyn(`mp_${mp.id}`, `${w3}`, () => {
        const grp = new THREE.Group();
        addVoxelBox(grp, w3, 0.26, 1.5, 0, -0.26, 0, getVoxelMaterial('#D9A84E', { pattern: 'metal' }));
        return grp;
      });
      m.position.set(wxTo3D(mp.x + mp.w * 0.5), wyTo3D(mp.y), 0);
    }

    // Push blocks
    for (const pb of data.pushBlocks) {
      const m = this.getOrCreateDyn(`pb_${pb.id}`, 'pb', () =>
        addVoxelBox(new THREE.Group(), 0.92, 0.92, 1.15, 0, 0, 0, getVoxelMaterial('#C99A5B', { pattern: 'stone' })),
      );
      m.position.set(wxTo3D(pb.x + pb.w * 0.5), wyTo3D(pb.y + pb.h), 0);
    }

    // Gates
    for (const gt of data.gates) {
      const col = LINK_HEX[gt.color];
      const h3 = gt.height * SCALE;
      const g = this.getOrCreateDyn(`gt_${gt.id}`, `${col}|${h3}`, () => {
        const grp = new THREE.Group();
        const barMat = getVoxelMaterial('#525860', { pattern: 'metal' });
        const trimMat = getVoxelMaterial(col, { emissive: col, emissiveIntensity: 0.45 });
        for (const ox of [-0.22, 0, 0.22]) {
          addVoxelBox(grp, 0.08, h3, 0.14, ox, 0, 0, barMat);
        }
        addVoxelBox(grp, 0.66, 0.16, 0.22, 0, 0.02, 0, trimMat);
        return grp;
      });
      const lift = gt.openRatio * (h3 - 0.15);
      g.position.set(wxTo3D(gt.wx + TILE * 0.5), wyTo3D(gt.bottomY + TILE) + lift, 0);
    }

    // Pressure plates
    for (const pl of data.plates) {
      const col = LINK_HEX[pl.color];
      const g = this.getOrCreateDyn(`pl_${pl.id}`, col, () =>
        addVoxelBox(new THREE.Group(), 0.78, 0.14, 1.0, 0, 0, 0, getVoxelMaterial(col, { emissive: col, emissiveIntensity: 0.5 })),
      );
      g.position.set(wxTo3D(pl.wx + TILE * 0.5), wyTo3D(pl.wy + TILE) - pl.depressed * 0.08, 0);
    }

    // Mirror beams
    for (const mb of data.mirrorBeams ?? []) {
      if (mb.phase === 'off') continue;
      const w3 = Math.max(0.18, mb.w * SCALE);
      const h3 = Math.max(0.18, mb.h * SCALE);
      const col = mb.phase === 'active' ? '#FFE07A' : '#FF8C42';
      const m = this.getOrCreateDyn(`mb_${mb.id}`, `${mb.phase}|${w3}|${h3}`, () => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(w3, h3, 0.32),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: mb.phase === 'active' ? 0.85 : 0.32 }),
        );
        return mesh;
      });
      m.position.set(wxTo3D(mb.x + mb.w * 0.5), wyTo3D(mb.y + mb.h * 0.5), 0);
    }

    // Ember vents
    for (const ev of data.emberVents ?? []) {
      if (ev.phase === 'dormant') continue;
      const h3 = (ev.height * SCALE) * (ev.phase === 'erupting' ? Math.max(0.3, ev.intensity) : 0.25);
      const col = ev.phase === 'erupting' ? '#FF6B1A' : '#A6623B';
      const m = this.getOrCreateDyn(`ev_${ev.id}`, `${ev.phase}`, () =>
        new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 1, 0.68),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: ev.phase === 'erupting' ? 0.82 : 0.38 }),
        ),
      );
      m.scale.set(1, h3, 1);
      m.position.set(wxTo3D(ev.wx + TILE * 0.5), wyTo3D(ev.wy + TILE) + h3 * 0.5, 0);
    }

    // Pickups (floating spinning voxel gems/potions/swords)
    for (const pk of data.pickups) {
      if (pk.collected) continue;
      const col =
        pk.kind === 'heal'
          ? '#E64848'
          : pk.kind === 'max_hp'
            ? '#FF5E7E'
            : pk.kind === 'sand'
              ? '#F2C16B'
              : pk.kind === 'sword'
                ? '#DCE8F5'
                : '#62E2DA';
      const g = this.getOrCreateDyn(`pk_${pk.id}`, pk.kind, () => {
        const grp = new THREE.Group();
        const mat = getVoxelMaterial(col, { emissive: col, emissiveIntensity: 0.9, roughness: 0.25 });
        addVoxelBox(grp, pk.kind === 'sword' ? 0.16 : 0.36, pk.kind === 'sword' ? 0.85 : 0.42, 0.36, 0, -0.2, 0, mat, false, false);
        return grp;
      });
      g.position.set(wxTo3D(pk.wx + TILE * 0.5), wyTo3D(pk.wy + TILE * 0.5) + Math.sin(t * 3.8) * 0.12, 0);
      g.rotation.y = t * 2.1;
    }

    // Checkpoints (braziers)
    for (const cp of data.checkpoints) {
      const g = this.getOrCreateDyn(`cp_${cp.id}`, cp.lit ? 'lit' : 'off', () => {
        const grp = new THREE.Group();
        addVoxelBox(grp, 0.52, 0.55, 0.52, 0, 0, 0, getVoxelMaterial('#6E553D', { pattern: 'metal' }));
        if (cp.lit) {
          addVoxelBox(grp, 0.34, 0.46, 0.34, 0, 0.55, 0, getVoxelMaterial('#62E2DA', { emissive: '#38B2AC', emissiveIntensity: 1.8 }), false, false);
        }
        return grp;
      });
      g.position.set(wxTo3D(cp.wx + TILE * 0.5), wyTo3D(cp.wy + TILE), -0.35);
    }

    // Exit arch in current room
    if (data.currentRoom.exit) {
      const ex = data.currentRoom.exit;
      const ox = data.currentRoom.rx * ROOM_W;
      const oy = data.currentRoom.ry * ROOM_H;
      const g = this.getOrCreateDyn(`exit_${data.currentRoom.rx}_${data.currentRoom.ry}`, 'exit', () => {
        const grp = new THREE.Group();
        const frame = getVoxelMaterial('#E9A842', { pattern: 'metal' });
        addVoxelBox(grp, 0.2, 2.0, 0.5, -0.58, 0, -0.45, frame);
        addVoxelBox(grp, 0.2, 2.0, 0.5, 0.58, 0, -0.45, frame);
        addVoxelBox(grp, 1.4, 0.26, 0.5, 0, 2.0, -0.45, frame);
        addVoxelBox(grp, 0.96, 1.95, 0.16, 0, 0, -0.5, getVoxelMaterial('#62E2DA', { emissive: '#38B2AC', emissiveIntensity: 1.4 }), false, false);
        return grp;
      });
      g.position.set(wxTo3D(ox + ex.col * TILE + TILE * 0.5), wyTo3D(oy + (ex.row + 1) * TILE), 0);
    }

    // Princess
    if (data.currentRoom.princess) {
      if (!this.princessRig) {
        this.princessRig = buildPrincessVoxel();
        this.dynamicGroup.add(this.princessRig.root);
      }
      const pr = data.currentRoom.princess;
      const ox = data.currentRoom.rx * ROOM_W;
      const oy = data.currentRoom.ry * ROOM_H;
      this.princessRig.root.visible = true;
      this.princessRig.root.position.set(wxTo3D(ox + pr.col * TILE + TILE * 0.5), wyTo3D(oy + (pr.row + 1) * TILE), 0);
      this.princessRig.root.rotation.y = -Math.PI * 0.35;
      animateHumanoid(this.princessRig, { time: t, speedNorm: 0.08 });
    } else if (this.princessRig) {
      this.princessRig.root.visible = false;
    }

    // Dialogue NPCs
    for (const r of this.npcRigs.values()) r.root.visible = false;
    for (const dlg of data.dialogueTriggers ?? []) {
      let rig = this.npcRigs.get(dlg.id);
      if (!rig) {
        rig = buildNpcVoxel(dlg.speaker);
        this.dynamicGroup.add(rig.root);
        this.npcRigs.set(dlg.id, rig);
      }
      rig.root.visible = true;
      rig.root.position.set(wxTo3D(dlg.wx + TILE * 0.5), wyTo3D(dlg.wy + TILE), -0.2);
      rig.root.rotation.y = Math.PI * 0.25;
      animateHumanoid(rig, { time: t, speedNorm: 0.06 });
    }

    // Prince (Player)
    const p = data.player;
    const stanceDef = STANCES[p.stance] ?? STANCES.balanced;
    const pKey = `${p.armorTier}|${stanceDef.arcColor}`;
    if (!this.princeRig || this.princeKey !== pKey) {
      if (this.princeRig) {
        this.dynamicGroup.remove(this.princeRig.root);
        disposeObject3D(this.princeRig.root);
      }
      this.princeRig = buildPrinceVoxel(p.armorTier, stanceDef.arcColor);
      const pShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      pShadow.position.y = 0.03;
      this.princeRig.root.add(pShadow);
      this.dynamicGroup.add(this.princeRig.root);
      this.princeKey = pKey;
    }
    const px = wxTo3D(p.x + p.w * 0.5);
    const py = wyTo3D(p.y + p.h);
    this.princeRig.root.position.set(px, py, 0.12);
    this.princeRig.root.rotation.y = p.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    if (this.princeRig.weapon) this.princeRig.weapon.visible = p.hasSword;
    this.princeRig.root.visible = p.invulnTimer <= 0 || Math.floor(t * 18) % 2 === 0;
    animateHumanoid(this.princeRig, {
      time: t,
      speedNorm: Math.min(1, Math.abs(p.vx) / 280),
      attacking: p.action === 'slash' || p.action === 'plunge',
      blocking: p.action === 'parry',
      airborne: !p.grounded && p.action !== 'ledge_hang',
      dead: p.action === 'dead',
      hurt: p.action === 'hurt',
      crouching: p.action === 'crouch' || p.action === 'dodge',
      slashVisible: p.action === 'slash' && p.actionTimer > 0.08,
    });

    if (this.parryDome) {
      this.parryDome.visible = p.action === 'parry';
      if (this.parryDome.visible) {
        this.parryDome.position.set(px + p.facing * 0.25, py + 0.85, 0.35);
        this.parryDome.scale.setScalar(0.92 + Math.sin(t * 28) * 0.1);
      }
    }

    if (this.torchLight) {
      this.torchLight.position.set(px, py + 1.3, 1.4);
      this.torchLight.intensity = 2.0 + Math.sin(t * 11) * 0.25;
    }

    // Enemies
    for (const v of this.enemyRigs.values()) v.rig.root.visible = false;
    for (const tm of this.enemyTelegraphs.values()) tm.visible = false;
    for (const e of data.enemies) {
      let entry = this.enemyRigs.get(e.id);
      if (!entry || entry.tier !== e.tier) {
        if (entry) {
          this.dynamicGroup.remove(entry.rig.root);
          disposeObject3D(entry.rig.root);
        }
        const rig = buildEnemyVoxel(e.tier);
        const eShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        eShadow.position.y = 0.03;
        eShadow.scale.setScalar(e.w > 48 ? 1.35 : 0.96);
        rig.root.add(eShadow);
        this.dynamicGroup.add(rig.root);
        entry = { rig, tier: e.tier };
        this.enemyRigs.set(e.id, entry);
      }
      const ex = wxTo3D(e.x + e.w * 0.5);
      const ey = wyTo3D(e.y + e.h);
      entry.rig.root.visible = true;
      entry.rig.root.position.set(ex, ey, 0.1);
      entry.rig.root.rotation.y = e.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      animateHumanoid(entry.rig, {
        time: t + e.id.length,
        speedNorm: Math.min(1, Math.abs(e.vx) / 200),
        attacking:
          e.ai === 'strike' || e.ai === 'lunge' || e.ai === 'slam' || e.ai === 'sweep2' || e.ai === 'cast' || e.ai === 'whirlwind',
        blocking: e.ai === 'parry' || e.ai === 'cross_guard',
        dead: e.ai === 'dead',
        hurt: e.ai === 'hurt' || e.ai === 'staggered',
      });

      const isWindup = e.ai.includes('windup') || e.ai.includes('telegraph');
      if (isWindup) {
        let tm = this.enemyTelegraphs.get(e.id);
        if (!tm) {
          tm = new THREE.Mesh(
            this.telegraphGeo,
            new THREE.MeshBasicMaterial({ color: '#F5C45E' }),
          );
          this.dynamicGroup.add(tm);
          this.enemyTelegraphs.set(e.id, tm);
        }
        (tm.material as THREE.MeshBasicMaterial).color.set(e.unblockable ? '#FF3B3B' : '#F5C45E');
        tm.visible = true;
        tm.position.set(ex, wyTo3D(e.y) + 0.52, 0.32);
        tm.rotation.y = t * 6.5;
        tm.scale.setScalar((e.unblockable ? 1.25 : 0.95) + Math.sin(t * 24) * 0.18);
      }
    }

    // Projectiles (arrows, waves, flasks, fire patches, keystones)
    for (const ar of data.arrows) {
      const m = this.getOrCreateDyn(`ar_${ar.id}`, 'ar', () =>
        new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#F5ECE0' })),
      );
      m.position.set(wxTo3D(ar.x), wyTo3D(ar.y), 0.15);
      m.rotation.z = Math.atan2(-ar.vy, ar.vx);
    }
    for (const wv of data.waves) {
      const col = wv.fromPlayer ? '#62E2DA' : '#FF7B29';
      const m = this.getOrCreateDyn(`wv_${wv.id}`, col, () =>
        new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.45), new THREE.MeshBasicMaterial({ color: col })),
      );
      m.position.set(wxTo3D(wv.x), wyTo3D(wv.y - 30), 0.15);
    }
    for (const fl of data.flasks ?? []) {
      const m = this.getOrCreateDyn(`fl_${fl.id}`, 'fl', () =>
        new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), new THREE.MeshBasicMaterial({ color: '#52D17C' })),
      );
      m.position.set(wxTo3D(fl.x), wyTo3D(fl.y), 0.15);
      m.rotation.z = t * 10;
    }
    for (const fp of data.firePatches ?? []) {
      const w3 = Math.max(0.4, fp.w * SCALE);
      const m = this.getOrCreateDyn(`fp_${fp.id}`, `${w3}`, () =>
        new THREE.Mesh(new THREE.BoxGeometry(w3, 0.32, 0.55), new THREE.MeshBasicMaterial({ color: '#FF6B1A', transparent: true, opacity: 0.82 })),
      );
      m.position.set(wxTo3D(fp.x + fp.w * 0.5), wyTo3D(fp.y - 12), 0.15);
    }
    for (const ks of data.keystones ?? []) {
      const m = this.getOrCreateDyn(`ks_${ks.id}`, 'ks', () =>
        new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), getVoxelMaterial('#8A7868', { pattern: 'stone' })),
      );
      m.position.set(wxTo3D(ks.x + ks.w * 0.5), wyTo3D(ks.y + ks.h * 0.5), 0.15);
    }

    // Instanced gameplay pixel particles
    if (this.particleInst) {
      const count = Math.min(this.maxParticles, data.particles.length);
      this.particleInst.count = count;
      for (let i = 0; i < count; i++) {
        const pt = data.particles[i];
        const sz = Math.max(0.06, pt.size * SCALE * 1.4);
        _v3a.set(wxTo3D(pt.x), wyTo3D(pt.y), 0.25);
        _v3b.set(sz, sz, sz);
        _m4.compose(_v3a, _q, _v3b);
        this.particleInst.setMatrixAt(i, _m4);
        _c.set(pt.color);
        this.particleInst.setColorAt(i, _c);
      }
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }

    // Animate banners & flickering torch flames
    const wind = data.windState?.phase === 'gust' ? data.windState.dir * 2.2 : 1.0;
    for (let i = 0; i < this.banners.length; i++) {
      this.banners[i].update(t, wind, i * 0.9);
    }
    for (const tf of this.torchFlames) {
      const f = 0.8 + Math.sin(t * 14 + tf.phase) * 0.22;
      tf.mesh.scale.set(0.22 * f, 0.3 * (0.85 + Math.cos(t * 17 + tf.phase) * 0.28), 0.22 * f);
      tf.mesh.position.y = tf.baseY + (f - 0.8) * 0.08;
    }

    // Ambient stage weather particles
    const bgInfo = STAGE_BG[data.stage.backdrop] ?? STAGE_BG.cistern;
    const wk: VoxelWeatherKind = data.currentRoom.isSanctuary ? 'dawn' : bgInfo.weather;
    this.weather.update(dt, wk, cx, cy, 0.4, 20, 12, 5);

    this.bundle.renderer.render(this.bundle.scene, this.camera);
  }

  public dispose(): void {
    this.clearStageVisuals();
    if (this.princeRig) {
      disposeObject3D(this.princeRig.root);
      this.princeRig = null;
    }
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.telegraphGeo.dispose();
    if (this.parryDome) {
      this.parryDome.geometry.dispose();
      (this.parryDome.material as THREE.Material).dispose();
      this.parryDome = null;
    }
    this.particleInst?.material && (this.particleInst.material as THREE.Material).dispose();
    this.weather.dispose();
    this.bundle?.dispose();
    this.bundle = null;
  }
}

/**
 * Crisp 2D HUD overlay drawn on top of the transparent 2D canvas over the 3D WebGL scene.
 */
export function drawPlatformerOverlay2D(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);

  // Rewind / Chrono tint
  if (data.rewindAlpha > 0.01) {
    ctx.fillStyle = `rgba(217, 138, 43, ${data.rewindAlpha * 0.22})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }
  if ((data.chronoAlpha ?? 0) > 0.01) {
    ctx.fillStyle = `rgba(46, 139, 139, ${(data.chronoAlpha ?? 0) * 0.22})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }

  // Contextual interaction prompt
  if (data.promptText) {
    const sx = Math.max(110, Math.min(ROOM_W - 110, data.promptX - data.camX));
    const sy = Math.max(54, Math.min(ROOM_H - 54, data.promptY - data.camY));
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(data.promptText).width;
    ctx.fillStyle = 'rgba(20, 15, 12, 0.88)';
    ctx.fillRect(sx - tw * 0.5 - 12, sy - 15, tw + 24, 28);
    ctx.strokeStyle = '#D98A2B';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - tw * 0.5 - 12, sy - 15, tw + 24, 28);
    ctx.fillStyle = '#F5ECE0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.promptText, sx, sy - 1);
  }

  // Mini-map
  if (data.showMiniMap && data.rooms.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const r of data.rooms) {
      if (r.rx < minX) minX = r.rx;
      if (r.rx > maxX) maxX = r.rx;
      if (r.ry < minY) minY = r.ry;
      if (r.ry > maxY) maxY = r.ry;
    }
    const cw = 26;
    const ch = 16;
    const gap = 3;
    const pad = 8;
    const totalW = (maxX - minX + 1) * (cw + gap) - gap + pad * 2;
    const totalH = (maxY - minY + 1) * (ch + gap) - gap + pad * 2;
    const ox = ROOM_W - totalW - 14;
    const oy = 14;
    ctx.fillStyle = 'rgba(20, 15, 12, 0.8)';
    ctx.fillRect(ox, oy, totalW, totalH);
    ctx.strokeStyle = '#47362A';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, oy, totalW, totalH);

    for (const r of data.rooms) {
      const rk = roomKeyOf(r.rx, r.ry);
      const isCur = r.rx === data.currentRoom.rx && r.ry === data.currentRoom.ry;
      const visited = data.visitedRooms.has(rk);
      const rx = ox + pad + (r.rx - minX) * (cw + gap);
      const ry = oy + pad + (r.ry - minY) * (ch + gap);
      ctx.fillStyle = isCur ? '#D98A2B' : visited ? '#4A3A2E' : 'rgba(56, 44, 36, 0.45)';
      ctx.fillRect(rx, ry, cw, ch);
      if (r.exit || r.princess) {
        ctx.fillStyle = '#62E2DA';
        ctx.fillRect(rx + cw - 5, ry + 3, 3, ch - 6);
      }
      if (isCur) {
        const pxRel = Math.max(0, Math.min(1, (data.player.x - r.rx * ROOM_W) / ROOM_W));
        ctx.fillStyle = '#FFF4DF';
        ctx.fillRect(rx + pxRel * (cw - 3), ry + ch * 0.5 - 2, 3, 4);
      }
    }
  }

  // Stage / Room banner
  if (data.bannerTitle && data.bannerAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = data.bannerAlpha;
    ctx.font = '600 28px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(data.bannerTitle).width;
    ctx.fillStyle = 'rgba(20, 15, 12, 0.78)';
    ctx.fillRect(ROOM_W * 0.5 - tw * 0.5 - 32, 84, tw + 64, 52);
    ctx.fillStyle = '#F5ECE0';
    ctx.fillText(data.bannerTitle, ROOM_W * 0.5, 110);
    ctx.restore();
  }

  // Toast
  if (data.toastText && data.toastAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = data.toastAlpha;
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(data.toastText).width;
    ctx.fillStyle = 'rgba(20, 15, 12, 0.9)';
    ctx.fillRect(ROOM_W * 0.5 - tw * 0.5 - 16, ROOM_H - 64, tw + 32, 32);
    ctx.strokeStyle = '#62E2DA';
    ctx.lineWidth = 1;
    ctx.strokeRect(ROOM_W * 0.5 - tw * 0.5 - 16, ROOM_H - 64, tw + 32, 32);
    ctx.fillStyle = '#F5ECE0';
    ctx.fillText(data.toastText, ROOM_W * 0.5, ROOM_H - 48);
    ctx.restore();
  }

  // Death rewind prompt & fade
  if (data.deathFade > 0.01) {
    ctx.fillStyle = `rgba(20, 8, 8, ${data.deathFade * 0.65})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }
  if (data.canRewindDeath) {
    ctx.font = '700 16px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F2C16B';
    ctx.fillText('Hold Q to Rewind the Sands of Time', ROOM_W * 0.5, ROOM_H * 0.48);
  }
}
