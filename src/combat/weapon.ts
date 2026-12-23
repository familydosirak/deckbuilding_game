namespace Rift {
  const aim = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
  function turn(from: number, to: number, limit: number) {
    const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + clamp(diff, -limit, limit);
  }
  // Orbiting rays sweep a segment. Split rays grow out of their impact point.
  export function orbitBeamStart(s: Shot, p: Point): Point {
    if (!s.depth) return p;
    const o = s.orbit!, length = Math.min(o.radius, s.v * s.age, 50);
    return { x: s.x - length * Math.cos(o.angle), y: s.y - length * Math.sin(o.angle) };
  }
  export class Weapon {
    constructor(private b: Battle) {}
    get a() {
      return this.b.g.player.attack;
    }
    fire(target: Mob) {
      const b = this.b,
        p = b.g.player,
        a = this.a,
        m = a.mods,
        axis = aim(p, target),
        root = { id: ++b.attackId, branchesLeft: config.caps.branches };
      const count = Math.min(config.caps.raysPerShot, a.shots + 3 * (m.radial || 0));
      b.visual('muzzle', p, '#b5fff8', 12, 0.12);
      for (let i = 0; i < count; i++) {
        const ang = m.radial ? axis + (i * Math.PI * 2) / count : axis + (i - (count - 1) / 2) * 0.105;
        const s = this.shot(p, ang, root, 0, 1);
        if (!s) break;
        if (m.saw) this.orbit(s, ang, dist(p, target), 1);
        this.launch(s);
      }
    }
    private launch(s: Shot) {
      if (!s.orbit && s.kind !== 'bolt') this.ray(s);
      else this.b.shots.push(s);
    }
    private shot(pos: Point, angle: number, root: Shot['root'], depth: number, power: number): Shot | undefined {
      const b = this.b,
        a = this.a,
        m = a.mods;
      if (b.shots.length >= config.caps.projectiles) return;
      return {
        x: pos.x,
        y: pos.y,
        a: angle,
        v: a.shotSpeed,
        r: a.size,
        age: 0,
        life: Math.max(0.65, a.range / a.shotSpeed) * (1.8 + (m.bounce || 0) * 1.8 + (m.back ? 2 : 0)),
        pierce: m.pierce || 0,
        bounce: m.bounce || 0,
        visited: new Set(),
        returning: false,
        root,
        depth,
        power,
        kind: m.laser ? 'laser' : m.chain ? 'chain' : 'bolt',
      };
    }
    private orbit(s: Shot, angle: number, reach: number, direction: number) {
      const p = this.b.g.player, a = this.a;
      reach = clamp(reach, Math.min(24, a.range), a.range);
      const radius = dist(s, p);
      const spin = direction * s.v * (1 + 0.25 * (a.mods.saw - 1)) / Math.max(40, reach);
      // Lead the expanding arc so its tip reaches the initial target direction.
      s.orbit = { radius, reach, spin, angle: s.depth ? aim(p, s) : angle - spin * reach / s.v };
      s.life = Math.abs(reach - radius) / s.v + 2 * Math.PI / Math.abs(spin);
    }
    private moveOrbit(s: Shot, dt: number) {
      const p = this.b.g.player, o = s.orbit!;
      const reach = s.returning ? 0 : o.reach;
      o.radius += clamp(reach - o.radius, -s.v * dt, s.v * dt);
      o.angle += o.spin * dt;
      const x = p.x + Math.cos(o.angle) * o.radius, y = p.y + Math.sin(o.angle) * o.radius;
      s.a = Math.atan2(y - s.y, x - s.x);
      s.x = x;
      s.y = y;
      if (s.returning && o.radius < 8) s.life = 0;
    }
    private firstHit(s: Shot) {
      const b = this.b;
      if (!s.orbit || s.kind === 'bolt')
        return b.grid.near(s, s.r + 22).find(t => !s.visited.has(t.id) && dist(s, t) <= s.r + t.r);
      const start = orbitBeamStart(s, b.g.player), length = dist(start, s);
      const mid = { x: (start.x + s.x) / 2, y: (start.y + s.y) / 2 };
      const dx = (s.x - start.x) / (length || 1), dy = (s.y - start.y) / (length || 1);
      let first: Mob | undefined, nearest = Infinity;
      for (const t of b.grid.near(mid, length / 2 + s.r + 22)) {
        if (s.visited.has(t.id)) continue;
        const along = clamp((t.x - start.x) * dx + (t.y - start.y) * dy, 0, length);
        const separation = Math.hypot(t.x - start.x - dx * along, t.y - start.y - dy * along);
        if (separation <= t.r + s.r && along < nearest) {
          nearest = along;
          first = t;
        }
      }
      return first;
    }
    private ray(s: Shot) {
      const b = this.b,
        a = this.a,
        m = a.mods;
      let budget =
        a.range * (1 + 0.12 * (m.shotSpeedPct || 0)) * (1.25 + (m.bounce || 0) + (m.back ? 0.8 : 0));
      const hit = s.visited;
      let traveled = 0,
        last = { x: s.x, y: s.y };
      const color = m.laser ? '#fd65de' : '#82eeff';
      const trace = () => {
        b.visual(m.laser ? 'beam' : 'arc', last, color, s.r, 0.18, { x2: s.x, y2: s.y });
        last = { x: s.x, y: s.y };
      };
      for (let step = 0; budget > 0 && step < config.caps.raySteps; step++) {
        const d = Math.min(9, budget);
        budget -= d;
        traveled += d;
        if (m.back && !s.returning && traveled > a.range * 0.8) {
          trace();
          s.returning = true;
          hit.clear();
        }
        if (s.returning) s.a = aim(s, b.g.player);
        else if (m.home) {
          const t = b.grid.closest(s, 110, hit);
          if (t) {
            const next = turn(s.a, aim(s, t), 0.04 * m.home);
            if (Math.abs(next - s.a) > 0.018) trace();
            s.a = next;
          }
        }
        s.x += Math.cos(s.a) * d;
        s.y += Math.sin(s.a) * d;
        if (s.x < 0 || s.x > 1000 || s.y < 0 || s.y > 500) {
          trace();
          if (s.bounce-- <= 0) break;
          if (s.x < 0 || s.x > 1000) s.a = Math.PI - s.a;
          if (s.y < 0 || s.y > 500) s.a = -s.a;
          s.x = clamp(s.x, 0, 1000);
          s.y = clamp(s.y, 0, 500);
        }
        for (const t of b.grid.near(s, s.r + 22)) {
          if (hit.has(t.id) || dist(s, t) > s.r + t.r) continue;
          hit.add(t.id);
          this.impact(s, t);
          if (s.pierce-- <= 0) {
            if (m.back && !s.returning) {
              trace();
              s.returning = true;
              hit.clear();
              s.pierce = m.pierce || 0;
            } else budget = 0;
          }
          break;
        }
        if (s.returning && dist(s, b.g.player) <= 9) break;
      }
      trace();
    }
    step(dt: number) {
      const b = this.b,
        a = this.a,
        m = a.mods,
        p = b.g.player,
        existing = b.shots.length;
      for (let i = 0; i < existing; i++) {
        const s = b.shots[i];
        s.life -= dt;
        s.age += dt;
        if (s.life <= 0) continue;
        if (m.back && !s.returning && (s.orbit ? s.age > s.life : s.age > (a.range / s.v) * 0.74)) {
          s.returning = true;
          s.visited.clear();
        }
        if (s.returning && !s.orbit) {
          s.a = aim(s, p);
          if (dist(s, p) < 10) {
            s.life = 0;
            continue;
          }
        } else if (m.home && !s.returning) {
          const target = b.grid.closest(s, a.range * 0.75, s.visited);
          if (target && s.orbit) s.orbit.reach = Math.min(a.range, dist(p, target));
          else if (target) s.a = turn(s.a, aim(s, target), dt * (2.5 + 2 * m.home));
        }
        const d = s.v * dt,
          arc = s.orbit ? Math.abs(s.orbit.spin) * Math.max(s.orbit.radius, s.orbit.reach) * dt : 0,
          slices = Math.max(1, Math.ceil((d + arc) / (s.r + 6)));
        for (let j = 0; j < slices && s.life > 0; j++) {
          if (s.orbit) this.moveOrbit(s, dt / slices);
          else {
            s.x += (Math.cos(s.a) * d) / slices;
            s.y += (Math.sin(s.a) * d) / slices;
          }
          if (s.life <= 0) break;
          if (s.x <= 0 || s.x >= 1000 || s.y <= 0 || s.y >= 500) {
            if (s.bounce > 0) {
              s.bounce--;
              if (s.x <= 0 || s.x >= 1000) s.a = Math.PI - s.a;
              if (s.y <= 0 || s.y >= 500) s.a = -s.a;
              s.x = clamp(s.x, 1, 999);
              s.y = clamp(s.y, 1, 499);
              if (s.orbit) {
                s.orbit.spin *= -1;
                s.orbit.angle = aim(p, s);
                s.orbit.radius = s.orbit.reach = dist(p, s);
              }
              s.visited.clear();
            } else if (m.back && !s.returning) {
              s.returning = true;
              s.a = aim(s, p);
              s.visited.clear();
            } else {
              s.life = 0;
              break;
            }
          }
          const t = this.firstHit(s);
          if (t) {
            s.visited.add(t.id);
            if (s.orbit && s.kind !== 'bolt')
              b.visual(s.kind === 'laser' ? 'beam' : 'arc', orbitBeamStart(s, p),
                s.kind === 'laser' ? '#fd65de' : '#82eeff', s.r, 0.12, { x2: t.x, y2: t.y });
            this.impact(s, t);
            if (s.pierce-- <= 0) {
              if (m.back && !s.returning) {
                s.returning = true;
                s.visited.clear();
                s.pierce = m.pierce || 0;
              } else s.life = 0;
            }
          }
        }
      }
      b.shots = b.shots.filter((s) => s.life > 0);
    }
    private applyStatus(t: Mob) {
      const m = this.a.mods;
      if (m.fire) t.fire = 2;
      if (m.poison) t.poison = 4;
      if (m.ice) t.ice = 2;
    }
    private impact(s: Shot, t: Mob) {
      const b = this.b,
        a = this.a,
        m = a.mods;
      const crit = b.g.rng() < a.crit,
        power =
          a.damage *
          s.power *
          (m.laser ? 1 + 0.2 * m.laser : 1) *
          (s.returning ? 1 + 0.15 * (m.back || 0) : 1) *
          (crit ? a.critDamage : 1);
      b.damage(t, power, crit);
      if (t.hp > 0) b.push(t, s.a, a.knockback * s.power);
      this.applyStatus(t);
      b.visual('hit', t, m.laser ? '#fc88e4' : '#82f6f5', 12, 0.16);
      if (m.blast) {
        const radius = 24 + 11 * m.blast;
        b.visual('boom', t, '#ffa466', radius, 0.3);
        for (const other of b.grid.near(t, radius)) {
          b.damage(other, power * (0.24 + 0.1 * m.blast));
          this.applyStatus(other);
        }
      }
      if (m.chain) {
        let cur = t;
        const seen = new Set([t.id]);
        for (let i = 0; i < Math.min(config.caps.chains, m.chain + 1); i++) {
          const to = b.grid.closest(cur, 85 + 8 * m.chain, seen);
          if (!to) break;
          seen.add(to.id);
          b.visual(m.laser ? 'beam' : 'arc', cur, '#9beeff', 3, 0.21, { x2: to.x, y2: to.y });
          b.damage(to, power * 0.72);
          this.applyStatus(to);
          cur = to;
        }
      }
      if (m.split && s.depth === 0) {
        const count = Math.min(s.root.branchesLeft, 1 + m.split);
        const targeted = new Set([t.id]);
        for (let i = 0; i < count; i++) {
          const target = m.chain || m.home ? b.grid.closest(t, a.range, targeted) : undefined;
          const angle = target ? aim(t, target) : s.a + (i - (count - 1) / 2) * 0.65;
          const child = this.shot(t, angle, s.root, 1, s.power * 0.5);
          if (!child) break;
          if (target) targeted.add(target.id);
          child.visited.add(t.id);
          if (s.orbit) {
            const spread = i - (count - 1) / 2;
            const reach = target ? dist(b.g.player, target) : dist(b.g.player, t) + spread * 32;
            this.orbit(child, angle, reach, i % 2 ? -1 : 1);
          }
          s.root.branchesLeft--;
          this.launch(child);
        }
      }
    }
  }
}
