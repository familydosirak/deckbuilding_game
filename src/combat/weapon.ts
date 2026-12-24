namespace Rift {
  const aim = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
  function turn(from: number, to: number, limit: number) {
    const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + clamp(diff, -limit, limit);
  }
  export class Weapon {
    constructor(private b: Battle) {}
    get a() {
      return this.b.g.player.attack;
    }
    fire(target?: Mob) {
      const b = this.b,
        p = b.g.player,
        a = this.a,
        m = a.mods;
      if (!m.saw) b.beams.length = 0;
      if (!target && !m.saw) return;
      if (target && (target.x !== p.x || target.y !== p.y)) b.heading = aim(p, target);
      const root = { id: ++b.attackId, branchesLeft: config.caps.branches };
      let count = Math.min(config.caps.raysPerShot, a.shots);
      if (m.radial && (m.saw || !(m.laser || m.chain)))
        count = Math.min(count, config.caps.projectiles - b.shots.length);
      const axis = m.radial || (target && (!m.saw || m.home)) ? b.heading : -Math.PI / 2;
      if (!m.laser || m.saw) b.visual('muzzle', p, '#b5fff8', 12, 0.12);
      for (let i = 0; i < count; i++) {
        const offset = m.radial ? (i * Math.PI * 2) / count : (i - (count - 1) / 2) * 0.105;
        const s = this.shot(p, axis + offset, root, 0, 1);
        if (!s) break;
        this.launch(s, p);
      }
    }
    private launch(s: Shot, origin: Point, incoming?: Beam) {
      if (!s.orbit && s.kind !== 'bolt') this.ray(s, origin, incoming);
      else this.b.shots.push(s);
    }
    private shot(pos: Point, angle: number, root: Shot['root'], depth: number, power: number): Shot | undefined {
      const b = this.b,
        a = this.a,
        m = a.mods;
      if (b.shots.length >= config.caps.projectiles) return;
      const s: Shot = {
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
      if (m.saw && depth === 0) {
        s.r = a.size * 3;
        const radius = config.sawOrbitRadius;
        const spin = a.shotSpeed * (1 + 0.25 * (m.saw - 1)) / radius;
        s.v = spin * radius;
        s.orbit = { angle, radius, spin };
        s.life = (2 * Math.PI / spin) * (m.back ? 2 : 1);
        this.moveOrbit(s, 0);
      }
      return s;
    }
    private moveOrbit(s: Shot, dt: number) {
      const p = this.b.g.player, o = s.orbit!;
      o.angle += o.spin * dt;
      s.x = p.x + Math.cos(o.angle) * o.radius;
      s.y = p.y + Math.sin(o.angle) * o.radius;
      s.a = o.angle + Math.PI / 2;
    }
    private rayVisual(s: Shot, from: Point, to: Point, color: string, radius: number, duration: number, previous?: Beam, endAnchor = to) {
      const b = this.b;
      if (s.kind === 'laser' && !s.orbit) {
        if (from.x === to.x && from.y === to.y) return previous;
        if (b.beams.length >= config.caps.particles) return;
        const beam: Beam = { from, to: endAnchor, dx: to.x - endAnchor.x, dy: to.y - endAnchor.y,
          color, radius, previous, continues: false };
        if (this.a.mods.saw) beam.remaining = 1 / this.a.rate;
        if (previous) previous.continues = true;
        b.beams.push(beam);
        return beam;
      } else {
        b.visual(s.kind === 'laser' ? 'beam' : 'arc', from, color, radius, duration, { x2: to.x, y2: to.y });
      }
    }
    private ray(s: Shot, origin: Point, incoming?: Beam) {
      const b = this.b,
        a = this.a,
        m = a.mods;
      let budget =
        a.range * (1 + 0.12 * (m.shotSpeedPct || 0)) * (1.25 + (m.bounce || 0) + (m.back ? 0.8 : 0));
      const hit = s.visited;
      let traveled = 0, last = origin;
      const color = m.laser ? '#fd65de' : '#82eeff';
      const trace = (end: Point = { x: s.x, y: s.y }, anchor = end) => {
        incoming = this.rayVisual(s, last, end, color, s.r, 0.18, incoming, anchor);
        last = end;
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
            const next = turn(s.a, aim(s, t), 0.02 * m.home);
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
          // Branches start at the mob, so keep the incoming and continuing beams on that same moving point.
          const junction = m.laser && (m.chain || (m.split && s.depth === 0 && s.root.branchesLeft > 0));
          if (junction) trace(t);
          this.impact(s, t, junction ? incoming : undefined);
          if (s.pierce-- <= 0) {
            if (m.back && !s.returning) {
              if (!junction) trace();
              s.returning = true;
              hit.clear();
              s.pierce = m.pierce || 0;
            } else {
              if (!junction) trace({ x: s.x, y: s.y }, m.laser ? t : undefined);
              return;
            }
          }
          break;
        }
        if (s.returning && dist(s, b.g.player) <= 9) {
          trace(m.laser ? b.g.player : undefined);
          return;
        }
      }
      trace();
    }
    step(dt: number) {
      const b = this.b,
        a = this.a,
        m = a.mods,
        p = b.g.player,
        existing = b.shots.length;
      if (m.saw && b.beams.length)
        b.beams = b.beams.filter(beam => beam.remaining !== undefined && (beam.remaining -= dt) > 0);
      for (let i = 0; i < existing; i++) {
        const s = b.shots[i];
        s.life -= dt;
        s.age += dt;
        if (s.life <= 0) continue;
        if (m.back && !s.returning && (s.orbit ? s.age > s.life : s.age > (a.range / s.v) * 0.74)) {
          s.returning = true;
          s.visited.clear();
          if (s.orbit) s.pierce = m.pierce || 0;
        }
        if (s.returning && !s.orbit) {
          s.a = aim(s, p);
          if (dist(s, p) < 10) {
            s.life = 0;
            continue;
          }
        } else if (m.home && !s.returning && !s.orbit) {
          const target = b.grid.closest(s, a.range * 0.75, s.visited);
          if (target) s.a = turn(s.a, aim(s, target), dt * (1.25 + m.home));
        }
        const d = s.v * dt,
          slices = Math.max(1, Math.ceil(d / (s.r + 6)));
        for (let j = 0; j < slices && s.life > 0; j++) {
          if (s.orbit) {
            const { w, h } = config.world;
            const inside = s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= h;
            this.moveOrbit(s, dt / slices);
            if (s.bounce > 0 && inside && (s.x < 0 || s.x > w || s.y < 0 || s.y > h)) {
              s.bounce--;
              s.visited.clear();
            }
          } else {
            s.x += (Math.cos(s.a) * d) / slices;
            s.y += (Math.sin(s.a) * d) / slices;
          }
          if (!s.orbit && (s.x <= 0 || s.x >= 1000 || s.y <= 0 || s.y >= 500)) {
            if (s.bounce > 0) {
              s.bounce--;
              if (s.x <= 0 || s.x >= 1000) s.a = Math.PI - s.a;
              if (s.y <= 0 || s.y >= 500) s.a = -s.a;
              s.x = clamp(s.x, 1, 999);
              s.y = clamp(s.y, 1, 499);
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
          if (s.pierce < 0) continue;
          const t = b.grid.near(s, s.r + 22).find(t => !s.visited.has(t.id) && dist(s, t) <= s.r + t.r);
          if (t) {
            s.visited.add(t.id);
            this.impact(s, t);
            if (s.pierce-- <= 0) {
              if (m.back && !s.returning) {
                // The returning saw gets its next hit on the second lap.
                if (s.orbit) continue;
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
      if (m.ice) t.ice = 2;
    }
    private impact(s: Shot, t: Mob, incoming?: Beam) {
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
        let previous = incoming;
        const seen = new Set([t.id]);
        for (let i = 0; i < Math.min(config.caps.chains, m.chain + 1); i++) {
          const to = b.grid.closest(cur, 85 + 8 * m.chain, seen);
          if (!to) break;
          seen.add(to.id);
          previous = this.rayVisual(s, cur, to, '#9beeff', 3, 0.21, previous);
          b.damage(to, power * 0.72);
          this.applyStatus(to);
          cur = to;
        }
      }
      if (m.split && s.depth === 0) {
        const count = Math.min(s.root.branchesLeft, 1 + m.split);
        for (let i = 0; i < count; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const angle = s.a + side * Math.PI / 2;
          const child = this.shot(t, angle, s.root, 1, s.power * 0.5);
          if (!child) break;
          child.visited.add(t.id);
          s.root.branchesLeft--;
          this.launch(child, t, incoming);
        }
      }
    }
  }
}
