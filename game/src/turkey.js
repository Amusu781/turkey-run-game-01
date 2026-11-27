// turkey.js — Tilly, the player turkey.
// Side-view runner physics: she runs right through a scrolling world, can
// move left and right inside a band, jumps, flaps for a double jump, sprints
// on stamina, dashes with golden feathers, and hides in haystacks.
// All tuning lives here so the farmer and hazards can read her state.

import { clamp } from './util.js';

export const GROUND_Y = 470;
export const PLAYER_MIN_X = 70;
export const PLAYER_MAX_X = 560;

const GRAVITY = 2100;
const JUMP_VELOCITY = -760;
const FLAP_VELOCITY = -620;
const RUN_ACCEL = 2600;
const BASE_SPEED = 285;
const SPRINT_SPEED = 380;
const DASH_SPEED = 640;
const DASH_TIME = 0.28;

export class Turkey {
  constructor() {
    this.reset(220);
    this.lives = 3;
    this.feathers = 1;
    this.score = 0;
    this.distance = 0;
    this.stamina = 100;
    this.shield = false;
    this.hotSauce = 0;
    this.invulnerable = 0;
    this.hidden = false;
    this.hideTimer = 0;
    this.corn = 0;
  }

  reset(x) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.w = 54;
    this.h = 58;
    this.facing = 1;
    this.onGround = true;
    this.jumpsUsed = 0;
    this.dashTime = 0;
    this.runPhase = 0;
    this.sprinting = false;
    this.ducking = false;
    this.dead = false;
  }

  get box() {
    // Slightly forgiving hitbox: the tail feathers do not count.
    return { x: this.x - 20, y: this.y - this.h + 6, w: 42, h: this.h - 8 };
  }

  get speed() {
    if (this.dashTime > 0) return DASH_SPEED;
    let s = this.sprinting && this.stamina > 0 ? SPRINT_SPEED : BASE_SPEED;
    if (this.hotSauce > 0) s *= 1.25;
    return s;
  }

  update(dt, input, sounds, canHide) {
    if (this.dead) return;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.hotSauce > 0) this.hotSauce -= dt;
    if (this.dashTime > 0) this.dashTime -= dt;

    // Hiding: duck in a haystack while the farmer searches. Moving or
    // jumping breaks cover; the farmer cannot catch a hidden turkey.
    const wantHide = input.isHeld('down') && this.onGround && canHide;
    if (wantHide) {
      this.hidden = true;
      this.hideTimer += dt;
      this.vx = 0;
    } else {
      if (this.hidden && !wantHide) this.hidden = false;
      this.hideTimer = 0;
    }

    if (!this.hidden) {
      let move = 0;
      if (input.isHeld('left')) move -= 1;
      if (input.isHeld('right')) move += 1;
      this.sprinting = input.isHeld('sprint') && move !== 0 && this.stamina > 1;

      const target = move * this.speed;
      const accel = this.onGround ? RUN_ACCEL : RUN_ACCEL * 0.55;
      if (this.vx < target) this.vx = Math.min(target, this.vx + accel * dt);
      if (this.vx > target) this.vx = Math.max(target, this.vx - accel * dt);
      if (move !== 0) this.facing = move;
      this.ducking = input.isHeld('down') && this.onGround;

      // Jump, then one flap in the air (the double jump).
      if (input.wasPressed('jump') || input.wasPressed('up')) {
        if (this.onGround) {
          this.vy = JUMP_VELOCITY;
          this.onGround = false;
          this.jumpsUsed = 1;
          sounds.jump();
        } else if (this.jumpsUsed < 2) {
          this.vy = FLAP_VELOCITY;
          this.jumpsUsed = 2;
          sounds.flap();
        }
      }

      // Feather dash: a burst of speed in the direction faced.
      if ((input.wasPressed('dash')) && this.feathers > 0 && this.dashTime <= 0) {
        this.feathers -= 1;
        this.dashTime = DASH_TIME;
        this.vx = this.facing * DASH_SPEED;
        sounds.dash();
      }
    }

    // Stamina drains while sprinting, refills while not.
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - 34 * dt);
    else this.stamina = Math.min(100, this.stamina + 16 * dt);

    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = clamp(this.x, PLAYER_MIN_X, PLAYER_MAX_X);

    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      this.vy = 0;
      this.onGround = true;
      this.jumpsUsed = 0;
    }

    // World scrolls with rightward running; distance is the score's spine.
    const forward = Math.max(0, this.vx);
    this.distance += (forward / 50) * dt * 10;
    if (this.onGround && Math.abs(this.vx) > 20) {
      this.runPhase += dt * Math.abs(this.vx) * 0.045;
    }
  }

  // Returns true when the hit actually lands (not shielded, not invulnerable).
  takeHit(sounds) {
    if (this.invulnerable > 0 || this.dead) return false;
    if (this.shield) {
      this.shield = false;
      this.invulnerable = 1.2;
      sounds.shield();
      return false;
    }
    this.lives -= 1;
    this.invulnerable = 2.0;
    this.hidden = false;
    sounds.hit();
    if (this.lives <= 0) this.dead = true;
    return true;
  }

  addScore(n) {
    this.score += n;
  }
}
