// farmer.js — Farmer Bram, the chaser.
// He is not a wall of constant speed: he chases, loses the turkey when she
// hides, searches the haystacks, and corners her when she backs up against
// the right edge. His speed scales with the level and creeps up the longer
// a level runs, so every escape stays tense but fair.

import { clamp } from './util.js';

export const FARMER_STATES = ['chase', 'search', 'corner', 'celebrate'];

export class Farmer {
  constructor() {
    this.reset(-40);
    this.state = 'chase';
    this.stateTimer = 0;
    this.searchTarget = 0;
    this.spotted = 0;
    this.runPhase = 0;
    this.baseSpeed = 215;
    this.ramp = 0;
    // Stumble: after he catches the turkey (or is dodged at the last
    // moment) he trips and loses pace, so a hit never chains into a
    // second one while the turkey is still getting up.
    this.stumble = 0;
  }

  reset(x) {
    this.x = x;
    this.y = 470;
    this.vx = 0;
    this.w = 56;
    this.h = 78;
    this.facing = 1;
    this.state = 'chase';
    this.stateTimer = 0;
    this.spotted = 0;
  }

  get box() {
    return { x: this.x - 22, y: this.y - this.h + 4, w: 44, h: this.h - 6 };
  }

  // Level hands him his pace; the ramp grows ~6% per 10 seconds in a level.
  // He stays a little slower than the turkey's cruising speed, so running
  // well keeps her ahead and only mistakes let him close the gap.
  setLevel(levelIndex, levelTime) {
    this.baseSpeed = 215 + levelIndex * 14;
    this.ramp = 1 + Math.min(0.35, levelTime * 0.006);
  }

  get speed() {
    let s = this.baseSpeed * this.ramp;
    if (this.state === 'corner') s *= 1.15;
    if (this.state === 'search') s *= 0.62;
    if (this.stumble > 0) s *= 0.35;
    // Catch-up: far behind the turkey he sprints, so the chase never
    // goes slack — he stays a threat even after a good dodge.
    if (this.x < 130) s *= 1.45;
    return s;
  }

  // scrollSpeed is how fast the world scrolls left under the turkey.
  // The farmer runs through the same world, so on screen he moves at his
  // own speed minus the scroll: he only gains on a turkey who is slower
  // than him, and falls behind one at full sprint.
  update(dt, turkey, haystacks, scrollSpeed = 0) {
    this.stateTimer += dt;
    if (this.spotted > 0) this.spotted -= dt;
    if (this.stumble > 0) this.stumble -= dt;

    const dx = turkey.x - this.x;
    const seen = !turkey.hidden && turkey.x > this.x - 30;

    switch (this.state) {
      case 'chase': {
        if (!seen) {
          // She vanished into the hay: stop, look, then search.
          this.state = 'search';
          this.stateTimer = 0;
          this.searchTarget = nearestHaystack(haystacks, this.x);
          break;
        }
        if (turkey.x > 535) {
          // Backed against the fence: he smells dinner and closes in.
          this.state = 'corner';
          this.stateTimer = 0;
          this.spotted = 0.9;
        }
        this.moveToward(dt, turkey.x, scrollSpeed);
        break;
      }
      case 'search': {
        // The haystacks scroll with the world, so re-aim every frame.
        this.searchTarget = nearestHaystack(haystacks, this.x);
        this.moveToward(dt, this.searchTarget, scrollSpeed);
        if (Math.abs(this.x - this.searchTarget) < 14 || this.stateTimer > 4) {
          this.state = 'chase';
          this.stateTimer = 0;
          if (!turkey.hidden && turkey.x > this.x) {
            this.spotted = 1.1;
          }
        }
        break;
      }
      case 'corner': {
        this.moveToward(dt, turkey.x, scrollSpeed);
        if (turkey.x < 480 || this.stateTimer > 2.0) {
          this.state = 'chase';
          this.stateTimer = 0;
        }
        break;
      }
      case 'celebrate': {
        this.vx = 0;
        break;
      }
    }

    this.x += this.vx * dt;
    this.x = clamp(this.x, -120, 640);
    if (Math.abs(this.vx) > 10) this.runPhase += dt * Math.abs(this.vx) * 0.05;
  }

  moveToward(dt, targetX, scrollSpeed = 0) {
    const dir = targetX > this.x + 4 ? 1 : targetX < this.x - 4 ? -1 : 0;
    this.facing = dir === 0 ? this.facing : dir;
    this.vx = dir * this.speed - scrollSpeed;
  }

  catchTurkey() {
    this.state = 'celebrate';
    this.vx = 0;
  }
}

function nearestHaystack(haystacks, x) {
  if (!haystacks.length) return x + 200;
  let best = haystacks[0];
  let bestD = Math.abs(best.x - x);
  for (const h of haystacks) {
    const d = Math.abs(h.x - x);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  return best.x;
}
