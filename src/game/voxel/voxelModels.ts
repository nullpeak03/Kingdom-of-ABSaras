import * as THREE from 'three';
import type { CityBuildingType, OfficialId } from '../cityTypes';
import type { TerrainKind, UnitClass } from '../conquestTypes';
import type { EnemyTier } from '../types';
import {
  addVoxelBox,
  createFlutterBanner,
  getVoxelMaterial,
  type FlutterBannerHandle,
} from './voxelCore';

export interface HumanoidRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  weapon?: THREE.Object3D;
  sash?: THREE.Object3D;
  shield?: THREE.Object3D;
  horseLegs?: THREE.Object3D[];
  slashArc?: THREE.Mesh;
}

function makeLimb(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  pivotX: number,
  pivotY: number,
  pivotZ: number,
  mat: THREE.Material,
  castShadow = true,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(pivotX, pivotY, pivotZ);
  addVoxelBox(g, w, h, d, 0, -h, 0, mat, castShadow, true);
  parent.add(g);
  return g;
}

export function buildHumanoidBase(opts: {
  skin: string;
  tunic: string;
  pants: string;
  boots: string;
  headgear: string;
  headgearStyle?: 'turban' | 'crown' | 'helmet' | 'hood' | 'plume' | 'tall_turban' | 'none';
  accent: string;
  scale?: number;
  widthScale?: number;
  hasCape?: boolean;
  capeColor?: string;
  hasShield?: boolean;
  shieldColor?: string;
  weapon?: 'sword' | 'great_sword' | 'bow' | 'spear' | 'staff' | 'axe' | 'dagger' | 'halberd' | 'flask' | 'none';
  weaponColor?: string;
}): HumanoidRig {
  const s = opts.scale ?? 1;
  const ws = opts.widthScale ?? 1;
  const root = new THREE.Group();
  root.scale.setScalar(s);

  const skinMat = getVoxelMaterial(opts.skin, { pattern: 'solid', roughness: 0.78 });
  const tunicMat = getVoxelMaterial(opts.tunic, { pattern: 'cloth', roughness: 0.82 });
  const pantsMat = getVoxelMaterial(opts.pants, { pattern: 'cloth', roughness: 0.88 });
  const bootMat = getVoxelMaterial(opts.boots, { pattern: 'wood', roughness: 0.72 });
  const accMat = getVoxelMaterial(opts.accent, { pattern: 'metal', roughness: 0.3, metalness: 0.8 });

  const body = new THREE.Group();
  body.position.set(0, 0.52, 0);
  root.add(body);

  // Legs (pivot at hip y = 0.52, down to y = 0)
  const legL = new THREE.Group();
  legL.position.set(-0.13 * ws, 0, 0);
  addVoxelBox(legL, 0.2 * ws, 0.34, 0.22, 0, -0.34, 0, pantsMat);
  addVoxelBox(legL, 0.21 * ws, 0.18, 0.26, 0, -0.52, 0.02, bootMat);
  body.add(legL);

  const legR = new THREE.Group();
  legR.position.set(0.13 * ws, 0, 0);
  addVoxelBox(legR, 0.2 * ws, 0.34, 0.22, 0, -0.34, 0, pantsMat);
  addVoxelBox(legR, 0.21 * ws, 0.18, 0.26, 0, -0.52, 0.02, bootMat);
  body.add(legR);

  // Torso
  addVoxelBox(body, 0.5 * ws, 0.56, 0.28, 0, 0, 0, tunicMat);
  // Belt / sash
  addVoxelBox(body, 0.54 * ws, 0.11, 0.31, 0, 0.04, 0, accMat);

  // Cape / flowing sash
  let sash: THREE.Object3D | undefined;
  if (opts.hasCape) {
    const capeMat = getVoxelMaterial(opts.capeColor ?? opts.accent, { pattern: 'cloth', roughness: 0.88 });
    const cg = new THREE.Group();
    cg.position.set(0, 0.52, -0.15);
    addVoxelBox(cg, 0.42 * ws, 0.62, 0.06, 0, -0.62, -0.02, capeMat, false, false);
    body.add(cg);
    sash = cg;
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  addVoxelBox(head, 0.36, 0.36, 0.36, 0, 0, 0, skinMat);
  // Crisp pixel eyes on +X or +Z? Face +Z by default (platformer rotates root.rotation.y = facing * PI/2)
  const eyeMat = getVoxelMaterial('#1A120E', { roughness: 0.4 });
  addVoxelBox(head, 0.06, 0.06, 0.03, -0.09, 0.17, 0.18, eyeMat, false, false);
  addVoxelBox(head, 0.06, 0.06, 0.03, 0.09, 0.17, 0.18, eyeMat, false, false);

  const hgMat = getVoxelMaterial(opts.headgear, {
    pattern: opts.headgearStyle === 'helmet' || opts.headgearStyle === 'crown' ? 'metal' : 'cloth',
  });
  switch (opts.headgearStyle) {
    case 'turban':
      addVoxelBox(head, 0.44, 0.18, 0.44, 0, 0.28, 0, hgMat);
      addVoxelBox(head, 0.3, 0.1, 0.3, 0, 0.44, 0, hgMat);
      addVoxelBox(head, 0.08, 0.12, 0.06, 0, 0.36, 0.22, accMat, false, false);
      break;
    case 'tall_turban':
      addVoxelBox(head, 0.46, 0.22, 0.46, 0, 0.28, 0, hgMat);
      addVoxelBox(head, 0.34, 0.24, 0.34, 0, 0.48, 0, hgMat);
      addVoxelBox(head, 0.1, 0.2, 0.08, 0, 0.44, 0.23, accMat, false, false);
      break;
    case 'crown':
      addVoxelBox(head, 0.4, 0.12, 0.4, 0, 0.32, 0, accMat);
      addVoxelBox(head, 0.08, 0.1, 0.08, -0.14, 0.42, 0.14, accMat);
      addVoxelBox(head, 0.08, 0.13, 0.08, 0, 0.42, 0.15, accMat);
      addVoxelBox(head, 0.08, 0.1, 0.08, 0.14, 0.42, 0.14, accMat);
      break;
    case 'helmet':
      addVoxelBox(head, 0.42, 0.24, 0.42, 0, 0.22, -0.01, hgMat);
      addVoxelBox(head, 0.1, 0.18, 0.1, 0, 0.44, 0, accMat);
      break;
    case 'plume':
      addVoxelBox(head, 0.42, 0.22, 0.42, 0, 0.22, 0, hgMat);
      addVoxelBox(head, 0.1, 0.24, 0.34, 0, 0.42, -0.06, accMat);
      break;
    case 'hood':
      addVoxelBox(head, 0.42, 0.4, 0.42, 0, 0.04, -0.03, hgMat);
      break;
    default:
      addVoxelBox(head, 0.38, 0.1, 0.38, 0, 0.31, -0.01, hgMat);
      break;
  }
  body.add(head);

  // Arms
  const armL = makeLimb(body, 0.17 * ws, 0.48, 0.19, -0.34 * ws, 0.52, 0, tunicMat);
  const armR = makeLimb(body, 0.17 * ws, 0.48, 0.19, 0.34 * ws, 0.52, 0, tunicMat);

  // Weapon on right hand
  let weapon: THREE.Object3D | undefined;
  const wColor = opts.weaponColor ?? '#D8DEE6';
  const bladeMat = getVoxelMaterial(wColor, { pattern: 'metal', roughness: 0.22, metalness: 0.88 });
  const hiltMat = getVoxelMaterial(opts.accent, { pattern: 'metal' });
  const woodMat = getVoxelMaterial('#6E4C2F', { pattern: 'wood' });

  if (opts.weapon && opts.weapon !== 'none') {
    const wg = new THREE.Group();
    wg.position.set(0, -0.42, 0.12);
    switch (opts.weapon) {
      case 'sword':
        addVoxelBox(wg, 0.14, 0.08, 0.08, 0, 0, 0, hiltMat);
        addVoxelBox(wg, 0.07, 0.68, 0.09, 0, 0.06, 0.1, bladeMat);
        addVoxelBox(wg, 0.07, 0.2, 0.12, 0, 0.68, 0.16, bladeMat);
        wg.rotation.x = Math.PI * 0.35;
        break;
      case 'great_sword':
        addVoxelBox(wg, 0.22, 0.1, 0.1, 0, 0, 0, hiltMat);
        addVoxelBox(wg, 0.11, 1.05, 0.12, 0, 0.08, 0.08, bladeMat);
        wg.rotation.x = Math.PI * 0.35;
        break;
      case 'dagger':
        addVoxelBox(wg, 0.06, 0.38, 0.07, 0, 0.04, 0.08, bladeMat);
        wg.rotation.x = Math.PI * 0.4;
        break;
      case 'spear':
      case 'halberd':
        addVoxelBox(wg, 0.06, 1.45, 0.06, 0, -0.35, 0.08, woodMat);
        addVoxelBox(wg, 0.1, 0.32, 0.08, 0, 1.06, 0.08, bladeMat);
        if (opts.weapon === 'halberd') {
          addVoxelBox(wg, 0.24, 0.22, 0.06, 0.1, 0.88, 0.08, bladeMat);
        }
        wg.rotation.x = Math.PI * 0.3;
        break;
      case 'axe':
        addVoxelBox(wg, 0.08, 0.95, 0.08, 0, -0.1, 0.08, woodMat);
        addVoxelBox(wg, 0.32, 0.3, 0.09, 0.12, 0.62, 0.08, bladeMat);
        wg.rotation.x = Math.PI * 0.36;
        break;
      case 'bow':
        addVoxelBox(wg, 0.06, 0.72, 0.08, 0, -0.3, 0.18, woodMat);
        addVoxelBox(wg, 0.05, 0.18, 0.16, 0, 0.32, 0.09, woodMat);
        addVoxelBox(wg, 0.05, 0.18, 0.16, 0, -0.44, 0.09, woodMat);
        break;
      case 'staff':
        addVoxelBox(wg, 0.07, 1.38, 0.07, 0, -0.3, 0.08, woodMat);
        addVoxelBox(
          wg,
          0.18,
          0.18,
          0.18,
          0,
          1.06,
          0.08,
          getVoxelMaterial('#FF9D3B', { emissive: '#FF6B1A', emissiveIntensity: 1.4 }),
          false,
          false,
        );
        wg.rotation.x = Math.PI * 0.18;
        break;
      case 'flask':
        addVoxelBox(
          wg,
          0.16,
          0.22,
          0.16,
          0,
          0,
          0.08,
          getVoxelMaterial('#52D17C', { emissive: '#2FB35C', emissiveIntensity: 1.0 }),
          false,
          false,
        );
        break;
    }
    armR.add(wg);
    weapon = wg;
  }

  let shield: THREE.Object3D | undefined;
  if (opts.hasShield) {
    const shMat = getVoxelMaterial(opts.shieldColor ?? opts.accent, { pattern: 'metal', roughness: 0.34, metalness: 0.72 });
    const sg = new THREE.Group();
    sg.position.set(-0.08, -0.3, 0.16);
    addVoxelBox(sg, 0.44, 0.68, 0.1, 0, -0.26, 0, shMat);
    addVoxelBox(sg, 0.16, 0.16, 0.14, 0, 0.02, 0.02, accMat);
    armL.add(sg);
    shield = sg;
  }

  return { root, body, head, armL, armR, legL, legR, weapon, sash, shield };
}

export function buildPrinceVoxel(armorTier = 0, stanceTint = '#E9EEF4'): HumanoidRig {
  const tunicPalette = ['#F0E6D6', '#D4C2A8', '#3F6A8A', '#7A3238', '#C88D2E'];
  const accentPalette = ['#C93B3B', '#D98A2B', '#E9A045', '#F2C16B', '#62E2DA'];
  const headgearStyle = armorTier >= 3 ? 'crown' : armorTier >= 2 ? 'turban' : 'none';
  const rig = buildHumanoidBase({
    skin: '#D6A17A',
    tunic: tunicPalette[Math.min(4, Math.max(0, armorTier))],
    pants: armorTier >= 2 ? '#2B3B4E' : '#3B302A',
    boots: '#241812',
    headgear: '#231712',
    headgearStyle,
    accent: accentPalette[Math.min(4, Math.max(0, armorTier))],
    scale: 1.04,
    hasCape: true,
    capeColor: armorTier >= 4 ? '#2E8B8B' : '#C93B3B',
    weapon: 'sword',
    weaponColor: stanceTint,
  });

  // Slash arc flash mesh
  const arcGeo = new THREE.BoxGeometry(0.16, 1.05, 0.9);
  const arcMat = new THREE.MeshBasicMaterial({
    color: stanceTint,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashArc.position.set(0.08, 0.86, 0.82);
  slashArc.visible = false;
  rig.root.add(slashArc);
  rig.slashArc = slashArc;

  return rig;
}

export function buildEnemyVoxel(tier: EnemyTier): HumanoidRig {
  switch (tier) {
    case 'guard':
      return buildHumanoidBase({
        skin: '#C8926C', tunic: '#7A312C', pants: '#3B2823', boots: '#1F1410',
        headgear: '#8A3E36', headgearStyle: 'turban', accent: '#D49A4A', weapon: 'sword',
      });
    case 'sentinel':
      return buildHumanoidBase({
        skin: '#C48E68', tunic: '#2E6166', pants: '#233236', boots: '#1A1310',
        headgear: '#2E6166', headgearStyle: 'helmet', accent: '#E5B25D', weapon: 'spear',
      });
    case 'captain':
      return buildHumanoidBase({
        skin: '#C08A64', tunic: '#8E2929', pants: '#2B1B1B', boots: '#18100E',
        headgear: '#5A1B1B', headgearStyle: 'plume', accent: '#F2C16B', scale: 1.12,
        hasCape: true, capeColor: '#6E1E1E', weapon: 'great_sword',
      });
    case 'archer':
      return buildHumanoidBase({
        skin: '#CD9972', tunic: '#4A5F3D', pants: '#2E2B22', boots: '#211812',
        headgear: '#4A5F3D', headgearStyle: 'hood', accent: '#D9A84E', scale: 0.96, weapon: 'bow',
      });
    case 'shieldbearer':
      return buildHumanoidBase({
        skin: '#C18B66', tunic: '#5E4B3C', pants: '#2E241E', boots: '#1B130F',
        headgear: '#6D655E', headgearStyle: 'helmet', accent: '#D9A254', widthScale: 1.18,
        hasShield: true, shieldColor: '#8B6239', weapon: 'sword',
      });
    case 'assassin':
      return buildHumanoidBase({
        skin: '#C8926C', tunic: '#2A2233', pants: '#1B1622', boots: '#120E16',
        headgear: '#2A2233', headgearStyle: 'hood', accent: '#B84A6E', scale: 0.94,
        hasCape: true, capeColor: '#48223C', weapon: 'dagger',
      });
    case 'juggernaut':
      return buildHumanoidBase({
        skin: '#B57F5B', tunic: '#4C3B34', pants: '#2A201D', boots: '#17110F',
        headgear: '#5A504A', headgearStyle: 'helmet', accent: '#D98038', scale: 1.28, widthScale: 1.32,
        weapon: 'axe',
      });
    case 'alchemist':
      return buildHumanoidBase({
        skin: '#C89572', tunic: '#334E42', pants: '#222B26', boots: '#181412',
        headgear: '#3C5E4E', headgearStyle: 'turban', accent: '#7CE39E', weapon: 'flask',
      });
    case 'inquisitor':
      return buildHumanoidBase({
        skin: '#BD8967', tunic: '#592338', pants: '#2A141E', boots: '#160D11',
        headgear: '#592338', headgearStyle: 'tall_turban', accent: '#F2B866', scale: 1.1,
        hasCape: true, capeColor: '#3B1625', weapon: 'halberd',
      });
    case 'immortal':
      return buildHumanoidBase({
        skin: '#B88462', tunic: '#1F3B5C', pants: '#1A2433', boots: '#121014',
        headgear: '#D9A84E', headgearStyle: 'plume', accent: '#62E2DA', scale: 1.16,
        hasShield: true, shieldColor: '#2B517A', weapon: 'spear',
      });
    case 'warden':
      return buildHumanoidBase({
        skin: '#A67252', tunic: '#8E622E', pants: '#3B2818', boots: '#21150D',
        headgear: '#B8833D', headgearStyle: 'helmet', accent: '#FF9B3D', scale: 1.48, widthScale: 1.36,
        hasCape: true, capeColor: '#6E2B1C', weapon: 'axe', weaponColor: '#FFBA66',
      });
    case 'arbiter':
      return buildHumanoidBase({
        skin: '#A27054', tunic: '#261D24', pants: '#181217', boots: '#100C10',
        headgear: '#D9A84E', headgearStyle: 'crown', accent: '#E64D5A', scale: 1.42, widthScale: 1.24,
        hasCape: true, capeColor: '#7A1C28', weapon: 'great_sword', weaponColor: '#FF6B78',
      });
    case 'vizier':
      return buildHumanoidBase({
        skin: '#B98768', tunic: '#4A1828', pants: '#230D16', boots: '#14080E',
        headgear: '#381220', headgearStyle: 'tall_turban', accent: '#F5C45E', scale: 1.34,
        hasCape: true, capeColor: '#8C1D2E', weapon: 'staff',
      });
  }
}

export function buildPrincessVoxel(): HumanoidRig {
  return buildHumanoidBase({
    skin: '#DFAC86',
    tunic: '#2E8B8B',
    pants: '#226666',
    boots: '#5C3A21',
    headgear: '#231712',
    headgearStyle: 'crown',
    accent: '#F5C96B',
    scale: 0.96,
    hasCape: true,
    capeColor: '#F5ECE0',
    weapon: 'none',
  });
}

export function buildNpcVoxel(speaker: string): HumanoidRig {
  const lower = speaker.toLowerCase();
  if (lower.includes('captain') || lower.includes('bahram')) {
    return buildHumanoidBase({
      skin: '#C8926C', tunic: '#3B5C7A', pants: '#232F3B', boots: '#1A1310',
      headgear: '#3B5C7A', headgearStyle: 'helmet', accent: '#E5B25D', weapon: 'sword',
    });
  }
  if (lower.includes('astronomer') || lower.includes('shirazi')) {
    return buildHumanoidBase({
      skin: '#CFA07D', tunic: '#2B3A6B', pants: '#1C2442', boots: '#191412',
      headgear: '#2B3A6B', headgearStyle: 'tall_turban', accent: '#F2C16B', weapon: 'staff',
    });
  }
  return buildHumanoidBase({
    skin: '#D2A07B', tunic: '#7A5434', pants: '#36271C', boots: '#1E1510',
    headgear: '#D9B382', headgearStyle: 'turban', accent: '#D98A2B', weapon: 'none',
  });
}

export function buildUnitVoxel(
  unitClass: UnitClass,
  side: 'player' | 'enemy',
  bannerColor: string,
  accentColor: string,
): HumanoidRig {
  const tunic = side === 'player' ? '#C93B3B' : bannerColor;
  const accent = side === 'player' ? '#F2C16B' : accentColor;

  if (unitClass === 'catapult') {
    const root = new THREE.Group();
    const wood = getVoxelMaterial('#6E4B2E', { pattern: 'wood' });
    const darkWood = getVoxelMaterial('#472E1B', { pattern: 'wood' });
    const iron = getVoxelMaterial('#5B626A', { pattern: 'metal' });
    const cloth = getVoxelMaterial(tunic, { pattern: 'cloth' });
    addVoxelBox(root, 1.3, 0.24, 1.8, 0, 0.28, 0, wood);
    addVoxelBox(root, 0.2, 0.9, 0.22, -0.5, 0.5, 0.3, darkWood);
    addVoxelBox(root, 0.2, 0.9, 0.22, 0.5, 0.5, 0.3, darkWood);
    addVoxelBox(root, 1.2, 0.18, 0.22, 0, 1.22, 0.3, darkWood);
    addVoxelBox(root, 1.28, 0.28, 0.1, 0, 0.5, 0.88, cloth);
    // Wheels
    addVoxelBox(root, 0.18, 0.52, 0.52, -0.72, 0, 0.55, darkWood);
    addVoxelBox(root, 0.18, 0.52, 0.52, 0.72, 0, 0.55, darkWood);
    addVoxelBox(root, 0.18, 0.52, 0.52, -0.72, 0, -0.55, darkWood);
    addVoxelBox(root, 0.18, 0.52, 0.52, 0.72, 0, -0.55, darkWood);
    // Throwing arm
    const armR = new THREE.Group();
    armR.position.set(0, 0.58, -0.1);
    addVoxelBox(armR, 0.16, 1.45, 0.16, 0, 0, -0.1, wood);
    addVoxelBox(armR, 0.42, 0.24, 0.42, 0, 1.3, -0.14, iron);
    armR.rotation.x = -0.55;
    root.add(armR);
    const dummy = new THREE.Group();
    return { root, body: root, head: dummy, armL: dummy, armR, legL: dummy, legR: dummy, weapon: armR };
  }

  if (unitClass === 'cavalry') {
    const root = new THREE.Group();
    const horseColor = side === 'player' ? '#7B4E2D' : '#3C322E';
    const horseMat = getVoxelMaterial(horseColor, { pattern: 'solid', roughness: 0.84 });
    const maneMat = getVoxelMaterial('#1F1612', { roughness: 0.9 });
    const clothMat = getVoxelMaterial(tunic, { pattern: 'cloth' });
    addVoxelBox(root, 0.68, 0.62, 1.55, 0, 0.78, 0, horseMat);
    addVoxelBox(root, 0.72, 0.34, 0.7, 0, 0.84, 0, clothMat);
    addVoxelBox(root, 0.36, 0.58, 0.42, 0, 1.24, 0.68, horseMat);
    addVoxelBox(root, 0.3, 0.28, 0.48, 0, 1.46, 0.96, horseMat);
    addVoxelBox(root, 0.12, 0.48, 0.12, 0, 1.32, 0.46, maneMat);
    const hfl = makeLimb(root, 0.18, 0.78, 0.2, -0.22, 0.78, 0.54, horseMat);
    const hfr = makeLimb(root, 0.18, 0.78, 0.2, 0.22, 0.78, 0.54, horseMat);
    const hbl = makeLimb(root, 0.18, 0.78, 0.2, -0.22, 0.78, -0.54, horseMat);
    const hbr = makeLimb(root, 0.18, 0.78, 0.2, 0.22, 0.78, -0.54, horseMat);
    const rider = buildHumanoidBase({
      skin: '#CFA07D', tunic, pants: '#2B221D', boots: '#1B130F',
      headgear: '#C8B07A', headgearStyle: 'plume', accent, scale: 0.92,
      hasCape: true, capeColor: tunic, weapon: 'spear',
    });
    rider.root.position.set(0, 1.15, -0.05);
    root.add(rider.root);
    return { ...rider, root, horseLegs: [hfl, hfr, hbl, hbr] };
  }

  return buildHumanoidBase({
    skin: '#CFA07D',
    tunic,
    pants: '#2D241E',
    boots: '#1B130F',
    headgear: unitClass === 'shieldbearer' ? '#70757A' : tunic,
    headgearStyle: unitClass === 'archer' ? 'hood' : unitClass === 'shieldbearer' ? 'helmet' : 'turban',
    accent,
    scale: unitClass === 'shieldbearer' ? 0.96 : 0.9,
    widthScale: unitClass === 'shieldbearer' ? 1.18 : 1,
    hasShield: unitClass === 'shieldbearer',
    shieldColor: side === 'player' ? '#D98A2B' : bannerColor,
    weapon: unitClass === 'archer' ? 'bow' : 'sword',
  });
}

export function buildCommanderVoxel(bannerColor: string, accentColor: string): HumanoidRig {
  return buildHumanoidBase({
    skin: '#C48E68',
    tunic: bannerColor,
    pants: '#201818',
    boots: '#140E0E',
    headgear: bannerColor,
    headgearStyle: 'plume',
    accent: accentColor,
    scale: 1.24,
    widthScale: 1.12,
    hasCape: true,
    capeColor: bannerColor,
    weapon: 'great_sword',
  });
}

export function buildCitizenVoxel(variant: number): HumanoidRig {
  const tunics = ['#D9B382', '#3F7D7A', '#B86A3B', '#8E4B5A', '#6D7F4E', '#C99846', '#596B8E', '#E3D5C1'];
  const turbans = ['#F0E4D2', '#C98A3E', '#2E6B6B', '#7A3E36', '#D4C2A6'];
  return buildHumanoidBase({
    skin: variant % 2 === 0 ? '#D4A17A' : '#C28C66',
    tunic: tunics[variant % tunics.length],
    pants: '#3D3028',
    boots: '#241B15',
    headgear: turbans[(variant * 3) % turbans.length],
    headgearStyle: variant % 4 === 0 ? 'hood' : 'turban',
    accent: '#D9A84E',
    scale: 0.44,
    weapon: 'none',
  });
}

export function buildOfficialVoxel(id: OfficialId): HumanoidRig {
  const map: Record<OfficialId, { tunic: string; accent: string; style: 'tall_turban' | 'plume' | 'turban' }> = {
    vizier: { tunic: '#7A2034', accent: '#F5C45E', style: 'tall_turban' },
    marshal: { tunic: '#2D4D73', accent: '#F2C16B', style: 'plume' },
    architect: { tunic: '#8E6230', accent: '#62E2DA', style: 'turban' },
    magistrate: { tunic: '#2B6E68', accent: '#F2C16B', style: 'tall_turban' },
    steward: { tunic: '#4A6E3A', accent: '#E9A045', style: 'turban' },
    astronomer: { tunic: '#2A2F66', accent: '#9EC5F2', style: 'tall_turban' },
  };
  const m = map[id];
  return buildHumanoidBase({
    skin: '#CFA07D',
    tunic: m.tunic,
    pants: '#221A16',
    boots: '#17100D',
    headgear: m.tunic,
    headgearStyle: m.style,
    accent: m.accent,
    scale: 0.56,
    hasCape: true,
    capeColor: m.tunic,
    weapon: id === 'marshal' ? 'sword' : id === 'astronomer' ? 'staff' : 'none',
  });
}

export function animateHumanoid(
  rig: HumanoidRig,
  opts: {
    time: number;
    speedNorm: number; // 0..1
    attacking?: boolean;
    blocking?: boolean;
    airborne?: boolean;
    dead?: boolean;
    hurt?: boolean;
    crouching?: boolean;
    slashVisible?: boolean;
  },
): void {
  const { time, speedNorm, attacking, blocking, airborne, dead, hurt, crouching, slashVisible } = opts;

  if (dead) {
    rig.body.rotation.x = Math.PI * 0.48;
    rig.body.position.y = 0.2;
    if (rig.slashArc) rig.slashArc.visible = false;
    return;
  }

  rig.body.rotation.x = hurt ? -0.25 : crouching ? 0.22 : speedNorm * 0.1;
  rig.body.position.y = crouching ? 0.34 : 0.52 + Math.abs(Math.sin(time * 10)) * 0.05 * speedNorm;

  if (rig.horseLegs) {
    const stride = Math.sin(time * 12) * 0.55 * speedNorm;
    rig.horseLegs[0].rotation.x = stride;
    rig.horseLegs[1].rotation.x = -stride;
    rig.horseLegs[2].rotation.x = -stride;
    rig.horseLegs[3].rotation.x = stride;
  }

  const legSwing = airborne ? 0.45 : Math.sin(time * 10.5) * 0.65 * speedNorm;
  rig.legL.rotation.x = legSwing;
  rig.legR.rotation.x = -legSwing;

  if (attacking) {
    rig.armR.rotation.x = -1.65 + Math.sin(time * 28) * 0.55;
    rig.armL.rotation.x = 0.35;
  } else if (blocking) {
    rig.armR.rotation.x = -1.1;
    rig.armR.rotation.y = -0.5;
    rig.armL.rotation.x = -0.8;
  } else {
    rig.armR.rotation.x = -legSwing * 0.8;
    rig.armR.rotation.y = 0;
    rig.armL.rotation.x = legSwing * 0.8;
  }

  if (rig.sash) {
    rig.sash.rotation.x = 0.16 + speedNorm * 0.42 + Math.sin(time * 6.5) * 0.12;
  }

  if (rig.slashArc) {
    rig.slashArc.visible = Boolean(slashVisible);
  }
}

export function buildPalmTreeVoxel(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = getVoxelMaterial('#7A5434', { pattern: 'wood' });
  const leaf = getVoxelMaterial('#3E7340', { pattern: 'foliage' });
  const leafL = getVoxelMaterial('#538F4F', { pattern: 'foliage' });
  for (let i = 0; i < 5; i++) {
    addVoxelBox(g, 0.24 - i * 0.015, 0.38, 0.24 - i * 0.015, i * 0.04, i * 0.36, 0, trunk);
  }
  const topY = 1.78;
  const topX = 0.18;
  addVoxelBox(g, 0.45, 0.2, 0.45, topX, topY, 0, leaf);
  addVoxelBox(g, 0.9, 0.12, 0.26, topX + 0.52, topY - 0.04, 0, leafL);
  addVoxelBox(g, 0.9, 0.12, 0.26, topX - 0.52, topY - 0.08, 0, leaf);
  addVoxelBox(g, 0.26, 0.12, 0.9, topX, topY - 0.04, 0.52, leafL);
  addVoxelBox(g, 0.26, 0.12, 0.9, topX, topY - 0.08, -0.52, leaf);
  g.scale.setScalar(scale);
  return g;
}

export function buildCypressVoxel(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = getVoxelMaterial('#5E3E26', { pattern: 'wood' });
  const leaf = getVoxelMaterial('#2B5638', { pattern: 'foliage' });
  addVoxelBox(g, 0.2, 0.42, 0.2, 0, 0, 0, trunk);
  addVoxelBox(g, 0.56, 0.6, 0.56, 0, 0.38, 0, leaf);
  addVoxelBox(g, 0.42, 0.62, 0.42, 0, 0.94, 0, leaf);
  addVoxelBox(g, 0.24, 0.44, 0.24, 0, 1.52, 0, leaf);
  g.scale.setScalar(scale);
  return g;
}

export interface CityBuildingBuildResult {
  group: THREE.Group;
  banners: FlutterBannerHandle[];
  windowMeshes: THREE.Mesh[];
}

export function buildCityBuildingVoxel(
  type: CityBuildingType,
  level: number,
  biome: TerrainKind = 'oasis',
): CityBuildingBuildResult {
  const group = new THREE.Group();
  const banners: FlutterBannerHandle[] = [];
  const windowMeshes: THREE.Mesh[] = [];

  const stoneHex =
    biome === 'foundry'
      ? '#6D5446'
      : biome === 'mountain' || biome === 'snow'
        ? '#8A847D'
        : biome === 'imperial'
          ? '#D6B894'
          : '#D4B083';
  const stoneDarkHex = biome === 'foundry' ? '#4C392F' : biome === 'mountain' ? '#5E5852' : '#A98156';
  const domeHex = biome === 'imperial' ? '#9E2A32' : biome === 'foundry' ? '#B8642E' : '#2E8B8B';

  const stone = getVoxelMaterial(stoneHex, { pattern: 'brick' });
  const stoneDark = getVoxelMaterial(stoneDarkHex, { pattern: 'stone' });
  const dome = getVoxelMaterial(domeHex, { pattern: 'tile' });
  const gold = getVoxelMaterial('#E9A842', { pattern: 'metal', roughness: 0.26, metalness: 0.85 });
  const wood = getVoxelMaterial('#7A5230', { pattern: 'wood' });
  const cobble = getVoxelMaterial('#9C8870', { pattern: 'cobble' });
  const water = getVoxelMaterial('#35A2A8', { pattern: 'water', roughness: 0.2 });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#FFE09E',
    emissive: new THREE.Color('#FF9D3B'),
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });

  const addWin = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = addVoxelBox(group, w, h, d, x, y, z, winMat, false, false);
    windowMeshes.push(m);
  };

  const lv = Math.max(1, Math.min(5, level));
  const extraH = (lv - 1) * 0.42;

  switch (type) {
    case 'road': {
      addVoxelBox(group, 1.98, 0.08, 1.98, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.98, 0.1, 0.12, 0, 0, 0.9, stoneDark, false, true);
      addVoxelBox(group, 1.98, 0.1, 0.12, 0, 0, -0.9, stoneDark, false, true);
      break;
    }
    case 'wall': {
      const h = 1.15 + extraH * 0.6;
      addVoxelBox(group, 1.96, h, 0.72, 0, 0, 0, stone);
      for (const mx of [-0.68, 0, 0.68]) {
        addVoxelBox(group, 0.36, 0.26, 0.78, mx, h, 0, stoneDark);
      }
      break;
    }
    case 'watchtower': {
      const h = 2.0 + extraH;
      addVoxelBox(group, 1.12, h, 1.12, 0, 0, 0, stone);
      addVoxelBox(group, 1.38, 0.26, 1.38, 0, h, 0, stoneDark);
      addWin(0.24, 0.4, 1.18, 0, h - 0.6, 0);
      addWin(1.18, 0.4, 0.24, 0, h - 0.6, 0);
      const b = createFlutterBanner('#C93B3B', '#F2C16B', { poleHeight: 0.95, bannerWidth: 0.56, bannerHeight: 0.32 });
      b.group.position.set(0.42, h + 0.24, 0.42);
      group.add(b.group);
      banners.push(b);
      break;
    }
    case 'palace': {
      const h = 1.55 + extraH * 0.85;
      addVoxelBox(group, 1.92, 0.22, 1.92, 0, 0, 0, stoneDark);
      addVoxelBox(group, 1.68, h, 1.68, 0, 0.22, 0, stone);
      // 4 corner minarets
      for (const [cx, cz] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]]) {
        addVoxelBox(group, 0.34, h + 0.68 + lv * 0.14, 0.34, cx, 0.22, cz, stone);
        addVoxelBox(group, 0.26, 0.36, 0.26, cx, 0.22 + h + 0.68 + lv * 0.14, cz, dome);
        addVoxelBox(group, 0.08, 0.3, 0.08, cx, 0.58 + h + 0.68 + lv * 0.14, cz, gold);
      }
      // Central stepped turquoise dome
      addVoxelBox(group, 1.16, 0.44, 1.16, 0, 0.22 + h, 0, dome);
      addVoxelBox(group, 0.86, 0.42, 0.86, 0, 0.66 + h, 0, dome);
      addVoxelBox(group, 0.5, 0.32, 0.5, 0, 1.08 + h, 0, dome);
      addVoxelBox(group, 0.12, 0.52, 0.12, 0, 1.4 + h, 0, gold);
      // Grand arched doorway & windows
      addVoxelBox(group, 0.54, 0.86, 0.12, 0, 0.22, 0.82, getVoxelMaterial('#331F14', { pattern: 'wood' }));
      addWin(0.28, 0.38, 1.72, -0.42, 0.76 + extraH * 0.4, 0);
      addWin(0.28, 0.38, 1.72, 0.42, 0.76 + extraH * 0.4, 0);
      addWin(1.72, 0.38, 0.28, 0, 0.76 + extraH * 0.4, -0.42);
      const b = createFlutterBanner('#C93B3B', '#F2C16B', { poleHeight: 1.2, bannerWidth: 0.76, bannerHeight: 0.44 });
      b.group.position.set(0, 1.7 + h, 0);
      group.add(b.group);
      banners.push(b);
      break;
    }
    case 'town_hall': {
      const h = 1.25 + extraH * 0.7;
      addVoxelBox(group, 1.72, 0.18, 1.56, 0, 0, 0, stoneDark);
      addVoxelBox(group, 1.52, h, 1.36, 0, 0.18, 0, stone);
      addVoxelBox(group, 1.62, 0.18, 1.46, 0, 0.18 + h, 0, dome);
      addVoxelBox(group, 0.76, 0.36, 0.76, 0, 0.36 + h, 0, dome);
      addWin(0.32, 0.4, 1.4, -0.36, 0.62, 0);
      addWin(0.32, 0.4, 1.4, 0.36, 0.62, 0);
      const b = createFlutterBanner('#2E8B8B', '#F2C16B', { poleHeight: 0.9, bannerWidth: 0.52, bannerHeight: 0.3 });
      b.group.position.set(0, 0.72 + h, 0);
      group.add(b.group);
      banners.push(b);
      break;
    }
    case 'fountain': {
      addVoxelBox(group, 1.84, 0.1, 1.84, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.26, 0.24, 1.26, 0, 0.1, 0, stone);
      addVoxelBox(group, 1.02, 0.14, 1.02, 0, 0.26, 0, water, false, true);
      addVoxelBox(group, 0.32, 0.68, 0.32, 0, 0.34, 0, dome);
      addVoxelBox(group, 0.52, 0.14, 0.52, 0, 0.96, 0, water, false, false);
      const p1 = buildCypressVoxel(0.42);
      p1.position.set(-0.7, 0.1, -0.7);
      const p2 = buildCypressVoxel(0.42);
      p2.position.set(0.7, 0.1, 0.7);
      group.add(p1, p2);
      break;
    }
    case 'cottage': {
      const h = 0.78 + extraH * 0.55;
      addVoxelBox(group, 1.26, h, 1.18, 0, 0, 0, stone);
      addVoxelBox(group, 1.36, 0.12, 1.28, 0, h, 0, stoneDark);
      addVoxelBox(group, 0.3, 0.48, 0.08, 0, 0, 0.58, wood);
      addWin(0.24, 0.24, 1.22, -0.34, 0.38, 0);
      break;
    }
    case 'house': {
      const h = 1.06 + extraH * 0.65;
      addVoxelBox(group, 1.56, 0.12, 1.56, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.38, h, 1.28, 0, 0.12, -0.04, stone);
      addVoxelBox(group, 0.64, 0.42, 0.64, 0.26, 0.12 + h, -0.2, stone);
      addVoxelBox(group, 1.44, 0.12, 1.34, 0, 0.12 + h, -0.04, stoneDark);
      addVoxelBox(group, 0.32, 0.54, 0.08, -0.28, 0.12, 0.6, wood);
      addWin(0.26, 0.3, 1.32, 0.32, 0.56, -0.04);
      addWin(0.24, 0.24, 0.68, 0.26, 0.2 + h, -0.2);
      break;
    }
    case 'villa': {
      const h = 1.24 + extraH * 0.7;
      addVoxelBox(group, 1.84, 0.12, 1.84, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.62, h, 1.48, 0, 0.12, 0, getVoxelMaterial('#EAD4B5', { pattern: 'brick' }));
      addVoxelBox(group, 0.88, 0.46, 0.88, 0, 0.12 + h, 0, dome);
      addVoxelBox(group, 0.46, 0.22, 0.46, 0, 0.58 + h, 0, gold);
      addWin(0.28, 0.36, 1.52, -0.44, 0.62, 0);
      addWin(0.28, 0.36, 1.52, 0.44, 0.62, 0);
      addWin(1.66, 0.36, 0.28, 0, 0.62, 0);
      break;
    }
    case 'caravanserai': {
      const h = 0.98 + extraH * 0.6;
      addVoxelBox(group, 1.86, 0.1, 1.86, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.74, h, 0.44, 0, 0.1, -0.64, stone);
      addVoxelBox(group, 0.44, h, 1.56, -0.64, 0.1, 0, stone);
      addVoxelBox(group, 0.44, h, 1.56, 0.64, 0.1, 0, stone);
      addVoxelBox(group, 1.74, 0.34, 0.36, 0, 0.66 + extraH * 0.5, 0.64, stoneDark);
      addVoxelBox(group, 0.46, 0.12, 0.46, 0, 0.1, 0, water);
      break;
    }
    case 'farm': {
      const soil = getVoxelMaterial('#6E4C2D', { pattern: 'crop' });
      const crop = getVoxelMaterial(lv >= 2 ? '#D9A83B' : '#7E9E3B', { pattern: 'crop' });
      addVoxelBox(group, 1.88, 0.1, 1.88, 0, 0, 0, soil, false, true);
      for (const gz of [-0.56, 0, 0.56]) {
        addVoxelBox(group, 1.62, 0.24 + lv * 0.08, 0.34, 0, 0.1, gz, crop, false, true);
      }
      const palm = buildPalmTreeVoxel(0.5);
      palm.position.set(0.62, 0.1, -0.62);
      group.add(palm);
      break;
    }
    case 'granary': {
      const h = 1.2 + extraH * 0.65;
      addVoxelBox(group, 1.56, 0.14, 1.56, 0, 0, 0, stoneDark);
      addVoxelBox(group, 1.18, h, 1.18, -0.18, 0.14, 0, stone);
      addVoxelBox(group, 0.86, 0.46, 0.86, -0.18, 0.14 + h, 0, getVoxelMaterial('#C99A5B', { pattern: 'brick' }));
      addVoxelBox(group, 0.68, h * 0.82, 0.68, 0.46, 0.14, 0.3, stone);
      break;
    }
    case 'bazaar': {
      addVoxelBox(group, 1.88, 0.1, 1.88, 0, 0, 0, cobble, false, true);
      const awnColors = ['#C93B3B', '#2E8B8B', '#D98A2B', '#6E3558'];
      const stalls: Array<[number, number]> = [[-0.48, -0.44], [0.48, -0.44], [-0.48, 0.44], [0.48, 0.44]];
      stalls.forEach(([sx, sz], i) => {
        addVoxelBox(group, 0.68, 0.42, 0.56, sx, 0.1, sz, wood);
        addVoxelBox(group, 0.78, 0.16, 0.68, sx, 0.82 + extraH * 0.25, sz, getVoxelMaterial(awnColors[i], { pattern: 'cloth' }));
        addVoxelBox(group, 0.08, 0.72, 0.08, sx - 0.3, 0.1, sz - 0.24, wood);
        addVoxelBox(group, 0.08, 0.72, 0.08, sx + 0.3, 0.1, sz + 0.24, wood);
      });
      break;
    }
    case 'lumber_yard': {
      addVoxelBox(group, 1.86, 0.08, 1.86, 0, 0, 0, getVoxelMaterial('#7A6242', { pattern: 'sand' }), false, true);
      addVoxelBox(group, 0.9, 0.7, 0.76, -0.36, 0.08, -0.36, wood);
      addVoxelBox(group, 1.0, 0.14, 0.88, -0.36, 0.78, -0.36, getVoxelMaterial('#5A3A20', { pattern: 'wood' }));
      for (let i = 0; i < 3; i++) {
        addVoxelBox(group, 0.82, 0.2, 0.2, 0.36, 0.08 + i * 0.2, 0.4 - i * 0.05, wood);
      }
      const tree = buildPalmTreeVoxel(0.55);
      tree.position.set(0.45, 0.08, -0.45);
      group.add(tree);
      break;
    }
    case 'quarry': {
      const rock = getVoxelMaterial('#7B746C', { pattern: 'stone' });
      const rockL = getVoxelMaterial('#9E968D', { pattern: 'stone' });
      addVoxelBox(group, 1.86, 0.08, 1.86, 0, 0, 0, rock, false, true);
      addVoxelBox(group, 1.1, 0.86 + extraH * 0.4, 0.84, -0.32, 0.08, -0.38, rockL);
      addVoxelBox(group, 0.7, 0.56, 0.66, 0.42, 0.08, -0.26, rock);
      addVoxelBox(group, 0.46, 0.38, 0.46, 0.38, 0.08, 0.44, rockL);
      addVoxelBox(group, 0.1, 1.0, 0.1, -0.42, 0.08, 0.48, wood);
      addVoxelBox(group, 0.64, 0.08, 0.08, -0.14, 0.98, 0.48, wood);
      break;
    }
    case 'smelter': {
      const ash = getVoxelMaterial('#4A3F3A', { pattern: 'ash' });
      addVoxelBox(group, 1.84, 0.12, 1.84, 0, 0, 0, ash, false, true);
      addVoxelBox(group, 1.18, 0.92, 1.12, -0.18, 0.12, 0, getVoxelMaterial('#5E463B', { pattern: 'brick' }));
      addVoxelBox(group, 0.5, 1.65 + extraH * 0.6, 0.5, 0.38, 0.12, -0.32, ash);
      addVoxelBox(
        group, 0.4, 0.4, 0.12, -0.18, 0.24, 0.54,
        getVoxelMaterial('#FF7B29', { emissive: '#FF5500', emissiveIntensity: 1.6 }),
        false, false,
      );
      break;
    }
    case 'windcatcher': {
      const h = 1.85 + extraH * 0.8;
      addVoxelBox(group, 1.24, 0.62, 1.24, 0, 0, 0, stone);
      addVoxelBox(group, 0.72, h, 0.72, 0, 0.62, 0, stone);
      addVoxelBox(group, 0.84, 0.14, 0.84, 0, 0.62 + h, 0, stoneDark);
      for (const ox of [-0.2, 0, 0.2]) {
        addVoxelBox(group, 0.08, 0.52, 0.78, ox, h, 0, getVoxelMaterial('#2B1F18'));
      }
      break;
    }
    case 'madrasa': {
      const h = 1.28 + extraH * 0.7;
      const lapis = getVoxelMaterial('#264A7A', { pattern: 'tile' });
      addVoxelBox(group, 1.76, 0.14, 1.76, 0, 0, 0, stoneDark);
      addVoxelBox(group, 1.56, h, 1.48, 0, 0.14, 0, stone);
      addVoxelBox(group, 0.96, 0.48, 0.96, 0, 0.14 + h, 0, lapis);
      addVoxelBox(group, 0.54, 0.3, 0.54, 0, 0.62 + h, 0, lapis);
      addVoxelBox(group, 0.14, 0.38, 0.14, 0, 0.92 + h, 0, gold);
      addWin(0.3, 0.44, 1.52, 0, 0.56, 0);
      break;
    }
    case 'hammam': {
      addVoxelBox(group, 1.76, 0.14, 1.76, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.52, 0.78, 1.52, 0, 0.14, 0, stone);
      addVoxelBox(group, 0.86, 0.44, 0.86, -0.18, 0.92, -0.18, dome);
      addVoxelBox(group, 0.58, 0.34, 0.58, 0.38, 0.92, 0.32, dome);
      addWin(0.24, 0.24, 1.56, 0, 0.44, 0);
      break;
    }
    case 'clinic': {
      const h = 1.08 + extraH * 0.6;
      addVoxelBox(group, 1.66, 0.12, 1.66, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.44, h, 1.38, 0, 0.12, 0, getVoxelMaterial('#EFE5D6', { pattern: 'brick' }));
      addVoxelBox(group, 0.82, 0.36, 0.82, 0, 0.12 + h, 0, getVoxelMaterial('#3C8C68', { pattern: 'tile' }));
      addVoxelBox(group, 0.14, 0.38, 0.14, 0, 0.48 + h, 0, getVoxelMaterial('#C93B3B'));
      addWin(0.28, 0.32, 1.42, 0, 0.52, 0);
      break;
    }
    case 'shrine': {
      const h = 1.18 + extraH * 0.65;
      addVoxelBox(group, 1.6, 0.22, 1.6, 0, 0, 0, stoneDark);
      for (const [cx, cz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
        addVoxelBox(group, 0.2, h, 0.2, cx, 0.22, cz, stone);
      }
      addVoxelBox(group, 1.24, 0.24, 1.24, 0, 0.22 + h, 0, gold);
      addVoxelBox(group, 0.72, 0.38, 0.72, 0, 0.46 + h, 0, gold);
      addVoxelBox(
        group, 0.34, 0.44, 0.34, 0, 0.22, 0,
        getVoxelMaterial('#FFE08A', { emissive: '#FFAA2B', emissiveIntensity: 1.4 }),
        false, false,
      );
      break;
    }
    case 'barracks': {
      const h = 1.18 + extraH * 0.6;
      addVoxelBox(group, 1.82, 0.14, 1.82, 0, 0, 0, stoneDark);
      addVoxelBox(group, 1.64, h, 1.42, 0, 0.14, -0.06, stone);
      addVoxelBox(group, 1.72, 0.2, 1.5, 0, 0.14 + h, -0.06, getVoxelMaterial('#7A2828', { pattern: 'brick' }));
      addVoxelBox(group, 0.54, 0.72, 0.12, 0, 0.14, 0.64, wood);
      addWin(0.24, 0.3, 1.46, -0.48, 0.6, -0.06);
      addWin(0.24, 0.3, 1.46, 0.48, 0.6, -0.06);
      const b = createFlutterBanner('#C93B3B', '#F2C16B', { poleHeight: 1.0, bannerWidth: 0.58, bannerHeight: 0.34 });
      b.group.position.set(0.58, 0.34 + h, 0.48);
      group.add(b.group);
      banners.push(b);
      break;
    }
    case 'archery_range': {
      addVoxelBox(group, 1.88, 0.08, 1.88, 0, 0, 0, cobble, false, true);
      addVoxelBox(group, 1.24, 0.72, 0.56, -0.18, 0.08, -0.52, wood);
      addVoxelBox(group, 1.38, 0.14, 0.68, -0.18, 0.8, -0.52, getVoxelMaterial('#3E6B42', { pattern: 'cloth' }));
      for (const tx of [-0.42, 0.42]) {
        addVoxelBox(group, 0.34, 0.46, 0.12, tx, 0.18, 0.58, getVoxelMaterial('#F0E6D2'));
        addVoxelBox(group, 0.16, 0.2, 0.16, tx, 0.32, 0.58, getVoxelMaterial('#C93B3B'));
      }
      break;
    }
    case 'stables': {
      addVoxelBox(group, 1.88, 0.08, 1.88, 0, 0, 0, getVoxelMaterial('#8F7248', { pattern: 'sand' }), false, true);
      addVoxelBox(group, 1.68, 0.86, 0.9, 0, 0.08, -0.34, wood);
      addVoxelBox(group, 1.78, 0.18, 1.02, 0, 0.94, -0.34, getVoxelMaterial('#A65A2A', { pattern: 'wood' }));
      addVoxelBox(group, 1.68, 0.32, 0.08, 0, 0.08, 0.74, wood);
      addVoxelBox(group, 0.08, 0.32, 0.64, -0.8, 0.08, 0.42, wood);
      addVoxelBox(group, 0.08, 0.32, 0.64, 0.8, 0.08, 0.42, wood);
      break;
    }
    case 'siege_workshop': {
      const h = 1.1 + extraH * 0.5;
      addVoxelBox(group, 1.86, 0.12, 1.86, 0, 0, 0, stoneDark, false, true);
      addVoxelBox(group, 1.32, h, 1.06, -0.18, 0.12, -0.24, wood);
      addVoxelBox(group, 1.44, 0.18, 1.18, -0.18, 0.12 + h, -0.24, getVoxelMaterial('#545B62', { pattern: 'metal' }));
      // Mini catapult frame outside
      addVoxelBox(group, 0.54, 0.18, 0.64, 0.44, 0.18, 0.42, wood);
      addVoxelBox(group, 0.12, 0.56, 0.12, 0.44, 0.34, 0.42, getVoxelMaterial('#4D321D', { pattern: 'wood' }));
      break;
    }
  }

  return { group, banners, windowMeshes };
}

export function buildFortressMiniVoxel(
  tier: number,
  terrain: TerrainKind,
  ownerColor: string,
  accentColor: string,
  isCapital: boolean,
): { group: THREE.Group; banner: FlutterBannerHandle } {
  const group = new THREE.Group();
  const baseHex =
    terrain === 'foundry'
      ? '#6B5244'
      : terrain === 'mountain' || terrain === 'snow'
        ? '#928C84'
        : terrain === 'imperial'
          ? '#DFC29E'
          : '#D9B68A';
  const stone = getVoxelMaterial(baseHex, { pattern: 'brick' });
  const dark = getVoxelMaterial('#6E553D', { pattern: 'stone' });
  const domeMat = getVoxelMaterial(isCapital ? '#2E8B8B' : ownerColor, { pattern: 'tile' });
  const gold = getVoxelMaterial(accentColor, { pattern: 'metal' });

  const s = 0.85 + Math.max(0, tier) * 0.16 + (isCapital ? 0.25 : 0);
  addVoxelBox(group, 1.6 * s, 0.35, 1.6 * s, 0, 0, 0, dark);
  addVoxelBox(group, 1.25 * s, 0.85 * s, 1.25 * s, 0, 0.35, 0, stone);
  const towers = tier >= 2 || isCapital ? 4 : 2;
  const offsets: Array<[number, number]> =
    towers === 4
      ? [[-0.6 * s, -0.6 * s], [0.6 * s, -0.6 * s], [-0.6 * s, 0.6 * s], [0.6 * s, 0.6 * s]]
      : [[-0.58 * s, 0], [0.58 * s, 0]];
  for (const [tx, tz] of offsets) {
    addVoxelBox(group, 0.34 * s, 1.15 * s, 0.34 * s, tx, 0.35, tz, stone);
    addVoxelBox(group, 0.26 * s, 0.28 * s, 0.26 * s, tx, 0.35 + 1.15 * s, tz, domeMat);
  }
  const keepH = 0.72 * s;
  addVoxelBox(group, 0.72 * s, keepH, 0.72 * s, 0, 0.35 + 0.85 * s, 0, stone);
  addVoxelBox(group, 0.56 * s, 0.42 * s, 0.56 * s, 0, 0.35 + 0.85 * s + keepH, 0, domeMat);
  addVoxelBox(group, 0.12 * s, 0.26 * s, 0.12 * s, 0, 0.35 + 1.27 * s + keepH, 0, gold);

  const banner = createFlutterBanner(ownerColor, accentColor, {
    poleHeight: 1.45 + tier * 0.14,
    bannerWidth: 0.96,
    bannerHeight: 0.56,
    segments: 5,
  });
  banner.group.position.set(0, 0.35 + 1.25 * s + keepH, 0);
  group.add(banner.group);

  return { group, banner };
}
