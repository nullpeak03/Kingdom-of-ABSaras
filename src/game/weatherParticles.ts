import type { BackdropKey } from './assets';
import type { TerrainKind, WeatherKind } from './conquestTypes';

/** Fast deterministic pseudo-random in [0, 1). */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Positive modulo safe for negative timestamps (e.g. Sands of Time rewind) and camera positions. */
function wrap(v: number, span: number): number {
  return ((v % span) + span) % span;
}

/**
 * Background-layer dynamic weather & atmosphere particles rendered between the painted
 * platformer backdrop and the foreground tile architecture.
 */
export function drawStageBackdropWeather(
  ctx: CanvasRenderingContext2D,
  backdrop: BackdropKey,
  width: number,
  height: number,
  camX: number,
  camY: number,
  time: number,
  opts: { isSanctuary?: boolean; isThroneRoom?: boolean } = {},
): void {
  ctx.save();

  if (opts.isSanctuary) {
    // Serene golden dawn motes & soft diagonal sun-dust beams
    const beam = ctx.createLinearGradient(width * 0.25, 0, width * 0.85, height);
    beam.addColorStop(0, 'rgba(255, 224, 166, 0.10)');
    beam.addColorStop(0.5, 'rgba(242, 182, 108, 0.04)');
    beam.addColorStop(1, 'rgba(255, 224, 166, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#FFE7BA';
    for (let i = 0; i < 36; i++) {
      const h1 = hash(i * 3.1 + 11);
      const h2 = hash(i * 7.3 + 29);
      const x = wrap(h1 * width + time * (8 + h2 * 10) + Math.sin(time * 0.7 + i) * 18 - camX * 0.08, width);
      const y = wrap(h2 * height - time * (6 + h1 * 8) - camY * 0.06, height);
      ctx.globalAlpha = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(time * 1.9 + i * 2.1));
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + (i % 3) * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  switch (backdrop) {
    case 'cistern': {
      // Drifting damp subterranean mist ribbons
      for (let i = 0; i < 4; i++) {
        const my = height * (0.52 + i * 0.13) + Math.sin(time * 0.4 + i * 1.7) * 14;
        const drift = Math.sin(time * 0.22 + i * 2.4) * 90;
        const grad = ctx.createLinearGradient(0, my - 46, 0, my + 46);
        grad.addColorStop(0, 'rgba(136, 178, 176, 0)');
        grad.addColorStop(0.5, 'rgba(148, 186, 182, 0.075)');
        grad.addColorStop(1, 'rgba(136, 178, 176, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(drift - 120, my - 46, width + 240, 92);
      }
      // Fine pale cave spores & distant falling condensation droplets
      ctx.fillStyle = '#C6DFDC';
      for (let i = 0; i < 24; i++) {
        const h1 = hash(i * 5.7 + 3);
        const h2 = hash(i * 9.1 + 17);
        const x = wrap(h1 * width + time * (5 + h2 * 6) - camX * 0.08, width);
        const y = wrap(h2 * height - time * (3 + h1 * 4) + Math.sin(time * 1.1 + i) * 10 - camY * 0.08, height);
        ctx.globalAlpha = 0.09 + 0.14 * (0.5 + 0.5 * Math.sin(time * 1.8 + i));
        ctx.beginPath();
        ctx.arc(x, y, 1.1 + (i % 2) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(176, 214, 218, 0.22)';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const h1 = hash(i * 11.3 + 41);
        const speed = 260 + hash(i * 2.9) * 180;
        const x = wrap(h1 * width - camX * 0.12, width);
        const y = wrap(hash(i * 6.7) * height + time * speed, height + 40) - 20;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 12 + (i % 3) * 5);
      }
      ctx.stroke();
      break;
    }

    case 'colonnade': {
      // Sweeping distant desert sand haze & gusting diagonal wind streaks
      const gust = 0.72 + 0.28 * Math.sin(time * 0.55) * Math.cos(time * 0.23);
      const haze = ctx.createLinearGradient(0, height * 0.35, 0, height);
      haze.addColorStop(0, 'rgba(218, 168, 108, 0)');
      haze.addColorStop(1, `rgba(214, 158, 92, ${(0.085 * gust).toFixed(3)})`);
      ctx.fillStyle = haze;
      ctx.fillRect(0, height * 0.35, width, height * 0.65);

      ctx.strokeStyle = `rgba(238, 198, 142, ${(0.18 * gust).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 28; i++) {
        const spd = (190 + (i % 5) * 48) * gust;
        const x = wrap(hash(i * 4.3) * (width + 200) - time * spd - camX * 0.12, width + 200) - 100;
        const y = wrap(hash(i * 8.9) * height + time * (26 + (i % 3) * 8) - camY * 0.08, height);
        const len = 36 + (i % 4) * 18;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len, y + len * 0.14);
      }
      ctx.stroke();

      ctx.fillStyle = '#EED0A2';
      for (let i = 0; i < 26; i++) {
        const x = wrap(hash(i * 6.1 + 7) * width - time * (64 + (i % 4) * 18) - camX * 0.1, width);
        const y = wrap(hash(i * 10.3 + 2) * height + Math.sin(time * 1.4 + i) * 14 - camY * 0.08, height);
        ctx.globalAlpha = 0.12 + 0.16 * hash(i * 2.1);
        ctx.fillRect(x, y, 2, 1.5);
      }
      break;
    }

    case 'gardens': {
      // Cool twilight aqueduct mist & distant drifting cypress pollen/fireflies
      for (let i = 0; i < 3; i++) {
        const my = height * (0.62 + i * 0.12) + Math.sin(time * 0.35 + i * 2) * 12;
        const grad = ctx.createLinearGradient(0, my - 50, 0, my + 50);
        grad.addColorStop(0, 'rgba(98, 226, 218, 0)');
        grad.addColorStop(0.5, 'rgba(116, 208, 198, 0.065)');
        grad.addColorStop(1, 'rgba(98, 226, 218, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, my - 50, width, 100);
      }
      for (let i = 0; i < 26; i++) {
        const h1 = hash(i * 3.9 + 5);
        const h2 = hash(i * 8.1 + 19);
        const x = wrap(h1 * width + time * (11 + h2 * 10) + Math.sin(time * 0.8 + i * 1.6) * 24 - camX * 0.1, width);
        const y = wrap(h2 * height + Math.cos(time * 0.9 + i * 1.3) * 18 - time * 5 - camY * 0.08, height);
        const pulse = 0.5 + 0.5 * Math.sin(time * (2.2 + h1 * 1.8) + i * 3.1);
        const isFirefly = i % 3 === 0;
        ctx.fillStyle = isFirefly ? '#9CF5E6' : '#DCEBD8';
        ctx.globalAlpha = (isFirefly ? 0.22 : 0.1) + pulse * (isFirefly ? 0.32 : 0.12);
        ctx.beginPath();
        ctx.arc(x, y, isFirefly ? 1.8 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'foundry': {
      // Lower furnace heat glow & billowing dark ash/soot flakes
      const pulse = 0.88 + 0.12 * Math.sin(time * 2.1);
      const glow = ctx.createLinearGradient(0, height * 0.52, 0, height);
      glow.addColorStop(0, 'rgba(232, 92, 28, 0)');
      glow.addColorStop(1, `rgba(236, 98, 30, ${(0.18 * pulse).toFixed(3)})`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, height * 0.52, width, height * 0.48);

      // Rising background embers (soft, warm)
      for (let i = 0; i < 38; i++) {
        const h1 = hash(i * 4.7 + 9);
        const h2 = hash(i * 7.9 + 23);
        const sway = Math.sin(time * (1.8 + h1 * 2) + i * 2.3) * 26;
        const x = wrap(h1 * width + time * (16 + h2 * 20) + sway - camX * 0.12, width);
        const y = wrap(h2 * height - time * (52 + h1 * 68) - camY * 0.1, height);
        const flicker = 0.45 + 0.55 * Math.sin(time * 6 + i * 4.1);
        ctx.fillStyle = i % 4 === 0 ? '#FFE29A' : i % 2 === 0 ? '#FF9A3C' : '#E85D22';
        ctx.globalAlpha = (0.18 + 0.3 * flicker) * (0.4 + 0.6 * (y / height));
        ctx.fillRect(x, y, 2.2, 2.2 + (i % 3));
      }
      // Subtle dark ash flakes
      ctx.fillStyle = '#241815';
      for (let i = 0; i < 18; i++) {
        const x = wrap(hash(i * 12.1) * width + time * (22 + (i % 4) * 9) - camX * 0.1, width);
        const y = wrap(hash(i * 5.3) * height - time * (18 + (i % 3) * 7) - camY * 0.08, height);
        ctx.globalAlpha = 0.32;
        ctx.fillRect(x, y, 3, 2);
      }
      break;
    }

    case 'observatory': {
      // Soft diagonal starlight shafts & drifting indigo-gold celestial dust motes
      for (let i = 0; i < 3; i++) {
        const sx = width * (0.2 + i * 0.32) + Math.sin(time * 0.2 + i * 1.4) * 28;
        const beam = ctx.createLinearGradient(sx, 0, sx + 140, height * 0.88);
        beam.addColorStop(0, 'rgba(170, 206, 255, 0.09)');
        beam.addColorStop(0.55, 'rgba(218, 188, 128, 0.04)');
        beam.addColorStop(1, 'rgba(120, 152, 224, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(sx - 42, 0);
        ctx.lineTo(sx + 54, 0);
        ctx.lineTo(sx + 210, height);
        ctx.lineTo(sx + 48, height);
        ctx.closePath();
        ctx.fill();
      }
      for (let i = 0; i < 40; i++) {
        const h1 = hash(i * 4.1 + 17);
        const h2 = hash(i * 8.7 + 43);
        const x = wrap(h1 * width + Math.sin(time * (0.45 + h2 * 0.4) + i * 1.9) * 22 - camX * 0.08, width);
        const y = wrap(h2 * height - time * (5 + h1 * 8) - camY * 0.07, height);
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * (2.0 + h1 * 2.2) + i * 2.9));
        ctx.fillStyle = i % 3 === 0 ? '#F2CE85' : '#BDD6FF';
        ctx.globalAlpha = (0.1 + twinkle * 0.28);
        ctx.beginPath();
        ctx.arc(x, y, 1.0 + (i % 3) * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'aqueduct': {
      // Storm-dusk sweeping desert sandstorm haze, gale streaks & distant sheet-lightning glint
      const gust = 0.78 + 0.22 * Math.sin(time * 0.9) * Math.cos(time * 0.37);
      const haze = ctx.createLinearGradient(0, height * 0.28, 0, height);
      haze.addColorStop(0, 'rgba(208, 146, 82, 0)');
      haze.addColorStop(1, `rgba(218, 152, 78, ${(0.14 * gust).toFixed(3)})`);
      ctx.fillStyle = haze;
      ctx.fillRect(0, height * 0.28, width, height * 0.72);

      const flash = Math.sin(time * 0.37) * Math.sin(time * 1.73);
      if (flash > 0.965) {
        ctx.fillStyle = `rgba(255, 228, 186, ${((flash - 0.965) * 2.4).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height * 0.65);
      }

      ctx.strokeStyle = `rgba(242, 202, 144, ${(0.24 * gust).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 42; i++) {
        const spd = (280 + (i % 5) * 64) * gust;
        const x = wrap(hash(i * 3.7) * (width + 240) + time * spd - camX * 0.14, width + 240) - 120;
        const y = wrap(hash(i * 9.3) * height + time * (18 + (i % 3) * 7) - camY * 0.08, height);
        const len = 52 + (i % 4) * 24;
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y + len * 0.08);
      }
      ctx.stroke();
      break;
    }

    case 'obsidian': {
      // Deep crimson-amber molten underglow, rising volcanic ash & bright sparks
      const pulse = 0.86 + 0.14 * Math.sin(time * 2.4);
      const glow = ctx.createLinearGradient(0, height * 0.48, 0, height);
      glow.addColorStop(0, 'rgba(186, 46, 28, 0)');
      glow.addColorStop(1, `rgba(218, 64, 30, ${(0.22 * pulse).toFixed(3)})`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, height * 0.48, width, height * 0.52);

      for (let i = 0; i < 44; i++) {
        const h1 = hash(i * 5.3 + 7);
        const h2 = hash(i * 8.3 + 29);
        const sway = Math.sin(time * (2.0 + h1 * 1.8) + i * 2.1) * 28;
        const x = wrap(h1 * width + time * (14 + h2 * 18) + sway - camX * 0.12, width);
        const y = wrap(h2 * height - time * (48 + h1 * 72) - camY * 0.1, height);
        const flicker = 0.4 + 0.6 * Math.sin(time * 6.8 + i * 3.7);
        ctx.fillStyle = i % 4 === 0 ? '#FFD47A' : i % 2 === 0 ? '#F26B2E' : '#C92F2B';
        ctx.globalAlpha = (0.2 + 0.34 * flicker) * (0.35 + 0.65 * (y / height));
        ctx.fillRect(x, y, 2.2, 2.6 + (i % 3));
      }
      ctx.fillStyle = '#191114';
      for (let i = 0; i < 22; i++) {
        const x = wrap(hash(i * 11.1 + 3) * width + time * (20 + (i % 4) * 10) - camX * 0.1, width);
        const y = wrap(hash(i * 6.1 + 12) * height - time * (22 + (i % 3) * 8) - camY * 0.08, height);
        ctx.globalAlpha = 0.38;
        ctx.fillRect(x, y, 3.2, 2.0);
      }
      break;
    }

    case 'sanctum': {
      // Drifting royal golden dust, distant incense haze & slow palace embers
      const count = opts.isThroneRoom ? 42 : 28;
      for (let i = 0; i < count; i++) {
        const h1 = hash(i * 5.1 + 13);
        const h2 = hash(i * 9.7 + 31);
        const isEmber = opts.isThroneRoom ? i % 2 === 0 : i % 3 === 0;
        const x = wrap(h1 * width + time * (isEmber ? 14 : 7) + Math.sin(time * 1.2 + i) * 18 - camX * 0.09, width);
        const y = wrap(h2 * height - time * (isEmber ? 30 + h1 * 34 : 9 + h2 * 10) - camY * 0.08, height);
        const twinkle = 0.4 + 0.6 * Math.sin(time * (isEmber ? 4.8 : 2.1) + i * 2.7);
        ctx.fillStyle = isEmber ? '#FFB552' : '#F3D7A6';
        ctx.globalAlpha = (isEmber ? 0.2 : 0.11) + twinkle * (isEmber ? 0.28 : 0.14);
        ctx.beginPath();
        ctx.arc(x, y, isEmber ? 1.5 + (i % 2) * 0.7 : 1.2 + (i % 2) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

/**
 * Subtle foreground depth-layer weather overlay drawn above world geometry/lighting
 * (before vignette and HUD) for cinematic depth without obscuring silhouettes or traps.
 */
export function drawStageForegroundWeather(
  ctx: CanvasRenderingContext2D,
  backdrop: BackdropKey,
  width: number,
  height: number,
  camX: number,
  camY: number,
  time: number,
  opts: { isSanctuary?: boolean; isThroneRoom?: boolean } = {},
): void {
  ctx.save();

  if (opts.isSanctuary) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#FFE8BC';
    for (let i = 0; i < 12; i++) {
      const x = wrap(hash(i * 6.3 + 77) * width + time * 16 - camX * 0.22, width);
      const y = wrap(hash(i * 4.1 + 88) * height - time * 14 - camY * 0.18, height);
      ctx.globalAlpha = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(time * 2.4 + i));
      ctx.beginPath();
      ctx.arc(x, y, 2.4 + (i % 2) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (backdrop === 'colonnade') {
    // Occasional gentle foreground sandstorm wisp sweeping across open arches
    const gust = 0.6 + 0.4 * Math.sin(time * 0.55 + 0.6);
    ctx.strokeStyle = `rgba(244, 206, 152, ${(0.14 * gust).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const spd = (360 + (i % 3) * 85) * gust;
      const x = wrap(hash(i * 9.3 + 51) * (width + 260) - time * spd - camX * 0.28, width + 260) - 130;
      const y = wrap(hash(i * 3.7 + 63) * height + time * 42 - camY * 0.2, height);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 62 - (i % 3) * 22, y + 11);
    }
    ctx.stroke();
  } else if (backdrop === 'gardens') {
    // Tumbling twilight cypress leaves & glowing foreground fireflies
    ctx.fillStyle = '#7AA896';
    for (let i = 0; i < 9; i++) {
      const x = wrap(hash(i * 7.7 + 33) * width + time * (32 + (i % 3) * 12) + Math.sin(time * 1.5 + i) * 20 - camX * 0.24, width);
      const y = wrap(hash(i * 5.9 + 44) * height + time * (24 + (i % 4) * 8) - camY * 0.18, height);
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.translate(x, y);
      ctx.rotate(time * 1.9 + i * 1.7);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const h1 = hash(i * 10.7 + 19);
      const h2 = hash(i * 4.9 + 61);
      const x = wrap(h1 * width + Math.sin(time * (1.1 + h2 * 0.8) + i * 2.3) * 38 - camX * 0.26, width);
      const y = wrap(h2 * height + Math.cos(time * (0.9 + h1 * 0.7) + i * 1.9) * 26 - time * 9 - camY * 0.22, height);
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * (2.6 + h1 * 1.6) + i * 3.4));
      ctx.fillStyle = '#A8FAF0';
      ctx.globalAlpha = 0.18 * pulse;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (backdrop === 'foundry' || backdrop === 'sanctum') {
    // Crisp additive glowing foreground embers rising past the camera
    const isFoundry = backdrop === 'foundry';
    const isThrone = Boolean(opts.isThroneRoom);
    const count = isFoundry ? 18 : isThrone ? 12 : 7;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const h1 = hash(i * 8.3 + 91);
      const h2 = hash(i * 3.3 + 105);
      const vx = (isFoundry ? 32 : isThrone ? 18 : 11) + h2 * (isFoundry ? 24 : 14);
      const vy = (isFoundry ? 105 : isThrone ? 58 : 34) + h1 * (isFoundry ? 80 : 40);
      const x = wrap(h1 * width + time * vx + Math.sin(time * 2.6 + i * 1.9) * 32 - camX * 0.28, width);
      const y = wrap(h2 * height - time * vy - camY * 0.24, height);
      const baseAlpha = isFoundry ? 0.28 : isThrone ? 0.2 : 0.14;
      const alpha = baseAlpha * (0.4 + 0.6 * Math.sin(time * 7 + i * 3.1));
      ctx.strokeStyle = i % 3 === 0 ? '#FFE8A8' : '#FF8E32';
      ctx.lineWidth = isFoundry ? 1.8 + (i % 2) * 0.7 : 1.4 + (i % 2) * 0.5;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * 0.055, y + vy * 0.055);
      ctx.stroke();
    }
  } else if (backdrop === 'observatory') {
    // Warm rising golden astrolabe-lantern sparks in the foreground
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 11; i++) {
      const h1 = hash(i * 7.1 + 59);
      const h2 = hash(i * 4.3 + 83);
      const x = wrap(h1 * width + Math.sin(time * (1.2 + h2 * 0.8) + i * 2.1) * 30 - camX * 0.24, width);
      const y = wrap(h2 * height - time * (22 + h1 * 26) - camY * 0.2, height);
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 3.1 + i * 2.6));
      ctx.fillStyle = i % 2 === 0 ? '#FFE2A4' : '#B8D8FF';
      ctx.globalAlpha = 0.16 * pulse;
      ctx.beginPath();
      ctx.arc(x, y, 2.0 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (backdrop === 'aqueduct') {
    // Whipping horizontal sand ribbons & grit specks
    const gust = 0.7 + 0.3 * Math.sin(time * 0.9 + 0.5);
    ctx.strokeStyle = `rgba(246, 212, 158, ${(0.18 * gust).toFixed(3)})`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const spd = (460 + (i % 3) * 110) * gust;
      const x = wrap(hash(i * 8.9 + 41) * (width + 280) + time * spd - camX * 0.3, width + 280) - 140;
      const y = wrap(hash(i * 4.7 + 72) * height + time * 26 - camY * 0.22, height);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 84 + (i % 3) * 28, y + 6);
    }
    ctx.stroke();
  } else if (backdrop === 'obsidian') {
    // Dense rising additive crimson-gold volcanic embers
    const count = opts.isThroneRoom ? 22 : 16;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const h1 = hash(i * 9.1 + 77);
      const h2 = hash(i * 3.9 + 113);
      const vx = 24 + h2 * 26;
      const vy = 96 + h1 * 86;
      const x = wrap(h1 * width + time * vx + Math.sin(time * 2.8 + i * 2.2) * 34 - camX * 0.28, width);
      const y = wrap(h2 * height - time * vy - camY * 0.24, height);
      const alpha = 0.3 * (0.4 + 0.6 * Math.sin(time * 7.4 + i * 3.3));
      ctx.strokeStyle = i % 3 === 0 ? '#FFE09A' : i % 2 === 0 ? '#FF7B2C' : '#E03E32';
      ctx.lineWidth = 1.8 + (i % 2) * 0.8;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * 0.055, y + vy * 0.055);
      ctx.stroke();
    }
  } else if (backdrop === 'cistern') {
    // Sparse crisp foreground falling water drops
    ctx.strokeStyle = 'rgba(186, 224, 228, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const x = wrap(hash(i * 13.7 + 21) * width - camX * 0.26, width);
      const y = wrap(hash(i * 6.9 + 14) * height + time * (420 + (i % 3) * 90), height + 60) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 18);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Procedural rising amber sparks emitted directly from a world-space torch or brazier.
 * Intended to be called inside the world-space additive ('lighter') lighting pass.
 */
export function drawTorchEmbers(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  time: number,
  seed: number,
  count = 4,
): void {
  for (let i = 0; i < count; i++) {
    const cycle = 1.15 + hash(seed + i * 3.7) * 0.9;
    const phase = wrap(time + hash(seed + i * 9.1) * cycle, cycle) / cycle; // 0..1
    const fade = Math.sin(phase * Math.PI);
    const ex = wx + Math.sin(time * 4.2 + seed + i * 2.5) * (6 + phase * 11) + (hash(seed + i) - 0.5) * 8;
    const ey = wy - 10 - phase * (44 + (i % 2) * 20);
    const size = (1.1 + (1 - phase) * 1.4);
    ctx.fillStyle = phase < 0.35 ? '#FFE8A6' : '#FF8C2B';
    ctx.globalAlpha = fade * 0.58;
    ctx.fillRect(ex - size * 0.5, ey - size * 0.5, size, size);
  }
}

/**
 * Distant parallax weather & regional ambience layer for the 2D siege battlefield
 * (rendered over the sky/backdrop veil, behind fortresses and troops).
 */
export function drawBattleBackdropWeather(
  ctx: CanvasRenderingContext2D,
  weather: WeatherKind,
  terrain: TerrainKind,
  width: number,
  height: number,
  groundY: number,
  camX: number,
  windAccelX: number,
  time: number,
): void {
  ctx.save();

  if (weather === 'sandstorm') {
    const gust = 0.78 + 0.22 * Math.sin(time * 0.65);
    // Rolling warm sand-cloud banks near the horizon
    for (let i = 0; i < 3; i++) {
      const by = groundY - 40 - i * 68;
      const g = ctx.createLinearGradient(0, by - 55, 0, by + 55);
      g.addColorStop(0, 'rgba(196, 138, 72, 0)');
      g.addColorStop(0.5, `rgba(202, 146, 80, ${((0.14 - i * 0.028) * gust).toFixed(3)})`);
      g.addColorStop(1, 'rgba(196, 138, 72, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, by - 55, width, 110);
    }
    // Far drifting sand grains
    ctx.fillStyle = '#E8BE82';
    for (let i = 0; i < 42; i++) {
      const x = wrap(hash(i * 4.1) * width - time * (210 + (i % 5) * 40) * gust - camX * 0.2, width);
      const y = wrap(hash(i * 7.7) * groundY + Math.sin(time * 2.1 + i) * 12, groundY);
      ctx.globalAlpha = 0.16 + 0.14 * hash(i * 2.3);
      ctx.fillRect(x, y, 3, 1.4);
    }
  } else if (weather === 'dusk_rain') {
    // Far misty rain sheets & occasional very subtle distant sheet-lightning glow
    const flashWave = Math.sin(time * 0.43) * Math.sin(time * 1.97);
    if (flashWave > 0.96) {
      ctx.fillStyle = `rgba(190, 218, 245, ${((flashWave - 0.96) * 2.8).toFixed(3)})`;
      ctx.fillRect(0, 0, width, groundY);
    }
    ctx.strokeStyle = 'rgba(170, 204, 228, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 65; i++) {
      const x = wrap(hash(i * 5.3) * (width + 120) - time * 140 - camX * 0.18, width + 120) - 60;
      const y = wrap(hash(i * 9.7) * (groundY + 40) + time * (520 + (i % 4) * 65), groundY + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 18);
    }
    ctx.stroke();
  } else if (weather === 'scorching') {
    // Radiant pulsing sun bloom & rising horizon heat shimmer bands
    const pulse = 0.92 + 0.08 * Math.sin(time * 1.4);
    const sun = ctx.createRadialGradient(width * 0.62, 62, 18, width * 0.62, 62, 460 * pulse);
    sun.addColorStop(0, 'rgba(255, 220, 146, 0.28)');
    sun.addColorStop(0.5, 'rgba(255, 168, 72, 0.09)');
    sun.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, groundY);
  }

  // Regional terrain distant accents (even during clear weather)
  if (terrain === 'coast' || terrain === 'mountain') {
    const tint = terrain === 'coast' ? 'rgba(168, 226, 228, 0.075)' : 'rgba(216, 210, 226, 0.08)';
    const my = groundY - 52 + Math.sin(time * 0.45) * 10;
    const g = ctx.createLinearGradient(0, my - 44, 0, my + 44);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, tint);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, my - 44, width, 88);
  } else if (terrain === 'foundry' || terrain === 'imperial') {
    const driftDir = windAccelX === 0 ? 18 : windAccelX * 0.22;
    const count = terrain === 'foundry' ? 28 : 18;
    for (let i = 0; i < count; i++) {
      const h1 = hash(i * 6.7 + 19);
      const h2 = hash(i * 3.1 + 47);
      const x = wrap(h1 * width + time * (driftDir + (i % 3) * 10) - camX * 0.2, width);
      const y = wrap(h2 * groundY - time * (32 + h1 * 40), groundY);
      ctx.fillStyle = terrain === 'foundry' ? '#FF9838' : '#E9A045';
      ctx.globalAlpha = 0.2 + 0.24 * (0.5 + 0.5 * Math.sin(time * 5.2 + i));
      ctx.fillRect(x, y, 2.2, 2.2);
    }
  } else {
    // Subtle drifting warm dust motes for oasis/steppe depth
    const driftDir = windAccelX === 0 ? 22 : windAccelX * 0.28;
    ctx.fillStyle = '#F0D4A8';
    for (let i = 0; i < 20; i++) {
      const x = wrap(hash(i * 8.3 + 5) * width + time * driftDir - camX * 0.16, width);
      const y = wrap(hash(i * 4.9 + 11) * groundY + Math.sin(time * 1.1 + i) * 12, groundY);
      ctx.globalAlpha = 0.1 + 0.12 * (0.5 + 0.5 * Math.sin(time * 2 + i));
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + (i % 2) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Foreground-layer dynamic weather particle overlay for the 2D siege battlefield
 * (rendered after world entities, before the tactical radar bar and banners).
 */
export function drawBattleForegroundWeather(
  ctx: CanvasRenderingContext2D,
  weather: WeatherKind,
  terrain: TerrainKind,
  width: number,
  height: number,
  groundY: number,
  camX: number,
  windAccelX: number,
  time: number,
): void {
  ctx.save();

  if (weather === 'sandstorm') {
    const gust = 0.78 + 0.22 * Math.sin(time * 0.65 + 0.8);
    ctx.fillStyle = `rgba(178, 124, 62, ${(0.15 * gust).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);

    // Mid-depth sand streaks
    ctx.strokeStyle = `rgba(238, 196, 138, ${(0.34 * gust).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 72; i++) {
      const spd = (520 + (i % 5) * 95) * gust;
      const sx = wrap(i * 197 - time * spd - camX * 0.45, width + 220) - 110;
      const sy = wrap(i * 89 + Math.sin(time * 3 + i) * 18, height);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 68 - (i % 4) * 20, sy + 16);
    }
    ctx.stroke();

    // Near coarse sand grains whipping past the camera
    ctx.fillStyle = 'rgba(248, 218, 168, 0.46)';
    for (let i = 0; i < 28; i++) {
      const gx = wrap(hash(i * 11.7) * width - time * (760 + (i % 3) * 140) * gust - camX * 0.65, width);
      const gy = wrap(hash(i * 6.3) * height + time * 55, height);
      ctx.fillRect(gx, gy, 3.2, 1.8);
    }
  } else if (weather === 'dusk_rain') {
    ctx.fillStyle = 'rgba(14, 22, 34, 0.22)';
    ctx.fillRect(0, 0, width, height);

    // Crisp foreground slanted raindrops
    ctx.strokeStyle = 'rgba(190, 220, 240, 0.36)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 95; i++) {
      const rx = wrap(i * 151 - time * 240 - camX * 0.45, width + 140) - 70;
      const ry = wrap(i * 113 + time * (780 + (i % 4) * 100), height + 80) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 28);
    }
    ctx.stroke();

    // Subtle rain splash ripples along the battlefield ground line
    ctx.strokeStyle = 'rgba(202, 228, 244, 0.34)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const cycle = 0.45 + hash(i * 4.9) * 0.35;
      const p = wrap(time + hash(i * 8.1) * cycle, cycle) / cycle;
      const sx = wrap(hash(i * 13.3) * width - camX * 0.9, width);
      const sy = groundY + 4 + (i % 3) * 5;
      ctx.globalAlpha = (1 - p) * 0.42;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2 + p * 8, 0.8 + p * 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (weather === 'wind_east' || weather === 'wind_west') {
    const dir = weather === 'wind_east' ? 1 : -1;
    // Flowing translucent wind ribbons
    ctx.strokeStyle = 'rgba(246, 232, 208, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const wx = wrap(i * 233 + dir * time * (450 + (i % 3) * 90) - camX * 0.4, width + 220) - 110;
      const wy = 64 + ((i * 97) % Math.max(120, groundY - 96));
      const len = 92 + (i % 3) * 38;
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(
        wx + dir * len * 0.5,
        wy + Math.sin(time * 5 + i) * 7,
        wx + dir * len,
        wy + Math.cos(time * 4 + i) * 4,
      );
    }
    ctx.stroke();

    // Whipped grit specks skimming across the lane
    ctx.fillStyle = 'rgba(242, 212, 168, 0.36)';
    for (let i = 0; i < 24; i++) {
      const gx = wrap(hash(i * 7.1) * width + dir * time * (520 + (i % 4) * 80) - camX * 0.5, width);
      const gy = groundY - 10 - hash(i * 3.7) * 260;
      ctx.fillRect(gx, gy, 2.5, 1.4);
    }
  } else if (weather === 'scorching') {
    // Shimmering translucent heat-haze waves near ground level
    for (let i = 0; i < 5; i++) {
      const hy = groundY - 26 - i * 32 + Math.sin(time * 2.8 + i * 1.4) * 6;
      const g = ctx.createLinearGradient(0, hy - 14, 0, hy + 14);
      g.addColorStop(0, 'rgba(255, 202, 118, 0)');
      g.addColorStop(0.5, 'rgba(255, 208, 130, 0.055)');
      g.addColorStop(1, 'rgba(255, 202, 118, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, hy - 14, width, 28);
    }
    // Floating warm dust glints
    ctx.fillStyle = '#FFE2A8';
    for (let i = 0; i < 18; i++) {
      const x = wrap(hash(i * 5.9) * width + time * 18 - camX * 0.35, width);
      const y = wrap(hash(i * 9.1) * groundY - time * (16 + (i % 3) * 8), groundY);
      ctx.globalAlpha = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(time * 3 + i));
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Terrain-driven foreground embers or flecks (suppressed during heavy rain)
  if (weather !== 'dusk_rain') {
    if (terrain === 'foundry' || terrain === 'imperial') {
      const drift = windAccelX === 0 ? 34 : windAccelX * 0.35;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (terrain === 'foundry' ? 16 : 10); i++) {
        const x = wrap(hash(i * 4.3 + 71) * width + time * drift + Math.sin(time * 2.5 + i) * 20 - camX * 0.55, width);
        const y = wrap(hash(i * 7.9 + 53) * height - time * (75 + (i % 4) * 24), height);
        ctx.fillStyle = i % 3 === 0 ? '#FFE6A2' : '#FF862A';
        ctx.globalAlpha = 0.24 + 0.24 * (0.5 + 0.5 * Math.sin(time * 6.5 + i));
        ctx.fillRect(x, y, 2.4, 2.4);
      }
    } else if (weather === 'clear') {
      // Subtle floating battlefield embers & golden dust even under clear skies
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const x = wrap(hash(i * 9.1 + 12) * width + time * 26 - camX * 0.4, width);
        const y = wrap(hash(i * 5.7 + 28) * groundY - time * (28 + (i % 3) * 14), groundY);
        ctx.fillStyle = '#FFBE64';
        ctx.globalAlpha = 0.14 + 0.14 * (0.5 + 0.5 * Math.sin(time * 3.8 + i));
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  ctx.restore();
}
