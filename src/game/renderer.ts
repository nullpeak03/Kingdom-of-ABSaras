import type { BackdropKey } from './assets';
import {
  COLS,
  PLAYER_H,
  ROOM_H,
  ROOM_W,
  ROWS,
  TILE,
  roomKeyOf,
  type ArrowProjectile,
  type CheckpointState,
  type ChomperState,
  type CrackedWallState,
  type DialogueTriggerState,
  type EmberVentState,
  type EmberWave,
  type EnemyState,
  type FallingKeystone,
  type FirePatch,
  type GateState,
  type LinkColor,
  type LooseTileState,
  type MirrorBeamState,
  type MovingPlatformState,
  type NaphthaFlask,
  type Particle,
  type PendulumState,
  type PickupState,
  type PlateState,
  type PlayerState,
  type PushBlockState,
  type RoomDef,
  type SpikeState,
  type StageDef,
  type WindState,
} from './types';
import { STANCES } from './skills';
import {
  drawStageBackdropWeather,
  drawStageForegroundWeather,
  drawTorchEmbers,
} from './weatherParticles';

export interface RenderContextData {
  stage: StageDef;
  currentRoom: RoomDef;
  rooms: RoomDef[];
  backdrops: Record<BackdropKey, HTMLImageElement | null>;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  time: number;
  player: PlayerState;
  enemies: EnemyState[];
  looseTiles: LooseTileState[];
  crackedWalls: CrackedWallState[];
  spikes: SpikeState[];
  chompers: ChomperState[];
  pendulums: PendulumState[];
  platforms: MovingPlatformState[];
  pushBlocks: PushBlockState[];
  mirrorBeams?: MirrorBeamState[];
  emberVents?: EmberVentState[];
  dialogueTriggers?: DialogueTriggerState[];
  flasks?: NaphthaFlask[];
  firePatches?: FirePatch[];
  keystones?: FallingKeystone[];
  windState?: WindState | null;
  revealSecretMap?: boolean;
  gates: GateState[];
  plates: PlateState[];
  pickups: PickupState[];
  checkpoints: CheckpointState[];
  waves: EmberWave[];
  arrows: ArrowProjectile[];
  particles: Particle[];
  rewinding: boolean;
  rewindAlpha: number;
  chronoAlpha?: number;
  visitedRooms: Set<string>;
  showMiniMap: boolean;
  canRewindDeath: boolean;
  promptText: string | null;
  promptX: number;
  promptY: number;
  toastText: string | null;
  toastAlpha: number;
  bannerTitle: string | null;
  bannerAlpha: number;
  deathFade: number;
  roomFade: number;
  isSolidStatic: (rx: number, ry: number, col: number, row: number) => boolean;
}

const LINK_HEX: Record<LinkColor, { main: string; glow: string }> = {
  turquoise: { main: '#38B2AC', glow: 'rgba(56, 178, 172, 0.65)' },
  amber: { main: '#E9A045', glow: 'rgba(233, 160, 69, 0.7)' },
  crimson: { main: '#D94B4B', glow: 'rgba(217, 75, 75, 0.65)' },
};

const FALLBACK_GRADIENTS: Record<BackdropKey, [string, string, string]> = {
  cistern: ['#1A120C', '#2E1E14', '#120C08'],
  colonnade: ['#1A1D21', '#35271C', '#18110C'],
  gardens: ['#0F2022', '#1F3A32', '#101A16'],
  foundry: ['#1D0F0B', '#3E1C11', '#140B09'],
  observatory: ['#0C1124', '#1E2A4A', '#0B0F1E'],
  aqueduct: ['#261A10', '#4A311C', '#1C120A'],
  obsidian: ['#1A0B0D', '#3B1516', '#12080A'],
  catacombs: ['#131E20', '#243A3D', '#0E1718'],
  bazaar: ['#2D1812', '#5C2F1E', '#1F100C'],
  minaret: ['#14202E', '#2A4058', '#0F1822'],
  ziggurat: ['#200B0F', '#4A181E', '#16080A'],
  sanctum: ['#141628', '#332024', '#160E12'],
};

export function renderGame(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const { stage, camX, camY, shakeX, shakeY, time, currentRoom } = data;

  ctx.save();

  // 1. Painted backdrop with gentle parallax
  drawBackdrop(ctx, stage, currentRoom, data.backdrops[stage.backdrop], camX, camY, time);

  // 2. Dynamic stage-specific background weather & atmospheric particles
  drawStageBackdropWeather(ctx, stage.backdrop, ROOM_W, ROOM_H, camX, camY, time, {
    isSanctuary: currentRoom.isSanctuary,
    isThroneRoom: currentRoom.isThroneRoom,
  });

  // 3. World-space camera transform
  ctx.save();
  ctx.translate(Math.round(-camX + shakeX), Math.round(-camY + shakeY));

  const visibleRooms = data.rooms.filter((r) => {
    const wx = r.rx * ROOM_W;
    const wy = r.ry * ROOM_H;
    return (
      wx + ROOM_W > camX - 160 &&
      wx < camX + ROOM_W + 160 &&
      wy + ROOM_H > camY - 160 &&
      wy < camY + ROOM_H + 160
    );
  });

  // 4. Decorative room architecture (recessed arches, banners, throne, sanctuary dawn)
  for (const room of visibleRooms) {
    drawRoomDecor(ctx, stage, room, time);
  }

  // 5. Static solid sandstone blocks & spike base blocks
  for (const room of visibleRooms) {
    drawRoomTiles(ctx, stage, room, data.isSolidStatic);
  }

  // 6. Loose crumbling tiles, cracked secret walls & moving platforms
  for (const lt of data.looseTiles) {
    if (lt.status === 'broken') continue;
    if (!isVisible(lt.wx, lt.wy, TILE, TILE, camX, camY)) continue;
    drawLooseTile(ctx, stage, lt, time);
  }
  for (const cw of data.crackedWalls) {
    if (cw.broken) continue;
    if (!isVisible(cw.wx, cw.wy, TILE, TILE, camX, camY)) continue;
    drawCrackedWall(ctx, stage, cw);
  }
  for (const plat of data.platforms) {
    if (!isVisible(plat.x, plat.y, plat.w, plat.h + 16, camX, camY)) continue;
    drawMovingPlatform(ctx, stage, plat);
  }
  for (const blk of data.pushBlocks) {
    if (!isVisible(blk.x, blk.y, blk.w, blk.h, camX, camY)) continue;
    drawPushBlock(ctx, blk);
  }

  // 7. Recessed floor spikes
  for (const sp of data.spikes) {
    if (!isVisible(sp.wx, sp.wy - 40, TILE, TILE + 40, camX, camY)) continue;
    drawSpike(ctx, sp, time);
  }

  // 8. Pressure plates
  for (const pl of data.plates) {
    if (!isVisible(pl.wx, pl.wy, TILE, TILE, camX, camY)) continue;
    drawPlate(ctx, pl, time);
  }

  // 9. Portcullis gates, ember vents & dialogue NPCs
  for (const gate of data.gates) {
    if (!isVisible(gate.wx, gate.bottomY - gate.height, TILE, gate.height + 20, camX, camY)) continue;
    drawGate(ctx, stage, gate);
  }
  if (data.emberVents) {
    for (const vent of data.emberVents) {
      if (!isVisible(vent.wx, vent.wy + TILE - vent.height - 20, TILE, vent.height + 40, camX, camY)) continue;
      drawEmberVent(ctx, vent, time);
    }
  }
  if (data.dialogueTriggers) {
    for (const trig of data.dialogueTriggers) {
      if (!isVisible(trig.wx - 40, trig.wy - 80, TILE + 80, TILE + 100, camX, camY)) continue;
      drawDialogueTrigger(ctx, trig, time);
    }
  }

  // 10. Exit arches & Princess NPC
  for (const room of visibleRooms) {
    if (room.exit) {
      drawExitArch(ctx, room.rx * ROOM_W + room.exit.col * TILE, room.ry * ROOM_H + room.exit.row * TILE, time);
    }
    if (room.princess) {
      drawPrincess(
        ctx,
        room.rx * ROOM_W + room.princess.col * TILE + TILE / 2,
        room.ry * ROOM_H + (room.princess.row + 1) * TILE,
        time,
      );
    }
  }

  // 11. Checkpoint braziers
  for (const cp of data.checkpoints) {
    if (!isVisible(cp.wx, cp.wy - 40, TILE, TILE + 60, camX, camY)) continue;
    drawCheckpoint(ctx, cp, time);
  }

  // 12. Pickups (scimitar pedestal, healing potions, max-health flasks)
  for (const pk of data.pickups) {
    if (pk.collected) continue;
    if (!isVisible(pk.wx, pk.wy - 20, TILE, TILE + 30, camX, camY)) continue;
    drawPickup(ctx, pk, time);
  }

  // 13. Wall torches (brackets & flames)
  for (const room of visibleRooms) {
    if (!room.torches) continue;
    for (const t of room.torches) {
      const tx = room.rx * ROOM_W + t.col * TILE + TILE / 2;
      const ty = room.ry * ROOM_H + t.row * TILE + TILE / 2;
      drawTorch(ctx, tx, ty, time + t.col * 0.7 + t.row * 1.3);
    }
  }

  // 14. Enemies
  for (const enemy of data.enemies) {
    if (!isVisible(enemy.x - 100, enemy.y - 60, 220, 200, camX, camY)) continue;
    drawEnemy(ctx, enemy, time);
  }

  // 15. Player (Prince)
  drawPlayer(ctx, data.player, time);

  // 16. Chomping iron jaws & swinging crescent pendulums
  for (const ch of data.chompers) {
    if (!isVisible(ch.wx, ch.wy - TILE, TILE, TILE * 2, camX, camY)) continue;
    drawChomper(ctx, ch);
  }
  for (const pen of data.pendulums) {
    if (!isVisible(pen.pivotX - pen.length, pen.pivotY, pen.length * 2, pen.length + 60, camX, camY)) {
      continue;
    }
    drawPendulum(ctx, pen);
  }

  // 17. Solar mirror beams, fire patches, flasks, keystones, waves & archer arrows
  if (data.mirrorBeams) {
    for (const beam of data.mirrorBeams) {
      if (!isVisible(beam.x - 40, beam.y - 40, beam.w + 80, beam.h + 80, camX, camY)) continue;
      drawMirrorBeam(ctx, beam, time);
    }
  }
  if (data.firePatches) {
    for (const fp of data.firePatches) {
      if (!isVisible(fp.x - 20, fp.y - 50, fp.w + 40, 70, camX, camY)) continue;
      drawFirePatch(ctx, fp, time);
    }
  }
  if (data.flasks) {
    for (const fl of data.flasks) {
      drawNaphthaFlask(ctx, fl, time);
    }
  }
  if (data.keystones) {
    for (const ks of data.keystones) {
      drawFallingKeystone(ctx, ks, time);
    }
  }
  for (const wave of data.waves) {
    drawEmberWave(ctx, wave, time);
  }
  for (const ar of data.arrows) {
    drawArrow(ctx, ar);
  }

  // 18. Particles (sparks, rubble, embers, healing motes)
  drawParticles(ctx, data.particles);

  // 19. Contextual diegetic prompt above nearby pickup
  if (data.promptText && data.player.action !== 'dead') {
    drawWorldPrompt(ctx, data.promptX, data.promptY, data.promptText, time);
  }

  // 20. Soft additive warm torchlight pools
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const room of visibleRooms) {
    if (room.torches) {
      for (const t of room.torches) {
        const tx = room.rx * ROOM_W + t.col * TILE + TILE / 2;
        const ty = room.ry * ROOM_H + t.row * TILE + TILE / 2 - 12;
        const flicker = 0.88 + Math.sin(time * 9.5 + t.col * 2.1) * 0.08 + Math.sin(time * 17.3 + t.row) * 0.04;
        const rad = 185 * flicker;
        const g = ctx.createRadialGradient(tx, ty, 6, tx, ty, rad);
        g.addColorStop(0, 'rgba(255, 185, 92, 0.24)');
        g.addColorStop(0.45, 'rgba(232, 128, 38, 0.09)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(tx, ty, rad, 0, Math.PI * 2);
        ctx.fill();
        drawTorchEmbers(ctx, tx, ty, time, t.col * 17.3 + t.row * 31.7, 4);
        ctx.globalAlpha = 1;
      }
    }
  }
  for (const cp of data.checkpoints) {
    if (!cp.lit) continue;
    const cx = cp.wx + TILE / 2;
    const cy = cp.wy + TILE - 42;
    const flicker = 0.92 + Math.sin(time * 11 + cp.wx) * 0.08;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 175 * flicker);
    g.addColorStop(0, 'rgba(255, 198, 108, 0.28)');
    g.addColorStop(0.5, 'rgba(230, 128, 36, 0.1)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 175 * flicker, 0, Math.PI * 2);
    ctx.fill();
    drawTorchEmbers(ctx, cx, cy, time, cp.wx * 0.13 + cp.wy * 0.07, 5);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  ctx.restore(); // end world transform

  // 20b. Subtle foreground parallax weather overlay (below vignette and HUD)
  drawStageForegroundWeather(ctx, stage.backdrop, ROOM_W, ROOM_H, camX, camY, time, {
    isSanctuary: currentRoom.isSanctuary,
    isThroneRoom: currentRoom.isThroneRoom,
  });
  if (data.windState && data.windState.phase !== 'calm') {
    drawWindOverlay(ctx, data.windState, time);
  }

  // 21. Subtle edge vignette for cinema framing
  const vig = ctx.createRadialGradient(
    ROOM_W / 2,
    ROOM_H / 2,
    ROOM_W * 0.34,
    ROOM_W / 2,
    ROOM_H / 2,
    ROOM_W * 0.72,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10, 6, 4, 0.56)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  // 21b. Sands of Time warm sepia-amber rewind veil
  if (data.rewindAlpha > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(217, 152, 56, ${data.rewindAlpha * 0.24})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    ctx.strokeStyle = `rgba(245, 204, 120, ${data.rewindAlpha * 0.55})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, ROOM_W - 20, ROOM_H - 20);
    ctx.restore();
  }

  // 21b2. Chrono Veil cool turquoise-slate time-dilation edge veil
  if (data.chronoAlpha && data.chronoAlpha > 0.01) {
    ctx.save();
    const ca = Math.min(1, data.chronoAlpha);
    const cg = ctx.createRadialGradient(
      ROOM_W / 2,
      ROOM_H / 2,
      ROOM_W * 0.28,
      ROOM_W / 2,
      ROOM_H / 2,
      ROOM_W * 0.7,
    );
    cg.addColorStop(0, `rgba(98, 226, 218, ${ca * 0.04})`);
    cg.addColorStop(1, `rgba(28, 108, 128, ${ca * 0.34})`);
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    ctx.strokeStyle = `rgba(158, 216, 245, ${ca * 0.42})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(12, 12, ROOM_W - 24, ROOM_H - 24);
    ctx.restore();
  }

  // 21c. Compact upper-right room mini-map
  if (data.showMiniMap) {
    drawMiniMap(ctx, data);
  }

  // 22. Non-blocking floating toast
  if (data.toastText && data.toastAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, data.toastAlpha);
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(data.toastText).width;
    const bx = ROOM_W / 2 - textW / 2 - 18;
    const by = 24;
    ctx.fillStyle = 'rgba(22, 16, 12, 0.84)';
    ctx.strokeStyle = 'rgba(217, 138, 43, 0.55)';
    ctx.lineWidth = 1;
    roundRect(ctx, bx, by, textW + 36, 36, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5ECE0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.toastText, ROOM_W / 2, by + 18);
    ctx.restore();
  }

  // 23. Boss / stage-room dramatic subtle title banner
  if (data.bannerTitle && data.bannerAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, data.bannerAlpha);
    const g = ctx.createLinearGradient(0, ROOM_H * 0.16, 0, ROOM_H * 0.3);
    g.addColorStop(0, 'rgba(16, 10, 8, 0)');
    g.addColorStop(0.5, 'rgba(16, 10, 8, 0.68)');
    g.addColorStop(1, 'rgba(16, 10, 8, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, ROOM_H * 0.16, ROOM_W, ROOM_H * 0.14);

    ctx.font = '600 34px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#F5ECE0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.bannerTitle, ROOM_W / 2, ROOM_H * 0.23);

    ctx.strokeStyle = 'rgba(217, 138, 43, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ROOM_W / 2 - 120, ROOM_H * 0.23 + 26);
    ctx.lineTo(ROOM_W / 2 + 120, ROOM_H * 0.23 + 26);
    ctx.stroke();
    ctx.restore();
  }

  // 24. Room entry / stage fade
  if (data.roomFade > 0.01) {
    ctx.fillStyle = `rgba(14, 10, 7, ${Math.min(1, data.roomFade)})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }

  // 25. Death overlay
  if (data.deathFade > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(16, 8, 7, ${Math.min(0.84, data.deathFade * 0.84)})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    if (data.deathFade > 0.25) {
      const ta = Math.min(1, (data.deathFade - 0.25) / 0.45);
      ctx.globalAlpha = ta;
      ctx.font = '600 44px "Cinzel", Georgia, serif';
      ctx.fillStyle = '#F5ECE0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Fallen', ROOM_W / 2, ROOM_H / 2 - 14);
      ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = data.canRewindDeath ? '#F2C16B' : '#B9A58E';
      ctx.fillText(
        data.canRewindDeath
          ? 'Hold Q now to rewind · Space to retry checkpoint'
          : 'Returning to checkpoint · Press Space to retry',
        ROOM_W / 2,
        ROOM_H / 2 + 28,
      );
    }
    ctx.restore();
  }

  ctx.restore();
}

function isVisible(x: number, y: number, w: number, h: number, camX: number, camY: number): boolean {
  return x + w > camX - 80 && x < camX + ROOM_W + 80 && y + h > camY - 80 && y < camY + ROOM_H + 80;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  currentRoom: RoomDef,
  img: HTMLImageElement | null,
  camX: number,
  camY: number,
  time: number,
): void {
  const [c0, c1, c2] = FALLBACK_GRADIENTS[stage.backdrop];
  const bgGrad = ctx.createLinearGradient(0, 0, 0, ROOM_H);
  bgGrad.addColorStop(0, c0);
  bgGrad.addColorStop(0.55, c1);
  bgGrad.addColorStop(1, c2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  if (img && img.complete && img.naturalWidth > 0) {
    const scale = 1.12;
    const drawW = ROOM_W * scale;
    const drawH = ROOM_H * scale;
    const maxShiftX = (drawW - ROOM_W) * 0.5;
    const maxShiftY = (drawH - ROOM_H) * 0.5;
    const px = -((camX * 0.018) % maxShiftX);
    const py = -((camY * 0.014) % maxShiftY);
    ctx.drawImage(img, px - maxShiftX * 0.5, py - maxShiftY * 0.5, drawW, drawH);
  }

  // Measured atmospheric haze veil so foreground sandstone tiles pop cleanly
  ctx.fillStyle = stage.palette.veil;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  // Subtle dawn glow if inside the Dawn Sanctuary
  if (currentRoom.isSanctuary) {
    const dawn = ctx.createRadialGradient(ROOM_W * 0.65, ROOM_H * 0.55, 60, ROOM_W * 0.65, ROOM_H * 0.55, ROOM_W * 0.72);
    dawn.addColorStop(0, 'rgba(255, 206, 138, 0.34)');
    dawn.addColorStop(0.5, 'rgba(232, 146, 86, 0.14)');
    dawn.addColorStop(1, 'rgba(18, 12, 10, 0.0)');
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }

  // Soft warm ambient breathing gradient at bottom
  const pulse = 0.9 + Math.sin(time * 1.4) * 0.1;
  const warm = ctx.createLinearGradient(0, ROOM_H * 0.65, 0, ROOM_H);
  warm.addColorStop(0, 'rgba(0,0,0,0)');
  warm.addColorStop(1, stage.palette.ambientWarmth);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = warm;
  ctx.fillRect(0, ROOM_H * 0.65, ROOM_W, ROOM_H * 0.35);
  ctx.restore();
}

function drawRoomDecor(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  room: RoomDef,
  time: number,
): void {
  const ox = room.rx * ROOM_W;
  const oy = room.ry * ROOM_H;
  const { arch, banner, trim } = stage.palette;

  // Recessed midground pillars for subtle architectural cadence
  ctx.save();
  ctx.fillStyle = arch;
  ctx.globalAlpha = 0.42;
  const pillarCols = [4, 8, 12];
  for (const c of pillarCols) {
    const px = ox + c * TILE + 22;
    ctx.fillRect(px, oy + TILE, 36, ROOM_H - TILE * 2);
    // Pointed arch capital hint
    ctx.fillRect(px - 8, oy + TILE, 52, 16);
    ctx.fillRect(px - 6, oy + ROOM_H - TILE - 18, 48, 18);
  }
  ctx.restore();

  // Hanging silk banners in Stage 2 & 3
  if (stage.index >= 1) {
    const bannerCols = room.isThroneRoom ? [2, 5, 10, 13] : [6, 10];
    for (const c of bannerCols) {
      const bx = ox + c * TILE + 26;
      const by = oy + TILE;
      const bh = room.isThroneRoom ? 210 : 140;
      const sway = Math.sin(time * 1.6 + c) * 3;
      ctx.save();
      ctx.fillStyle = banner;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + 28, by);
      ctx.lineTo(bx + 28 + sway, by + bh - 24);
      ctx.lineTo(bx + 14 + sway * 1.2, by + bh);
      ctx.lineTo(bx + sway, by + bh - 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Grand golden throne centerpiece inside the Throne Room
  if (room.isThroneRoom) {
    const cx = ox + ROOM_W / 2;
    const floorY = oy + 8 * TILE;
    ctx.save();
    // Pointed arched alcove behind throne
    ctx.fillStyle = 'rgba(26, 16, 20, 0.78)';
    ctx.beginPath();
    ctx.moveTo(cx - 110, floorY);
    ctx.lineTo(cx - 110, floorY - 210);
    ctx.quadraticCurveTo(cx - 110, floorY - 310, cx, floorY - 355);
    ctx.quadraticCurveTo(cx + 110, floorY - 310, cx + 110, floorY - 210);
    ctx.lineTo(cx + 110, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C99646';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Dais steps
    ctx.fillStyle = '#533B34';
    ctx.fillRect(cx - 88, floorY - 18, 176, 18);
    ctx.fillRect(cx - 66, floorY - 34, 132, 16);
    ctx.fillStyle = '#7E212B';
    ctx.fillRect(cx - 46, floorY - 34, 92, 34);

    // Ornate throne silhouette
    ctx.fillStyle = '#3B2822';
    ctx.strokeStyle = '#D9A046';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 38, floorY - 34);
    ctx.lineTo(cx - 42, floorY - 175);
    ctx.quadraticCurveTo(cx, floorY - 220, cx + 42, floorY - 175);
    ctx.lineTo(cx + 38, floorY - 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6E1C26';
    ctx.fillRect(cx - 26, floorY - 155, 52, 92);
    ctx.fillStyle = '#D9A046';
    ctx.beginPath();
    ctx.arc(cx, floorY - 172, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crimson royal carpet runner across the throne room floor
    ctx.fillStyle = '#7A1F28';
    ctx.fillRect(ox + TILE * 1.2, floorY - 4, ROOM_W - TILE * 2.4, 6);
    ctx.fillStyle = '#D9A046';
    ctx.fillRect(ox + TILE * 1.2, floorY - 4, ROOM_W - TILE * 2.4, 2);
  }

  // Grand arched dawn window inside the Sanctuary
  if (room.isSanctuary) {
    const cx = ox + 10.5 * TILE;
    const floorY = oy + 8 * TILE;
    ctx.save();
    const sky = ctx.createLinearGradient(0, floorY - 420, 0, floorY);
    sky.addColorStop(0, '#F6C28B');
    sky.addColorStop(0.55, '#FCE2B2');
    sky.addColorStop(1, '#E89B5B');
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.moveTo(cx - 170, floorY);
    ctx.lineTo(cx - 170, floorY - 240);
    ctx.quadraticCurveTo(cx - 170, floorY - 380, cx, floorY - 430);
    ctx.quadraticCurveTo(cx + 170, floorY - 380, cx + 170, floorY - 240);
    ctx.lineTo(cx + 170, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C99B62';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Distant glowing desert sun
    ctx.fillStyle = 'rgba(255, 249, 224, 0.92)';
    ctx.beginPath();
    ctx.arc(cx + 45, floorY - 115, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRoomTiles(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  room: RoomDef,
  isSolidStatic: (rx: number, ry: number, col: number, row: number) => boolean,
): void {
  const ox = room.rx * ROOM_W;
  const oy = room.ry * ROOM_H;
  const { stoneBase, stoneLight, stoneDark, stoneRim, trim } = stage.palette;

  for (let r = 0; r < ROWS; r++) {
    const rowStr = room.grid[r];
    for (let c = 0; c < COLS; c++) {
      const ch = rowStr[c];
      if (ch === '=') {
        const lx = ox + c * TILE;
        const ly = oy + r * TILE;
        const lh = 28;
        const leftConn = rowStr[c - 1] === '=' || rowStr[c - 1] === '#' || rowStr[c - 1] === '^';
        const rightConn = rowStr[c + 1] === '=' || rowStr[c + 1] === '#' || rowStr[c + 1] === '^';

        // Soft drop shadow beneath ledge
        ctx.fillStyle = 'rgba(8, 5, 3, 0.42)';
        ctx.fillRect(lx, ly + lh, TILE, 10);

        // Carved sandstone slab
        const lGrad = ctx.createLinearGradient(lx, ly, lx, ly + lh);
        lGrad.addColorStop(0, stoneLight);
        lGrad.addColorStop(0.5, stoneBase);
        lGrad.addColorStop(1, stoneDark);
        ctx.fillStyle = lGrad;
        ctx.fillRect(lx, ly, TILE, lh);

        // Top bevel rim & highlight
        ctx.fillStyle = stoneRim;
        ctx.fillRect(lx, ly, TILE, 6);
        ctx.fillStyle = 'rgba(255, 236, 206, 0.34)';
        ctx.fillRect(lx, ly, TILE, 2);

        // Decorative inlaid trim stripe
        ctx.fillStyle = trim;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(lx + (leftConn ? 0 : 4), ly + 11, TILE - (leftConn ? 0 : 4) - (rightConn ? 0 : 4), 4);
        ctx.globalAlpha = 1;

        // Carved masonry seam & bottom molding
        ctx.fillStyle = 'rgba(10, 6, 4, 0.65)';
        ctx.fillRect(lx, ly + lh - 4, TILE, 4);
        ctx.strokeStyle = 'rgba(18, 12, 8, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx + TILE / 2, ly + 6);
        ctx.lineTo(lx + TILE / 2, ly + lh - 4);
        ctx.stroke();

        // Corner grab glints & stone corbel brackets on exposed edges
        if (!leftConn) {
          ctx.fillStyle = 'rgba(255, 226, 174, 0.7)';
          ctx.fillRect(lx, ly, 8, 8);
          ctx.fillStyle = stoneDark;
          ctx.beginPath();
          ctx.moveTo(lx + 6, ly + lh);
          ctx.lineTo(lx + 24, ly + lh);
          ctx.lineTo(lx + 10, ly + lh + 12);
          ctx.closePath();
          ctx.fill();
        }
        if (!rightConn) {
          ctx.fillStyle = 'rgba(255, 226, 174, 0.7)';
          ctx.fillRect(lx + TILE - 8, ly, 8, 8);
          ctx.fillStyle = stoneDark;
          ctx.beginPath();
          ctx.moveTo(lx + TILE - 6, ly + lh);
          ctx.lineTo(lx + TILE - 24, ly + lh);
          ctx.lineTo(lx + TILE - 10, ly + lh + 12);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (ch !== '#' && ch !== '^') continue;

      const x = ox + c * TILE;
      const y = oy + r * TILE;

      const topOpen = !isSolidStatic(room.rx, room.ry, c, r - 1);
      const bottomOpen = !isSolidStatic(room.rx, room.ry, c, r + 1);
      const leftOpen = !isSolidStatic(room.rx, room.ry, c - 1, r);
      const rightOpen = !isSolidStatic(room.rx, room.ry, c + 1, r);

      // Drop shadow beneath floating slabs for crisp figure-ground readability
      if (bottomOpen) {
        ctx.fillStyle = 'rgba(8, 5, 3, 0.45)';
        ctx.fillRect(x, y + TILE, TILE, 12);
      }

      // Main sandstone block body
      const grad = ctx.createLinearGradient(x, y, x, y + TILE);
      grad.addColorStop(0, topOpen ? stoneLight : stoneBase);
      grad.addColorStop(0.28, stoneBase);
      grad.addColorStop(1, stoneDark);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, TILE, TILE);

      // Cut masonry brick seams
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y + TILE * 0.5);
      ctx.lineTo(x + TILE, y + TILE * 0.5);
      const offset = (r + c) % 2 === 0 ? TILE * 0.5 : TILE * 0.25;
      ctx.moveTo(x + offset, y);
      ctx.lineTo(x + offset, y + TILE * 0.5);
      ctx.moveTo(x + ((offset + TILE * 0.5) % TILE), y + TILE * 0.5);
      ctx.lineTo(x + ((offset + TILE * 0.5) % TILE), y + TILE);
      ctx.stroke();

      // Subtle weathered highlight bevel on exposed walkable top edge
      if (topOpen) {
        ctx.fillStyle = stoneRim;
        ctx.fillRect(x, y, TILE, 6);
        ctx.fillStyle = 'rgba(255, 236, 206, 0.28)';
        ctx.fillRect(x, y, TILE, 2);

        // Glazed inlaid trim band along walkways in Stage 2/3
        if (stage.index >= 1 && (r === 8 || r === 4)) {
          ctx.fillStyle = trim;
          ctx.globalAlpha = 0.7;
          ctx.fillRect(x + 2, y + 11, TILE - 4, 4);
          ctx.globalAlpha = 1;
        }

        // Extra crisp ledge-grab corner glint on outer corners
        if (leftOpen) {
          ctx.fillStyle = 'rgba(255, 224, 172, 0.55)';
          ctx.fillRect(x, y, 8, 8);
        }
        if (rightOpen) {
          ctx.fillStyle = 'rgba(255, 224, 172, 0.55)';
          ctx.fillRect(x + TILE - 8, y, 8, 8);
        }
      }

      if (leftOpen) {
        ctx.fillStyle = 'rgba(255, 224, 180, 0.14)';
        ctx.fillRect(x, y, 3, TILE);
      }
      if (rightOpen) {
        ctx.fillStyle = 'rgba(10, 6, 4, 0.45)';
        ctx.fillRect(x + TILE - 4, y, 4, TILE);
      }
      if (bottomOpen) {
        ctx.fillStyle = 'rgba(10, 6, 4, 0.6)';
        ctx.fillRect(x, y + TILE - 5, TILE, 5);
      }
    }
  }
}

function drawLooseTile(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  lt: LooseTileState,
  time: number,
): void {
  const jitterX = lt.status === 'shaking' ? Math.sin(time * 68) * 3 : 0;
  const jitterY = lt.status === 'shaking' ? Math.cos(time * 54) * 1.5 : 0;
  const x = lt.wx + jitterX;
  const y = lt.wy + jitterY;
  const slabH = 38;

  ctx.save();
  // Slightly warmer ochre hue so loose tiles read clearly as cracked sandstone
  const grad = ctx.createLinearGradient(x, y, x, y + slabH);
  grad.addColorStop(0, '#9B7550');
  grad.addColorStop(0.35, stage.palette.stoneBase);
  grad.addColorStop(1, '#241810');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 2, y, TILE - 4, slabH);

  // Bright hairline warning rim
  ctx.fillStyle = '#D1A677';
  ctx.fillRect(x + 2, y, TILE - 4, 5);

  // Distinct dark jagged cracks across the slab
  ctx.strokeStyle = '#140C07';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 18, y);
  ctx.lineTo(x + 25, y + 14);
  ctx.lineTo(x + 17, y + 26);
  ctx.lineTo(x + 22, y + slabH);
  ctx.moveTo(x + 54, y);
  ctx.lineTo(x + 48, y + 12);
  ctx.lineTo(x + 58, y + 22);
  ctx.lineTo(x + 52, y + slabH);
  ctx.moveTo(x + 25, y + 14);
  ctx.lineTo(x + 48, y + 12);
  ctx.stroke();

  // Ragged underside edge
  ctx.fillStyle = '#18100A';
  ctx.beginPath();
  ctx.moveTo(x + 2, y + slabH);
  ctx.lineTo(x + 20, y + slabH + 6);
  ctx.lineTo(x + 42, y + slabH - 1);
  ctx.lineTo(x + 62, y + slabH + 5);
  ctx.lineTo(x + TILE - 2, y + slabH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpike(ctx: CanvasRenderingContext2D, sp: SpikeState, time: number): void {
  const x = sp.wx;
  const floorY = sp.wy;
  const count = 4;
  const spacing = TILE / count;

  ctx.save();
  // Dark iron recessed slots embedded in the stone top edge
  ctx.fillStyle = '#120D0A';
  ctx.fillRect(x + 4, floorY - 2, TILE - 8, 8);

  const maxH = 38;
  const tipPeek = 8; // always visible tiny metallic nub so spikes are never unfair invisible traps
  const h = tipPeek + sp.extension * (maxH - tipPeek);

  for (let i = 0; i < count; i++) {
    const cx = x + i * spacing + spacing / 2;
    const halfW = 7;

    // Steel blade
    const g = ctx.createLinearGradient(cx - halfW, floorY - h, cx + halfW, floorY);
    g.addColorStop(0, sp.extension > 0.4 ? '#F3ECE4' : '#B8B0A8');
    g.addColorStop(0.45, '#7A726C');
    g.addColorStop(1, '#2D2724');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, floorY);
    ctx.lineTo(cx, floorY - h);
    ctx.lineTo(cx + halfW, floorY);
    ctx.closePath();
    ctx.fill();

    // Subtle crimson/glint tip when armed
    if (sp.extension > 0.25) {
      ctx.fillStyle = '#D94B4B';
      ctx.beginPath();
      ctx.moveTo(cx - 2.5, floorY - h + 9);
      ctx.lineTo(cx, floorY - h);
      ctx.lineTo(cx + 2.5, floorY - h + 9);
      ctx.closePath();
      ctx.fill();
    } else if (Math.sin(time * 3.2 + i + x * 0.03) > 0.88) {
      ctx.fillStyle = 'rgba(255, 240, 215, 0.8)';
      ctx.fillRect(cx - 1, floorY - h - 1, 2, 3);
    }
  }
  ctx.restore();
}

function drawChomper(ctx: CanvasRenderingContext2D, ch: ChomperState): void {
  const cx = ch.wx + TILE / 2;
  const topY = ch.wy - TILE + 8;
  const height = TILE * 2 - 8;
  const openGap = 32;
  const reach = ch.closeness * openGap;

  ctx.save();
  // Heavy bronze frame bars top & bottom
  ctx.fillStyle = '#2B221D';
  ctx.strokeStyle = '#6E563F';
  ctx.lineWidth = 2;
  ctx.fillRect(cx - 38, topY - 6, 76, 12);
  ctx.strokeRect(cx - 38, topY - 6, 76, 12);
  ctx.fillRect(cx - 38, topY + height - 6, 76, 8);

  // Twin serrated jaws closing from left and right toward cx
  const teeth = 5;
  const toothH = height / teeth;

  for (const side of [-1, 1] as const) {
    const baseX = cx + side * 36;
    const innerX = cx + side * (openGap - reach + 2);

    ctx.fillStyle = ch.telegraph > 0.2 && !ch.dangerous ? '#D9C8B4' : '#8D8680';
    ctx.beginPath();
    ctx.moveTo(baseX, topY + 6);
    for (let i = 0; i < teeth; i++) {
      const ty = topY + 6 + i * toothH;
      ctx.lineTo(innerX - side * 8, ty + toothH * 0.5);
      ctx.lineTo(innerX + side * 4, ty + toothH);
    }
    ctx.lineTo(baseX, topY + height - 4);
    ctx.closePath();
    ctx.fill();

    // Dark recessed metal spine
    ctx.fillStyle = '#3B3531';
    ctx.fillRect(side === -1 ? baseX : baseX - 10, topY + 6, 10, height - 10);

    // Bright glint line along teeth when telegraphing slam
    if (ch.telegraph > 0.1) {
      ctx.strokeStyle = `rgba(255, 226, 160, ${ch.telegraph * 0.9})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(innerX - side * 6, topY + 12);
      ctx.lineTo(innerX - side * 6, topY + height - 10);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlate(ctx: CanvasRenderingContext2D, pl: PlateState, time: number): void {
  const x = pl.wx + 12;
  const floorY = pl.wy + TILE;
  const w = TILE - 24;
  const h = 10 - pl.depressed * 6;
  const palette = LINK_HEX[pl.color];

  ctx.save();
  // Recessed bronze socket
  ctx.fillStyle = '#18110C';
  ctx.fillRect(x - 4, floorY - 3, w + 8, 6);

  // Movable pressure slab
  ctx.fillStyle = '#8B6D4E';
  ctx.fillRect(x, floorY - h, w, h);
  ctx.fillStyle = '#C9A477';
  ctx.fillRect(x, floorY - h, w, 3);

  // Matching painted emblem stripe linking plate to its gate
  const pulse = 0.72 + 0.28 * Math.sin(time * 4.2);
  ctx.fillStyle = palette.main;
  ctx.globalAlpha = pl.depressed > 0.5 ? 1 : pulse;
  ctx.fillRect(x + 12, floorY - h + 3, w - 24, Math.max(2, h - 5));
  ctx.restore();
}

function drawGate(ctx: CanvasRenderingContext2D, stage: StageDef, gate: GateState): void {
  const cx = gate.wx + TILE / 2;
  const topY = gate.bottomY - gate.height;
  const visibleH = gate.height * (1 - gate.openRatio * 0.88);
  const palette = LINK_HEX[gate.color];

  ctx.save();
  // Carved iron-and-stone lintel housing above the gate
  ctx.fillStyle = stage.palette.stoneDark;
  ctx.fillRect(cx - 24, topY - 14, 48, 18);
  ctx.strokeStyle = palette.main;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 22, topY - 12, 44, 14);

  // Matching painted diamond emblem on the lintel
  ctx.fillStyle = palette.main;
  ctx.beginPath();
  ctx.moveTo(cx, topY - 10);
  ctx.lineTo(cx + 6, topY - 5);
  ctx.lineTo(cx, topY);
  ctx.lineTo(cx - 6, topY - 5);
  ctx.closePath();
  ctx.fill();

  // Vertical iron portcullis bars
  const barOffsets = [-16, -5, 5, 16];
  for (const off of barOffsets) {
    const bx = cx + off;
    ctx.fillStyle = '#25211E';
    ctx.fillRect(bx - 3, topY + 2, 6, visibleH);
    ctx.fillStyle = '#6B625B';
    ctx.fillRect(bx - 2, topY + 2, 2, visibleH);
    // Pointed iron tip
    ctx.fillStyle = '#4B443E';
    ctx.beginPath();
    ctx.moveTo(bx - 3.5, topY + 2 + visibleH);
    ctx.lineTo(bx, topY + 12 + visibleH);
    ctx.lineTo(bx + 3.5, topY + 2 + visibleH);
    ctx.closePath();
    ctx.fill();
  }

  // Horizontal iron crossbars
  for (let hy = topY + 34; hy < topY + visibleH - 12; hy += 44) {
    ctx.fillStyle = '#3A332E';
    ctx.fillRect(cx - 20, hy, 40, 6);
    ctx.fillStyle = '#756A61';
    ctx.fillRect(cx - 20, hy, 40, 2);
  }

  // Diegetic timed-gate drain bar above lintel
  if (gate.timedSeconds > 0 && gate.closeTimer > 0) {
    const ratio = Math.max(0, Math.min(1, gate.closeTimer / gate.timedSeconds));
    const bw = 64;
    ctx.fillStyle = 'rgba(18, 12, 8, 0.85)';
    ctx.fillRect(cx - bw / 2, topY - 26, bw, 6);
    ctx.fillStyle = ratio < 0.28 ? '#D94B4B' : palette.main;
    ctx.fillRect(cx - bw / 2 + 1, topY - 25, (bw - 2) * ratio, 4);
  }

  ctx.restore();
}

function drawExitArch(ctx: CanvasRenderingContext2D, wx: number, wy: number, time: number): void {
  const cx = wx + TILE / 2;
  const floorY = wy + TILE;
  const w = 68;
  const h = 136;

  ctx.save();
  // Glowing golden staircase portal inside the pointed arch
  const pulse = 0.86 + 0.14 * Math.sin(time * 2.8);
  const g = ctx.createLinearGradient(cx, floorY - h, cx, floorY);
  g.addColorStop(0, `rgba(255, 224, 152, ${0.85 * pulse})`);
  g.addColorStop(0.55, `rgba(224, 146, 54, ${0.65 * pulse})`);
  g.addColorStop(1, 'rgba(62, 34, 16, 0.95)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, floorY);
  ctx.lineTo(cx - w / 2, floorY - h * 0.62);
  ctx.quadraticCurveTo(cx - w / 2, floorY - h * 0.92, cx, floorY - h);
  ctx.quadraticCurveTo(cx + w / 2, floorY - h * 0.92, cx + w / 2, floorY - h * 0.62);
  ctx.lineTo(cx + w / 2, floorY);
  ctx.closePath();
  ctx.fill();

  // Ascending stone steps inside portal
  ctx.fillStyle = 'rgba(42, 24, 12, 0.55)';
  for (let i = 0; i < 4; i++) {
    const sw = w - i * 10;
    ctx.fillRect(cx - sw / 2, floorY - (i + 1) * 14, sw, 6);
  }

  // Carved sandstone-and-gold outer arch frame
  ctx.strokeStyle = '#E0A756';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 - 2, floorY);
  ctx.lineTo(cx - w / 2 - 2, floorY - h * 0.62);
  ctx.quadraticCurveTo(cx - w / 2 - 2, floorY - h * 0.94, cx, floorY - h - 4);
  ctx.quadraticCurveTo(cx + w / 2 + 2, floorY - h * 0.94, cx + w / 2 + 2, floorY - h * 0.62);
  ctx.lineTo(cx + w / 2 + 2, floorY);
  ctx.stroke();

  // Quiet label cue above arch
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F5DFB8';
  ctx.textAlign = 'center';
  ctx.fillText('Ascend', cx, floorY - h - 16);
  ctx.restore();
}

function drawCheckpoint(ctx: CanvasRenderingContext2D, cp: CheckpointState, time: number): void {
  const cx = cp.wx + TILE / 2;
  const floorY = cp.wy + TILE;

  ctx.save();
  // Bronze tripod pedestal
  ctx.fillStyle = '#3B2D22';
  ctx.strokeStyle = cp.lit ? '#D99B43' : '#7B6652';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 14, floorY);
  ctx.lineTo(cx - 6, floorY - 30);
  ctx.lineTo(cx + 6, floorY - 30);
  ctx.lineTo(cx + 14, floorY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wide carved brazier bowl
  ctx.fillStyle = cp.lit ? '#5C3D24' : '#332820';
  ctx.beginPath();
  ctx.moveTo(cx - 22, floorY - 36);
  ctx.lineTo(cx + 22, floorY - 36);
  ctx.lineTo(cx + 14, floorY - 26);
  ctx.lineTo(cx - 14, floorY - 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (cp.lit) {
    drawFlame(ctx, cx, floorY - 36, 17, 34, time + cp.wx * 0.02);
  } else {
    // Faint dim ember bed inviting activation
    ctx.fillStyle = '#523428';
    ctx.fillRect(cx - 12, floorY - 38, 24, 3);
  }
  ctx.restore();
}

function drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  ctx.save();
  // Iron wall sconce
  ctx.fillStyle = '#2B221D';
  ctx.fillRect(x - 3, y - 6, 6, 22);
  ctx.fillStyle = '#6B543E';
  ctx.fillRect(x - 7, y - 10, 14, 5);
  drawFlame(ctx, x, y - 10, 8.5, 22, t);
  ctx.restore();
}

function drawFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
): void {
  const sway = Math.sin(t * 11.2) * (w * 0.22);
  const stretch = 0.9 + Math.sin(t * 15.7) * 0.14;
  const fh = h * stretch;

  // Outer amber flame
  ctx.fillStyle = '#E87A24';
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 0.9, y - fh * 0.55, x + sway, y - fh);
  ctx.quadraticCurveTo(x + w * 0.9, y - fh * 0.55, x + w, y);
  ctx.closePath();
  ctx.fill();

  // Inner bright gold flame
  ctx.fillStyle = '#FFD37A';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.55, y);
  ctx.quadraticCurveTo(x - w * 0.45, y - fh * 0.4, x + sway * 0.6, y - fh * 0.68);
  ctx.quadraticCurveTo(x + w * 0.45, y - fh * 0.4, x + w * 0.55, y);
  ctx.closePath();
  ctx.fill();

  // White-hot core
  ctx.fillStyle = '#FFF7DF';
  ctx.beginPath();
  ctx.arc(x, y - fh * 0.2, w * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawPickup(ctx: CanvasRenderingContext2D, pk: PickupState, time: number): void {
  const cx = pk.wx + TILE / 2;
  const floorY = pk.wy + TILE;
  const bob = Math.sin(time * 3.4 + cx) * 3;

  ctx.save();
  if (pk.kind === 'sword') {
    // Carved stone pedestal
    ctx.fillStyle = '#4B392C';
    ctx.strokeStyle = '#C99B5E';
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - 18, floorY - 24, 36, 24);
    ctx.strokeRect(cx - 18, floorY - 24, 36, 24);

    // Glowing halo
    const g = ctx.createRadialGradient(cx, floorY - 40, 4, cx, floorY - 40, 46);
    g.addColorStop(0, 'rgba(255, 228, 168, 0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, floorY - 40, 46, 0, Math.PI * 2);
    ctx.fill();

    // Curved gleaming scimitar hovering gently above pedestal
    ctx.save();
    ctx.translate(cx, floorY - 38 + bob);
    ctx.rotate(-0.22);
    drawScimitar(ctx, 48, '#F6F2EC', '#D9A046');
    ctx.restore();
  } else if (pk.kind === 'relic') {
    const py = floorY - 30 + bob;
    const g = ctx.createRadialGradient(cx, py, 3, cx, py, 42);
    g.addColorStop(0, 'rgba(245, 198, 94, 0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, py, 42, 0, Math.PI * 2);
    ctx.fill();

    // Eight-point golden palace relic emblem
    ctx.save();
    ctx.translate(cx, py);
    ctx.rotate(time * 0.8);
    ctx.fillStyle = '#F2C14E';
    ctx.strokeStyle = '#FFF0C2';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
    }
    ctx.fillStyle = '#2E8B8B';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (pk.kind === 'sand') {
    const py = floorY - 22 + bob * 0.6;
    const g = ctx.createRadialGradient(cx, py, 2, cx, py, 30);
    g.addColorStop(0, 'rgba(242, 193, 107, 0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, py, 30, 0, Math.PI * 2);
    ctx.fill();

    // Brass hourglass silhouette
    ctx.strokeStyle = '#E9B14C';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#F2C16B';
    ctx.beginPath();
    ctx.moveTo(cx - 8, py - 12);
    ctx.lineTo(cx + 8, py - 12);
    ctx.lineTo(cx, py);
    ctx.lineTo(cx + 8, py + 12);
    ctx.lineTo(cx - 8, py + 12);
    ctx.lineTo(cx, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const isMax = pk.kind === 'max_hp';
    const liquid = isMax ? '#2FB5B0' : '#D93B3B';
    const glow = isMax ? 'rgba(47, 181, 176, 0.36)' : 'rgba(217, 59, 59, 0.32)';
    const r = isMax ? 13 : 10;
    const py = floorY - r - 2;

    const g = ctx.createRadialGradient(cx, py, 2, cx, py, 34);
    g.addColorStop(0, glow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, py, 34, 0, Math.PI * 2);
    ctx.fill();

    // Flask body
    ctx.fillStyle = liquid;
    ctx.beginPath();
    ctx.arc(cx, py, r, 0, Math.PI * 2);
    ctx.fill();

    // Ornate glass rim & neck
    ctx.strokeStyle = isMax ? '#F2C97D' : '#E8DCD0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, py, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isMax ? '#D9A046' : '#8C6B4F';
    ctx.fillRect(cx - 4, py - r - (isMax ? 11 : 7), 8, isMax ? 11 : 7);
    ctx.fillStyle = '#F5ECE0';
    ctx.fillRect(cx - 6, py - r - (isMax ? 13 : 9), 12, 3);

    // Specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, py - r * 0.25, r * 0.26, 0, Math.PI * 2);
    ctx.fill();

    if (isMax) {
      // Subtle floating gold glint above max-health elixir
      ctx.fillStyle = '#FFE4A0';
      ctx.beginPath();
      ctx.arc(cx, py - r - 20 + bob, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawScimitar(
  ctx: CanvasRenderingContext2D,
  length: number,
  bladeColor: string,
  hiltColor: string,
): void {
  // Handle & crossguard
  ctx.fillStyle = '#3B2316';
  ctx.fillRect(-10, -2.5, 10, 5);
  ctx.fillStyle = hiltColor;
  ctx.fillRect(-1, -8, 4, 16);
  ctx.beginPath();
  ctx.arc(-11, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  // Curved scimitar blade
  ctx.fillStyle = bladeColor;
  ctx.beginPath();
  ctx.moveTo(3, -3);
  ctx.quadraticCurveTo(length * 0.58, -5, length, -13);
  ctx.quadraticCurveTo(length * 0.65, 5, 3, 3.5);
  ctx.closePath();
  ctx.fill();
}

function drawSash(ctx: CanvasRenderingContext2D, points: Array<{ x: number; y: number }>, color: string, width: number): void {
  if (points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
  const stance = STANCES[p.stance] ?? STANCES.balanced;
  const armorTier = p.armorTier ?? 0;

  // Flowing crimson sash drawn behind prince (gold-trimmed at Crownplate tier 4)
  if (p.action !== 'dead') {
    if (armorTier >= 4) {
      drawSash(ctx, p.sashPoints, '#E5B454', 7.2);
    }
    drawSash(ctx, p.sashPoints, '#B8292F', 5.5);
  }

  ctx.save();
  const cx = p.x + p.w / 2;
  const feetY = p.y + p.h;

  // Brief blink while invulnerable after hit
  if (p.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 && p.action !== 'dead') {
    ctx.globalAlpha = 0.52;
  }

  // Ground contact shadow
  if (p.grounded) {
    ctx.fillStyle = 'rgba(8, 5, 3, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, feetY, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(cx, feetY);
  ctx.scale(p.facing, 1);

  if (p.action === 'dead') {
    ctx.rotate(-Math.PI / 2 + 0.15);
    ctx.translate(10, 4);
  } else if (p.action === 'dodge') {
    ctx.translate(0, -28);
    ctx.rotate((p.actionTimer / 0.34) * Math.PI * 2);
    ctx.fillStyle = '#F2E7D5';
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B8292F';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    return;
  } else if (p.action === 'wall_slide') {
    const tremor = p.wallFrictionPower > 0.2 ? Math.sin(time * 38) * 0.55 : 0;
    ctx.translate(2.5, tremor);
  }

  // Articulated pose angles derived from player action
  let lean = 0;
  let crouchDrop = 0;
  let legL = 0;
  let legR = 0;
  let armBack = 0.3;
  let armFront = -0.3;
  let swordAngle: number | null = null;
  let showSlashArc = false;

  const t = p.animTime;

  switch (p.action) {
    case 'idle':
      crouchDrop = Math.sin(t * 2.8) * 1.5;
      if (p.inDuel && p.hasSword) {
        lean = 0.12;
        legL = -0.32;
        legR = 0.34;
        armBack = -0.85;
        armFront = -0.15;
        swordAngle = -0.32 + Math.sin(t * 4.2) * 0.05;
      } else {
        legL = -0.08;
        legR = 0.08;
      }
      break;
    case 'run': {
      lean = p.inDuel ? 0.14 : 0.24;
      const spd = p.inDuel ? 10 : 14;
      const amp = p.inDuel ? 0.42 : 0.72;
      legL = Math.sin(t * spd) * amp;
      legR = -Math.sin(t * spd) * amp;
      crouchDrop = Math.abs(Math.cos(t * spd)) * 4;
      armBack = -legL * 0.85;
      armFront = p.inDuel ? -0.15 : legL * 0.85;
      if (p.inDuel && p.hasSword) swordAngle = -0.25;
      break;
    }
    case 'careful':
      lean = 0.28;
      crouchDrop = 14;
      legL = Math.sin(t * 7) * 0.28;
      legR = -Math.sin(t * 7) * 0.28;
      armBack = 0.65;
      armFront = -0.45;
      break;
    case 'crouch':
    case 'land_hard':
    case 'drink':
      lean = 0.3;
      crouchDrop = p.action === 'drink' ? 10 : 28;
      legL = -0.45;
      legR = 0.45;
      armFront = p.action === 'drink' ? -1.35 : 0.25;
      armBack = 0.55;
      break;
    case 'jump':
      lean = 0.22;
      crouchDrop = -4;
      legL = -0.42;
      legR = 0.68;
      armBack = 0.75;
      armFront = -1.15;
      break;
    case 'fall':
      lean = 0.1;
      legL = -0.25;
      legR = 0.35;
      armBack = -1.6;
      armFront = -2.0;
      break;
    case 'wall_slide':
      lean = 0.06;
      crouchDrop = 8;
      legL = -0.16;
      legR = -0.6;
      armBack = 0.62;
      armFront = -2.26;
      break;
    case 'ledge_hang':
    case 'ledge_climb':
      lean = 0.04;
      crouchDrop = p.action === 'ledge_climb' ? 14 : -2;
      legL = Math.sin(t * 3) * 0.08 - 0.1;
      legR = 0.16;
      armBack = -2.85;
      armFront = -2.95;
      break;
    case 'slash': {
      const progress = p.actionTimer / Math.max(0.12, stance.slashDuration);
      lean = 0.28;
      legL = -0.45;
      legR = 0.5;
      armBack = -0.9;
      if (progress < 0.24) {
        armFront = -2.1;
        swordAngle = -2.2;
      } else if (progress < 0.62) {
        armFront = 0.22;
        swordAngle = 0.18;
        showSlashArc = true;
      } else {
        armFront = 0.55;
        swordAngle = 0.48;
      }
      break;
    }
    case 'plunge':
      lean = 0.22;
      crouchDrop = 10;
      legL = -0.35;
      legR = 0.45;
      armBack = -1.6;
      armFront = 1.45;
      swordAngle = 1.55;
      break;
    case 'parry':
      lean = -0.06;
      crouchDrop = 6;
      legL = -0.4;
      legR = 0.35;
      armBack = -0.6;
      armFront = -0.95;
      swordAngle = -1.65;
      break;
    case 'hurt':
      lean = -0.28;
      crouchDrop = 8;
      legL = -0.2;
      legR = 0.35;
      armBack = 0.9;
      armFront = -0.9;
      break;
    case 'dead':
      legL = 0.15;
      legR = -0.1;
      armFront = 0.8;
      break;
  }

  const hipY = -44 + crouchDrop;
  const shoulderY = hipY - 30;

  // Back leg
  drawLimb(ctx, 0, hipY, legL, 22, 22, '#3B2D26', armorTier >= 3 ? '#5E4627' : '#211712', 7);
  // Front leg (loose Persian cream/sand trousers + leather boot, gilded greaves at tier 3+)
  drawLimb(
    ctx,
    0,
    hipY,
    legR,
    22,
    22,
    armorTier >= 4 ? '#E4D8C4' : '#D8CBB8',
    armorTier >= 3 ? '#B4843E' : '#4A2B18',
    8,
  );

  // Back arm
  drawLimb(ctx, lean * 8, shoulderY, armBack, 16, 15, '#D49B72', '#D49B72', 5.5);

  // Torso (ivory tunic with crimson sash & gold trim — crisp contrast against dark stone!)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  ctx.fillStyle = '#F2E7D5';
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(-12, -31);
  ctx.lineTo(12, -31);
  ctx.lineTo(9, 4);
  ctx.closePath();
  ctx.fill();

  // Subtle gold collar/vest trim
  ctx.fillStyle = '#8F6A38';
  ctx.fillRect(-3, -31, 6, 14);
  ctx.strokeStyle = '#C99646';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-10, -30, 20, 32);

  // Progressive Royal Armor upgrades (tiers 1..4)
  if (armorTier >= 1) {
    // Tier 1: Riveted leather chest strap & bronze pauldrons
    ctx.strokeStyle = '#6E4628';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -29);
    ctx.lineTo(9, -3);
    ctx.stroke();

    ctx.fillStyle = armorTier >= 4 ? '#E2B454' : armorTier >= 2 ? '#C58E43' : '#9C6B3B';
    ctx.beginPath();
    ctx.ellipse(-10, -28, 6.2, 4.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(10, -28, 6.2, 4.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4A2F19';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (armorTier >= 2) {
    // Tier 2: Overlapping bronze-gold lamellar breastplate
    ctx.fillStyle = armorTier >= 4 ? '#CFA049' : '#A9783B';
    ctx.fillRect(-9.5, -26, 19, 20);
    ctx.strokeStyle = armorTier >= 4 ? '#F5D68E' : '#E2B466';
    ctx.lineWidth = 1;
    for (let ly = -22; ly <= -10; ly += 4.5) {
      ctx.beginPath();
      ctx.moveTo(-9, ly);
      ctx.lineTo(9, ly);
      ctx.stroke();
    }
  }

  if (armorTier >= 3) {
    // Tier 3: Turquoise-inlaid royal gorget
    ctx.fillStyle = '#2E8B8B';
    ctx.beginPath();
    ctx.moveTo(-8, -31);
    ctx.lineTo(8, -31);
    ctx.lineTo(5.5, -24.5);
    ctx.lineTo(-5.5, -24.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#62E2DA';
    ctx.beginPath();
    ctx.arc(0, -27.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crimson waist sash belt (gold buckle at tier 4)
  ctx.fillStyle = '#B8292F';
  ctx.fillRect(-11, -3, 22, 8);
  if (armorTier >= 4) {
    ctx.strokeStyle = '#F2C16B';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-11, -3, 22, 8);
    ctx.fillStyle = '#F2C16B';
    ctx.fillRect(-2.5, -1.5, 5, 5);
  }

  // Head & sweeping dark hair
  const headY = -42;
  ctx.fillStyle = '#D89E75';
  ctx.beginPath();
  ctx.arc(1, headY, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Hair silhouette
  ctx.fillStyle = '#1B130F';
  ctx.beginPath();
  ctx.arc(-1, headY - 2, 10, Math.PI * 0.85, Math.PI * 2.05);
  ctx.lineTo(-8, headY + 9);
  ctx.quadraticCurveTo(-13, headY + 3, -10, headY - 3);
  ctx.closePath();
  ctx.fill();

  // Crisp headband (becomes gilded royal circlet at Crownplate tier 4)
  if (armorTier >= 4) {
    ctx.fillStyle = '#E8B854';
    ctx.fillRect(-8.5, headY - 7, 17, 3);
    ctx.beginPath();
    ctx.moveTo(0, headY - 10.5);
    ctx.lineTo(3, headY - 6.5);
    ctx.lineTo(-3, headY - 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#62E2DA';
    ctx.beginPath();
    ctx.arc(0, headY - 6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#B8292F';
    ctx.fillRect(-8, headY - 6, 16, 2.5);
  }

  // Eye glint
  ctx.fillStyle = '#1B130F';
  ctx.fillRect(5, headY - 2, 2.2, 2);

  // Front arm + scimitar
  ctx.save();
  ctx.translate(3, -27);
  ctx.rotate(armFront);
  ctx.fillStyle = '#EADBC5';
  ctx.fillRect(-3.5, -2, 7, 17);
  ctx.fillStyle = '#D49B72';
  ctx.fillRect(-3, 14, 6, 13);
  if (armorTier >= 2) {
    // Articulated armored bracer
    ctx.fillStyle = armorTier >= 4 ? '#E2B454' : '#B8843F';
    ctx.fillRect(-3.5, 17, 7, 7.5);
    if (armorTier >= 3) {
      ctx.fillStyle = '#62E2DA';
      ctx.fillRect(-1, 19.5, 2, 2.5);
    }
  }

  if (swordAngle !== null && p.hasSword) {
    ctx.save();
    ctx.translate(0, 26);
    ctx.rotate(swordAngle - armFront);
    drawScimitar(ctx, p.stance === 'ironbreaker' ? 56 : 50, stance.bladeTint, '#D9A046');
    ctx.restore();
  }
  ctx.restore();

  // Scimitar sheathed at hip when not drawn
  if (swordAngle === null && p.hasSword && p.action !== 'dead') {
    ctx.save();
    ctx.translate(-8, 2);
    ctx.rotate(2.45);
    drawScimitar(ctx, 36, '#7E7267', '#C99646');
    ctx.restore();
  }

  ctx.restore(); // end torso lean

  // Glowing crescent slash trail tinted by active sword stance
  if (showSlashArc) {
    ctx.save();
    const arcRadius = p.stance === 'ironbreaker' ? 66 : p.stance === 'zephyr' ? 54 : 58;
    ctx.strokeStyle = stance.arcColor;
    ctx.lineWidth = p.stance === 'ironbreaker' ? 7.5 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(10, -56, arcRadius, -1.15, 0.65);
    ctx.stroke();
    ctx.strokeStyle = stance.arcGlow;
    ctx.lineWidth = p.stance === 'ironbreaker' ? 14 : 12;
    ctx.beginPath();
    ctx.arc(10, -56, arcRadius - 4, -1.0, 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle shimmering turquoise-gold rotating ward arc when Aegis of the Citadel is ready
  if (p.aegisReady && p.action !== 'dead') {
    ctx.save();
    const pulse = 0.5 + Math.sin(time * 4.2) * 0.16;
    const rot = time * 1.45;
    ctx.translate(0, -52);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(98, 226, 218, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 34, -0.65, 0.65);
    ctx.stroke();
    ctx.strokeStyle = `rgba(242, 193, 107, ${(pulse * 0.85).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 34, Math.PI - 0.55, Math.PI + 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // Defensive turquoise-gold parry shimmer arc
  if (p.action === 'parry' || p.parrySuccessTimer > 0) {
    ctx.save();
    const bright = p.parrySuccessTimer > 0;
    ctx.strokeStyle = bright ? 'rgba(136, 242, 234, 0.95)' : 'rgba(56, 178, 172, 0.58)';
    ctx.lineWidth = bright ? 5 : 3;
    ctx.beginPath();
    ctx.arc(18, -56, 36, -1.1, 0.95);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

const ENEMY_PALETTES = {
  guard: {
    tunic: '#8A2B26',
    trim: '#B8894A',
    pants: '#3E2D24',
    turban: '#5C3D2E',
    skin: '#C48A62',
    blade: '#D9D2C9',
    scale: 1.0,
    cape: '#5C1B18',
  },
  sentinel: {
    tunic: '#6B242B',
    trim: '#D9A046',
    pants: '#2F2623',
    turban: '#8F6A38',
    skin: '#B87E58',
    blade: '#E8E2DA',
    scale: 1.05,
    cape: '#255F5F',
  },
  captain: {
    tunic: '#4E1D38',
    trim: '#E8B85A',
    pants: '#24181F',
    turban: '#7A2233',
    skin: '#BC825B',
    blade: '#F5EFE6',
    scale: 1.1,
    cape: '#7A1E2B',
  },
  archer: {
    tunic: '#2C5947',
    trim: '#C9A25B',
    pants: '#1E2D26',
    turban: '#1E4032',
    skin: '#C48A62',
    blade: '#D9C8A6',
    scale: 0.96,
    cape: '#19382B',
  },
  shieldbearer: {
    tunic: '#4A362B',
    trim: '#D98E46',
    pants: '#241B16',
    turban: '#6E4B32',
    skin: '#B47B55',
    blade: '#D2CBC2',
    scale: 1.08,
    cape: '#3D261B',
  },
  assassin: {
    tunic: '#2B2233',
    trim: '#4FB8A8',
    pants: '#16111B',
    turban: '#1F1826',
    skin: '#C28A64',
    blade: '#B8F0E8',
    scale: 0.95,
    cape: '#1A4B44',
  },
  juggernaut: {
    tunic: '#4F3420',
    trim: '#D99E4E',
    pants: '#221710',
    turban: '#6E4B2E',
    skin: '#A56D4A',
    blade: '#B8ACA0',
    scale: 1.24,
    cape: '#5C2418',
  },
  alchemist: {
    tunic: '#5E2F1E',
    trim: '#F0B64D',
    pants: '#2B1912',
    turban: '#7D3E20',
    skin: '#C48F68',
    blade: '#FF9B38',
    scale: 1.02,
    cape: '#8F3C18',
  },
  inquisitor: {
    tunic: '#2D243B',
    trim: '#E5B454',
    pants: '#191422',
    turban: '#C9963B',
    skin: '#B8825E',
    blade: '#ECE6DC',
    scale: 1.12,
    cape: '#6B1F2E',
  },
  immortal: {
    tunic: '#1B1A22',
    trim: '#F0C05A',
    pants: '#111016',
    turban: '#2C2630',
    skin: '#B5805C',
    blade: '#F5E4B8',
    scale: 1.08,
    cape: '#8A232B',
  },
  warden: {
    tunic: '#6B421C',
    trim: '#F0B654',
    pants: '#2B1B10',
    turban: '#8F5B24',
    skin: '#A66F4A',
    blade: '#FFB85C',
    scale: 1.24,
    cape: '#7A2B14',
  },
  arbiter: {
    tunic: '#16121A',
    trim: '#E59A3C',
    pants: '#0E0B12',
    turban: '#261D2E',
    skin: '#9C735B',
    blade: '#FF9B4A',
    scale: 1.32,
    cape: '#7D1B24',
  },
  vizier: {
    tunic: '#1B162B',
    trim: '#E9B14C',
    pants: '#120E1C',
    turban: '#2A1D3D',
    skin: '#B58465',
    blade: '#F5C45E',
    scale: 1.18,
    cape: '#3D1528',
  },
} as const;

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const pal = ENEMY_PALETTES[e.tier];
  const isBoss = e.tier === 'vizier' || e.tier === 'warden' || e.tier === 'arbiter';
  if (e.ai !== 'dead') {
    drawSash(ctx, e.sashPoints, isBoss && e.phase === 2 ? '#D96B27' : pal.cape, isBoss ? 9 : 6);
  }

  ctx.save();
  const cx = e.x + e.w / 2;
  const feetY = e.y + e.h;

  if (e.grounded) {
    ctx.fillStyle = 'rgba(8, 5, 3, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, feetY, 22 * pal.scale, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boss Phase 2 burning amber / eclipse aura
  if (isBoss && e.phase === 2 && e.ai !== 'dead') {
    const auraY = feetY - 62 * pal.scale;
    const auraR = Math.max(20, 82 * pal.scale * (0.94 + Math.sin(time * 5) * 0.06));
    const aura = ctx.createRadialGradient(cx, auraY, 10, cx, auraY, auraR);
    aura.addColorStop(0, e.tier === 'arbiter' ? 'rgba(218, 56, 48, 0.36)' : 'rgba(245, 136, 42, 0.34)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, auraY, auraR, 0, Math.PI * 2);
    ctx.fill();
    if (e.tier === 'arbiter') {
      const haloR = Math.max(18, 42 + Math.sin(time * 4.5) * 3);
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 168, 72, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, auraY - 22, haloR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(14, 8, 16, 0.65)';
      ctx.beginPath();
      ctx.arc(cx, auraY - 22, haloR - 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.translate(cx, feetY);
  ctx.scale(e.facing * pal.scale, pal.scale);

  if (e.ai === 'dead') {
    ctx.globalAlpha = Math.max(0.45, 1 - e.stateTimer * 0.2);
    ctx.rotate(-Math.PI / 2 + 0.12);
    ctx.translate(12, 4);
  }

  let lean = 0.08;
  let drop = 0;
  let legL = -0.22;
  let legR = 0.26;
  let armFront = -0.2;
  let swordAngle = -0.35;
  let showWindupGlint = false;
  let showStrikeArc = false;

  const t = e.animTime;
  const moving = Math.abs(e.vx) > 20;

  if (moving && (e.ai === 'patrol' || e.ai === 'en_garde')) {
    legL = Math.sin(t * 9) * 0.45;
    legR = -legL;
    drop = Math.abs(Math.cos(t * 9)) * 3;
  }

  switch (e.ai) {
    case 'windup':
    case 'lunge_windup':
    case 'sweep2_windup':
    case 'hook_windup':
      lean = e.ai === 'lunge_windup' || e.ai === 'hook_windup' ? -0.26 : -0.16;
      drop = e.ai === 'lunge_windup' ? 10 : 5;
      armFront = e.ai === 'hook_windup' ? -0.6 : -2.25;
      swordAngle = e.ai === 'hook_windup' ? -0.2 : -2.35;
      showWindupGlint = true;
      break;
    case 'strike':
    case 'lunge':
    case 'sweep2':
      lean = e.ai === 'lunge' ? 0.42 : 0.28;
      legL = -0.5;
      legR = 0.6;
      armFront = 0.12;
      swordAngle = 0.06;
      showStrikeArc = true;
      break;
    case 'hook':
      lean = 0.3;
      armFront = 0.05;
      swordAngle = 0;
      break;
    case 'charge_windup':
      lean = 0.38;
      drop = 14;
      armFront = -1.1;
      swordAngle = -0.8;
      showWindupGlint = true;
      break;
    case 'charge':
      lean = 0.48;
      drop = 10;
      legL = Math.sin(t * 20) * 0.7;
      legR = -legL;
      armFront = -0.35;
      swordAngle = 0.2;
      break;
    case 'flask_windup':
      lean = -0.2;
      armFront = -2.4;
      swordAngle = -1.8;
      showWindupGlint = true;
      break;
    case 'cast_windup':
    case 'slam_windup':
    case 'vault_windup':
      lean = -0.14;
      drop = 8;
      armFront = -2.55;
      swordAngle = -1.65;
      showWindupGlint = true;
      break;
    case 'shoot_windup':
      lean = -0.06;
      armFront = -0.1;
      swordAngle = 0;
      showWindupGlint = true;
      break;
    case 'cast':
    case 'slam':
    case 'vault':
      lean = 0.28;
      armFront = 0.48;
      swordAngle = 0.92;
      showStrikeArc = e.ai === 'vault' || e.ai === 'slam';
      break;
    case 'cross_guard':
      lean = -0.06;
      drop = 6;
      armFront = -0.9;
      swordAngle = -1.55;
      break;
    case 'whirlwind':
      lean = 0.14;
      armFront = Math.sin(t * 28) * 1.6;
      swordAngle = Math.cos(t * 28) * 2.2;
      showStrikeArc = true;
      break;
    case 'feint':
      lean = 0.42;
      drop = 12;
      armFront = -0.8;
      break;
    case 'parry':
      lean = -0.05;
      armFront = -0.95;
      swordAngle = -1.65;
      break;
    case 'staggered':
      lean = -0.34;
      drop = 8;
      armFront = 0.75;
      swordAngle = 1.25;
      break;
    case 'hurt':
      lean = -0.28;
      drop = 6;
      armFront = 0.6;
      break;
    case 'phase_shift':
      drop = 18;
      armFront = -1.9;
      swordAngle = -1.5;
      break;
  }

  const hipY = -44 + drop;
  const flash = e.flashTimer > 0;

  drawLimb(ctx, 0, hipY, legL, 22, 22, '#221916', '#16100E', 7.5);
  drawLimb(ctx, 0, hipY, legR, 22, 22, pal.pants, '#1C1410', 8);

  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);

  // Robe skirt for Vizier & Alchemist
  if (e.tier === 'vizier' || e.tier === 'alchemist') {
    ctx.fillStyle = flash ? '#FFF0D6' : pal.tunic;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(18, 42);
    ctx.lineTo(-18, 42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 42);
    ctx.stroke();
  }

  // Torso
  const torsoHalf = e.tier === 'juggernaut' || e.tier === 'arbiter' ? 17 : 13;
  ctx.fillStyle = flash ? '#FFF0D6' : pal.tunic;
  ctx.beginPath();
  ctx.moveTo(-torsoHalf + 1, 4);
  ctx.lineTo(-torsoHalf - 1, -33);
  ctx.lineTo(torsoHalf + 1, -33);
  ctx.lineTo(torsoHalf - 1, 4);
  ctx.closePath();
  ctx.fill();

  // Ornate shoulder/chest trim
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 2;
  ctx.strokeRect(-torsoHalf, -32, torsoHalf * 2, 34);
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-torsoHalf, -4, torsoHalf * 2, 6);

  // Heavy pauldrons for Juggernaut, Arbiter & Immortal
  if (e.tier === 'juggernaut' || e.tier === 'arbiter' || e.tier === 'immortal') {
    ctx.fillStyle = flash ? '#FFF0D6' : e.tier === 'arbiter' ? '#2A1F30' : '#7D5832';
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.8;
    for (const sx of [-torsoHalf - 3, torsoHalf + 3]) {
      ctx.beginPath();
      ctx.arc(sx, -28, e.tier === 'immortal' ? 7 : 10, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Glowing amber belt vials for Alchemist
  if (e.tier === 'alchemist') {
    for (const vx of [-7, 0, 7]) {
      ctx.fillStyle = '#FFAE38';
      ctx.fillRect(vx - 2, -6, 4, 8);
      ctx.fillStyle = '#FFF0B8';
      ctx.fillRect(vx - 1, -4, 2, 3);
    }
  }

  // Head
  const headY = -43;
  ctx.fillStyle = flash ? '#FFF0D6' : pal.skin;
  ctx.beginPath();
  ctx.arc(1, headY, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Masked visor for Immortal & Arbiter
  if (e.tier === 'immortal' || e.tier === 'arbiter') {
    ctx.fillStyle = '#141018';
    ctx.fillRect(-7, headY - 5, 16, 11);
    ctx.fillStyle = e.tier === 'arbiter' ? '#FF7838' : '#F2C16B';
    ctx.fillRect(1, headY - 2, 6, 2.5);
  }

  // Beard silhouette for Vizier/Captain
  if (e.tier === 'vizier' || e.tier === 'captain') {
    ctx.fillStyle = '#181110';
    ctx.beginPath();
    ctx.moveTo(-4, headY + 2);
    ctx.lineTo(9, headY + 2);
    ctx.lineTo(3, headY + 13);
    ctx.closePath();
    ctx.fill();
  }

  // Turban / Helm silhouettes
  ctx.fillStyle = flash ? '#FFF0D6' : pal.turban;
  if (e.tier === 'inquisitor') {
    // Tall pointed gilded tribunal helm
    ctx.beginPath();
    ctx.moveTo(-11, headY - 4);
    ctx.lineTo(0, headY - 26);
    ctx.lineTo(11, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFF0C2';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (e.tier === 'alchemist') {
    // Deep pointed alum hood
    ctx.beginPath();
    ctx.moveTo(-13, headY + 4);
    ctx.lineTo(-10, headY - 14);
    ctx.lineTo(6, headY - 16);
    ctx.lineTo(11, headY - 2);
    ctx.closePath();
    ctx.fill();
  } else if (e.tier === 'arbiter' || e.tier === 'juggernaut') {
    // Domed heavy helm + twin horns / eclipse crown
    ctx.beginPath();
    ctx.arc(0, headY - 4, 12.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = e.tier === 'arbiter' ? '#F2B857' : '#C99B5E';
    ctx.lineWidth = e.tier === 'arbiter' ? 3 : 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, headY - 8);
    ctx.quadraticCurveTo(-18, headY - 18, -12, headY - 26);
    ctx.moveTo(10, headY - 8);
    ctx.quadraticCurveTo(18, headY - 18, 12, headY - 26);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, headY - 7, e.tier === 'vizier' ? 14 : 11.5, e.tier === 'vizier' ? 10 : 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (e.tier === 'vizier' || e.tier === 'captain') {
      ctx.fillStyle = e.tier === 'vizier' ? '#E94B4B' : '#E9B14C';
      ctx.beginPath();
      ctx.arc(6, headY - 9, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Off-hand scimitar for Twin-Scimitar Immortal
  if (e.tier === 'immortal' && e.ai !== 'dead') {
    ctx.save();
    ctx.translate(-8, -24);
    ctx.rotate(e.crossGuardActive ? 0.55 : -1.25 - armFront * 0.4);
    drawScimitar(ctx, 44, pal.blade, pal.trim);
    ctx.restore();
  }

  // Weapon arm
  ctx.save();
  ctx.translate(4, -27);
  ctx.rotate(armFront);
  ctx.fillStyle = flash ? '#FFF0D6' : pal.tunic;
  ctx.fillRect(-4, -2, 8, 17);
  ctx.fillStyle = pal.skin;
  ctx.fillRect(-3, 14, 6, 13);

  ctx.save();
  ctx.translate(0, 26);
  ctx.rotate(swordAngle - armFront);
  if (e.tier === 'archer') {
    ctx.strokeStyle = '#D9B16A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(6, 0, 20, -1.15, 1.15);
    ctx.stroke();
  } else if (e.tier === 'juggernaut') {
    // Oversized flanged siege maul
    ctx.fillStyle = '#4A3120';
    ctx.fillRect(0, -3, 48, 6);
    ctx.fillStyle = '#7A6E66';
    ctx.fillRect(42, -16, 18, 32);
    ctx.strokeStyle = '#D99E4E';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, -16, 18, 32);
    ctx.fillStyle = '#E8C27A';
    ctx.fillRect(58, -10, 5, 6);
    ctx.fillRect(58, 4, 5, 6);
  } else if (e.tier === 'alchemist') {
    // Swinging brass censer
    ctx.strokeStyle = '#C99646';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, 8);
    ctx.stroke();
    ctx.fillStyle = '#D99838';
    ctx.beginPath();
    ctx.arc(28, 10, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE082';
    ctx.beginPath();
    ctx.arc(28, 10, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.tier === 'inquisitor') {
    // Long-shaft crescent halberd
    ctx.fillStyle = '#3C2A20';
    ctx.fillRect(-10, -2.5, 68, 5);
    ctx.fillStyle = pal.blade;
    ctx.beginPath();
    ctx.moveTo(50, -16);
    ctx.lineTo(72, 0);
    ctx.lineTo(50, 14);
    ctx.quadraticCurveTo(56, 0, 50, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (e.tier === 'arbiter') {
    // Chained eclipse greatsword
    ctx.fillStyle = isBoss && e.phase === 2 ? '#FFB252' : '#403844';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(72, -3);
    ctx.lineTo(84, 0);
    ctx.lineTo(72, 4);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2C16B';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#D98A2B';
    ctx.fillRect(-4, -13, 6, 26);
  } else {
    const bladeLen =
      e.tier === 'warden' ? 68 : e.tier === 'vizier' ? 60 : e.tier === 'captain' ? 54 : 46;
    drawScimitar(
      ctx,
      bladeLen,
      isBoss && e.phase === 2 ? '#FFCC66' : pal.blade,
      pal.trim,
    );
  }
  ctx.restore();
  ctx.restore();

  // Tall brass-rimmed tower shield for Shieldbearer (lowered when guard broken)
  if (e.tier === 'shieldbearer' && e.ai !== 'dead') {
    ctx.save();
    if (e.guardBrokenTimer > 0) {
      ctx.globalAlpha = 0.45;
      ctx.rotate(0.5);
    }
    ctx.fillStyle = '#3B281E';
    ctx.fillRect(10, -40, 11, 56);
    ctx.strokeStyle = '#E5A852';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, -40, 11, 56);
    ctx.restore();
  }

  // Amber reflective Cross-Guard aura for Twin-Scimitar Immortal
  if (e.crossGuardActive && e.ai !== 'dead') {
    ctx.save();
    const pulse = 0.72 + Math.sin(time * 18) * 0.28;
    ctx.strokeStyle = `rgba(248, 198, 86, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(6, -38);
    ctx.lineTo(28, -6);
    ctx.moveTo(28, -38);
    ctx.lineTo(6, -6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(17, -22, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end torso lean

  // Inquisitor extended iron chain hook-tether
  if (e.hookActive && e.hookLength && e.hookLength > 8 && e.ai !== 'dead') {
    const localLen = e.hookLength / Math.max(0.5, pal.scale);
    const cy = -58;
    ctx.save();
    ctx.strokeStyle = '#9EA4AE';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(14 + localLen, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    // Hooked crescent tip
    ctx.fillStyle = '#F5EFE6';
    ctx.beginPath();
    ctx.moveTo(14 + localLen, cy - 8);
    ctx.lineTo(28 + localLen, cy);
    ctx.lineTo(14 + localLen, cy + 8);
    ctx.lineTo(18 + localLen, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#62E2DA';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Wind-up telegraph indicator (crimson unblockable diamond/ring vs turquoise-gold parry glint)
  if (showWindupGlint) {
    const progress = e.stateDuration > 0 ? e.stateTimer / e.stateDuration : 0.5;
    const isUnblockable =
      Boolean(e.unblockable) &&
      (e.ai === 'slam_windup' ||
        e.ai === 'charge_windup' ||
        e.ai === 'vault_windup' ||
        e.ai === 'cast_windup');
    const isParryable =
      !isUnblockable &&
      (e.ai === 'windup' ||
        e.ai === 'lunge_windup' ||
        e.ai === 'sweep2_windup' ||
        e.ai === 'hook_windup');
    const size = Math.max(6, 10 + Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * 16);
    const gx = 10;
    const gy = -108;
    ctx.save();
    ctx.translate(gx, gy);
    if (isUnblockable) {
      ctx.strokeStyle = 'rgba(255, 76, 76, 0.92)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, size * 0.95), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FF4D4D';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.72);
      ctx.lineTo(size * 0.72, 0);
      ctx.lineTo(0, size * 0.72);
      ctx.lineTo(-size * 0.72, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.rotate(time * 5.2);
      ctx.fillStyle = isParryable ? '#9CF5E6' : e.ai === 'cast_windup' ? '#FF9A3C' : '#FFF4C8';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-size, -1.8, size * 2, 3.6);
      }
      ctx.fillStyle = '#FFF4C8';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (showStrikeArc) {
    ctx.save();
    ctx.strokeStyle =
      e.tier === 'vizier' && e.phase === 2 ? 'rgba(255, 166, 66, 0.85)' : 'rgba(255, 224, 198, 0.72)';
    ctx.lineWidth = e.ai === 'lunge' ? 7 : 5;
    ctx.beginPath();
    ctx.arc(10, -56, e.ai === 'lunge' ? 68 : 54, -1.1, 0.65);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle staggered cue above enemy head so riposte window is unmistakable
  if (e.ai === 'staggered') {
    ctx.save();
    ctx.scale(e.facing, 1); // keep text unflipped
    const sy = -114 + Math.sin(time * 14) * 2.5;
    ctx.fillStyle = '#62E2DA';
    ctx.beginPath();
    ctx.moveTo(0, sy - 7);
    ctx.lineTo(7, sy);
    ctx.lineTo(0, sy + 7);
    ctx.lineTo(-7, sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawPrincess(ctx: CanvasRenderingContext2D, cx: number, floorY: number, time: number): void {
  ctx.save();
  // Soft warm glow behind her
  const g = ctx.createRadialGradient(cx, floorY - 58, 8, cx, floorY - 58, 72);
  g.addColorStop(0, 'rgba(255, 232, 180, 0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, floorY - 58, 72, 0, Math.PI * 2);
  ctx.fill();

  const breath = Math.sin(time * 2.6) * 1.5;

  // Flowing turquoise silk gown
  ctx.fillStyle = '#1F8585';
  ctx.beginPath();
  ctx.moveTo(cx - 10, floorY - 72 + breath);
  ctx.lineTo(cx + 10, floorY - 72 + breath);
  ctx.lineTo(cx + 22, floorY);
  ctx.lineTo(cx - 22, floorY);
  ctx.closePath();
  ctx.fill();

  // Gold embroidered sash & hem
  ctx.fillStyle = '#E8B85A';
  ctx.fillRect(cx - 11, floorY - 48 + breath, 22, 5);
  ctx.fillRect(cx - 21, floorY - 6, 42, 4);

  // Extended welcoming arm toward the approaching prince (left)
  ctx.strokeStyle = '#DCA27A';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, floorY - 66 + breath);
  ctx.lineTo(cx - 28, floorY - 58 + Math.sin(time * 3) * 2);
  ctx.stroke();

  // Head & veil
  ctx.fillStyle = '#DCA27A';
  ctx.beginPath();
  ctx.arc(cx, floorY - 82 + breath, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1B130F';
  ctx.beginPath();
  ctx.arc(cx + 1, floorY - 83 + breath, 9.5, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();

  // Sheer turquoise-gold veil flowing down back
  ctx.fillStyle = 'rgba(46, 168, 162, 0.72)';
  ctx.beginPath();
  ctx.moveTo(cx + 2, floorY - 92 + breath);
  ctx.quadraticCurveTo(cx + 22, floorY - 68, cx + 18 + Math.sin(time * 2) * 3, floorY - 22);
  ctx.lineTo(cx + 6, floorY - 22);
  ctx.closePath();
  ctx.fill();

  // Golden diadem
  ctx.fillStyle = '#F2C96B';
  ctx.beginPath();
  ctx.arc(cx - 4, floorY - 89 + breath, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  upperLen: number,
  lowerLen: number,
  upperColor: string,
  lowerColor: string,
  thickness: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = upperColor;
  ctx.beginPath();
  roundRect(ctx, -thickness / 2, -2, thickness, upperLen + 2, thickness / 2);
  ctx.fill();

  ctx.translate(0, upperLen);
  ctx.rotate(angle < 0 ? 0.25 : -0.18);
  ctx.fillStyle = lowerColor;
  ctx.beginPath();
  roundRect(ctx, -thickness * 0.42, -2, thickness * 0.84, lowerLen + 2, thickness * 0.4);
  ctx.fill();
  ctx.restore();
}

function drawEmberWave(ctx: CanvasRenderingContext2D, wave: EmberWave, time: number): void {
  ctx.save();
  const h = 44 + Math.sin(time * 22 + wave.id) * 6;
  const dir = Math.sign(wave.vx) || 1;
  if (wave.fromPlayer) {
    // Solar Crescent: radiant dawn-gold & turquoise blade wave
    const g = ctx.createRadialGradient(wave.x, wave.y - h * 0.5, 4, wave.x, wave.y - h * 0.5, 52);
    g.addColorStop(0, 'rgba(255, 248, 214, 0.96)');
    g.addColorStop(0.45, 'rgba(242, 193, 107, 0.7)');
    g.addColorStop(0.8, 'rgba(98, 226, 218, 0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y - h * 0.5, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(wave.x, wave.y - h * 0.52);
    ctx.scale(dir, 1);
    ctx.strokeStyle = '#62E2DA';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6, 0, 28, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#FFF4D2';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-4, 0, 28, -1.05, 1.05);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (wave.kind === 'shockwave') {
    const sh = Math.max(12, wave.height ?? 28);
    ctx.fillStyle = '#8C6239';
    ctx.strokeStyle = '#F2C16B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wave.x - 24, wave.y);
    ctx.lineTo(wave.x - 10, wave.y - sh * 0.85);
    ctx.lineTo(wave.x, wave.y - sh);
    ctx.lineTo(wave.x + dir * 18, wave.y - sh * 0.55);
    ctx.lineTo(wave.x + 26, wave.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (wave.kind === 'eclipse') {
    const g = ctx.createRadialGradient(wave.x, wave.y - h * 0.5, 4, wave.x, wave.y - h * 0.5, 52);
    g.addColorStop(0, 'rgba(30, 12, 24, 0.92)');
    g.addColorStop(0.55, 'rgba(218, 58, 46, 0.72)');
    g.addColorStop(0.85, 'rgba(245, 190, 92, 0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y - h * 0.5, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F2C16B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y - h * 0.5, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#180A16';
    ctx.beginPath();
    ctx.arc(wave.x, wave.y - h * 0.5, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const g = ctx.createRadialGradient(wave.x, wave.y - h * 0.4, 4, wave.x, wave.y - h * 0.4, 48);
  g.addColorStop(0, 'rgba(255, 224, 132, 0.92)');
  g.addColorStop(0.5, 'rgba(235, 108, 30, 0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(wave.x, wave.y - h * 0.4, 48, 0, Math.PI * 2);
  ctx.fill();

  drawFlame(ctx, wave.x, wave.y, 18, h, time * 1.4 + wave.id);
  drawFlame(ctx, wave.x - dir * 14, wave.y, 12, h * 0.65, time * 1.7 + wave.id + 1);
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    const ratio = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.alpha * ratio;
    if (pt.glow) {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }
}

function drawWorldPrompt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  time: number,
): void {
  const py = y - 16 + Math.sin(time * 4.5) * 2.5;
  ctx.save();
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  const w = ctx.measureText(text).width + 20;
  ctx.fillStyle = 'rgba(20, 14, 10, 0.88)';
  ctx.strokeStyle = 'rgba(217, 138, 43, 0.72)';
  ctx.lineWidth = 1;
  roundRect(ctx, x - w / 2, py - 14, w, 26, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F5ECE0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, py - 1);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCrackedWall(ctx: CanvasRenderingContext2D, stage: StageDef, cw: CrackedWallState): void {
  const { wx: x, wy: y } = cw;
  ctx.save();
  ctx.fillStyle = stage.palette.stoneBase;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = stage.palette.stoneLight;
  ctx.fillRect(x, y, TILE, 5);
  ctx.strokeStyle = '#140C07';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 14, y);
  ctx.lineTo(x + 30, y + 28);
  ctx.lineTo(x + 20, y + 54);
  ctx.lineTo(x + 36, y + TILE);
  ctx.moveTo(x + 30, y + 28);
  ctx.lineTo(x + 58, y + 40);
  ctx.lineTo(x + 68, y + 66);
  ctx.stroke();
  // Subtle amber shimmer seeping through fracture
  ctx.strokeStyle = 'rgba(242, 193, 107, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 28);
  ctx.lineTo(x + 58, y + 40);
  ctx.stroke();
  ctx.restore();
}

function drawMovingPlatform(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  plat: MovingPlatformState,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8,5,3,0.45)';
  ctx.fillRect(plat.x, plat.y + plat.h, plat.w, 8);
  const g = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
  g.addColorStop(0, stage.palette.stoneLight);
  g.addColorStop(1, stage.palette.stoneDark);
  ctx.fillStyle = g;
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
  ctx.fillStyle = '#D99B4E';
  ctx.fillRect(plat.x, plat.y, plat.w, 5);
  ctx.fillStyle = stage.palette.trim;
  ctx.fillRect(plat.x + 8, plat.y + 11, plat.w - 16, 4);
  // Bronze chain rivets
  ctx.fillStyle = '#E8C27A';
  ctx.beginPath();
  ctx.arc(plat.x + 12, plat.y + 14, 3, 0, Math.PI * 2);
  ctx.arc(plat.x + plat.w - 12, plat.y + 14, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPushBlock(ctx: CanvasRenderingContext2D, blk: PushBlockState): void {
  ctx.save();
  const g = ctx.createLinearGradient(blk.x, blk.y, blk.x, blk.y + blk.h);
  g.addColorStop(0, '#7E6248');
  g.addColorStop(0.5, '#543F2D');
  g.addColorStop(1, '#2B1F16');
  ctx.fillStyle = g;
  ctx.fillRect(blk.x, blk.y, blk.w, blk.h);
  ctx.strokeStyle = '#C99646';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(blk.x + 3, blk.y + 3, blk.w - 6, blk.h - 6);
  // Carved diamond counterweight glyph
  const cx = blk.x + blk.w / 2;
  const cy = blk.y + blk.h / 2;
  ctx.fillStyle = '#38B2AC';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 11, cy);
  ctx.lineTo(cx, cy + 11);
  ctx.lineTo(cx - 11, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPendulum(ctx: CanvasRenderingContext2D, pen: PendulumState): void {
  ctx.save();
  // Ceiling bronze mount
  ctx.fillStyle = '#3B2B20';
  ctx.beginPath();
  ctx.arc(pen.pivotX, pen.pivotY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C99646';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Iron rod
  ctx.strokeStyle = '#524943';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pen.pivotX, pen.pivotY);
  ctx.lineTo(pen.bobX, pen.bobY);
  ctx.stroke();

  // Gleaming crescent scimitar axe blade
  ctx.translate(pen.bobX, pen.bobY);
  ctx.rotate(-pen.angle);
  const g = ctx.createLinearGradient(-46, -16, 46, 26);
  g.addColorStop(0, '#9E958D');
  g.addColorStop(0.5, '#F5EFE8');
  g.addColorStop(1, '#857C74');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -10, 44, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.quadraticCurveTo(0, 12, -31, 21);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#D9A046';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, ar: ArrowProjectile): void {
  ctx.save();
  ctx.translate(ar.x, ar.y);
  ctx.rotate(Math.atan2(ar.vy, ar.vx));
  ctx.strokeStyle = ar.fromPlayer ? '#88F2EA' : '#F2DEC8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();
  ctx.fillStyle = ar.fromPlayer ? '#62E2DA' : '#E05252';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(5, -3.5);
  ctx.lineTo(5, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniMap(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const rooms = data.rooms;
  if (rooms.length === 0) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const r of rooms) {
    if (r.rx < minX) minX = r.rx;
    if (r.rx > maxX) maxX = r.rx;
    if (r.ry < minY) minY = r.ry;
    if (r.ry > maxY) maxY = r.ry;
  }
  const cellW = 24;
  const cellH = 14;
  const gap = 3;
  const pad = 8;
  const boxW = (maxX - minX + 1) * (cellW + gap) - gap + pad * 2;
  const boxH = (maxY - minY + 1) * (cellH + gap) - gap + pad * 2;
  const ox = ROOM_W - boxW - 14;
  const oy = 14;

  ctx.save();
  ctx.fillStyle = 'rgba(18, 12, 9, 0.72)';
  ctx.strokeStyle = 'rgba(130, 98, 66, 0.65)';
  ctx.lineWidth = 1;
  roundRect(ctx, ox, oy, boxW, boxH, 5);
  ctx.fill();
  ctx.stroke();

  for (const r of rooms) {
    const key = roomKeyOf(r.rx, r.ry);
    const isCur = r === data.currentRoom;
    const visited = data.visitedRooms.has(key);
    const rx = ox + pad + (r.rx - minX) * (cellW + gap);
    const ry = oy + pad + (r.ry - minY) * (cellH + gap);

    ctx.fillStyle = isCur
      ? '#D98A2B'
      : visited
        ? r.isThroneRoom
          ? '#6E2622'
          : '#4E3B2E'
        : 'rgba(54, 41, 32, 0.45)';
    ctx.fillRect(rx, ry, cellW, cellH);
    ctx.strokeStyle = isCur ? '#FFF2D6' : '#785E48';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, ry, cellW, cellH);

    // Dot if room has an uncollected relic or unbroken cracked wall (revealed early with captain_intel)
    const hasRelic = data.pickups.some(
      (pk) =>
        pk.kind === 'relic' &&
        !pk.collected &&
        Math.floor(pk.wx / ROOM_W) === r.rx &&
        Math.floor(pk.wy / ROOM_H) === r.ry,
    );
    const hasSecretWall = data.crackedWalls.some(
      (cw) => !cw.broken && cw.rx === r.rx && cw.ry === r.ry,
    );
    if ((visited && hasRelic) || (data.revealSecretMap && (hasRelic || hasSecretWall))) {
      ctx.fillStyle = hasRelic ? '#F5C45E' : '#62E2DA';
      ctx.beginPath();
      ctx.arc(rx + cellW - 4, ry + 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (data.revealSecretMap && !visited) {
        ctx.strokeStyle = 'rgba(98, 226, 218, 0.72)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, cellW - 1, cellH - 1);
      }
    }
  }
  ctx.restore();
}

function drawMirrorBeam(ctx: CanvasRenderingContext2D, beam: MirrorBeamState, time: number): void {
  ctx.save();
  // Brass emitter mount
  ctx.fillStyle = '#4A3A28';
  ctx.strokeStyle = '#E5B454';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beam.emitterX, beam.emitterY, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = beam.phase === 'active' ? '#FFF4C8' : beam.phase === 'telegraph' ? '#62E2DA' : '#2C3852';
  ctx.beginPath();
  ctx.arc(beam.emitterX, beam.emitterY, 6, 0, Math.PI * 2);
  ctx.fill();

  if (beam.phase === 'telegraph') {
    const alpha = 0.28 + beam.intensity * 0.5;
    ctx.strokeStyle = `rgba(130, 232, 228, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2 + beam.intensity * 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(beam.emitterX, beam.emitterY);
    ctx.lineTo(beam.endX, beam.endY);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (beam.phase === 'active') {
    const pulse = 0.85 + Math.sin(time * 26) * 0.15;
    ctx.strokeStyle = `rgba(248, 198, 92, ${(0.36 * pulse).toFixed(3)})`;
    ctx.lineWidth = 26 * pulse;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(beam.emitterX, beam.emitterY);
    ctx.lineTo(beam.endX, beam.endY);
    ctx.stroke();

    ctx.strokeStyle = '#FFF6D6';
    ctx.lineWidth = 10 * pulse;
    ctx.beginPath();
    ctx.moveTo(beam.emitterX, beam.emitterY);
    ctx.lineTo(beam.endX, beam.endY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEmberVent(ctx: CanvasRenderingContext2D, vent: EmberVentState, time: number): void {
  ctx.save();
  const baseY = vent.wy + TILE;
  // Recessed iron grate flush with floor
  ctx.fillStyle = '#1D1412';
  ctx.fillRect(vent.wx + 10, baseY - 6, TILE - 20, 8);
  ctx.strokeStyle = vent.phase === 'erupting' ? '#FF9438' : '#7D5236';
  ctx.lineWidth = 2;
  ctx.strokeRect(vent.wx + 10, baseY - 6, TILE - 20, 8);
  for (let gx = vent.wx + 22; gx < vent.wx + TILE - 14; gx += 12) {
    ctx.beginPath();
    ctx.moveTo(gx, baseY - 6);
    ctx.lineTo(gx, baseY + 2);
    ctx.stroke();
  }

  if (vent.phase === 'smoking') {
    const alpha = 0.18 + vent.intensity * 0.42;
    const h = Math.max(12, vent.height * (0.28 + vent.intensity * 0.3));
    const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    g.addColorStop(0, 'rgba(255, 130, 52, 0)');
    g.addColorStop(1, `rgba(255, 118, 42, ${alpha.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(vent.wx + 16, baseY - h, TILE - 32, h);
  } else if (vent.phase === 'erupting') {
    const wobble = Math.sin(time * 30 + vent.wx) * 4;
    const h = Math.max(24, vent.height + wobble);
    const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    g.addColorStop(0, 'rgba(255, 224, 130, 0)');
    g.addColorStop(0.25, 'rgba(255, 132, 36, 0.72)');
    g.addColorStop(1, 'rgba(255, 232, 162, 0.92)');
    ctx.fillStyle = g;
    ctx.fillRect(vent.wx + 14, baseY - h, TILE - 28, h);

    ctx.fillStyle = 'rgba(255, 248, 212, 0.85)';
    ctx.fillRect(vent.wx + 28, baseY - h * 0.85, TILE - 56, h * 0.85);
  }
  ctx.restore();
}

function drawDialogueTrigger(
  ctx: CanvasRenderingContext2D,
  trig: DialogueTriggerState,
  time: number,
): void {
  ctx.save();
  const cx = trig.wx + TILE / 2;
  const feetY = trig.wy + TILE;
  const cloakColor =
    trig.id === 'dlg_astronomer'
      ? '#2A3F6E'
      : trig.id === 'dlg_courier'
        ? '#8F4D26'
        : trig.id === 'dlg_confessor'
          ? '#3B1E28'
          : '#2A5B5B';

  ctx.globalAlpha = trig.completed ? 0.58 : 1;
  // Soft ground shadow
  ctx.fillStyle = 'rgba(8, 5, 3, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, feetY, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloaked NPC figure
  ctx.fillStyle = cloakColor;
  ctx.beginPath();
  ctx.moveTo(cx - 15, feetY);
  ctx.lineTo(cx - 10, feetY - 56);
  ctx.lineTo(cx + 10, feetY - 56);
  ctx.lineTo(cx + 16, feetY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#D9A84E';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Head & turban/hood
  ctx.fillStyle = '#C48D66';
  ctx.beginPath();
  ctx.arc(cx, feetY - 64, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cloakColor;
  ctx.beginPath();
  ctx.ellipse(cx, feetY - 70, 10.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle floating golden diamond above uncompleted dialogue NPCs
  if (!trig.completed) {
    const bob = Math.sin(time * 4 + trig.wx * 0.03) * 3;
    const dy = feetY - 94 + bob;
    ctx.fillStyle = '#F5C45E';
    ctx.strokeStyle = '#2A1B10';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, dy - 7);
    ctx.lineTo(cx + 6, dy);
    ctx.lineTo(cx, dy + 7);
    ctx.lineTo(cx - 6, dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawNaphthaFlask(ctx: CanvasRenderingContext2D, fl: NaphthaFlask, time: number): void {
  ctx.save();
  ctx.translate(fl.x, fl.y);
  ctx.rotate(time * 10 + fl.id);
  ctx.fillStyle = '#D96B27';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFE29A';
  ctx.beginPath();
  ctx.arc(0, -1, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5C3118';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawFirePatch(ctx: CanvasRenderingContext2D, fp: FirePatch, time: number): void {
  ctx.save();
  const fade = Math.min(1, Math.max(0, (fp.maxLife - fp.life) / 0.5));
  ctx.globalAlpha = fade;
  const g = ctx.createLinearGradient(0, fp.y - 26, 0, fp.y + 4);
  g.addColorStop(0, 'rgba(255, 198, 86, 0)');
  g.addColorStop(0.6, 'rgba(242, 104, 28, 0.78)');
  g.addColorStop(1, 'rgba(255, 224, 130, 0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(fp.x, fp.y - 22, fp.w, 24);
  const count = Math.max(3, Math.floor(fp.w / 24));
  for (let i = 0; i < count; i++) {
    const fx = fp.x + (i + 0.5) * (fp.w / count);
    const fh = 18 + Math.sin(time * 18 + i * 2.1 + fp.id) * 6;
    drawFlame(ctx, fx, fp.y, 9, fh, time * 1.5 + i + fp.id);
  }
  ctx.restore();
}

function drawFallingKeystone(ctx: CanvasRenderingContext2D, ks: FallingKeystone, time: number): void {
  ctx.save();
  if (!ks.falling) {
    // Dashed dust column telegraph from ceiling to target floor
    const pulse = 0.4 + Math.sin(time * 18) * 0.25;
    ctx.strokeStyle = `rgba(242, 168, 92, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(ks.x + ks.w / 2, ks.y + ks.h);
    ctx.lineTo(ks.x + ks.w / 2, ks.targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    // Target floor warning shadow
    ctx.fillStyle = `rgba(218, 68, 48, ${(0.32 + pulse * 0.35).toFixed(3)})`;
    ctx.fillRect(ks.x, ks.targetY - 5, ks.w, 6);
  }
  // Carved basalt keystone block
  ctx.fillStyle = '#3B2F34';
  ctx.fillRect(ks.x, ks.y, ks.w, ks.h);
  ctx.strokeStyle = ks.falling ? '#F2A04A' : '#8C705B';
  ctx.lineWidth = 2;
  ctx.strokeRect(ks.x + 1, ks.y + 1, ks.w - 2, ks.h - 2);
  ctx.restore();
}

function drawWindOverlay(ctx: CanvasRenderingContext2D, wind: WindState, time: number): void {
  ctx.save();
  const isGust = wind.phase === 'gust';
  const alpha = isGust ? 0.28 * wind.intensity : 0.14 * wind.intensity;
  const count = isGust ? 28 : 12;
  const speed = isGust ? 920 : 480;
  ctx.strokeStyle = isGust
    ? `rgba(248, 220, 172, ${alpha.toFixed(3)})`
    : `rgba(232, 206, 166, ${alpha.toFixed(3)})`;
  ctx.lineWidth = isGust ? 2.2 : 1.3;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const rawX = i * 193 + wind.dir * time * (speed + (i % 4) * 140);
    const x = ((rawX % (ROOM_W + 260)) + (ROOM_W + 260)) % (ROOM_W + 260) - 130;
    const y = ((i * 107 + Math.sin(time * 4 + i) * 14) % ROOM_H + ROOM_H) % ROOM_H;
    const len = isGust ? 120 + (i % 3) * 44 : 64 + (i % 3) * 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x + wind.dir * len, y);
  }
  ctx.stroke();
  ctx.restore();
}

// Keep unused reference guard clean
export const _PLAYER_H_REF = PLAYER_H;
