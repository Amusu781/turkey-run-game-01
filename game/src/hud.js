// hud.js — the HUD and every menu screen.
// The HUD stays readable at a glance in a shrunken screenshot: score big
// top-left, distance bar across the top, lives as hearts top-right, level
// name under the bar. Screens are drawn over a dimmed frozen game frame.

import { formatDistance, formatScore } from './util.js';
import { VIEW_H, VIEW_W } from './render.js';

export class Hud {
  drawPlay(ctx, r, game) {
    const t = game.turkey;
    const lv = game.world.level;

    // Top bar: score left, lives right, distance bar centre.
    ctx.save();
    ctx.fillStyle = 'rgba(30, 18, 8, 0.55)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 940, 46, 10);
    ctx.fill();

    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SCORE ' + formatScore(t.score), 22, 32);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(lv.name.toUpperCase() + '  •  LEG ' + (game.world.levelIndex + 1) + ' OF 5', 22, 51);

    // Distance progress with a little turkey marker.
    const barX = 330;
    const barW = 300;
    r.drawProgressBar(barX, 18, barW, 14, game.world.progress, '#e2703a', 'rgba(255,255,255,0.25)');
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(formatDistance(game.world.levelDistance) + ' / ' + formatDistance(lv.goal), barX + barW / 2, 51);
    ctx.fillStyle = '#e2703a';
    ctx.beginPath();
    ctx.arc(barX + barW * game.world.progress, 29, 7, 0, Math.PI * 2);
    ctx.fill();

    // Lives as hearts.
    for (let i = 0; i < 3; i++) {
      const hx = 700 + i * 34;
      ctx.fillStyle = i < t.lives ? '#e63946' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(hx, 24, 8, 0, Math.PI * 2);
      ctx.arc(hx + 12, 24, 8, 0, Math.PI * 2);
      ctx.moveTo(hx - 6, 28);
      ctx.lineTo(hx + 6, 42);
      ctx.lineTo(hx + 18, 28);
      ctx.closePath();
      ctx.fill();
    }

    // Feathers and shield, on one line so they never overwrite each other.
    ctx.fillStyle = '#f7c948';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FEATHERS ' + t.feathers + (t.shield ? '  •  SHIELD' : ''), 820, 40);

    // Stamina bar under the top bar.
    r.drawProgressBar(22, 64, 150, 8, t.stamina / 100, t.stamina > 25 ? '#7fae4c' : '#e63946', 'rgba(255,255,255,0.25)');
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('SPRINT', 180, 72);

    // Hot sauce timer.
    if (t.hotSauce > 0) {
      ctx.fillStyle = '#c0392b';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('HOT SAUCE ' + t.hotSauce.toFixed(1) + 's', 22, 92);
    }

    // Farmer proximity warning.
    const gap = t.x - game.farmer.x;
    if (game.farmer.state === 'chase' && gap < 190 && gap > 0) {
      ctx.fillStyle = gap < 110 ? '#e63946' : '#f7c948';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(gap < 110 ? 'HE IS RIGHT BEHIND YOU!' : 'THE FARMER IS CLOSING IN!', VIEW_W / 2, 92);
    }
    if (t.hidden) {
      ctx.fillStyle = '#fff8e6';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDDEN IN THE HAY…', VIEW_W / 2, 92);
    }
    ctx.restore();
  }

  drawTitle(ctx, r, game, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 18, 8, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const bob = Math.sin(time * 2) * 6;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 64px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    ctx.fillText('TURKEY RUN', VIEW_W / 2, 120 + bob);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f7c948';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('THE GREAT THANKSGIVING ESCAPE', VIEW_W / 2, 158 + bob);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '16px sans-serif';
    ctx.fillText('Tilly the turkey wakes to the sound of a carving knife being sharpened.', VIEW_W / 2, 196);
    ctx.fillText('Five legs stand between her and the wild woods. Outrun Farmer Bram,', VIEW_W / 2, 220);
    ctx.fillText('dodge the oven and the knives — and whatever you do, don’t get roasted.', VIEW_W / 2, 244);

    r.panel(230, 268, 500, 118, 'rgba(30, 18, 8, 0.72)');
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('HOW TO PLAY', VIEW_W / 2, 294);
    ctx.font = '15px sans-serif';
    ctx.fillText('← → run   •   ↑ / SPACE jump, twice to flap   •   SHIFT sprint', VIEW_W / 2, 320);
    ctx.fillText('↓ hide in a haystack   •   F feather dash   •   P pause   •   M mute', VIEW_W / 2, 344);
    ctx.fillText('Grab corn for points, feathers to dash, hot sauce for speed.', VIEW_W / 2, 368);

    const start = r.button(380, 410, 200, 52, '▶  START THE RUN', true);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '14px sans-serif';
    ctx.fillText('Best escape so far: ' + formatScore(game.bestScore) + ' points', VIEW_W / 2, 492);
    ctx.restore();
    return { start };
  }

  drawLevelClear(ctx, r, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 18, 8, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f7c948';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('LEG CLEAR!', VIEW_W / 2, 150);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(game.world.level.name + ' — ' + formatDistance(game.world.level.goal) + ' run', VIEW_W / 2, 196);
    ctx.font = '18px sans-serif';
    ctx.fillText('Leg bonus  +500        Corn eaten  ' + game.turkey.corn, VIEW_W / 2, 234);
    ctx.fillText('Score  ' + formatScore(game.turkey.score), VIEW_W / 2, 264);
    const next = game.world.levelIndex + 1 < 5
      ? 'Next: ' + game.levels[game.world.levelIndex + 1].name
      : 'One last push — the kitchen!';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(next, VIEW_W / 2, 306);
    ctx.fillText('Press ENTER or click to keep running', VIEW_W / 2, 344);
    ctx.restore();
    return { next: r.button(380, 380, 200, 50, 'KEEP RUNNING', true) };
  }

  drawPaused(ctx, r) {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 18, 8, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 220);
    ctx.font = '18px sans-serif';
    ctx.fillText('Tilly is catching her breath. Press P or click to resume.', VIEW_W / 2, 260);
    ctx.restore();
    return { resume: r.button(380, 300, 200, 50, 'RESUME', true) };
  }

  drawEnd(ctx, r, game, escaped) {
    ctx.save();
    ctx.fillStyle = escaped ? 'rgba(20, 60, 20, 0.6)' : 'rgba(40, 10, 5, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = escaped ? '#a8e063' : '#ff9e5e';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(escaped ? 'SHE MADE IT!' : 'CAUGHT!', VIEW_W / 2, 130);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(
      escaped
        ? 'Tilly bursts through the kitchen window into the wild woods.'
        : 'Farmer Bram carries Tilly back to the farmhouse… dinner is served.',
      VIEW_W / 2, 176,
    );
    ctx.font = '18px sans-serif';
    ctx.fillText('Thanksgiving dinner is ' + (escaped ? 'OFF the menu.' : 'ON the menu.'), VIEW_W / 2, 208);

    r.panel(280, 240, 400, 130, 'rgba(30, 18, 8, 0.78)');
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('FINAL SCORE   ' + formatScore(game.turkey.score), VIEW_W / 2, 272);
    ctx.font = '16px sans-serif';
    ctx.fillText('Distance run   ' + formatDistance(game.totalDistance), VIEW_W / 2, 300);
    ctx.fillText('Corn eaten   ' + game.turkey.corn + '        Legs cleared   ' + game.legsCleared + ' / 5', VIEW_W / 2, 328);
    ctx.fillText(game.turkey.score > game.bestScore ? 'NEW BEST ESCAPE!' : 'Best escape: ' + formatScore(game.bestScore), VIEW_W / 2, 356);

    const again = r.button(380, 400, 200, 52, '↻  RUN AGAIN', true);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '14px sans-serif';
    ctx.fillText('Tip: haystacks hide you, feathers dash you past the farmer.', VIEW_W / 2, 490);
    ctx.restore();
    return { again };
  }
}
