// world.js — the five legs of the escape.
// Each level is a place with its own palette, distance goal, farmer pace
// and flavour line. The world scrolls left as Tilly runs; the scenery is
// generated from the level's seed so every run of a level looks the same
// until the hazards randomise the danger.

import { makeRng, pick, randRange } from './util.js';

export const LEVELS = [
  {
    name: 'Farmyard Dawn',
    goal: 400,
    sky: ['#ffd9a0', '#ff9e5e'],
    ground: '#8a5a2b',
    grass: '#7fae4c',
    accent: '#e2703a',
    line: 'Thanksgiving morning. The farmer is sharpening the carving knife — RUN!',
    props: ['barn', 'fence', 'tree', 'sun'],
  },
  {
    name: 'Cornfield Maze',
    goal: 500,
    sky: ['#ffe6a3', '#f2b544'],
    ground: '#7c4f22',
    grass: '#c9a227',
    accent: '#d97b29',
    line: 'Lose him in the corn. Haystacks hide a turkey — press DOWN to duck in.',
    props: ['corn', 'scarecrow', 'fence', 'sun'],
  },
  {
    name: 'Pumpkin Patch',
    goal: 550,
    sky: ['#ffc98a', '#e2703a'],
    ground: '#6e4423',
    grass: '#b5772e',
    accent: '#c94f1e',
    line: 'The pumpkins are rolling. Jump them, don’t let one squash the escape.',
    props: ['pumpkin', 'fence', 'tree', 'moon'],
  },
  {
    name: 'Barnyard Gauntlet',
    goal: 650,
    sky: ['#ffb37a', '#c65a2e'],
    ground: '#5f3a1e',
    grass: '#8a6d2f',
    accent: '#a83c14',
    line: 'Every fence, every knife, every mud puddle — all at once. Sprint!',
    props: ['barn', 'fence', 'pumpkin', 'tree'],
  },
  {
    name: 'The Kitchen',
    goal: 700,
    sky: ['#f7e3c2', '#d8a35f'],
    ground: '#4a3226',
    grass: '#6b4a2f',
    accent: '#b3271e',
    line: 'The oven is lit and the knife is flying. Reach the window — freedom!',
    props: ['oven', 'table', 'window', 'pot'],
  },
];

export class World {
  constructor() {
    this.levelIndex = 0;
    this.levelDistance = 0;
    this.levelTime = 0;
    this.scroll = 0;
    this.rng = makeRng(11);
    this.scenery = [];
  }

  get level() {
    return LEVELS[this.levelIndex];
  }

  startLevel(index) {
    this.levelIndex = index;
    this.levelDistance = 0;
    this.levelTime = 0;
    this.scroll = 0;
    this.rng = makeRng(1000 + index * 77);
    // Pre-place background props along the level's length.
    this.scenery = [];
    const spacing = 260;
    for (let i = 0; i < 40; i++) {
      const kind = pick(this.rng, this.level.props);
      this.scenery.push({
        kind,
        x: 700 + i * spacing + randRange(this.rng, -60, 60),
        depth: this.rng() < 0.5 ? 0.35 : 0.6,
        variant: Math.floor(this.rng() * 3),
      });
    }
  }

  update(dt, turkeySpeed) {
    this.levelTime += dt;
    const scrollSpeed = Math.max(0, turkeySpeed);
    this.scroll += scrollSpeed * dt;
    return scrollSpeed;
  }

  get progress() {
    return Math.min(1, this.levelDistance / this.level.goal);
  }

  get complete() {
    return this.levelDistance >= this.level.goal;
  }
}
