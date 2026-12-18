import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type VoxelWeatherKind =
  | 'clear'
  | 'sandstorm'
  | 'dusk_rain'
  | 'scorching'
  | 'wind_east'
  | 'wind_west'
  | 'embers'
  | 'snow'
  | 'mist'
  | 'petals'
  | 'dawn';

// Reusable module-scope scratch objects to avoid per-frame allocations
export const _v3a = new THREE.Vector3();
export const _v3b = new THREE.Vector3();
export const _v3c = new THREE.Vector3();
export const _m4 = new THREE.Matrix4();
export const _q = new THREE.Quaternion();
export const _e = new THREE.Euler();
export const _c = new THREE.Color();

let cachedSoftGl: boolean | null = null;

export function detectSoftwareGl(renderer?: THREE.WebGLRenderer): boolean {
  if (cachedSoftGl !== null) return cachedSoftGl;
  try {
    const gl = renderer ? renderer.getContext() : null;
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const str = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
    cachedSoftGl =
      str.includes('swiftshader') ||
      str.includes('llvmpipe') ||
      str.includes('software') ||
      str.includes('mesa offscreen');
    return cachedSoftGl;
  } catch {
    return false;
  }
}

export interface VoxelRendererBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget;
  isSoftwareGl: boolean;
  contextLost: boolean;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

export function createVoxelRenderer(
  container: HTMLElement,
  opts: {
    antialias?: boolean;
    alpha?: boolean;
    shadows?: boolean;
    bgColor?: number;
    exposure?: number;
    fogColor?: number;
    fogNear?: number;
    fogFar?: number;
    fogDensity?: number;
    onContextLost?: () => void;
    onContextRestored?: () => void;
  } = {},
): VoxelRendererBundle | null {
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: opts.antialias ?? false, // crisp pixel aesthetic
      alpha: opts.alpha ?? false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    const isSoftwareGl = detectSoftwareGl(renderer);
    const maxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(maxDpr);
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposure ?? 1.08;

    const enableShadows = (opts.shadows ?? true) && !isSoftwareGl;
    renderer.shadowMap.enabled = enableShadows;
    if (enableShadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.className = 'block h-full w-full [image-rendering:pixelated]';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    if (opts.bgColor !== undefined && !opts.alpha) {
      scene.background = new THREE.Color(opts.bgColor);
    }
    if (opts.fogColor !== undefined) {
      if (opts.fogDensity !== undefined) {
        scene.fog = new THREE.FogExp2(opts.fogColor, opts.fogDensity);
      } else {
        scene.fog = new THREE.Fog(opts.fogColor, opts.fogNear ?? 28, opts.fogFar ?? 110);
      }
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    envScene.dispose();

    const bundle: VoxelRendererBundle = {
      renderer,
      scene,
      pmrem,
      envRT,
      isSoftwareGl,
      contextLost: false,
      resize(nw: number, nh: number) {
        const cw = Math.max(1, Math.floor(nw));
        const ch = Math.max(1, Math.floor(nh));
        renderer.setSize(cw, ch, false);
      },
      dispose() {
        canvas.removeEventListener('webglcontextlost', handleLost);
        canvas.removeEventListener('webglcontextrestored', handleRestored);
        disposeObject3D(scene);
        envRT.dispose();
        pmrem.dispose();
        renderer.dispose();
        if (canvas.parentElement === container) {
          container.removeChild(canvas);
        }
      },
    };

    const handleLost = (ev: Event) => {
      ev.preventDefault();
      bundle.contextLost = true;
      opts.onContextLost?.();
    };
    const handleRestored = () => {
      bundle.contextLost = false;
      opts.onContextRestored?.();
    };
    canvas.addEventListener('webglcontextlost', handleLost, false);
    canvas.addEventListener('webglcontextrestored', handleRestored, false);

    return bundle;
  } catch {
    return null;
  }
}

/**
 * Software-WebGL fenceSync frame pacer so continuous loops never starve the compositor.
 */
export function afterDraw(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean, cb: () => void): () => void {
  let cancelled = false;
  let rafId = 0;
  let timerId = 0;

  if (!isSoftwareGl) {
    rafId = requestAnimationFrame(() => {
      if (!cancelled) cb();
    });
  } else {
    try {
      const gl = renderer.getContext();
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (cancelled) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
              gl.deleteSync(sync);
              rafId = requestAnimationFrame(() => {
                if (!cancelled) cb();
              });
            } else {
              timerId = window.setTimeout(poll, 8);
            }
          };
          timerId = window.setTimeout(poll, 8);
        } else {
          timerId = window.setTimeout(() => {
            if (!cancelled) cb();
          }, 33);
        }
      } else {
        timerId = window.setTimeout(() => {
          if (!cancelled) cb();
        }, 33);
      }
    } catch {
      timerId = window.setTimeout(() => {
        if (!cancelled) cb();
      }, 33);
    }
  }

  return () => {
    cancelled = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (timerId) window.clearTimeout(timerId);
  };
}

function hash2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

const sharedTextureCache = new Map<string, THREE.CanvasTexture>();
const sharedMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
const sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);

export type PixelPattern =
  | 'solid'
  | 'stone'
  | 'brick'
  | 'wood'
  | 'sand'
  | 'grass'
  | 'water'
  | 'tile'
  | 'metal'
  | 'snow'
  | 'cloth'
  | 'cobble'
  | 'crop'
  | 'foliage'
  | 'ash';

function adjustHex(hex: string, delta: number): string {
  _c.set(hex);
  const r = Math.min(255, Math.max(0, Math.round(_c.r * 255 + delta)));
  const g = Math.min(255, Math.max(0, Math.round(_c.g * 255 + delta)));
  const b = Math.min(255, Math.max(0, Math.round(_c.b * 255 + delta)));
  return `rgb(${r},${g},${b})`;
}

export function getPixelTexture(baseHex: string, pattern: PixelPattern = 'solid', seed = 1): THREE.CanvasTexture {
  const key = `${baseHex}|${pattern}|${seed}`;
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = hash2(x, y, seed);
        let d = 0;
        switch (pattern) {
          case 'solid':
            d = (n - 0.5) * 14;
            break;
          case 'stone':
            d = (n - 0.5) * 28;
            if (x === 0 || y === 0 || (y === 8 && x < 12) || (x === 8 && y >= 8)) d -= 26;
            if (x === 1 || y === 1) d += 12;
            break;
          case 'brick': {
            const row = Math.floor(y / 4);
            const ox = (row % 2) * 4;
            const mortar = y % 4 === 0 || (x + ox) % 8 === 0;
            d = mortar ? -32 : (n - 0.5) * 22 + (row % 2) * 5;
            if (!mortar && y % 4 === 1) d += 10;
            break;
          }
          case 'wood':
            d = (hash2(Math.floor(x / 1), Math.floor(y / 4), seed) - 0.5) * 26;
            if (x % 4 === 0) d -= 20;
            if (n > 0.88) d -= 14;
            break;
          case 'sand':
            d = (n - 0.5) * 18 + Math.sin(y * 0.8 + x * 0.35) * 8;
            break;
          case 'grass':
            d = (n - 0.5) * 30;
            if (n > 0.8) d += 16;
            if (n < 0.14) d -= 16;
            break;
          case 'foliage':
            d = (n - 0.5) * 38;
            if ((x + y) % 3 === 0) d += 10;
            if ((x * 2 + y) % 5 === 0) d -= 18;
            break;
          case 'water':
            d = Math.sin((x + y * 0.5) * 0.9) * 12 + (n - 0.5) * 12;
            if (y % 6 === 0 && (x + Math.floor(y / 6) * 3) % 8 < 3) d += 26;
            break;
          case 'tile': {
            const border = x === 0 || y === 0 || x === 8 || y === 8;
            const diamond = Math.abs((x % 8) - 4) + Math.abs((y % 8) - 4) === 2;
            d = border ? -28 : diamond ? 24 : (n - 0.5) * 14;
            break;
          }
          case 'metal':
            d = (n - 0.5) * 16 + (y % 8 === 1 ? 20 : 0) - (y % 8 === 7 ? 16 : 0);
            if ((x === 2 || x === 13) && (y === 2 || y === 13)) d -= 32;
            break;
          case 'snow':
            d = (n - 0.5) * 14 + (n > 0.85 ? 16 : 0);
            break;
          case 'cloth':
            d = ((x + y) % 2 === 0 ? 7 : -7) + (n - 0.5) * 10;
            break;
          case 'cobble': {
            const gx = x % 4;
            const gy = y % 4;
            d = gx === 0 || gy === 0 ? -34 : (hash2(x >> 2, y >> 2, seed) - 0.5) * 34;
            if (gx === 1 && gy === 1) d += 14;
            break;
          }
          case 'crop':
            d = x % 4 === 0 ? -34 : x % 4 === 2 ? 22 : (n - 0.5) * 16;
            break;
          case 'ash':
            d = (n - 0.5) * 34;
            if (n > 0.94) d += 40;
            break;
        }
        ctx.fillStyle = adjustHex(baseHex, d);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedTextureCache.set(key, tex);
  return tex;
}

export function getVoxelMaterial(
  colorHex: string,
  opts: {
    pattern?: PixelPattern;
    roughness?: number;
    metalness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    seed?: number;
    side?: THREE.Side;
    flatShading?: boolean;
  } = {},
): THREE.MeshStandardMaterial {
  const pattern = opts.pattern ?? 'solid';
  const r = opts.roughness ?? (pattern === 'metal' ? 0.32 : pattern === 'tile' || pattern === 'water' ? 0.28 : 0.86);
  const m = opts.metalness ?? (pattern === 'metal' ? 0.78 : pattern === 'tile' ? 0.14 : 0.04);
  const em = opts.emissive ?? '#000000';
  const ei = opts.emissiveIntensity ?? 0;
  const tr = opts.transparent ?? false;
  const op = opts.opacity ?? 1;
  const sd = opts.seed ?? 1;
  const side = opts.side ?? THREE.FrontSide;
  const key = `${colorHex}|${pattern}|${r.toFixed(2)}|${m.toFixed(2)}|${em}|${ei.toFixed(2)}|${tr}|${op.toFixed(2)}|${sd}|${side}`;
  const cached = sharedMaterialCache.get(key);
  if (cached) return cached;

  const map = getPixelTexture(colorHex, pattern, sd);
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness: r,
    metalness: m,
    emissive: new THREE.Color(em),
    emissiveIntensity: ei,
    transparent: tr,
    opacity: op,
    side,
    flatShading: opts.flatShading ?? true,
  });
  sharedMaterialCache.set(key, mat);
  return mat;
}

export function getSharedBoxGeometry(): THREE.BoxGeometry {
  return sharedBoxGeo;
}

/**
 * Adds a voxel box to `parent` using bottom-center grounding at (x, y, z):
 * the bottom face sits at y, centered at (x, z).
 */
export function addVoxelBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(sharedBoxGeo, mat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y + h * 0.5, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      const geo = obj.geometry;
      if (geo && geo !== sharedBoxGeo && !geo.userData?.shared) {
        geo.dispose();
      }
      const mat = obj.material;
      const disposeMat = (m: THREE.Material) => {
        if (m.userData?.shared) return;
        if (m instanceof THREE.MeshStandardMaterial) {
          for (const v of sharedMaterialCache.values()) {
            if (v === m) return;
          }
        }
        m.dispose();
      };
      if (Array.isArray(mat)) mat.forEach(disposeMat);
      else if (mat) disposeMat(mat);
    }
  });
}

export interface FlutterBannerHandle {
  group: THREE.Group;
  segments: THREE.Mesh[];
  poleTopY: number;
  update: (time: number, wind?: number, phaseOffset?: number) => void;
  setColors: (colorHex: string, accentHex: string) => void;
}

/**
 * Builds a vertical-pole + waving segmented pixel-cloth royal banner.
 */
export function createFlutterBanner(
  colorHex: string,
  accentHex: string,
  opts: {
    poleHeight?: number;
    bannerWidth?: number;
    bannerHeight?: number;
    segments?: number;
    wallMounted?: boolean;
  } = {},
): FlutterBannerHandle {
  const poleH = opts.poleHeight ?? 1.8;
  const bw = opts.bannerWidth ?? 1.05;
  const bh = opts.bannerHeight ?? 0.62;
  const segCount = opts.segments ?? 5;
  const group = new THREE.Group();

  const poleMat = getVoxelMaterial('#5B412C', { pattern: 'wood', roughness: 0.8 });
  const finialMat = getVoxelMaterial(accentHex, { pattern: 'metal', roughness: 0.28, metalness: 0.82 });

  if (!opts.wallMounted) {
    addVoxelBox(group, 0.08, poleH, 0.08, 0, 0, 0, poleMat, true, true);
    addVoxelBox(group, 0.16, 0.16, 0.16, 0, poleH, 0, finialMat, false, false);
  } else {
    addVoxelBox(group, bw + 0.16, 0.08, 0.08, 0, 0, 0, poleMat, false, false);
  }

  let mainMat = getVoxelMaterial(colorHex, { pattern: 'cloth', roughness: 0.9 });
  let trimMat = getVoxelMaterial(accentHex, { pattern: 'cloth', roughness: 0.78 });

  const segments: THREE.Mesh[] = [];
  const segW = bw / segCount;

  for (let i = 0; i < segCount; i++) {
    const isTrim = i === segCount - 1 || i === Math.floor(segCount / 2);
    const taper = opts.wallMounted ? 1 : 1 - (i / segCount) * 0.28;
    const sh = bh * taper;
    const mesh = new THREE.Mesh(sharedBoxGeo, isTrim ? trimMat : mainMat);
    if (!opts.wallMounted) {
      mesh.scale.set(segW * 1.04, sh, 0.05);
      mesh.position.set(0.06 + (i + 0.5) * segW, poleH - bh * 0.5, 0);
    } else {
      const segH = bh / segCount;
      mesh.scale.set(bw * (1 - (i / segCount) * 0.16), segH * 1.04, 0.05);
      mesh.position.set(0, -(i + 0.5) * segH, 0.04);
    }
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    segments.push(mesh);
  }

  return {
    group,
    segments,
    poleTopY: poleH,
    update(time: number, wind = 1, phaseOffset = 0) {
      const speed = 4.2 + Math.abs(wind) * 2.4;
      const amp = 0.06 + Math.min(0.2, Math.abs(wind) * 0.065);
      const dir = wind < 0 ? -1 : 1;
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        const t = (i + 1) / segments.length;
        const wave = Math.sin(time * speed - i * 0.85 + phaseOffset);
        const wave2 = Math.cos(time * (speed * 0.63) - i * 0.5 + phaseOffset);
        if (!opts.wallMounted) {
          s.position.x = dir * (0.05 + (i + 0.5) * segW);
          s.position.z = wave * amp * t * 1.4;
          s.position.y = poleH - bh * 0.48 + wave2 * amp * 0.55 * t;
          s.rotation.y = wave * 0.24 * t * dir;
          s.rotation.z = wave2 * 0.1 * t;
        } else {
          s.position.z = 0.05 + Math.abs(wave) * amp * t;
          s.position.x = wave2 * amp * 0.55 * t;
          s.rotation.x = wave * 0.18 * t;
        }
      }
    },
    setColors(newColor: string, newAccent: string) {
      mainMat = getVoxelMaterial(newColor, { pattern: 'cloth', roughness: 0.9 });
      trimMat = getVoxelMaterial(newAccent, { pattern: 'cloth', roughness: 0.78 });
      for (let i = 0; i < segments.length; i++) {
        const isTrim = i === segments.length - 1 || i === Math.floor(segments.length / 2);
        segments[i].material = isTrim ? trimMat : mainMat;
      }
    },
  };
}

export interface VoxelWeatherSystem {
  points: THREE.Points;
  update: (
    dt: number,
    kind: VoxelWeatherKind,
    centerX: number,
    centerY: number,
    centerZ: number,
    spanX: number,
    spanY: number,
    spanZ: number,
  ) => void;
  dispose: () => void;
}

export function createVoxelWeather(count = 260): VoxelWeatherSystem {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = Math.random();
    positions[i * 3] = (seeds[i * 3] - 0.5) * 40;
    positions[i * 3 + 1] = (seeds[i * 3 + 1] - 0.5) * 20;
    positions[i * 3 + 2] = (seeds[i * 3 + 2] - 0.5) * 40;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: '#F2C98A',
    size: 0.22,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  let activeKind: VoxelWeatherKind | null = null;
  let elapsed = 0;

  return {
    points,
    update(dt, kind, cx, cy, cz, sx, sy, sz) {
      elapsed += Math.min(dt, 0.08);
      if (kind !== activeKind) {
        activeKind = kind;
        switch (kind) {
          case 'sandstorm':
            mat.color.set('#E6B87A');
            mat.size = 0.26;
            mat.opacity = 0.68;
            break;
          case 'dusk_rain':
            mat.color.set('#9FD0E8');
            mat.size = 0.18;
            mat.opacity = 0.62;
            break;
          case 'embers':
            mat.color.set('#FF8B3D');
            mat.size = 0.22;
            mat.opacity = 0.85;
            break;
          case 'snow':
            mat.color.set('#EFF7FF');
            mat.size = 0.22;
            mat.opacity = 0.8;
            break;
          case 'mist':
            mat.color.set('#BFD8D6');
            mat.size = 0.34;
            mat.opacity = 0.34;
            break;
          case 'petals':
            mat.color.set('#F5D2DC');
            mat.size = 0.2;
            mat.opacity = 0.68;
            break;
          case 'scorching':
            mat.color.set('#FFD48A');
            mat.size = 0.18;
            mat.opacity = 0.45;
            break;
          case 'wind_east':
          case 'wind_west':
            mat.color.set('#DFC094');
            mat.size = 0.2;
            mat.opacity = 0.5;
            break;
          case 'dawn':
            mat.color.set('#FFE7B8');
            mat.size = 0.2;
            mat.opacity = 0.55;
            break;
          default:
            mat.color.set('#F0D4A8');
            mat.size = 0.16;
            mat.opacity = 0.24;
            break;
        }
      }

      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const halfX = sx * 0.5;
      const halfY = sy * 0.5;
      const halfZ = sz * 0.5;

      let vxBase = 0.8;
      let vyBase = 0.25;
      let vzBase = 0.2;
      switch (kind) {
        case 'sandstorm':
          vxBase = 11.5;
          vyBase = -1.1;
          vzBase = 3.2;
          break;
        case 'dusk_rain':
          vxBase = -2.2;
          vyBase = -14.5;
          vzBase = 0.8;
          break;
        case 'embers':
          vxBase = 1.4;
          vyBase = 3.2;
          vzBase = 0.5;
          break;
        case 'snow':
          vxBase = 1.6;
          vyBase = -2.4;
          vzBase = 0.9;
          break;
        case 'mist':
          vxBase = 1.0;
          vyBase = 0.15;
          vzBase = 0.4;
          break;
        case 'petals':
          vxBase = 2.4;
          vyBase = -1.2;
          vzBase = 0.7;
          break;
        case 'scorching':
          vxBase = 0.6;
          vyBase = 1.8;
          vzBase = 0.2;
          break;
        case 'wind_east':
          vxBase = 7.5;
          vyBase = -0.3;
          vzBase = 0.5;
          break;
        case 'wind_west':
          vxBase = -7.5;
          vyBase = -0.3;
          vzBase = -0.5;
          break;
        case 'dawn':
          vxBase = 0.9;
          vyBase = 0.65;
          vzBase = 0.1;
          break;
        default:
          vxBase = 0.7;
          vyBase = 0.3;
          vzBase = 0.2;
          break;
      }

      const step = Math.min(dt, 0.08);
      for (let i = 0; i < count; i++) {
        const s0 = seeds[i * 3];
        const s1 = seeds[i * 3 + 1];
        const s2 = seeds[i * 3 + 2];
        const spd = 0.65 + s0 * 0.75;
        let x = arr[i * 3] + (vxBase * spd + Math.sin(elapsed * 1.4 + s1 * 12) * 0.6) * step;
        let y = arr[i * 3 + 1] + (vyBase * spd + Math.cos(elapsed * 1.1 + s2 * 10) * 0.35) * step;
        let z = arr[i * 3 + 2] + (vzBase * spd + Math.sin(elapsed * 0.9 + s0 * 14) * 0.4) * step;

        if (x < cx - halfX) x += sx;
        if (x > cx + halfX) x -= sx;
        if (y < cy - halfY) y += sy;
        if (y > cy + halfY) y -= sy;
        if (z < cz - halfZ) z += sz;
        if (z > cz + halfZ) z -= sz;

        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
      }
      attr.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
