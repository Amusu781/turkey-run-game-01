// hazards.js — everything that can hurt or help Tilly.
// The world spawns these ahead of the turkey as she runs: fences to jump,
// mud that slows, rolling pumpkins, thrown carving knives, and in the
// kitchen, oven vents that jet flame. Pickups (corn, feathers, shields,
// hot sauce) and haystacks (hiding spots) spawn on the same track.

import { boxesOverlap, clamp, randRange } from './util.js';
import { GROUND_Y } from './turkey.js';

export class HazardField {
  constructor(rng) {
    this.rng = rng;
    this.items = [];
    this.spawnX = 1000;
    this.spawnTimer = 0;
    this.levelIndex = 0;
  }

  reset(levelIndex) {
    this.items = [];
    this.spawnX = 1000;
    this.spawnTimer = 0.6;
    this.levelIndex = levelIndex;
  }

  // One entry per kind: { kind, x, y, vx, vy, w, h, t, ... }.
  // x is a world coordinate that scrolls left at the world's speed.
  update(dt, scrollSpeed, turkey, sounds, onEvent) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnOne();
      const gap = this.levelIndex >= 4 ? 0.85 : 1.15;
      this.spawnTimer = randRange(this.rng, gap, gap + 0.9) / (1 + this.levelIndex * 0.08);
    }

    for (const it of this.items) {
      it.t += dt;
      if (it.kind === 'pumpkin') {
        it.x -= (scrollSpeed + it.vx) * dt;
        it.roll += it.vx * dt * 0.06;
      } else if (it.kind === 'knife') {
        it.x -= (scrollSpeed + it.vx) * dt;
        it.y += it.vy * dt;
        it.vy += 900 * dt;
        it.spin += dt * 9;
      } else if (it.kind === 'oven') {
        it.x -= scrollSpeed * dt;
        // The vent jets flame in a cycle: telegraph, then burn.
        it.cycle = (it.cycle + dt) % 2.6;
        it.flaming = it.cycle > 1.7;
        if (it.flaming && !it.sounded) {
          it.sounded = true;
          sounds.ovenWhoosh();
        }
        if (!it.flaming) it.sounded = false;
      } else {
        it.x -= scrollSpeed * dt;
      }
    }

    // Drop anything far behind the screen.
    this.items = this.items.filter((it) => it.x > -160 && it.y < 640);

    // Collisions with the turkey.
    for (const it of this.items) {
      if (it.dead) continue;
      if (it.kind === 'corn' || it.kind === 'feather' || it.kind === 'shield' || it.kind === 'sauce') {
        if (boxesOverlap(turkey.box, it)) {
          it.dead = true;
          onEvent({ type: 'pickup', kind: it.kind, x: it.x, y: it.y });
        }
        continue;
      }
      if (it.kind === 'haystack') continue;
      if (it.kind === 'puddle') {
        if (boxesOverlap(turkey.box, it)) onEvent({ type: 'mud', kind: 'puddle' });
        continue;
      }
      if (it.kind === 'oven') {
        if (it.flaming) {
          const flame = { x: it.x - 8, y: GROUND_Y - 150, w: 64, h: 150 };
          if (boxesOverlap(turkey.box, flame)) onEvent({ type: 'hit', kind: 'oven' });
        } else if (boxesOverlap(turkey.box, { x: it.x, y: GROUND_Y - 70, w: 70, h: 70 })) {
          onEvent({ type: 'hit', kind: 'oven' });
        }
        continue;
      }
      if (boxesOverlap(turkey.box, it)) {
        if (it.kind === 'fence') {
          // A fence is an obstacle, not a death: jumping it is clean, but
          // running through it knocks it down, costs speed and lets the
          // farmer gain — never a life on its own.
          if (turkey.y + turkey.h * 0.4 < it.y) continue;
          onEvent({ type: 'stumble', kind: 'fence' });
          it.dead = true;
          continue;
        }
        onEvent({ type: 'hit', kind: it.kind });
        if (it.kind === 'knife') it.dead = true;
      }
    }
    this.items = this.items.filter((it) => !it.dead);
  }

  spawnOne() {
    this.spawned = (this.spawned || 0) + 1;
    const r = this.rng();
    const x = this.spawnX + randRange(this.rng, 0, 120);
    const kitchen = this.levelIndex >= 4;
    // Grace period: the first three spawns of leg 1 are never lethal, so
    // a new player learns to run and jump before the knives come out.
    const grace = this.levelIndex === 0 && this.spawned <= 3;
    if (grace && r >= 0.58) {
      this.items.push({ kind: 'corn', x, y: GROUND_Y - 90, w: 26, h: 26, t: 0, bob: 0 });
      return;
    }

    if (r < 0.16) {
      this.items.push({ kind: 'corn', x, y: GROUND_Y - randRange(this.rng, 70, 150), w: 26, h: 26, t: 0, bob: this.rng() * 6 });
    } else if (r < 0.21) {
      this.items.push({ kind: 'feather', x, y: GROUND_Y - 120, w: 30, h: 30, t: 0 });
    } else if (r < 0.25) {
      this.items.push({ kind: 'shield', x, y: GROUND_Y - 110, w: 30, h: 30, t: 0 });
    } else if (r < 0.28) {
      this.items.push({ kind: 'sauce', x, y: GROUND_Y - 110, w: 28, h: 28, t: 0 });
    } else if (r < 0.36) {
      this.items.push({ kind: 'haystack', x, y: GROUND_Y, w: 90, h: 74, t: 0 });
    } else if (r < 0.48) {
      this.items.push({ kind: 'fence', x, y: GROUND_Y - 46, w: 14, h: 46, t: 0 });
    } else if (r < 0.58) {
      this.items.push({ kind: 'puddle', x, y: GROUND_Y - 8, w: 90, h: 14, t: 0 });
    } else if (kitchen && r < 0.74) {
      this.items.push({ kind: 'oven', x, y: GROUND_Y, w: 70, h: 74, t: 0, cycle: this.rng() * 2.6, flaming: false, sounded: false });
    } else if (kitchen && r < 0.86) {
      this.items.push({ kind: 'knife', x: x + 260, y: 60, vx: -60, vy: 40, w: 34, h: 12, t: 0, spin: 0 });
    } else if (!kitchen && r < 0.72) {
      this.items.push({ kind: 'pumpkin', x, y: GROUND_Y - 26, vx: 120 + this.levelIndex * 25, w: 44, h: 44, t: 0, roll: 0 });
    } else if (!kitchen && r < 0.84) {
      this.items.push({ kind: 'knife', x: x + 220, y: 80, vx: -40, vy: 30, w: 34, h: 12, t: 0, spin: 0 });
    } else {
      // A breather: a pair of corn, easy points on the run.
      this.items.push({ kind: 'corn', x, y: GROUND_Y - 90, w: 26, h: 26, t: 0, bob: 0 });
      this.items.push({ kind: 'corn', x: x + 46, y: GROUND_Y - 90, w: 26, h: 26, t: 0, bob: 1 });
    }
  }

  haystacks() {
    return this.items.filter((it) => it.kind === 'haystack');
  }

  nearestHaystack(x) {
    let best = null;
    let bestD = 1e9;
    for (const h of this.haystacks()) {
      const d = Math.abs(h.x - x);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  // True when the turkey stands close enough to a haystack to hide in it.
  canHideAt(x) {
    const h = this.nearestHaystack(x);
    return h !== null && Math.abs(h.x - x) < 58;
  }
}
