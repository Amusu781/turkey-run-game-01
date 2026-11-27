// main.js — Turkey Run: the game loop, state machine and wiring.
// States: title → play ⇄ paused → levelclear → play … → escaped | caught.
// A ?scene= query parameter stages a state for screenshots (title, farm,
// kitchen, caught, escaped) without changing how the game plays.
// The game never fetches anything: all art is drawn, all sound is synth.

import { Turkey, GROUND_Y, PLAYER_MIN_X } from './turkey.js';
import { Farmer } from './farmer.js';
import { HazardField } from './hazards.js';
import { World, LEVELS } from './world.js';
import { Renderer, VIEW_W, VIEW_H } from './render.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { clamp, makeRng } from './util.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const hud = new Hud();
const input = new Input(canvas);
const sounds = new SoundBank();

const BEST_KEY = 'turkey-run-best-score';

class Game {
  constructor() {
    this.levels = LEVELS;
    this.world = new World();
    this.turkey = new Turkey();
    this.farmer = new Farmer();
    this.hazards = new HazardField(makeRng(42));
    this.state = 'title';
    this.time = 0;
    this.levelTime = 0;
    try {
      this.bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
    } catch (e) {
      this.bestScore = 0;
    }
    this.totalDistance = 0;
    this.completedDistance = 0;
    this.legsCleared = 0;
    this.floaters = [];
    this.events = [];
    this.mudSlow = 0;
    this.buttons = {};
    this.flash = 0;
    this.demoRun = false;
    this.scene = new URLSearchParams(location.search).get('scene') || '';
    // A lived-in backdrop behind the title screen.
    this.world.startLevel(0);
    this.setupScene();
  }

  // Screenshot staging: jump straight into a lively, representative frame.
  // The staged turkey keeps running on her own (demo input) so the frame
  // shows the chase in motion instead of a turkey standing still.
  setupScene() {
    if (this.scene === 'farm' || this.scene === 'kitchen') {
      const levelIndex = this.scene === 'kitchen' ? 4 : 1;
      this.startRun();
      this.demoRun = true;
      this.world.startLevel(levelIndex);
      this.hazards.reset(levelIndex);
      this.turkey.x = 300;
      this.turkey.distance = 120;
      this.turkey.score = 2450;
      this.turkey.corn = 12;
      this.turkey.feathers = 2;
      this.farmer.x = 120;
      this.farmer.state = 'chase';
      this.farmer.spotted = 0.8;
      // Stage a busy frame: corn ahead, a hazard coming, a haystack nearby.
      this.hazards.items.push({ kind: 'corn', x: 520, y: GROUND_Y - 110, w: 26, h: 26, t: 0, bob: 0 });
      this.hazards.items.push({ kind: 'corn', x: 570, y: GROUND_Y - 110, w: 26, h: 26, t: 0, bob: 1 });
      this.hazards.items.push({ kind: 'haystack', x: 700, y: GROUND_Y, w: 90, h: 74, t: 0 });
      if (levelIndex === 4) {
        this.hazards.items.push({ kind: 'oven', x: 620, y: GROUND_Y, w: 70, h: 74, t: 0, cycle: 2.0, flaming: true, sounded: true });
        this.hazards.items.push({ kind: 'knife', x: 760, y: 90, vx: -60, vy: 40, w: 34, h: 12, t: 0, spin: 0.5 });
      } else {
        this.hazards.items.push({ kind: 'pumpkin', x: 640, y: GROUND_Y - 26, vx: 150, w: 44, h: 44, t: 0, roll: 0.4 });
        this.hazards.items.push({ kind: 'fence', x: 780, y: GROUND_Y - 46, w: 14, h: 46, t: 0 });
      }
      this.state = 'play';
    } else if (this.scene === 'caught') {
      this.startRun();
      this.turkey.lives = 0;
      this.turkey.dead = true;
      this.turkey.score = 3120;
      this.totalDistance = 486;
      this.legsCleared = 1;
      this.state = 'caught';
      this.endEscaped = false;
    } else if (this.scene === 'escaped') {
      this.startRun();
      this.turkey.score = 9840;
      this.totalDistance = 2900;
      this.legsCleared = 5;
      this.turkey.corn = 47;
      this.state = 'escaped';
      this.endEscaped = true;
    }
  }

  startRun() {
    this.turkey = new Turkey();
    this.turkey.lives = 3;
    this.farmer = new Farmer();
    this.hazards = new HazardField(makeRng(42 + Date.now() % 997));
    this.world = new World();
    this.world.startLevel(0);
    this.hazards.reset(0);
    this.totalDistance = 0;
    this.completedDistance = 0;
    this.legsCleared = 0;
    this.floaters = [];
    this.events = [];
    this.mudSlow = 0;
    this.demoRun = false;
    this.state = 'play';
    this.levelTime = 0;
    sounds.ensure();
    sounds.startMusic();
    sounds.gobble();
  }

  startLevel(index) {
    this.world.startLevel(index);
    this.hazards.reset(index);
    this.turkey.reset(220);
    // A new leg starts its own distance count; completed legs live in
    // completedDistance so the end screen can total the whole run.
    this.turkey.distance = 0;
    this.farmer.reset(-60);
    this.levelTime = 0;
    this.state = 'play';
  }

  endRun(escaped) {
    this.state = escaped ? 'escaped' : 'caught';
    this.endEscaped = escaped;
    sounds.stopMusic();
    if (escaped) sounds.escaped();
    else sounds.caught();
    if (this.turkey.score > this.bestScore) {
      this.bestScore = this.turkey.score;
      try {
        localStorage.setItem(BEST_KEY, String(this.bestScore));
      } catch (e) {
        // Private browsing: best score just does not persist.
      }
    }
  }

  addFloater(text, x, y, color) {
    this.floaters.push({ text, x, y, color, life: 1.1 });
  }

  onHazardEvent(ev) {
    const t = this.turkey;
    // Kept for headless tests and debugging: the last 10 events.
    this.events.push({ type: ev.type, kind: ev.kind, at: Math.round(this.levelTime * 10) / 10 });
    if (this.events.length > 10) this.events.shift();
    if (ev.type === 'pickup') {
      if (ev.kind === 'corn') {
        t.corn += 1;
        t.addScore(50);
        this.addFloater('+50', ev.x, ev.y - 20, '#f7c948');
        sounds.pickupCorn();
      } else if (ev.kind === 'feather') {
        t.feathers += 1;
        t.addScore(200);
        this.addFloater('+1 FEATHER', ev.x, ev.y - 20, '#f7c948');
        sounds.feather();
      } else if (ev.kind === 'shield') {
        t.shield = true;
        t.addScore(150);
        this.addFloater('CORNCOPIA SHIELD!', ev.x, ev.y - 20, '#7fb3d5');
        sounds.shield();
      } else if (ev.kind === 'sauce') {
        t.hotSauce = 4;
        t.addScore(150);
        this.addFloater('HOT SAUCE!', ev.x, ev.y - 20, '#e63946');
        sounds.pickupCorn();
      }
    } else if (ev.type === 'mud') {
      this.mudSlow = 0.12;
    } else if (ev.type === 'stumble') {
      // Tripping over a fence: no life lost, but the farmer gains ground
      // and the turkey loses her stride.
      this.turkey.vx *= 0.25;
      this.farmer.x = Math.min(640, this.farmer.x + 60);
      this.addFloater('STUMBLED!', this.turkey.x, this.turkey.y - 70, '#ffd9a0');
      sounds.hit();
    } else if (ev.type === 'hit') {
      const landed = t.takeHit(sounds);
      this.flash = 0.18;
      if (landed) {
        this.addFloater('OUCH!', t.x, t.y - 70, '#e63946');
        // A hit knocks both of them apart and the farmer stumbles, so a
        // narrow escape stays fair instead of chaining into a second hit.
        this.farmer.x = Math.max(-80, this.farmer.x - 220);
        this.farmer.stumble = 1.6;
        t.x = Math.max(PLAYER_MIN_X, t.x - 40);
        if (t.dead) {
          this.farmer.catchTurkey();
          this.endRun(false);
        }
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.flash > 0) this.flash -= dt;
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    if (this.state === 'play') {
      this.levelTime += dt;
      const t = this.turkey;

      // Mute toggle works everywhere.
      if (input.wasPressed('mute')) {
        sounds.setMuted(!sounds.muted);
      }
      if (input.wasPressed('pause')) {
        this.state = 'paused';
        sounds.stopMusic();
        input.endFrame();
        return;
      }

      const canHide = this.hazards.canHideAt(t.x);
      const slow = this.mudSlow > 0 ? 0.55 : 1;
      if (this.mudSlow > 0) this.mudSlow -= dt;
      const drive = this.demoRun ? DEMO_INPUT : input;
      t.update(dt, drive, sounds, canHide);
      if (slow !== 1) t.vx *= slow;

      const scrollSpeed = this.world.update(dt, Math.max(0, t.vx));
      this.world.levelDistance = t.distance;
      this.totalDistance = this.completedDistance + t.distance;
      this.farmer.setLevel(this.world.levelIndex, this.levelTime);
      this.farmer.update(dt, t, this.hazards.haystacks(), scrollSpeed);
      this.hazards.update(dt, scrollSpeed, t, sounds, (ev) => this.onHazardEvent(ev));

      // The farmer catches her: contact while she is not hidden.
      if (!t.hidden && !t.dead) {
        const dx = Math.abs(t.x - this.farmer.x);
        const dy = Math.abs(t.y - this.farmer.y);
        if (dx < 34 && dy < 60) {
          const landed = t.takeHit(sounds);
          this.flash = 0.18;
          if (landed) {
            this.farmer.x = Math.max(-80, this.farmer.x - 220);
            this.farmer.stumble = 1.6;
            t.x = Math.max(PLAYER_MIN_X, t.x - 40);
            if (t.dead) {
              this.farmer.catchTurkey();
              this.endRun(false);
            }
          }
        }
      }

      // Score ticks up with distance.
      t.addScore(Math.max(0, t.vx) * dt * 0.12);

      if (this.world.complete) {
        this.legsCleared += 1;
        t.addScore(500);
        this.completedDistance += this.world.level.goal;
        this.totalDistance = this.completedDistance + t.distance;
        sounds.levelClear();
        if (this.world.levelIndex >= 4) {
          this.endRun(true);
        } else {
          this.state = 'levelclear';
          sounds.stopMusic();
        }
      }
    } else if (this.state === 'title') {
      if (input.wasPressed('confirm') || input.wasPressed('jump')) this.startRun();
      const clicks = input.takeClicks();
      for (const c of clicks) {
        if (this.buttons.start && pointIn(c, this.buttons.start)) this.startRun();
      }
    } else if (this.state === 'levelclear') {
      if (input.wasPressed('confirm') || input.wasPressed('jump')) {
        this.startLevel(this.world.levelIndex + 1);
        sounds.startMusic();
      }
      const clicks = input.takeClicks();
      for (const c of clicks) {
        if (this.buttons.next && pointIn(c, this.buttons.next)) {
          this.startLevel(this.world.levelIndex + 1);
          sounds.startMusic();
        }
      }
    } else if (this.state === 'paused') {
      if (input.wasPressed('pause') || input.wasPressed('confirm')) {
        this.state = 'play';
        sounds.startMusic();
      }
      const clicks = input.takeClicks();
      for (const c of clicks) {
        if (this.buttons.resume && pointIn(c, this.buttons.resume)) {
          this.state = 'play';
          sounds.startMusic();
        }
      }
    } else if (this.state === 'caught' || this.state === 'escaped') {
      if (input.wasPressed('confirm') || input.wasPressed('jump')) this.startRun();
      const clicks = input.takeClicks();
      for (const c of clicks) {
        if (this.buttons.again && pointIn(c, this.buttons.again)) this.startRun();
      }
    }
    input.endFrame();
  }

  draw() {
    const ctx = renderer.ctx;
    renderer.clear();
    renderer.drawBackground(this.world, this.time);

    // Hazards and pickups.
    for (const it of this.hazards.items) {
      switch (it.kind) {
        case 'haystack': renderer.drawHaystack(it.x, it.y); break;
        case 'fence': renderer.drawFence(it.x, it.y); break;
        case 'puddle': renderer.drawPuddle(it.x, it.y); break;
        case 'pumpkin': renderer.drawPumpkin(it.x, it.y, it.roll); break;
        case 'knife': renderer.drawKnife(it.x, it.y, it.spin); break;
        case 'oven': renderer.drawOven(it.x, it.y, it.flaming, it.cycle); break;
        case 'corn': renderer.drawCorn(it.x, it.y, it.t, it.bob); break;
        case 'feather': renderer.drawFeather(it.x, it.y, it.t); break;
        case 'shield': renderer.drawShieldPickup(it.x, it.y, it.t); break;
        case 'sauce': renderer.drawSauce(it.x, it.y, it.t); break;
        default: break;
      }
    }

    // The turkey, then the farmer behind her when he is close.
    const kitchen = this.world.levelIndex >= 4;
    renderer.drawFarmer(this.farmer, kitchen, this.time);
    if (!this.turkey.dead || this.state === 'title') {
      renderer.drawTurkey(this.turkey, this.turkey.runPhase, this.turkey.hidden, this.turkey.invulnerable, this.time);
    }

    for (const f of this.floaters) {
      renderer.drawFloatText(f.text, f.x, f.y, f.color, f.life);
    }

    if (this.flash > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(this.flash * 1.6, 0, 0.28);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    if (this.state === 'play' || this.state === 'paused') {
      hud.drawPlay(ctx, renderer, this);
    }
    if (this.state === 'title') {
      this.buttons = hud.drawTitle(ctx, renderer, this, this.time);
    } else if (this.state === 'levelclear') {
      this.buttons = hud.drawLevelClear(ctx, renderer, this);
    } else if (this.state === 'paused') {
      this.buttons = hud.drawPaused(ctx, renderer);
    } else if (this.state === 'caught' || this.state === 'escaped') {
      this.buttons = hud.drawEnd(ctx, renderer, this, this.state === 'escaped');
    }

    // Mute indicator.
    if (sounds.muted) {
      ctx.save();
      ctx.fillStyle = 'rgba(30, 18, 8, 0.7)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', VIEW_W - 12, VIEW_H - 12);
      ctx.restore();
    }
  }
}

function pointIn(p, rect) {
  return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}

// Demo input for staged screenshots: the turkey runs right on her own.
const DEMO_INPUT = {
  isHeld: (action) => action === 'right',
  wasPressed: () => false,
};

const game = new Game();
let last = performance.now();

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  try {
    game.update(dt);
    game.draw();
  } catch (err) {
    // Never blank the screen on an error: show it, so a bug is visible.
    const ctx = renderer.ctx;
    ctx.fillStyle = '#200';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText('Error: ' + err.message, 20, 40);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Exposed for headless tests: window.__game lets a test drive states.
window.__game = game;
