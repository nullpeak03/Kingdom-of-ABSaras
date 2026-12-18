import {
  BATTLE_GROUND_Y,
  BATTLE_W,
  ENEMY_GATE_X,
  PLAYER_GATE_X,
  type BattleCallout,
  type BattleCommander,
  type BattleDecal,
  type BattleKing,
  type BattleProjectile,
  type BattleUnit,
} from './battleEngine';
import type { BattleConfig, TerrainKind } from './conquestTypes';
import { ROOM_H, ROOM_W, type Particle } from './types';
import {
  drawBattleBackdropWeather,
  drawBattleForegroundWeather,
  drawTorchEmbers,
} from './weatherParticles';

export interface BattleRenderData {
  backdrop: HTMLImageElement | null;
  camX: number;
  shakeX: number;
  shakeY: number;
  time: number;
  config: BattleConfig;
  windAccelX: number;
  king: BattleKing;
  commander: BattleCommander;
  units: BattleUnit[];
  projectiles: BattleProjectile[];
  particles: Particle[];
  decals: BattleDecal[];
  callouts: BattleCallout[];
  playerGateHp: number;
  playerGateMaxHp: number;
  enemyGateHp: number;
  enemyGateMaxHp: number;
  rallyBuff: boolean;
  bannerText: string | null;
  bannerAlpha: number;
}

const TERRAIN_PALETTE: Record<
  TerrainKind,
  { veil: string; groundTop: string; groundMid: string; lip: string; skyTint: string }
> = {
  oasis: {
    veil: 'rgba(24, 15, 9, 0.24)',
    groundTop: '#8E6742',
    groundMid: '#5D4029',
    lip: '#C29364',
    skyTint: 'rgba(218, 152, 74, 0.08)',
  },
  coast: {
    veil: 'rgba(14, 24, 28, 0.3)',
    groundTop: '#8F7A5E',
    groundMid: '#594A39',
    lip: '#C6B192',
    skyTint: 'rgba(46, 139, 139, 0.16)',
  },
  mountain: {
    veil: 'rgba(22, 18, 26, 0.34)',
    groundTop: '#6C5D55',
    groundMid: '#433834',
    lip: '#9E8D83',
    skyTint: 'rgba(92, 68, 96, 0.14)',
  },
  foundry: {
    veil: 'rgba(28, 12, 8, 0.36)',
    groundTop: '#5E4335',
    groundMid: '#37251D',
    lip: '#A16847',
    skyTint: 'rgba(196, 78, 34, 0.16)',
  },
  steppe: {
    veil: 'rgba(16, 20, 30, 0.28)',
    groundTop: '#7D6A46',
    groundMid: '#4E412A',
    lip: '#B39B6D',
    skyTint: 'rgba(66, 108, 162, 0.15)',
  },
  imperial: {
    veil: 'rgba(30, 11, 14, 0.34)',
    groundTop: '#7C5840',
    groundMid: '#4C3325',
    lip: '#C99864',
    skyTint: 'rgba(166, 38, 52, 0.18)',
  },
  desert_ruin: {
    veil: 'rgba(30, 18, 10, 0.28)',
    groundTop: '#9A7248',
    groundMid: '#63462C',
    lip: '#D2A670',
    skyTint: 'rgba(218, 152, 74, 0.12)',
  },
  garden: {
    veil: 'rgba(12, 26, 20, 0.28)',
    groundTop: '#567B48',
    groundMid: '#364F2E',
    lip: '#88B474',
    skyTint: 'rgba(72, 152, 108, 0.14)',
  },
  snow: {
    veil: 'rgba(16, 24, 34, 0.28)',
    groundTop: '#B8C9D8',
    groundMid: '#7A8E9E',
    lip: '#E6F0F8',
    skyTint: 'rgba(130, 180, 224, 0.14)',
  },
};

export function renderBattle(ctx: CanvasRenderingContext2D, d: BattleRenderData): void {
  ctx.save();
  const pal = TERRAIN_PALETTE[d.config.terrain];

  // 1. Sky & painted desert siege backdrop with smooth parallax
  const sky = ctx.createLinearGradient(0, 0, 0, ROOM_H);
  sky.addColorStop(0, '#2B1B18');
  sky.addColorStop(0.55, '#6B3E2B');
  sky.addColorStop(1, '#2B1D14');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  if (d.backdrop && d.backdrop.complete && d.backdrop.naturalWidth > 0) {
    const drawW = ROOM_W * 1.35;
    const drawH = ROOM_H;
    const maxShift = drawW - ROOM_W;
    const ratio = d.camX / Math.max(1, BATTLE_W - ROOM_W);
    ctx.drawImage(d.backdrop, -ratio * maxShift, 0, drawW, drawH);
  }

  // Regional terrain tint + warm contrast veil
  ctx.fillStyle = pal.skyTint;
  ctx.fillRect(0, 0, ROOM_W, BATTLE_GROUND_Y);
  ctx.fillStyle = pal.veil;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  // 1b. Distant parallax weather & regional terrain ambience (behind fortresses/troops)
  drawBattleBackdropWeather(
    ctx,
    d.config.weather,
    d.config.terrain,
    ROOM_W,
    ROOM_H,
    BATTLE_GROUND_Y,
    d.camX,
    d.windAccelX,
    d.time,
  );

  // 2. World space
  ctx.save();
  ctx.translate(Math.round(-d.camX + d.shakeX), Math.round(d.shakeY));

  // Battlefield ground
  const gGrad = ctx.createLinearGradient(0, BATTLE_GROUND_Y, 0, ROOM_H);
  gGrad.addColorStop(0, pal.groundTop);
  gGrad.addColorStop(0.2, pal.groundMid);
  gGrad.addColorStop(1, '#1A110C');
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, BATTLE_GROUND_Y, BATTLE_W, ROOM_H - BATTLE_GROUND_Y);

  // Horizon lip highlight & subtle stone pebbles
  ctx.fillStyle = pal.lip;
  ctx.fillRect(0, BATTLE_GROUND_Y, BATTLE_W, 4);
  ctx.fillStyle = 'rgba(24, 15, 10, 0.35)';
  for (let x = 60; x < BATTLE_W; x += 110) {
    ctx.fillRect(x, BATTLE_GROUND_Y + 18 + ((x * 7) % 34), 28, 4);
    ctx.fillRect(x + 48, BATTLE_GROUND_Y + 42 + ((x * 13) % 28), 18, 3);
  }

  // Midfield lane marker stones
  ctx.fillStyle = 'rgba(235, 188, 122, 0.3)';
  for (let x = 400; x <= BATTLE_W - 400; x += 400) {
    ctx.fillRect(x - 2, BATTLE_GROUND_Y - 12, 4, 12);
  }

  // Scorched craters on ground (drawn under units)
  for (const dc of d.decals) {
    if (dc.kind !== 'crater') continue;
    const alpha = Math.min(1, (dc.maxAge - dc.age) / 4);
    ctx.save();
    ctx.globalAlpha = 0.68 * alpha;
    ctx.fillStyle = '#18100B';
    ctx.beginPath();
    ctx.ellipse(dc.x, dc.y + 4, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 120, 48, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Player & Enemy Fortress Gates
  drawFortress(
    ctx,
    PLAYER_GATE_X,
    'player',
    '#D98A2B',
    '#B8292F',
    d.playerGateHp / Math.max(1, d.playerGateMaxHp),
    false,
    d.time,
    d.windAccelX,
    d.config.weather === 'dusk_rain',
  );
  drawFortress(
    ctx,
    ENEMY_GATE_X,
    'enemy',
    d.config.bannerColor,
    d.config.accentColor,
    d.enemyGateHp / Math.max(1, d.enemyGateMaxHp),
    d.config.isDefense,
    d.time,
    d.windAccelX,
    d.config.weather === 'dusk_rain',
  );

  // Fallen slumped soldier decals (behind active combatants)
  for (const dc of d.decals) {
    if (dc.kind !== 'fallen') continue;
    if (dc.x < d.camX - 80 || dc.x > d.camX + ROOM_W + 80) continue;
    const fade = Math.min(1, (dc.maxAge - dc.age) / 3.5);
    ctx.save();
    ctx.globalAlpha = 0.72 * fade;
    ctx.translate(dc.x, dc.y - 2);
    ctx.rotate(dc.angle);
    // Cloak/armor silhouette
    ctx.fillStyle = dc.side === 'player' ? '#5E5146' : '#352522';
    ctx.fillRect(-18, -8, 34, 8);
    ctx.fillStyle = dc.side === 'player' ? '#7E2A2B' : d.config.bannerColor;
    ctx.fillRect(-6, -9, 10, 6);
    // Dropped shield or spear shaft
    ctx.strokeStyle = '#9C8A78';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.lineTo(14, -10);
    ctx.stroke();
    ctx.restore();
  }

  // Units
  for (const u of d.units) {
    if (u.x + u.w < d.camX - 100 || u.x > d.camX + ROOM_W + 100) continue;
    drawUnit(ctx, u, d.config.bannerColor, d.config.accentColor, d.rallyBuff && u.side === 'player', d.time);
  }

  // Rival Commander
  if (d.commander.active && d.commander.hp > 0) {
    drawCommander(ctx, d.commander, d.config.bannerColor, d.config.accentColor, d.time);
  }

  // The King of ABSaras
  if (d.king.downTimer <= 0) {
    drawKing(ctx, d.king, d.time, d.rallyBuff);
  }

  // Pinned arrows in ground or gates
  for (const dc of d.decals) {
    if (dc.kind !== 'arrow') continue;
    if (dc.x < d.camX - 40 || dc.x > d.camX + ROOM_W + 40) continue;
    const fade = Math.min(1, (dc.maxAge - dc.age) / 3);
    ctx.save();
    ctx.globalAlpha = 0.78 * fade;
    ctx.translate(dc.x, dc.y);
    ctx.rotate(dc.angle);
    ctx.strokeStyle = dc.side === 'player' ? '#D9C08B' : '#BFA392';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Projectiles
  for (const pr of d.projectiles) {
    if (pr.kind === 'arrow') {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(Math.atan2(pr.vy, pr.vx));
      ctx.strokeStyle = pr.flaming ? '#FFE39E' : pr.side === 'player' ? '#FFE4A0' : '#E8C5B0';
      ctx.lineWidth = pr.flaming ? 2.8 : 2.2;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
      ctx.fillStyle = pr.flaming ? '#FF8A2B' : pr.side === 'player' ? '#F2C14E' : '#D94B4B';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(4, -3.5);
      ctx.lineTo(4, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#3B302A';
      ctx.strokeStyle = '#9A7C62';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(248, 152, 52, 0.85)';
      ctx.beginPath();
      ctx.arc(pr.x - pr.vx * 0.015, pr.y - pr.vy * 0.015, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Particles
  for (const pt of d.particles) {
    const ratio = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.alpha * ratio;
    if (pt.glow) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  // Floating combat callouts
  for (const co of d.callouts) {
    const alpha = Math.max(0, 1 - co.life / co.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#120C08';
    ctx.fillText(co.text, co.x + 1, co.y + 1);
    ctx.fillStyle = co.color;
    ctx.fillText(co.text, co.x, co.y);
    ctx.restore();
  }

  ctx.restore(); // end world

  // 3. Foreground dynamic weather & regional particle overlay (screen space)
  drawBattleForegroundWeather(
    ctx,
    d.config.weather,
    d.config.terrain,
    ROOM_W,
    ROOM_H,
    BATTLE_GROUND_Y,
    d.camX,
    d.windAccelX,
    d.time,
  );

  // 4. Compact battlefield tactical radar bar along the bottom edge of the canvas
  drawBattleRadar(ctx, d);

  // 5. Dramatic banner announcement
  if (d.bannerText && d.bannerAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = d.bannerAlpha;
    const g = ctx.createLinearGradient(0, 116, 0, 206);
    g.addColorStop(0, 'rgba(16, 10, 8, 0)');
    g.addColorStop(0.5, 'rgba(16, 10, 8, 0.78)');
    g.addColorStop(1, 'rgba(16, 10, 8, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 116, ROOM_W, 90);
    ctx.font = '600 30px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#F5ECE0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.bannerText, ROOM_W / 2, 161);
    ctx.restore();
  }

  ctx.restore();
}

function drawFortress(
  ctx: CanvasRenderingContext2D,
  cx: number,
  side: 'player' | 'enemy',
  banner: string,
  accent: string,
  hpRatio: number,
  isCamp: boolean,
  time: number,
  windAccelX: number,
  rainTorch: boolean,
): void {
  const y = BATTLE_GROUND_Y;
  ctx.save();
  if (isCamp) {
    ctx.fillStyle = banner;
    ctx.beginPath();
    ctx.moveTo(cx - 58, y);
    ctx.lineTo(cx - 46, y - 108);
    ctx.lineTo(cx, y - 175);
    ctx.lineTo(cx + 46, y - 108);
    ctx.lineTo(cx + 58, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#18100C';
    ctx.beginPath();
    ctx.moveTo(cx - 24, y);
    ctx.lineTo(cx - 24, y - 62);
    ctx.quadraticCurveTo(cx, y - 92, cx + 24, y - 62);
    ctx.lineTo(cx + 24, y);
    ctx.closePath();
    ctx.fill();
  } else {
    const w = 112;
    const h = 270;
    const base = side === 'player' ? '#5E4632' : '#45342F';
    const rim = side === 'player' ? '#B98E62' : '#8E7368';
    ctx.fillStyle = base;
    ctx.fillRect(cx - w / 2, y - h, w, h);
    ctx.strokeStyle = '#1C130E';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - w / 2, y - h, w, h);

    // Battlements
    ctx.fillStyle = rim;
    for (let bx = cx - w / 2; bx < cx + w / 2; bx += 22) {
      ctx.fillRect(bx, y - h - 16, 14, 16);
    }

    // Tiny rampart archer silhouette perched on intact gate
    if (hpRatio > 0.1) {
      const ax = side === 'player' ? cx + 26 : cx - 26;
      const ay = y - h;
      ctx.fillStyle = side === 'player' ? '#E5D7C3' : '#2C201C';
      ctx.fillRect(ax - 4, ay - 22, 8, 16);
      ctx.beginPath();
      ctx.arc(ax, ay - 26, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pointed arch gate
    const gx = side === 'player' ? cx + 18 : cx - 18;
    ctx.fillStyle = hpRatio > 0.2 ? '#2B1F19' : '#120C08';
    ctx.beginPath();
    ctx.moveTo(gx - 28, y);
    ctx.lineTo(gx - 28, y - 96);
    ctx.quadraticCurveTo(gx, y - 142, gx + 28, y - 96);
    ctx.lineTo(gx + 28, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C99646';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Warm torchlight pool during twilight squalls
    if (rainTorch) {
      const tg = ctx.createRadialGradient(gx, y - 110, 6, gx, y - 110, 120);
      tg.addColorStop(0, 'rgba(255, 178, 72, 0.34)');
      tg.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(gx, y - 110, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawTorchEmbers(ctx, gx, y - 108, time, side === 'player' ? 11.3 : 47.7, 4);
      ctx.restore();
    }

    // Structural damage cracks
    if (hpRatio < 0.72) {
      ctx.strokeStyle = '#120B07';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 20, y - 190);
      ctx.lineTo(cx + 4, y - 150);
      ctx.lineTo(cx - 12, y - 115);
      if (hpRatio < 0.42) {
        ctx.moveTo(cx + 18, y - 220);
        ctx.lineTo(cx - 6, y - 180);
        ctx.lineTo(cx + 22, y - 140);
      }
      ctx.stroke();
    }

    // Flickering flames when heavily damaged
    if (hpRatio < 0.55) {
      const fCount = hpRatio < 0.28 ? 3 : 2;
      for (let i = 0; i < fCount; i++) {
        const fx = cx - 26 + i * 24;
        const fy = y - 126 - (i % 2) * 32;
        const fh = 18 + Math.sin(time * 16 + i * 2) * 7;
        ctx.fillStyle = 'rgba(255, 118, 28, 0.85)';
        ctx.beginPath();
        ctx.moveTo(fx - 9, fy);
        ctx.quadraticCurveTo(fx, fy - fh, fx + 9, fy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 224, 112, 0.9)';
        ctx.beginPath();
        ctx.moveTo(fx - 4, fy);
        ctx.quadraticCurveTo(fx, fy - fh * 0.62, fx + 4, fy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < fCount; i++) {
        const fx = cx - 26 + i * 24;
        const fy = y - 126 - (i % 2) * 32;
        drawTorchEmbers(ctx, fx, fy - 6, time, (side === 'player' ? 73 : 131) + i * 19.3, 3);
      }
      ctx.restore();
    }
  }

  // Fluttering banner responding to actual battlefield wind
  const windDir = Math.abs(windAccelX) > 40 ? Math.sign(windAccelX) : side === 'player' ? 1 : -1;
  const flutterAmp = Math.abs(windAccelX) > 100 ? 10 : 6;
  const sway = Math.sin(time * (Math.abs(windAccelX) > 100 ? 6.5 : 3.8) + (side === 'player' ? 0 : 2)) * flutterAmp;
  const poleTop = isCamp ? y - 228 : y - 340;
  ctx.strokeStyle = '#D9A760';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, isCamp ? y - 175 : y - 286);
  ctx.lineTo(cx, poleTop);
  ctx.stroke();

  ctx.fillStyle = banner;
  ctx.beginPath();
  ctx.moveTo(cx, poleTop + 4);
  ctx.lineTo(cx + windDir * 56, poleTop + 14 + sway);
  ctx.lineTo(cx + windDir * 44, poleTop + 26 + sway * 0.7);
  ctx.lineTo(cx + windDir * 56, poleTop + 38 + sway);
  ctx.lineTo(cx, poleTop + 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // In-world gate HP bar
  const bw = 110;
  const by = isCamp ? y - 196 : y - 308;
  ctx.fillStyle = 'rgba(14, 10, 8, 0.85)';
  ctx.fillRect(cx - bw / 2, by, bw, 8);
  ctx.fillStyle = side === 'player' ? '#D98A2B' : '#C93B3B';
  ctx.fillRect(cx - bw / 2 + 1, by + 1, (bw - 2) * Math.max(0, Math.min(1, hpRatio)), 6);

  ctx.restore();
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  u: BattleUnit,
  enemyBanner: string,
  enemyAccent: string,
  rallied: boolean,
  time: number,
): void {
  const cx = u.x + u.w / 2;
  const feetY = u.y + u.h;
  const primary = u.flashTimer > 0 ? '#FFF2D6' : u.side === 'player' ? '#E9DCC8' : enemyBanner;
  const trim = u.side === 'player' ? (rallied ? '#FFE07A' : '#D98A2B') : enemyAccent;
  const cloth = u.side === 'player' ? '#B8292F' : '#2A1D1B';

  ctx.save();
  ctx.translate(cx, feetY);
  if (u.routing) {
    ctx.globalAlpha = 0.82;
  }
  ctx.scale(u.facing, 1);

  if (u.unitClass === 'catapult') {
    ctx.fillStyle = '#4B2F1D';
    ctx.fillRect(-30, -26, 60, 14);
    ctx.fillStyle = '#331E12';
    ctx.beginPath();
    ctx.arc(-18, -10, 11, 0, Math.PI * 2);
    ctx.arc(18, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8F6A44';
    ctx.lineWidth = 2;
    ctx.stroke();
    const armAngle = u.attackAnim > 0 ? -0.35 : -1.85;
    ctx.save();
    ctx.translate(2, -26);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#6B452A';
    ctx.fillRect(-4, -38, 8, 40);
    ctx.fillStyle = trim;
    ctx.fillRect(-9, -46, 18, 10);
    ctx.restore();
  } else if (u.unitClass === 'cavalry') {
    const stride = Math.sin(u.walkPhase) * 8;
    // Golden charge motion streak when at full lance gallop
    if (u.chargeSpeed >= 0.72) {
      ctx.strokeStyle = 'rgba(242, 193, 107, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-28, -52);
      ctx.lineTo(-56, -52);
      ctx.moveTo(-22, -38);
      ctx.lineTo(-46, -38);
      ctx.stroke();
    }
    ctx.fillStyle = u.side === 'player' ? '#6E452B' : '#2E2320';
    ctx.fillRect(-24, -48, 48, 22);
    ctx.fillRect(14, -64, 14, 22);
    ctx.fillRect(20, -68, 12, 10);
    ctx.fillRect(-20 + stride * 0.5, -26, 6, 26);
    ctx.fillRect(-8 - stride * 0.5, -26, 6, 26);
    ctx.fillRect(8 + stride * 0.5, -26, 6, 26);
    ctx.fillRect(18 - stride * 0.5, -26, 6, 26);
    ctx.fillStyle = primary;
    ctx.fillRect(-8, -74, 16, 28);
    ctx.fillStyle = '#D49B72';
    ctx.beginPath();
    ctx.arc(0, -82, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cloth;
    ctx.fillRect(-7, -90, 14, 6);
    ctx.strokeStyle = '#E8DFD2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, -60);
    ctx.lineTo(44 + (u.attackAnim > 0 || u.chargeSpeed >= 0.72 ? 12 : 0), -62);
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(42, -62);
    ctx.lineTo(30, -54);
    ctx.lineTo(30, -68);
    ctx.closePath();
    ctx.fill();
  } else {
    const stride = Math.sin(u.walkPhase) * 6;
    ctx.fillStyle = '#2B201A';
    ctx.fillRect(-6 - stride * 0.4, -28, 6, 28);
    ctx.fillRect(2 + stride * 0.4, -28, 6, 28);
    ctx.fillStyle = primary;
    ctx.fillRect(-9, -56, 18, 30);
    ctx.fillStyle = cloth;
    ctx.fillRect(-9, -32, 18, 6);
    ctx.fillStyle = '#CFA07A';
    ctx.beginPath();
    ctx.arc(1, -64, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(1, -67, 8, Math.PI, Math.PI * 2);
    ctx.fill();

    if (u.unitClass === 'shieldbearer' && !u.routing) {
      ctx.fillStyle = u.braceTimer > 0 ? '#3E7278' : u.side === 'player' ? '#2A4E52' : '#3C2B26';
      ctx.fillRect(6, -62, 11, 50);
      ctx.strokeStyle = u.braceTimer > 0 ? '#AEECE8' : trim;
      ctx.lineWidth = u.braceTimer > 0 ? 3 : 2;
      ctx.strokeRect(6, -62, 11, 50);
    } else if (u.unitClass === 'archer' && !u.routing) {
      ctx.strokeStyle = '#C99B62';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(8, -46, 16, -1.1, 1.1);
      ctx.stroke();
    } else if (!u.routing) {
      ctx.save();
      ctx.translate(6, -46);
      ctx.rotate(u.attackAnim > 0 ? 0.55 : -0.65);
      ctx.strokeStyle = '#F2EDE6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(16, -2, 26, -8);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();

  // Tiny white fleeing pennant above routing soldier
  if (u.routing) {
    const wave = Math.sin(time * 14 + u.id) * 2;
    ctx.fillStyle = '#F5ECE0';
    ctx.fillRect(cx - 1, u.y - 22, 2, 12);
    ctx.fillRect(cx + 1, u.y - 22, 8, 5 + wave * 0.3);
  }

  // Tiny health bar only when damaged
  if (u.hp < u.maxHp) {
    const bw = Math.max(24, u.w - 4);
    ctx.fillStyle = 'rgba(14,10,8,0.8)';
    ctx.fillRect(cx - bw / 2, u.y - 10, bw, 4);
    ctx.fillStyle = u.side === 'player' ? '#58D68D' : '#E05252';
    ctx.fillRect(cx - bw / 2, u.y - 10, bw * Math.max(0, u.hp / u.maxHp), 4);
  }
}

function drawCommander(
  ctx: CanvasRenderingContext2D,
  c: BattleCommander,
  banner: string,
  accent: string,
  time: number,
): void {
  const cx = c.x + c.w / 2;
  const feetY = c.y + c.h;
  ctx.save();
  ctx.translate(cx, feetY);
  ctx.scale(c.facing * 1.25, 1.25);

  const stride = Math.sin(c.walkPhase) * 6;
  ctx.fillStyle = '#1E1512';
  ctx.fillRect(-8 - stride * 0.4, -32, 7, 32);
  ctx.fillRect(2 + stride * 0.4, -32, 7, 32);

  ctx.fillStyle = banner;
  ctx.beginPath();
  ctx.moveTo(-8, -64);
  ctx.lineTo(-22 - Math.sin(time * 5) * 4, -8);
  ctx.lineTo(-4, -12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = c.flashTimer > 0 ? '#FFF2D6' : banner;
  ctx.fillRect(-12, -66, 24, 36);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(-12, -66, 24, 36);

  ctx.fillStyle = '#C9946C';
  ctx.beginPath();
  ctx.arc(0, -76, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(0, -83, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(8, -52);
  ctx.rotate(c.windupTimer > 0 ? (c.windupIsSlam ? -2.25 : -1.9) : c.attackAnim > 0 ? 0.65 : -0.45);
  ctx.strokeStyle = '#FFE4A8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(22, -4, 38, -12);
  ctx.stroke();
  ctx.restore();

  if (c.windupTimer > 0) {
    ctx.fillStyle = c.windupIsSlam ? '#FF7B54' : '#FFF4C8';
    ctx.beginPath();
    ctx.arc(14, -84, (c.windupIsSlam ? 10 : 7) + Math.sin(time * 30) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawKing(
  ctx: CanvasRenderingContext2D,
  k: BattleKing,
  time: number,
  rallyBuff: boolean,
): void {
  if (k.sashPoints.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#B8292F';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(k.sashPoints[0].x, k.sashPoints[0].y);
    for (let i = 1; i < k.sashPoints.length; i++) ctx.lineTo(k.sashPoints[i].x, k.sashPoints[i].y);
    ctx.stroke();
    ctx.restore();
  }

  const cx = k.x + k.w / 2;
  const feetY = k.y + k.h;
  ctx.save();
  if (rallyBuff) {
    const g = ctx.createRadialGradient(cx, feetY - 48, 8, cx, feetY - 48, 66);
    g.addColorStop(0, 'rgba(255, 212, 110, 0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, feetY - 48, 66, 0, Math.PI * 2);
    ctx.fill();
  }
  if (k.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) ctx.globalAlpha = 0.55;

  ctx.translate(cx, feetY);
  ctx.scale(k.facing, 1);

  if (k.action === 'dodge') {
    ctx.translate(0, -28);
    ctx.rotate((k.actionTimer / 0.32) * Math.PI * 2);
    ctx.fillStyle = '#F2E7D5';
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B8292F';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const stride = k.action === 'run' ? Math.sin(k.animTime * 14) * 10 : 0;
  ctx.fillStyle = '#D8CBB8';
  ctx.fillRect(-7 - stride * 0.5, -42, 7, 42);
  ctx.fillRect(2 + stride * 0.5, -42, 7, 42);

  ctx.fillStyle = '#F5ECE0';
  ctx.fillRect(-11, -76, 22, 36);
  ctx.strokeStyle = '#D9A046';
  ctx.lineWidth = 2;
  ctx.strokeRect(-11, -76, 22, 36);
  ctx.fillStyle = '#B8292F';
  ctx.fillRect(-11, -46, 22, 8);

  ctx.fillStyle = '#D89E75';
  ctx.beginPath();
  ctx.arc(1, -86, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B130F';
  ctx.beginPath();
  ctx.arc(-1, -88, 9.5, Math.PI * 0.85, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = '#F2C14E';
  ctx.fillRect(-7, -95, 14, 4);

  ctx.save();
  ctx.translate(6, -62);
  const ang =
    k.action === 'slash'
      ? 0.3
      : k.action === 'parry'
        ? -1.65
        : k.action === 'plunge'
          ? 1.55
          : -0.45;
  ctx.rotate(ang);
  ctx.strokeStyle = '#FFF7EA';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(22, -4, 42, -11);
  ctx.stroke();
  ctx.restore();

  if (k.action === 'slash' && k.actionTimer >= 0.06 && k.actionTimer <= 0.22) {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.88)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(10, -56, 56, -1.0, 0.6);
    ctx.stroke();
  }
  if (k.action === 'parry') {
    ctx.strokeStyle = 'rgba(110, 238, 228, 0.82)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(18, -56, 34, -1.1, 0.95);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBattleRadar(ctx: CanvasRenderingContext2D, d: BattleRenderData): void {
  const rw = 420;
  const rh = 18;
  const rx = (ROOM_W - rw) / 2;
  const ry = ROOM_H - 34;

  ctx.save();
  ctx.fillStyle = 'rgba(14, 10, 8, 0.78)';
  ctx.strokeStyle = 'rgba(130, 98, 66, 0.7)';
  ctx.lineWidth = 1;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeRect(rx, ry, rw, rh);

  const toX = (wx: number) =>
    rx + 8 + ((wx - PLAYER_GATE_X) / (ENEMY_GATE_X - PLAYER_GATE_X)) * (rw - 16);

  const camLeft = toX(d.camX + PLAYER_GATE_X * 0.2);
  const camW = (ROOM_W / BATTLE_W) * (rw - 16);
  ctx.fillStyle = 'rgba(255, 235, 200, 0.09)';
  ctx.fillRect(Math.max(rx, camLeft), ry + 1, Math.min(camW, rw - 2), rh - 2);

  ctx.fillStyle = '#D98A2B';
  ctx.fillRect(rx + 2, ry + 3, 5, rh - 6);
  ctx.fillStyle = '#C93B3B';
  ctx.fillRect(rx + rw - 7, ry + 3, 5, rh - 6);

  for (const u of d.units) {
    ctx.fillStyle = u.routing ? '#F5ECE0' : u.side === 'player' ? '#62E2DA' : '#E06060';
    ctx.fillRect(toX(u.x) - 1.5, ry + 6, 3, 6);
  }
  if (d.commander.active && d.commander.hp > 0) {
    ctx.fillStyle = '#FFD24C';
    ctx.fillRect(toX(d.commander.x) - 2.5, ry + 4, 5, 10);
  }
  if (d.king.downTimer <= 0) {
    ctx.fillStyle = '#FFF6E0';
    ctx.beginPath();
    ctx.arc(toX(d.king.x), ry + rh / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
