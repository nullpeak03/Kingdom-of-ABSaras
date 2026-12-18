import * as THREE from 'three';
import {
  addVoxelBox,
  afterDraw,
  createFlutterBanner,
  createVoxelRenderer,
  createVoxelWeather,
  getVoxelMaterial,
  type FlutterBannerHandle,
  type VoxelRendererBundle,
} from './voxelCore';
import {
  animateHumanoid,
  buildCitizenVoxel,
  buildCityBuildingVoxel,
  buildCypressVoxel,
  buildPalmTreeVoxel,
  buildUnitVoxel,
  type HumanoidRig,
} from './voxelModels';

interface Walker {
  rig: HumanoidRig;
  x: number;
  z: number;
  tx: number;
  tz: number;
  speed: number;
  phase: number;
}

export class TitleDiorama3D {
  private bundle: VoxelRendererBundle | null;
  private camera: THREE.PerspectiveCamera;
  private banners: FlutterBannerHandle[] = [];
  private walkers: Walker[] = [];
  private weather: ReturnType<typeof createVoxelWeather>;
  private cancelNext: (() => void) | null = null;
  private disposed = false;
  private lastTs = 0;
  private elapsed = 0;
  private pointerX = 0;
  private pointerY = 0;
  private resizeObs: ResizeObserver | null = null;

  constructor(private container: HTMLElement) {
    this.bundle = createVoxelRenderer(container, {
      antialias: false,
      shadows: true,
      bgColor: 0x261816,
      exposure: 1.12,
      fogColor: 0x3b221b,
      fogNear: 24,
      fogFar: 78,
    });

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 160);
    this.camera.position.set(14.5, 11.2, 16.5);
    this.camera.lookAt(1.8, 2.4, 0);

    this.weather = createVoxelWeather(this.bundle?.isSoftwareGl ? 100 : 220);

    if (this.bundle) {
      this.buildScene(this.bundle.scene);
      window.addEventListener('pointermove', this.onPointerMove, { passive: true });
      this.resizeObs = new ResizeObserver(() => this.handleResize());
      this.resizeObs.observe(container);
      this.lastTs = performance.now();
      this.tick(this.lastTs);
    }
  }

  public isReady(): boolean {
    return this.bundle !== null;
  }

  private onPointerMove = (e: PointerEvent) => {
    this.pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    this.pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  };

  private handleResize() {
    if (!this.bundle || this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.bundle.resize(w, h);
  }

  private buildScene(scene: THREE.Scene) {
    // Golden-hour warm key + cool twilight sky bounce
    const hemi = new THREE.HemisphereLight(0xffcfa0, 0x2d2436, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffb86b, 2.25);
    sun.position.set(18, 24, 14);
    sun.castShadow = !this.bundle?.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 70;
    const d = 18;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0006;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x5ea6b8, 0.65);
    rim.position.set(-16, 10, -14);
    scene.add(rim);

    // Extended desert ground plane (never floating in void)
    const sand = getVoxelMaterial('#B88958', { pattern: 'sand', roughness: 0.94 });
    const duneDark = getVoxelMaterial('#8F643E', { pattern: 'sand', roughness: 0.96 });
    const cliff = getVoxelMaterial('#6E4B34', { pattern: 'stone', roughness: 0.92 });
    const water = getVoxelMaterial('#297E87', { pattern: 'water', roughness: 0.22 });

    addVoxelBox(scene, 140, 2, 140, 0, -2.5, 0, sand, false, true);
    // Oasis canal wrapping front-left
    addVoxelBox(scene, 12, 0.2, 48, -11, -0.58, 2, water, false, true);

    // Stepped sandstone citadel plateau
    addVoxelBox(scene, 16, 1.4, 14, 2.5, -0.5, 0, cliff, true, true);
    addVoxelBox(scene, 15.2, 0.25, 13.2, 2.5, 0.9, 0, getVoxelMaterial('#C9A478', { pattern: 'cobble' }), false, true);

    // Upper palace terrace
    addVoxelBox(scene, 6.2, 1.1, 5.4, 2.5, 1.15, -1.2, cliff, true, true);

    // Distant sculpted dunes / mesas for horizon silhouette
    const dunes: Array<[number, number, number, number, number]> = [
      [-22, 3.2, -18, 18, 12],
      [2, 4.6, -28, 26, 14],
      [26, 3.8, -22, 20, 14],
      [30, 2.6, 4, 16, 18],
      [-26, 2.4, 12, 14, 16],
    ];
    for (const [x, h, z, w, dep] of dunes) {
      addVoxelBox(scene, w, h, dep, x, -0.5, z, duneDark, false, true);
      addVoxelBox(scene, w * 0.65, h * 0.55, dep * 0.65, x + 1, -0.5 + h, z - 1, sand, false, true);
    }

    // Centerpiece Palace Keep (scaled up)
    const palace = buildCityBuildingVoxel('palace', 4, 'oasis');
    palace.group.scale.setScalar(1.65);
    palace.group.position.set(2.5, 2.25, -1.2);
    palace.windowMeshes.forEach((m) => {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.3;
    });
    scene.add(palace.group);
    this.banners.push(...palace.banners);

    // Surrounding terraced houses, bazaars, madrasa, fountain, towers
    const placements: Array<{ type: Parameters<typeof buildCityBuildingVoxel>[0]; x: number; z: number; lv: number; rot?: number }> = [
      { type: 'fountain', x: 2.5, z: 3.1, lv: 2 },
      { type: 'madrasa', x: -1.6, z: -0.6, lv: 2 },
      { type: 'villa', x: 6.6, z: -0.8, lv: 2 },
      { type: 'bazaar', x: -0.4, z: 3.6, lv: 2 },
      { type: 'bazaar', x: 5.4, z: 3.6, lv: 2 },
      { type: 'house', x: -2.8, z: 2.0, lv: 2, rot: Math.PI / 2 },
      { type: 'cottage', x: -2.8, z: 4.3, lv: 1 },
      { type: 'house', x: 7.8, z: 2.0, lv: 2, rot: -Math.PI / 2 },
      { type: 'windcatcher', x: 7.6, z: 4.2, lv: 2 },
      { type: 'shrine', x: -1.4, z: -3.8, lv: 2 },
      { type: 'barracks', x: 6.4, z: -3.8, lv: 2 },
      { type: 'watchtower', x: -4.2, z: 5.4, lv: 2 },
      { type: 'watchtower', x: 9.2, z: 5.4, lv: 2 },
      { type: 'watchtower', x: -4.2, z: -5.4, lv: 2 },
      { type: 'watchtower', x: 9.2, z: -5.4, lv: 2 },
      { type: 'wall', x: -2.0, z: 5.4, lv: 2 },
      { type: 'wall', x: 0.2, z: 5.4, lv: 2 },
      { type: 'wall', x: 4.8, z: 5.4, lv: 2 },
      { type: 'wall', x: 7.0, z: 5.4, lv: 2 },
    ];
    for (const p of placements) {
      const res = buildCityBuildingVoxel(p.type, p.lv, 'oasis');
      res.group.position.set(p.x, 1.15, p.z);
      if (p.rot) res.group.rotation.y = p.rot;
      res.windowMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.15;
      });
      scene.add(res.group);
      this.banners.push(...res.banners);
    }

    // Extra fluttering gate banners
    for (const bx of [1.2, 3.8]) {
      const b = createFlutterBanner('#C93B3B', '#F2C16B', { poleHeight: 2.3, bannerWidth: 1.0, bannerHeight: 0.56 });
      b.group.position.set(bx, 1.15, 5.4);
      scene.add(b.group);
      this.banners.push(b);
    }

    // Palms & cypresses along canal and outer desert
    const trees: Array<[number, number, boolean, number]> = [
      [-6.8, 3.8, true, 1.05], [-6.2, -1.2, true, 0.9], [-7.4, -4.4, true, 1.15],
      [11.6, 2.8, true, 1.0], [11.2, -3.2, true, 0.95], [0.2, 8.2, true, 0.9],
      [5.4, 8.4, true, 1.1], [0.4, 2.0, false, 0.85], [4.6, 2.0, false, 0.85],
    ];
    for (const [tx, tz, isPalm, sc] of trees) {
      const t = isPalm ? buildPalmTreeVoxel(sc) : buildCypressVoxel(sc);
      t.position.set(tx, isPalm ? -0.5 : 1.15, tz);
      scene.add(t);
    }

    // Tiny glowing sunset sun orb
    const sunOrb = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 4.5, 4.5),
      new THREE.MeshBasicMaterial({ color: '#FFCF82' }),
    );
    sunOrb.position.set(22, 17, -48);
    scene.add(sunOrb);

    // Living citizens & royal guards strolling the courtyard
    const walkerCount = this.bundle?.isSoftwareGl ? 6 : 12;
    for (let i = 0; i < walkerCount; i++) {
      const isGuard = i < 3;
      const rig = isGuard
        ? buildUnitVoxel(i === 0 ? 'shieldbearer' : 'swordsman', 'player', '#C93B3B', '#F2C16B')
        : buildCitizenVoxel(i);
      if (isGuard) rig.root.scale.setScalar(0.5);
      const sx = -1.2 + Math.random() * 7.4;
      const sz = 1.6 + Math.random() * 3.0;
      rig.root.position.set(sx, 1.15, sz);
      scene.add(rig.root);
      this.walkers.push({
        rig,
        x: sx,
        z: sz,
        tx: -1.2 + Math.random() * 7.4,
        tz: 1.6 + Math.random() * 3.0,
        speed: isGuard ? 0.95 : 0.72 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }

    scene.add(this.weather.points);
  }

  private tick = (now: number) => {
    if (this.disposed || !this.bundle) return;
    const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.elapsed += dt;

    if (!this.bundle.contextLost) {
      // Gentle orbital sweep biased right so left title typography stays crystal clear
      const angle = 0.56 + Math.sin(this.elapsed * 0.12) * 0.24 + this.pointerX * 0.08;
      const radius = 19.5;
      this.camera.position.set(
        2.2 + Math.sin(angle) * radius,
        9.6 + Math.sin(this.elapsed * 0.22) * 0.5 - this.pointerY * 0.7,
        0.5 + Math.cos(angle) * radius,
      );
      this.camera.lookAt(0.2, 2.8, 0.2);

      for (let i = 0; i < this.banners.length; i++) {
        this.banners[i].update(this.elapsed, 1.25, i * 0.9);
      }

      for (const w of this.walkers) {
        const dx = w.tx - w.x;
        const dz = w.tz - w.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          w.tx = -1.2 + Math.random() * 7.4;
          w.tz = 1.6 + Math.random() * 3.0;
        } else {
          w.x += (dx / dist) * w.speed * dt;
          w.z += (dz / dist) * w.speed * dt;
          w.rig.root.position.set(w.x, 1.15, w.z);
          w.rig.root.rotation.y = Math.atan2(dx, dz);
        }
        animateHumanoid(w.rig, { time: this.elapsed + w.phase, speedNorm: 0.7 });
      }

      this.weather.update(dt, 'embers', 2.5, 4.5, 0, 28, 12, 24);
      this.bundle.renderer.render(this.bundle.scene, this.camera);
    }

    this.cancelNext = afterDraw(this.bundle.renderer, this.bundle.isSoftwareGl, () => {
      this.tick(performance.now());
    });
  };

  public dispose() {
    this.disposed = true;
    this.cancelNext?.();
    window.removeEventListener('pointermove', this.onPointerMove);
    this.resizeObs?.disconnect();
    this.weather.dispose();
    this.bundle?.dispose();
    this.bundle = null;
  }
}
