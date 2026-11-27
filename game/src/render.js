// render.js — all the drawing for Turkey Run.
// Every sprite is drawn in code (no image files): the turkey, the farmer,
// the farm and the kitchen, in one coherent autumn palette. The camera is
// fixed; the world scrolls past it, and the scenery is drawn in two
// parallax layers so the run feels fast.

import { clamp, lerp } from './util.js';
import { GROUND_Y } from './turkey.js';

export const VIEW_W = 960;
export const VIEW_H = 540;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  clear() {
    this.ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  }

  drawBackground(world, time) {
    const ctx = this.ctx;
    const lv = world.level;
    const kitchen = world.levelIndex >= 4;

    if (kitchen) {
      // The kitchen is an interior: warm plaster, a tile wainscot, one big
      // sunlit window — the way out — and copper pots on the wall.
      const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, '#f7e3c2');
      grad.addColorStop(0.7, '#e8c491');
      grad.addColorStop(1, '#c99a5f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      // Tile wainscot.
      ctx.fillStyle = '#b3271e';
      ctx.fillRect(0, 330, VIEW_W, 140);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let x = 0; x < VIEW_W; x += 46) {
        ctx.fillRect(x + 1, 331, 44, 66);
        ctx.fillRect(x + 1, 399, 44, 70);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let x = 0; x < VIEW_W; x += 46) ctx.fillRect(x, 330, 2, 140);
      // Big window with evening light (the escape route).
      ctx.fillStyle = '#bfe3ff';
      ctx.fillRect(390, 60, 180, 150);
      ctx.strokeStyle = '#f7e3c2';
      ctx.lineWidth = 8;
      ctx.strokeRect(390, 60, 180, 150);
      ctx.beginPath();
      ctx.moveTo(480, 60);
      ctx.lineTo(480, 210);
      ctx.moveTo(390, 135);
      ctx.lineTo(570, 135);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 240, 176, 0.5)';
      ctx.beginPath();
      ctx.arc(520, 105, 26, 0, Math.PI * 2);
      ctx.fill();
      // Copper pots hanging on the wall.
      for (let i = 0; i < 3; i++) {
        const px = 130 + i * 90;
        ctx.strokeStyle = '#6e4423';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px, 70);
        ctx.lineTo(px, 96);
        ctx.stroke();
        ctx.fillStyle = '#b56a2a';
        ctx.beginPath();
        ctx.arc(px, 122, 24, 0, Math.PI);
        ctx.fill();
        ctx.fillRect(px - 24, 122, 48, 8);
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, lv.sky[0]);
      grad.addColorStop(0.75, lv.sky[1]);
      grad.addColorStop(1, '#5e3a1c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Sun or moon, low and golden.
      const sunX = 800 - (world.scroll * 0.02) % 200;
      const sunY = 84;
      ctx.save();
      ctx.fillStyle = lv.props.includes('moon') ? '#fff3c4' : '#fff0b0';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 176, 0.35)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Drifting clouds.
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 340 - world.scroll * 0.08) % 1200 + 1200) % 1200 - 120;
        const cy = 56 + i * 34;
        this.cloud(cx, cy, 1 + (i % 2) * 0.3);
      }

      // Far hills.
      ctx.fillStyle = 'rgba(122, 84, 40, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, 400);
      for (let x = 0; x <= VIEW_W; x += 60) {
        ctx.lineTo(x, 396 - Math.sin((x + world.scroll * 0.3) * 0.008) * 26);
      }
      ctx.lineTo(VIEW_W, VIEW_H);
      ctx.lineTo(0, VIEW_H);
      ctx.fill();
    }

    // Parallax props: barns, trees, corn, ovens in the distance.
    for (const p of world.scenery) {
      const sx = p.x - world.scroll * p.depth;
      if (sx < -220 || sx > VIEW_W + 220) continue;
      this.drawProp(p, sx, p.depth);
    }

    // Ground: grass and dirt outside, floorboards in the kitchen.
    ctx.fillStyle = lv.ground;
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    if (kitchen) {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(0, GROUND_Y, VIEW_W, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 0; x < VIEW_W; x += 120) {
        ctx.fillRect(((x - world.scroll) % 960 + 960) % 960, GROUND_Y + 8, 2, VIEW_H - GROUND_Y - 8);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 10; i++) {
        const gx = ((i * 173 - world.scroll) % 1100 + 1100) % 1100 - 70;
        ctx.fillRect(gx, GROUND_Y + 24 + (i % 3) * 14, 30, 3);
      }
    } else {
      ctx.fillStyle = lv.grass;
      ctx.fillRect(0, GROUND_Y, VIEW_W, 10);
      // Grass tufts and dirt dashes rushing past sell the speed.
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 26; i++) {
        const gx = ((i * 173 - world.scroll) % 1100 + 1100) % 1100 - 70;
        ctx.fillRect(gx, GROUND_Y + 18 + (i % 4) * 14, 26, 3);
      }
      ctx.fillStyle = lv.grass;
      for (let i = 0; i < 18; i++) {
        const gx = ((i * 211 - world.scroll * 1.15) % 1050 + 1050) % 1050 - 40;
        const gy = GROUND_Y - 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 4, gy - 9);
        ctx.lineTo(gx + 8, gy);
        ctx.fill();
      }
    }
  }

  cloud(x, y, s) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 20 * s, y - 6 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(x + 38 * s, y, 16 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  drawProp(p, x, depth) {
    const ctx = this.ctx;
    const s = 0.6 + depth * 0.55;
    ctx.save();
    ctx.translate(x, GROUND_Y);
    ctx.scale(s, s);
    ctx.globalAlpha = 0.55 + depth * 0.45;
    switch (p.kind) {
      case 'barn': {
        ctx.fillStyle = '#a83c14';
        ctx.fillRect(-70, -110, 140, 110);
        ctx.fillStyle = '#7c2a0e';
        ctx.beginPath();
        ctx.moveTo(-78, -108);
        ctx.lineTo(0, -160);
        ctx.lineTo(78, -108);
        ctx.fill();
        ctx.fillStyle = '#f7e3c2';
        ctx.fillRect(-18, -58, 36, 58);
        ctx.strokeStyle = '#7c2a0e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, -58);
        ctx.lineTo(18, 0);
        ctx.moveTo(18, -58);
        ctx.lineTo(-18, 0);
        ctx.stroke();
        break;
      }
      case 'tree': {
        ctx.fillStyle = '#5f3a1e';
        ctx.fillRect(-7, -70, 14, 70);
        ctx.fillStyle = p.variant === 0 ? '#c96a1e' : p.variant === 1 ? '#d97b29' : '#b5502a';
        ctx.beginPath();
        ctx.arc(0, -88, 34, 0, Math.PI * 2);
        ctx.arc(-26, -66, 22, 0, Math.PI * 2);
        ctx.arc(26, -66, 22, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'corn': {
        ctx.strokeStyle = '#3f7a2a';
        ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 16, 0);
          ctx.quadraticCurveTo(i * 16 + 6, -50, i * 16, -86);
          ctx.stroke();
          ctx.fillStyle = '#e8b93a';
          ctx.beginPath();
          ctx.ellipse(i * 16 + 2, -62, 6, 13, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'scarecrow': {
        ctx.strokeStyle = '#5f3a1e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -90);
        ctx.moveTo(-26, -62);
        ctx.lineTo(26, -62);
        ctx.stroke();
        ctx.fillStyle = '#e8b93a';
        ctx.beginPath();
        ctx.arc(0, -98, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7c2a0e';
        ctx.beginPath();
        ctx.moveTo(-20, -104);
        ctx.lineTo(20, -104);
        ctx.lineTo(12, -116);
        ctx.lineTo(-12, -116);
        ctx.fill();
        ctx.fillStyle = '#4a6b2f';
        ctx.fillRect(-24, -62, 48, 34);
        break;
      }
      case 'fence': {
        ctx.strokeStyle = '#7c5233';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-46, -26);
        ctx.lineTo(46, -26);
        ctx.moveTo(-46, -48);
        ctx.lineTo(46, -48);
        ctx.stroke();
        ctx.fillStyle = '#7c5233';
        ctx.fillRect(-46, -58, 8, 58);
        ctx.fillRect(38, -58, 8, 58);
        break;
      }
      case 'pumpkin': {
        ctx.fillStyle = '#e2703a';
        ctx.beginPath();
        ctx.ellipse(0, -22, 34, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c65a2e';
        ctx.beginPath();
        ctx.ellipse(-12, -22, 20, 22, 0, 0, Math.PI * 2);
        ctx.ellipse(12, -22, 20, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3f7a2a';
        ctx.fillRect(-3, -50, 6, 12);
        break;
      }
      case 'oven': {
        ctx.fillStyle = '#3a3a3f';
        ctx.fillRect(-52, -96, 104, 96);
        ctx.fillStyle = '#222';
        ctx.fillRect(-40, -84, 80, 34);
        ctx.fillStyle = '#ff9e3d';
        ctx.fillRect(-36, -80, 72, 26);
        ctx.fillStyle = '#c8c8ce';
        ctx.fillRect(-40, -40, 80, 6);
        break;
      }
      case 'table': {
        ctx.fillStyle = '#6e4423';
        ctx.fillRect(-60, -46, 120, 10);
        ctx.fillRect(-52, -36, 10, 36);
        ctx.fillRect(42, -36, 10, 36);
        ctx.fillStyle = '#e8b93a';
        ctx.beginPath();
        ctx.arc(-20, -56, 10, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'window': {
        ctx.fillStyle = '#bfe3ff';
        ctx.fillRect(-34, -120, 68, 80);
        ctx.strokeStyle = '#f7e3c2';
        ctx.lineWidth = 6;
        ctx.strokeRect(-34, -120, 68, 80);
        ctx.beginPath();
        ctx.moveTo(0, -120);
        ctx.lineTo(0, -40);
        ctx.moveTo(-34, -80);
        ctx.lineTo(34, -80);
        ctx.stroke();
        break;
      }
      case 'pot': {
        ctx.fillStyle = '#4a4a52';
        ctx.beginPath();
        ctx.ellipse(0, -18, 30, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-30, -40, 60, 24);
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }

  drawHaystack(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(-45, 0);
    ctx.quadraticCurveTo(-38, -58, 0, -72);
    ctx.quadraticCurveTo(38, -58, 45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b57f22';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 11, -8);
      ctx.quadraticCurveTo(i * 13, -38, i * 8, -62);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFence(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.lineTo(34, -8);
    ctx.moveTo(-34, -30);
    ctx.lineTo(34, -30);
    ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-36, -40, 7, 40);
    ctx.fillRect(29, -40, 7, 40);
    ctx.restore();
  }

  drawPuddle(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(-12, -2, 18, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPumpkin(x, y, roll) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(roll) * 0.12);
    ctx.fillStyle = '#e2703a';
    ctx.beginPath();
    ctx.ellipse(0, -22, 26, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c65a2e';
    ctx.beginPath();
    ctx.ellipse(-10, -22, 15, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -22, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f7a2a';
    ctx.fillRect(-3, -46, 6, 10);
    // Angry face: it is rolling at you on purpose.
    ctx.fillStyle = '#2b1503';
    ctx.beginPath();
    ctx.moveTo(-14, -30);
    ctx.lineTo(-6, -24);
    ctx.lineTo(-14, -20);
    ctx.closePath();
    ctx.moveTo(14, -30);
    ctx.lineTo(6, -24);
    ctx.lineTo(14, -20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawKnife(x, y, spin) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.fillStyle = '#dfe3e8';
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(10, -6);
    ctx.lineTo(20, 0);
    ctx.lineTo(10, 5);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-26, -5, 10, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -3);
    ctx.lineTo(8, -4);
    ctx.stroke();
    ctx.restore();
  }

  drawOven(x, y, flaming, cycle) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#33333a';
    ctx.fillRect(-8, -74, 78, 74);
    ctx.fillStyle = '#1c1c20';
    ctx.fillRect(4, -64, 54, 28);
    ctx.fillStyle = flaming ? '#ff7b1c' : '#5a3a22';
    ctx.fillRect(8, -60, 46, 20);
    ctx.fillStyle = '#c8c8ce';
    ctx.fillRect(4, -30, 54, 5);
    ctx.fillStyle = '#8a8a92';
    ctx.beginPath();
    ctx.arc(31, -16, 5, 0, Math.PI * 2);
    ctx.fill();
    if (flaming) {
      const flick = Math.sin(cycle * 22) * 6;
      ctx.fillStyle = 'rgba(255, 123, 28, 0.9)';
      ctx.beginPath();
      ctx.moveTo(6, -64);
      ctx.quadraticCurveTo(18, -150 + flick, 31, -118);
      ctx.quadraticCurveTo(44, -150 - flick, 56, -64);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 214, 90, 0.9)';
      ctx.beginPath();
      ctx.moveTo(18, -64);
      ctx.quadraticCurveTo(26, -118 + flick, 31, -96);
      ctx.quadraticCurveTo(36, -118 - flick, 44, -64);
      ctx.closePath();
      ctx.fill();
    } else if (cycle > 1.3) {
      // Telegraph: the vent glows and rattles just before it jets.
      ctx.fillStyle = 'rgba(255, 123, 28, 0.35)';
      ctx.fillRect(8, -60, 46, 20);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 31, -84);
    }
    ctx.restore();
  }

  drawCorn(x, y, t, bob) {
    const ctx = this.ctx;
    const by = y + Math.sin(t * 3 + bob) * 4;
    ctx.save();
    ctx.translate(x, by);
    ctx.fillStyle = '#e8b93a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 15, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f7a2a';
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.quadraticCurveTo(-14, -8, -4, -14);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-4, -8, 3, 12);
    ctx.restore();
  }

  drawFeather(x, y, t) {
    const ctx = this.ctx;
    const by = y + Math.sin(t * 3) * 5;
    ctx.save();
    ctx.translate(x, by);
    ctx.rotate(Math.sin(t * 2) * 0.25);
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2703a';
    ctx.beginPath();
    ctx.ellipse(0, -6, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a83c14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -16);
    ctx.stroke();
    ctx.restore();
  }

  drawShieldPickup(x, y, t) {
    const ctx = this.ctx;
    const by = y + Math.sin(t * 3) * 5;
    ctx.save();
    ctx.translate(x, by);
    ctx.fillStyle = '#7fb3d5';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(13, -8);
    ctx.lineTo(13, 2);
    ctx.quadraticCurveTo(13, 12, 0, 18);
    ctx.quadraticCurveTo(-13, 12, -13, 2);
    ctx.lineTo(-13, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7e3c2';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('C', 0, 8);
    ctx.restore();
  }

  drawSauce(x, y, t) {
    const ctx = this.ctx;
    const by = y + Math.sin(t * 3) * 5;
    ctx.save();
    ctx.translate(x, by);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(6, 12);
    ctx.lineTo(-6, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7e3c2';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOT', 0, 4);
    ctx.restore();
  }

  // Tilly. Drawn facing right; flip with scale(-1, 1) when she runs left.
  drawTurkey(t, phase, hidden, invulnerable, time) {
    const ctx = this.ctx;
    const blink = invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(t.x, t.y);
    if (t.facing < 0) ctx.scale(-1, 1);
    if (blink) ctx.globalAlpha = 0.35;
    const legSwing = t.onGround ? Math.sin(phase) * 7 : 4;
    const bodyBob = t.onGround ? Math.abs(Math.sin(phase)) * -2 : 0;

    // Tail fan.
    ctx.fillStyle = '#8a5a2b';
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(-20, -26 + bodyBob);
      ctx.rotate(i * 0.34);
      ctx.beginPath();
      ctx.ellipse(-12, 0, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#a86a35' : '#7c4f22';
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = '#e2703a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(-4 + legSwing, 0);
    ctx.moveTo(6, -12);
    ctx.lineTo(6 - legSwing, 0);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#a86a35';
    ctx.beginPath();
    ctx.ellipse(0, -26 + bodyBob, 24, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98d4e';
    ctx.beginPath();
    ctx.ellipse(4, -22 + bodyBob, 14, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing.
    ctx.fillStyle = '#7c4f22';
    ctx.beginPath();
    ctx.ellipse(-2, -26 + bodyBob, 13, 9, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#a86a35';
    ctx.beginPath();
    ctx.arc(20, -52 + bodyBob, 11, 0, Math.PI * 2);
    ctx.fill();
    // Beak + wattle.
    ctx.fillStyle = '#e8a13a';
    ctx.beginPath();
    ctx.moveTo(29, -54 + bodyBob);
    ctx.lineTo(40, -50 + bodyBob);
    ctx.lineTo(29, -47 + bodyBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.ellipse(28, -44 + bodyBob, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eye.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(23, -55 + bodyBob, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(24, -55 + bodyBob, 1.8, 0, Math.PI * 2);
    ctx.fill();

    if (hidden) {
      // Only her eyes and the top of her head poke out of the hay.
      ctx.restore();
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.ellipse(0, -12, 26, 12, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#a86a35';
      ctx.beginPath();
      ctx.arc(0, -18, 10, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-4, -20, 2.5, 0, Math.PI * 2);
      ctx.arc(5, -20, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(-4, -20, 1.2, 0, Math.PI * 2);
      ctx.arc(5, -20, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Farmer Bram: straw hat, beard, overalls, and a carving knife in the kitchen.
  drawFarmer(f, kitchen, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.facing < 0) ctx.scale(-1, 1);
    const legSwing = Math.sin(f.runPhase) * 8;
    const bob = Math.abs(Math.sin(f.runPhase)) * -2;

    // Legs (overalls).
    ctx.strokeStyle = '#3a5a8c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-4, -34);
    ctx.lineTo(-4 + legSwing, 0);
    ctx.moveTo(5, -34);
    ctx.lineTo(5 - legSwing, 0);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#c94f1e';
    ctx.fillRect(-15, -62 + bob, 30, 32);
    ctx.fillStyle = '#3a5a8c';
    ctx.fillRect(-13, -62 + bob, 26, 14);
    // Arms: one pumping, one holding the knife (kitchen) or a pitchfork.
    ctx.strokeStyle = '#e8b88a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, -56 + bob);
    ctx.lineTo(-20, -40 + bob - legSwing * 0.5);
    ctx.moveTo(12, -56 + bob);
    ctx.lineTo(22, -44 + bob + legSwing * 0.4);
    ctx.stroke();
    if (kitchen) {
      ctx.save();
      ctx.translate(26, -46 + bob);
      ctx.rotate(0.7);
      ctx.fillStyle = '#dfe3e8';
      ctx.fillRect(0, -4, 22, 5);
      ctx.beginPath();
      ctx.moveTo(22, -5);
      ctx.lineTo(30, -1);
      ctx.lineTo(22, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5f3a1e';
      ctx.fillRect(-8, -4, 9, 5);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(24, -48 + bob);
      ctx.rotate(0.25);
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -34);
      ctx.moveTo(-6, -34);
      ctx.lineTo(-6, -44);
      ctx.moveTo(0, -34);
      ctx.lineTo(0, -46);
      ctx.moveTo(6, -34);
      ctx.lineTo(6, -44);
      ctx.stroke();
      ctx.restore();
    }
    // Head + beard.
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.arc(2, -72 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath();
    ctx.ellipse(6, -62 + bob, 9, 7, 0, 0, Math.PI);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = '#e8b93a';
    ctx.beginPath();
    ctx.ellipse(2, -80 + bob, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -82 + bob, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#a83c14';
    ctx.fillRect(-9, -86 + bob, 22, 4);
    // Eye.
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(8, -74 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();

    if (f.spotted > 0) {
      ctx.fillStyle = '#c0392b';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 2, -108 + bob);
    }
    ctx.restore();
  }

  // Floating score text for pickups and bonuses.
  drawFloatText(text, x, y, color, alpha) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.fillStyle = color;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawProgressBar(x, y, w, h, frac, fill, back) {
    const ctx = this.ctx;
    ctx.fillStyle = back;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
  }

  panel(x, y, w, h, fill = 'rgba(30, 18, 8, 0.82)') {
    const ctx = this.ctx;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 227, 194, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  button(x, y, w, h, label, hot) {
    const ctx = this.ctx;
    ctx.fillStyle = hot ? '#e2703a' : '#a83c14';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = '#f7e3c2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    return { x, y, w, h, label };
  }
}
