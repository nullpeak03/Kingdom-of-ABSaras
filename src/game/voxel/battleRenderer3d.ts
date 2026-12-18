import * as THREE from 'three';
import {
  BATTLE_GROUND_Y,
  BATTLE_W,
  ENEMY_GATE_X,
  PLAYER_GATE_X,
} from '../battleEngine';
import type { BattleRenderData } from '../battleRenderer';
import type { TerrainKind, UnitClass } from '../conquestTypes';
import { ROOM_H, ROOM_W } from '../types';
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
  buildCommanderVoxel,
  buildCypressVoxel,
  buildPalmTreeVoxel,
  buildPrinceVoxel,
  buildUnitVoxel,
  type HumanoidRig,
} from './voxelModels';

const SCALE = 1 / 68; // ~68px = 1 world unit
function bx(px: number): number {
  return px * SCALE;
}
function by(py: number): number {
  return (BATTLE_GROUND_Y - py) * SCALE;
}

const TERRAIN_3D: Record<TerrainKind, { sky: number; fog: number; ground: string; pat: 'sand' | 'grass' | 'stone' | 'ash' | 'snow' }> = {
  oasis: { sky: 0x3b241c, fog: 0x623b28, ground: '#B88956', pat: 'sand' },
  coast: { sky: 0x203542, fog: 0x355868, ground: '#C8B08A', pat: 'sand' },
  mountain: { sky: 0x282633, fog: 0x45404d, ground: '#7B726A', pat: 'stone' },
  foundry: { sky: 0x291510, fog: 0x4d2418, ground: '#5E4438', pat: 'ash' },
  steppe: { sky: 0x263242, fog: 0x475563, ground: '#8B9456', pat: 'grass' },
  imperial: { sky: 0x36181c, fog: 0x61292d, ground: '#A87956', pat: 'sand' },
  desert_ruin: { sky: 0x3d281a, fog: 0x6b442a, ground: '#C49660', pat: 'sand' },
  garden: { sky: 0x1e3832, fog: 0x365c4e, ground: '#5E8E52', pat: 'grass' },
  snow: { sky: 0x26364a, fog: 0x4b627a, ground: '#D8E5F0', pat: 'snow' },
};

export class BattleVoxelRenderer {
  private bundle: VoxelRendererBundle | null;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight | null = null;
  private terrainBuilt = false;
  private banners: FlutterBannerHandle[] = [];
  private kingRig: HumanoidRig | null = null;
  private commanderRig: HumanoidRig | null = null;
  private commanderBuilt = false;
  private unitRigs = new Map<number, { rig: HumanoidRig; key: string }>();
  private projMeshes = new Map<number, THREE.Mesh>();
  private playerGateDoor: THREE.Mesh | null = null;
  private enemyGateDoor: THREE.Mesh | null = null;
  private rallyRing: THREE.Mesh | null = null;
  private cmdTelegraph: THREE.Mesh | null = null;
  private shadowGeo: THREE.CircleGeometry;
  private shadowMat: THREE.MeshBasicMaterial;
  private currentFov = 38;
  private dynamicGroup = new THREE.Group();
  private particleInst: THREE.InstancedMesh | null = null;
  private maxParticles = 260;
  private weather: ReturnType<typeof createVoxelWeather>;
  private lastTime = 0;

  constructor(private container: HTMLElement) {
    this.bundle = createVoxelRenderer(container, {
      antialias: false,
      shadows: true,
      bgColor: 0x3b241c,
      exposure: 1.12,
      fogColor: 0x623b28,
      fogNear: 18,
      fogFar: 68,
    });

    this.camera = new THREE.PerspectiveCamera(38, ROOM_W / ROOM_H, 0.2, 160);
    this.camera.position.set(9, 4.2, 13.8);

    this.shadowGeo = new THREE.CircleGeometry(0.46, 12);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowGeo.userData.shared = true;
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0b0705,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.shadowMat.userData.shared = true;

    this.weather = createVoxelWeather(this.bundle?.isSoftwareGl ? 100 : 240);

    if (this.bundle) {
      const scene = this.bundle.scene;
      scene.add(new THREE.HemisphereLight(0xffd9ad, 0x263148, 0.92));

      const sun = new THREE.DirectionalLight(0xffc780, 1.9);
      sun.position.set(16, 24, 15);
      sun.castShadow = !this.bundle.isSoftwareGl;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 70;
      sun.shadow.camera.left = -22;
      sun.shadow.camera.right = 22;
      sun.shadow.camera.top = 14;
      sun.shadow.camera.bottom = -10;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.02;
      scene.add(sun);
      scene.add(sun.target);
      this.sunLight = sun;

      const rim = new THREE.DirectionalLight(0x7ec2e8, 0.58);
      rim.position.set(-14, 12, -16);
      scene.add(rim);

      scene.add(this.dynamicGroup);
      scene.add(this.weather.points);

      this.particleInst = new THREE.InstancedMesh(
        getSharedBoxGeometry(),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        this.maxParticles,
      );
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

  private buildFortressGate(
    scene: THREE.Scene,
    x: number,
    facingRight: boolean,
    bannerColor: string,
    accentColor: string,
    stoneHex: string,
  ): THREE.Mesh {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);
    const stone = getVoxelMaterial(stoneHex, { pattern: 'brick' });
    const dark = getVoxelMaterial('#5B4533', { pattern: 'stone' });
    const doorMat = getVoxelMaterial('#4A2E1B', { pattern: 'wood' });
    const dome = getVoxelMaterial(bannerColor, { pattern: 'tile' });

    const dir = facingRight ? -1 : 1;
    addVoxelBox(g, 3.2, 5.2, 5.4, dir * 1.4, 0, 0, stone);
    addVoxelBox(g, 1.5, 6.6, 1.5, dir * 0.4, 0, -2.1, stone);
    addVoxelBox(g, 1.5, 6.6, 1.5, dir * 0.4, 0, 2.1, stone);
    addVoxelBox(g, 1.1, 0.9, 1.1, dir * 0.4, 6.6, -2.1, dome);
    addVoxelBox(g, 1.1, 0.9, 1.1, dir * 0.4, 6.6, 2.1, dome);
    addVoxelBox(g, 3.5, 0.4, 5.8, dir * 1.4, 5.2, 0, dark);

    // Gate door facing the battlefield
    const door = addVoxelBox(g, 0.42, 3.1, 2.1, -dir * 0.2, 0, 0, doorMat);

    // Twin fluttering royal banners
    for (const bz of [-2.1, 2.1]) {
      const b = createFlutterBanner(bannerColor, accentColor, {
        poleHeight: 1.8,
        bannerWidth: 1.15,
        bannerHeight: 0.62,
      });
      b.group.position.set(dir * 0.4, 7.5, bz);
      g.add(b.group);
      this.banners.push(b);
    }

    scene.add(g);
    return door;
  }

  private buildTerrain(data: BattleRenderData) {
    if (!this.bundle) return;
    this.terrainBuilt = true;
    const scene = this.bundle.scene;
    const tInfo = TERRAIN_3D[data.config.terrain] ?? TERRAIN_3D.oasis;
    scene.background = new THREE.Color(tInfo.sky);
    scene.fog = new THREE.Fog(tInfo.fog, 20, 72);

    const gMat = getVoxelMaterial(tInfo.ground, { pattern: tInfo.pat, roughness: 0.94 });
    const laneMat = getVoxelMaterial('#9A7B5A', { pattern: 'cobble', roughness: 0.92 });
    const fieldW = BATTLE_W * SCALE;

    // Extended battlefield ground reaching horizon
    addVoxelBox(scene, fieldW + 60, 1.5, 80, fieldW * 0.5, -1.5, -12, gMat, false, true);
    // Central trampled siege road
    addVoxelBox(scene, fieldW, 0.08, 4.6, fieldW * 0.5, -0.04, 0, laneMat, false, true);

    // Distant horizon voxel cliffs / dunes + glowing sun/moon disc
    const ridgeHex =
      data.config.terrain === 'snow'
        ? '#B7C8DB'
        : data.config.terrain === 'foundry'
          ? '#4D362E'
          : '#6E4E38';
    const ridgeMat = getVoxelMaterial(ridgeHex, { pattern: 'stone' });
    for (let i = 0; i < 10; i++) {
      const rx = -8 + i * 6.8;
      const rh = 2.8 + ((i * 1.9) % 4.0);
      addVoxelBox(scene, 9.5, rh, 6.5, rx, 0, -18 - (i % 2) * 5, ridgeMat, false, true);
      if (data.config.terrain === 'snow') {
        addVoxelBox(scene, 6.4, 1.2, 4.4, rx, rh, -18 - (i % 2) * 5, getVoxelMaterial('#EAF2FA', { pattern: 'snow' }), false, true);
      }
    }
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 16),
      new THREE.MeshBasicMaterial({
        color: data.config.terrain === 'snow' ? '#E4F0FF' : '#FFD394',
        transparent: true,
        opacity: 0.72,
        fog: false,
      }),
    );
    sunDisc.position.set(fieldW * 0.68, 12.5, -42);
    scene.add(sunDisc);

    // Biome-specific battlefield props flanking the siege lane
    const usePalm =
      data.config.terrain === 'oasis' ||
      data.config.terrain === 'coast' ||
      data.config.terrain === 'desert_ruin' ||
      data.config.terrain === 'imperial';
    for (let i = 0; i < 12; i++) {
      const px = 4 + i * ((fieldW - 8) / 11);
      const pz = -5.2 - (i % 3) * 2.6;
      const tree = usePalm ? buildPalmTreeVoxel(0.95 + (i % 3) * 0.14) : buildCypressVoxel(0.95 + (i % 3) * 0.16);
      tree.position.set(px, -0.02, pz);
      scene.add(tree);
    }

    // Coastal water backdrop
    if (data.config.terrain === 'coast') {
      addVoxelBox(scene, fieldW + 80, 0.2, 40, fieldW * 0.5, -0.08, -22, getVoxelMaterial('#247B8A', { pattern: 'water' }), false, true);
    }

    const pxGate = bx(PLAYER_GATE_X);
    this.playerGateDoor = this.buildFortressGate(
      scene,
      pxGate,
      true,
      '#C93B3B',
      '#F2C16B',
      '#D6B284',
    );

    // Render player's actual built city walls & watchtowers flanking the fortress gate!
    const wallCount = Math.min(4, Math.max(0, data.config.cityWallCount ?? 0));
    const towerCount = Math.min(3, Math.max(0, data.config.cityTowerCount ?? 0));
    const fortStone = getVoxelMaterial('#D2AD7D', { pattern: 'brick' });
    const fortTrim = getVoxelMaterial('#6E533B', { pattern: 'stone' });
    const beaconMat = getVoxelMaterial('#FFB347', { emissive: '#FF6B1A', emissiveIntensity: 1.9, roughness: 0.2 });
    for (let w = 0; w < wallCount; w++) {
      const side = w % 2 === 0 ? -1 : 1;
      const step = Math.floor(w / 2);
      const wz = side * (4.1 + step * 2.4);
      addVoxelBox(scene, 1.4, 3.8, 2.3, pxGate - 1.5, 0, wz, fortStone);
      addVoxelBox(scene, 1.6, 0.55, 0.65, pxGate - 1.5, 3.8, wz - 0.65, fortTrim);
      addVoxelBox(scene, 1.6, 0.55, 0.65, pxGate - 1.5, 3.8, wz + 0.65, fortTrim);
    }
    for (let tw = 0; tw < towerCount; tw++) {
      const tz = tw === 0 ? -5.6 : tw === 1 ? 5.6 : -8.4;
      addVoxelBox(scene, 1.9, 7.6, 1.9, pxGate - 2.1, 0, tz, fortStone);
      addVoxelBox(scene, 2.25, 0.45, 2.25, pxGate - 2.1, 7.6, tz, fortTrim);
      addVoxelBox(scene, 0.55, 0.65, 0.55, pxGate - 2.1, 8.05, tz, beaconMat, false, false);
      const tb = createFlutterBanner('#C93B3B', '#F2C16B', { poleHeight: 1.4, bannerWidth: 0.9, bannerHeight: 0.48 });
      tb.group.position.set(pxGate - 2.1, 8.6, tz);
      scene.add(tb.group);
      this.banners.push(tb);
    }

    this.enemyGateDoor = this.buildFortressGate(
      scene,
      bx(ENEMY_GATE_X),
      false,
      data.config.bannerColor,
      data.config.accentColor,
      data.config.terrain === 'foundry' ? '#6D5446' : '#C9A47B',
    );

    this.rallyRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 24),
      new THREE.MeshBasicMaterial({ color: '#F5C45E', transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
    );
    this.rallyRing.rotation.x = -Math.PI / 2;
    this.rallyRing.position.y = 0.06;
    this.rallyRing.visible = false;
    scene.add(this.rallyRing);

    this.cmdTelegraph = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: '#FF4B4B' }),
    );
    this.cmdTelegraph.visible = false;
    scene.add(this.cmdTelegraph);

    this.kingRig = buildPrinceVoxel(3, '#F2C16B');
    const kSh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    kSh.position.y = 0.04;
    this.kingRig.root.add(kSh);
    this.dynamicGroup.add(this.kingRig.root);
  }

  public render(data: BattleRenderData): void {
    if (!this.bundle || this.bundle.contextLost) return;
    if (!this.terrainBuilt) this.buildTerrain(data);

    const w = Math.max(1, this.container.clientWidth || ROOM_W);
    const h = Math.max(1, this.container.clientHeight || ROOM_H);
    if (
      Math.abs(this.bundle.renderer.domElement.width - Math.floor(w * this.bundle.renderer.getPixelRatio())) > 4 ||
      Math.abs(this.bundle.renderer.domElement.height - Math.floor(h * this.bundle.renderer.getPixelRatio())) > 4
    ) {
      this.bundle.resize(w, h);
    }

    const dt = Math.min(0.08, Math.max(0.001, data.time - this.lastTime || 1 / 60));
    this.lastTime = data.time;
    const t = data.time;

    const camCenterX = bx(data.camX + ROOM_W * 0.5 + data.shakeX);
    const targetFov = data.rallyBuff ? 40.2 : Math.abs(data.shakeX) > 4 ? 39.6 : 38;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.03) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(camCenterX, 4.45 + data.shakeY * SCALE * 0.3, 14.0);
    this.camera.lookAt(camCenterX, 2.05, 0);
    if (this.sunLight) {
      this.sunLight.position.set(camCenterX + 12, 24, 15);
      this.sunLight.target.position.set(camCenterX, 0, 0);
    }

    // Gate visual shrink on damage
    if (this.playerGateDoor) {
      const ratio = Math.max(0, data.playerGateHp / Math.max(1, data.playerGateMaxHp));
      this.playerGateDoor.scale.y = Math.max(0.15, ratio) * 3.1;
      this.playerGateDoor.visible = ratio > 0;
    }
    if (this.enemyGateDoor) {
      const ratio = Math.max(0, data.enemyGateHp / Math.max(1, data.enemyGateMaxHp));
      this.enemyGateDoor.scale.y = Math.max(0.15, ratio) * 3.1;
      this.enemyGateDoor.visible = ratio > 0;
    }

    // King
    if (this.kingRig) {
      const k = data.king;
      this.kingRig.root.visible = k.downTimer <= 0;
      const kx = bx(k.x + k.w * 0.5);
      const ky = by(k.y + k.h);
      this.kingRig.root.position.set(kx, ky, 0.25);
      this.kingRig.root.rotation.y = k.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      animateHumanoid(this.kingRig, {
        time: t,
        speedNorm: Math.min(1, Math.abs(k.vx) / 240),
        attacking: k.action === 'slash' || k.action === 'plunge',
        blocking: k.action === 'parry',
        airborne: !k.grounded,
        hurt: k.action === 'hurt',
        crouching: k.action === 'dodge',
        slashVisible: k.action === 'slash' && k.actionTimer > 0.06,
      });
      if (this.rallyRing) {
        this.rallyRing.visible = data.rallyBuff && k.downTimer <= 0;
        this.rallyRing.position.set(kx, 0.08, 0.25);
        this.rallyRing.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
      }
    }

    // Rival commander
    if (data.commander.active && data.commander.hp > 0) {
      if (!this.commanderBuilt) {
        this.commanderBuilt = true;
        this.commanderRig = buildCommanderVoxel(data.config.bannerColor, data.config.accentColor);
        this.dynamicGroup.add(this.commanderRig.root);
      }
      if (this.commanderRig) {
        const c = data.commander;
        this.commanderRig.root.visible = true;
        this.commanderRig.root.position.set(bx(c.x + c.w * 0.5), by(c.y + c.h), 0.15);
        this.commanderRig.root.rotation.y = c.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        animateHumanoid(this.commanderRig, {
          time: t + 1.2,
          speedNorm: Math.min(1, Math.abs(c.vx) / 140),
          attacking: c.attackAnim > 0.05 || c.windupTimer > 0.05,
        });
        if (this.cmdTelegraph) {
          this.cmdTelegraph.visible = c.windupTimer > 0.05;
          this.cmdTelegraph.position.set(bx(c.x + c.w * 0.5), by(c.y + c.h) + 2.45 + Math.sin(t * 22) * 0.1, 0.15);
          this.cmdTelegraph.rotation.y = t * 8;
        }
      }
    } else {
      if (this.commanderRig) this.commanderRig.root.visible = false;
      if (this.cmdTelegraph) this.cmdTelegraph.visible = false;
    }

    // Battle units (with slight depth lane spread per id for rich 3D massed ranks!)
    const activeUnitIds = new Set<number>();
    for (const u of data.units) {
      activeUnitIds.add(u.id);
      const key = `${u.side}|${u.unitClass}`;
      let entry = this.unitRigs.get(u.id);
      if (!entry || entry.key !== key) {
        if (entry) {
          this.dynamicGroup.remove(entry.rig.root);
          disposeObject3D(entry.rig.root);
        }
        const rig = buildUnitVoxel(
          u.unitClass as UnitClass,
          u.side,
          data.config.bannerColor,
          data.config.accentColor,
        );
        const uSh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        uSh.position.y = 0.04;
        rig.root.add(uSh);
        this.dynamicGroup.add(rig.root);
        entry = { rig, key };
        this.unitRigs.set(u.id, entry);
      }
      const laneZ = ((u.id % 5) - 2) * 0.62;
      entry.rig.root.position.set(bx(u.x + u.w * 0.5), by(u.y + u.h), laneZ);
      entry.rig.root.rotation.y = u.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      animateHumanoid(entry.rig, {
        time: t + u.walkPhase,
        speedNorm: Math.min(1, Math.abs(u.vx) / 120),
        attacking: u.attackAnim > 0.05,
        blocking: u.braceTimer > 0.05,
      });
    }
    for (const [id, entry] of this.unitRigs.entries()) {
      if (!activeUnitIds.has(id)) {
        this.dynamicGroup.remove(entry.rig.root);
        disposeObject3D(entry.rig.root);
        this.unitRigs.delete(id);
      }
    }

    // Projectiles
    const activeProjIds = new Set<number>();
    for (const p of data.projectiles) {
      activeProjIds.add(p.id);
      let m = this.projMeshes.get(p.id);
      if (!m) {
        m =
          p.kind === 'boulder'
            ? new THREE.Mesh(
                new THREE.BoxGeometry(0.45, 0.45, 0.45),
                getVoxelMaterial(p.flaming ? '#FF7B29' : '#7A726A', {
                  emissive: p.flaming ? '#FF4D00' : '#000000',
                  emissiveIntensity: p.flaming ? 1.5 : 0,
                }),
              )
            : new THREE.Mesh(
                new THREE.BoxGeometry(0.55, 0.06, 0.06),
                new THREE.MeshBasicMaterial({ color: p.flaming ? '#FF9D3B' : '#F2E6D2' }),
              );
        this.dynamicGroup.add(m);
        this.projMeshes.set(p.id, m);
      }
      m.position.set(bx(p.x), by(p.y), ((p.id % 3) - 1) * 0.4);
      m.rotation.z = p.kind === 'boulder' ? t * 8 : Math.atan2(-p.vy, p.vx);
    }
    for (const [id, m] of this.projMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.dynamicGroup.remove(m);
        m.geometry.dispose();
        this.projMeshes.delete(id);
      }
    }

    // Instanced particles
    if (this.particleInst) {
      const count = Math.min(this.maxParticles, data.particles.length);
      this.particleInst.count = count;
      for (let i = 0; i < count; i++) {
        const pt = data.particles[i];
        const sz = Math.max(0.06, pt.size * SCALE * 1.4);
        _v3a.set(bx(pt.x), by(pt.y), 0.35);
        _v3b.set(sz, sz, sz);
        _m4.compose(_v3a, _q, _v3b);
        this.particleInst.setMatrixAt(i, _m4);
        _c.set(pt.color);
        this.particleInst.setColorAt(i, _c);
      }
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }

    const wind = data.windAccelX === 0 ? 1.15 : Math.sign(data.windAccelX) * 2.0;
    for (let i = 0; i < this.banners.length; i++) {
      this.banners[i].update(t, wind, i * 0.8);
    }

    this.weather.update(dt, data.config.weather as VoxelWeatherKind, camCenterX, 5, 0, 26, 12, 10);
    this.bundle.renderer.render(this.bundle.scene, this.camera);
  }

  public dispose(): void {
    for (const v of this.unitRigs.values()) disposeObject3D(v.rig.root);
    this.unitRigs.clear();
    if (this.kingRig) disposeObject3D(this.kingRig.root);
    if (this.commanderRig) disposeObject3D(this.commanderRig.root);
    this.weather.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.bundle?.dispose();
    this.bundle = null;
  }
}

export function drawBattleOverlay2D(ctx: CanvasRenderingContext2D, d: BattleRenderData): void {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);

  // Floating combat callouts
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of d.callouts) {
    const alpha = Math.max(0, Math.min(1, c.life / Math.max(0.1, c.maxLife)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "IBM Plex Mono", monospace';
    const sx = c.x - d.camX;
    const sy = c.y - 24;
    ctx.fillStyle = '#140F0C';
    ctx.fillText(c.text, sx + 1, sy + 1);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, sx, sy);
    ctx.restore();
  }

  if (d.bannerText && d.bannerAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = d.bannerAlpha;
    ctx.font = '600 28px "Cinzel", serif';
    const tw = ctx.measureText(d.bannerText).width;
    ctx.fillStyle = 'rgba(20, 15, 12, 0.82)';
    ctx.fillRect(ROOM_W * 0.5 - tw * 0.5 - 32, 96, tw + 64, 52);
    ctx.strokeStyle = '#D98A2B';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(ROOM_W * 0.5 - tw * 0.5 - 32, 96, tw + 64, 52);
    ctx.fillStyle = '#F5ECE0';
    ctx.fillText(d.bannerText, ROOM_W * 0.5, 122);
    ctx.restore();
  }
}
