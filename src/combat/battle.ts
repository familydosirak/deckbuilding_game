namespace Rift {
  export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  export type Mob = Point & {
    id: number;
    type: Species;
    hp: number;
    max: number;
    r: number;
    hit: number;
    attackCD: number;
    pulse: number;
    fire: number;
    poison: number;
    ice: number;
    tick: number;
    pushX: number;
    pushY: number;
  };
  export type Shot = Point & {
    a: number;
    v: number;
    r: number;
    life: number;
    age: number;
    pierce: number;
    bounce: number;
    visited: Set<number>;
    returning: boolean;
    root: { id: number; branchesLeft: number };
    depth: number;
    power: number;
    kind: 'bolt' | 'laser' | 'chain';
    orbit?: { angle: number; radius: number; spin: number };
  };
  export type Visual = Point & {
    kind: string;
    life: number;
    max: number;
    color: string;
    r: number;
    x2?: number;
    y2?: number;
    label?: string;
    seed: number;
  };
  export class NearGrid {
    private cells = new Map<number, Mob[]>();
    private size = 65;
    rebuild(mobs: Mob[]) {
      this.cells.clear();
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        const k = Math.floor(m.x / this.size) + Math.floor(m.y / this.size) * 100;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k)!.push(m);
      }
    }
    near(p: Point, r: number) {
      const result: Mob[] = [];
      const minX = Math.max(0, Math.floor((p.x - r) / this.size)),
        maxX = Math.floor(Math.min(config.world.w, p.x + r) / this.size);
      const minY = Math.max(0, Math.floor((p.y - r) / this.size)),
        maxY = Math.floor(Math.min(config.world.h, p.y + r) / this.size);
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const cell = this.cells.get(x + y * 100);
          if (cell) for (const m of cell) if (m.hp > 0 && dist(p, m) <= r) result.push(m);
        }
      return result;
    }
    closest(p: Point, r: number, excluded?: Set<number>) {
      let best: Mob | undefined,
        d = r;
      for (const m of this.near(p, r)) {
        const v = dist(p, m);
        if (v <= d && !excluded?.has(m.id)) {
          best = m;
          d = v;
        }
      }
      return best;
    }
  }
  export class Battle {
    mobs: Mob[] = [];
    shots: Shot[] = [];
    fx: Visual[] = [];
    grid = new NearGrid();
    elapsed = 0;
    waveElapsed = 0;
    next = 0;
    kills = 0;
    heading = -0.65;
    moving = false;
    private velocity: Point = { x: 0, y: 0 };
    coreFlash = 0;
    fireCD = 0;
    serial = 0;
    attackId = 0;
    corePos = { x: 500, y: 250 };
    engine: Weapon;
    preview = false;
    constructor(public g: Game) {
      this.engine = new Weapon(this);
    }
    visual(kind: string, p: Point, color: string, r = 10, duration = 0.35, extra: Partial<Visual> = {}) {
      if (this.fx.length >= config.caps.particles) this.fx.shift();
      this.fx.push({
        kind,
        x: p.x,
        y: p.y,
        color,
        r,
        life: duration,
        max: duration,
        seed: Math.random(),
        ...extra,
      });
    }
    spawn(type: Species, pos?: Point) {
      const g = this.g,
        data = enemies[type],
        edge = Math.floor(g.rng() * 4),
        t = 0.12 + g.rng() * 0.76;
      const loc =
        pos ||
        [
          { x: 25, y: t * 500 },
          { x: 975, y: t * 500 },
          { x: t * 1000, y: 22 },
          { x: t * 1000, y: 478 },
        ][edge];
      const hp = data.hp * (1 + (g.round - 1) * config.wave.healthGrowth);
      const m: Mob = {
        ...loc,
        type,
        hp,
        max: hp,
        id: ++this.serial,
        r: data.radius,
        hit: 0,
        attackCD: 0,
        pulse: type === 'lancer' ? 1.2 + (this.serial % 5) * 0.45 : 4.5,
        fire: 0,
        poison: 0,
        ice: 0,
        tick: 0.5,
        pushX: 0,
        pushY: 0,
      };
      this.mobs.push(m);
      this.visual('ring', m, data.color, m.r * 2, 0.35);
      return m;
    }
    damage(m: Mob, power: number, crit = false) {
      if (m.hp <= 0) return;
      m.hp -= power;
      m.hit = 0.13;
      if (m.type === 'spore') m.pulse = 2;
      this.visual('text', m, crit ? '#ffe777' : '#f2efff', crit ? 17 : 12, 0.52, {
        label: (crit ? '✦ ' : '') + Math.round(power * 10) / 10,
      });
      if (m.hp <= 0) {
        this.kills++;
        this.visual('burst', m, enemies[m.type].color, m.r * 2.4, 0.35);
      }
    }
    hurtPlayer(n: number) {
      const g = this.g,
        p = g.player;
      if (p.dead || p.immune > 0 || g.invincible) return;
      p.hp = Math.max(0, p.hp - n * (1 - p.attack.resist));
      p.immune = config.invulnerability;
      this.visual('burst', p, '#ff8bb7', 18);
      if (p.hp <= 0) {
        this.velocity.x = this.velocity.y = 0;
        this.moving = false;
        p.dead = config.respawn;
        this.visual('ring', p, '#ff426d', 55, 0.65);
      }
    }
    hurtCore(n: number) {
      if (this.g.invincible) return;
      this.g.core = Math.max(0, this.g.core - n);
      this.coreFlash = 0.25;
      this.visual('ring', this.corePos, '#ff517f', 38);
      if (this.g.core <= 0) this.g.phase = 'lost';
    }
    push(m: Mob, angle: number, distance: number) {
      const impulse = distance * clamp((10 / m.r) ** 2, 0.2, 1.25);
      m.pushX += Math.cos(angle) * impulse;
      m.pushY += Math.sin(angle) * impulse;
      const limit = Math.max(1, Math.hypot(m.pushX, m.pushY) / (2 * impulse));
      m.pushX /= limit;
      m.pushY /= limit;
    }
    private movePlayer(input: Point, dt: number) {
      const p = this.g.player, v = this.velocity;
      const length = Math.hypot(input.x, input.y);
      const drive = length > 0.02 ? p.attack.speed / Math.max(1, length) : 0;
      const blend = -Math.expm1(-(drive ? 13 : 9) * dt);
      v.x += (input.x * drive - v.x) * blend;
      v.y += (input.y * drive - v.y) * blend;
      if (!drive && Math.hypot(v.x, v.y) < 0.4) v.x = v.y = 0;
      const x = p.x + v.x * dt, y = p.y + v.y * dt;
      p.x = clamp(x, 18, config.world.w - 18);
      p.y = clamp(y, 14, config.world.h - 14);
      if (p.x !== x) v.x = 0;
      if (p.y !== y) v.y = 0;
      this.moving = v.x !== 0 || v.y !== 0;
      if (this.moving) this.heading = Math.atan2(v.y, v.x);
    }
    step(waveSeconds: number, input: Point = { x: 0, y: 0 }, realSeconds = waveSeconds) {
      const g = this.g,
        p = g.player;
      if (g.phase !== 'battle' && !this.preview) return;
      const dt = waveSeconds * config.combatPace;
      this.elapsed += realSeconds;
      this.waveElapsed += waveSeconds;
      this.coreFlash = Math.max(0, this.coreFlash - dt);
      if (!this.preview)
        while (this.next < g.wave.length && g.wave[this.next].time <= this.waveElapsed)
          this.spawn(g.wave[this.next++].type);
      p.immune = Math.max(0, p.immune - realSeconds);
      if (p.dead > 0) {
        p.dead = Math.max(0, p.dead - realSeconds);
        if (!p.dead) {
          p.x = 455;
          p.y = 282;
          p.hp = p.attack.maxHp;
          p.immune = config.invulnerability;
          this.visual('ring', p, '#6fffd8', 45, 0.65);
        }
      } else {
        this.movePlayer(input, dt);
        p.hp = Math.min(p.attack.maxHp, p.hp + p.attack.regen * realSeconds);
      }
      const pushBlend = -Math.expm1(-15 * dt);
      for (const m of this.mobs) {
        if (m.hp <= 0) continue;
        const d = enemies[m.type],
          target = m.type === 'hunter' && !p.dead ? p : this.corePos;
        m.hit = Math.max(0, m.hit - dt);
        m.fire = Math.max(0, m.fire - dt);
        m.poison = Math.max(0, m.poison - dt);
        m.ice = Math.max(0, m.ice - dt);
        if (m.fire || m.poison) {
          m.tick -= dt;
          if (m.tick <= 0) {
            m.tick = 0.5;
            this.damage(
              m,
              (m.fire ? 28 * (p.attack.mods.fire || 0) : 0) +
                (m.poison ? 20 * (p.attack.mods.poison || 0) : 0),
            );
          }
        }
        if (m.hp <= 0) continue;
        if (m.pushX || m.pushY) {
          m.x = clamp(m.x + m.pushX * pushBlend, m.r, config.world.w - m.r);
          m.y = clamp(m.y + m.pushY * pushBlend, m.r, config.world.h - m.r);
          m.pushX *= 1 - pushBlend;
          m.pushY *= 1 - pushBlend;
          if (Math.abs(m.pushX) + Math.abs(m.pushY) < 0.03) m.pushX = m.pushY = 0;
        }
        let speed = d.speed;
        if (m.type === 'lancer') {
          m.pulse -= dt;
          if (m.pulse <= 0) m.pulse = 3.6;
          if (m.pulse < 0.55) speed *= 2.6;
        } else if (m.type === 'spore') {
          m.pulse -= dt;
          if (m.pulse <= 0) m.hp = Math.min(m.max, m.hp + m.max * 0.012 * dt);
        }
        const distance = dist(m, target),
          stop = target === p ? 10 : 18;
        if (distance > stop && !this.preview) {
          const step = Math.min(
            distance - stop,
            speed *
              (m.ice ? 1 - Math.min(config.caps.slow, 0.22 + 0.1 * (p.attack.mods.ice || 0)) : 1) *
              dt,
          );
          m.x += ((target.x - m.x) / distance) * step;
          m.y += ((target.y - m.y) / distance) * step;
        }
        const dmg = d.dmg * (1 + (g.round - 1) * config.wave.damageGrowth);
        m.attackCD -= dt;
        if (!this.preview) {
          if (!p.dead && dist(m, p) < m.r + 11) this.hurtPlayer(dmg * 2);
          if (dist(m, this.corePos) < 24 && m.attackCD <= 0) {
            this.hurtCore(dmg);
            m.attackCD = 1.2;
          }
          if (m.type === 'boss') {
            m.pulse -= dt;
            if (m.pulse <= 0) {
              m.pulse = 5;
              this.visual('shock', m, '#ff637e', 100, 0.55);
              if (dist(m, p) <= 100) this.hurtPlayer(dmg * 2);
              if (dist(m, this.corePos) <= 100) this.hurtCore(dmg);
            }
          }
        }
      }
      this.grid.rebuild(this.mobs);
      this.fireCD -= dt;
      if (!p.dead && this.fireCD <= 0) {
        const target = this.grid.closest(p, p.attack.range);
        if (target || p.attack.mods.saw) {
          this.engine.fire(target);
          this.fireCD = 1 / p.attack.rate;
          if (target) this.heading = Math.atan2(target.y - p.y, target.x - p.x);
        }
      }
      this.engine.step(dt);
      this.mobs = this.mobs.filter((m) => m.hp > 0);
      for (const f of this.fx) f.life -= dt;
      this.fx = this.fx.filter((f) => f.life > 0);
      if (!this.preview && g.phase === 'battle' && this.next === g.wave.length && !this.mobs.length)
        g.finish(this.kills);
    }
  }
}
