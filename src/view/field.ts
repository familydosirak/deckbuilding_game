namespace Rift {
  // Leave room on both ends of short segments for consecutive bends.
  function beamInset(beam: Beam) {
    const dx = beam.to.x + beam.dx - beam.from.x, dy = beam.to.y + beam.dy - beam.from.y;
    const length = Math.hypot(dx, dy);
    const fraction = length > 0 ? Math.min(0.4, 32 / length) : 0;
    return { x: dx * fraction, y: dy * fraction };
  }
  export function appendBeamPath(path: CanvasPath, beam: Beam) {
    const { from, to, previous } = beam;
    const inset = beamInset(beam);
    if (previous) {
      const entry = beamInset(previous);
      path.moveTo(from.x - entry.x, from.y - entry.y);
      path.quadraticCurveTo(from.x, from.y, from.x + inset.x, from.y + inset.y);
    } else path.moveTo(from.x, from.y);
    path.lineTo(to.x + beam.dx - (beam.continues ? inset.x : 0), to.y + beam.dy - (beam.continues ? inset.y : 0));
  }
  export class Field {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    bg = new Image();
    time = 0;
    zoom = 1.025;
    private quarterTurn = false;
    moveFromScreen(x: number, y: number): Point {
      return this.quarterTurn ? { x: y, y: -x } : { x, y };
    }
    constructor(canvas: HTMLCanvasElement) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d')!;
      this.bg.src = './assets/arena-topdown.png';
      for (const icon of ['core', 'player', 'saw', ...Object.keys(enemies)]) sprite(icon);
    }
    draw(g: Game, b: Battle | null, dt: number) {
      const canvas = this.canvas,
        c = this.ctx,
        width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      this.time += dt;
      this.quarterTurn = height > width;
      const angle = this.quarterTurn ? Math.PI / 2 : 0,
        w = this.quarterTurn ? height : width,
        h = this.quarterTurn ? width : height;
      this.zoom += ((g.phase === 'prep' ? 1.025 : 1) - this.zoom) * Math.min(1, dt * 3);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.imageSmoothingEnabled = false;
      c.save();
      c.translate(width / 2, height / 2);
      c.rotate(angle);
      c.scale(this.zoom, this.zoom);
      c.translate(-w / 2, -h / 2);
      // The painted socket sits at 47.1% of the map height. Anchor it to the core.
      const dockY = 0.471;
      if (this.bg.complete && this.bg.naturalWidth) {
        const scale = Math.max(w / this.bg.naturalWidth, h / (2 * dockY * this.bg.naturalHeight));
        const iw = this.bg.naturalWidth * scale,
          ih = this.bg.naturalHeight * scale;
        c.drawImage(this.bg, (w - iw) / 2, h / 2 - dockY * ih, iw, ih);
      } else {
        c.fillStyle = '#203d37';
        c.fillRect(0, 0, w, h);
      }
      const sx = Math.min(w / config.world.w, h / config.world.h),
        sy = sx,
        unit = sx;
      const x = (n: number) => w / 2 + (n - config.world.w / 2) * sx,
        y = (n: number) => h / 2 + (n - config.world.h / 2) * sy;
      function shadow(px: number, py: number, r: number) {
        c.fillStyle = '#08191480';
        c.beginPath();
        c.arc(px + unit, py + 2 * unit, r, 0, Math.PI * 2);
        c.fill();
      }
      function bar(px: number, py: number, wide: number, v: number, color: string, offset: number) {
        c.save();
        c.translate(px, py);
        c.rotate(-angle);
        c.fillStyle = '#102126';
        c.fillRect(-wide / 2 - 1, offset - 1, wide + 2, 4);
        c.fillStyle = color;
        c.fillRect(-wide / 2, offset, clamp(v, 0, 1) * wide, 2);
        c.restore();
      }
      const cx = x(500),
        cy = y(250),
        pulse = 1 + 0.025 * Math.sin(this.time * 2.5);
      c.save();
      c.translate(cx, cy);
      const glow = c.createRadialGradient(0, 0, 3 * unit, 0, 0, 52 * unit);
      glow.addColorStop(0, b?.coreFlash ? '#ff587dcc' : '#ffd36b9c');
      glow.addColorStop(0.55, '#ffcb542b');
      glow.addColorStop(1, '#ffc74400');
      c.fillStyle = glow;
      c.fillRect(-52 * unit, -52 * unit, 104 * unit, 104 * unit);
      const coreSize = 68 * unit * pulse;
      c.drawImage(sprite('core'), -coreSize / 2, -coreSize / 2, coreSize, coreSize);
      c.restore();
      if (g.core < config.coreHp) bar(cx, cy, 47 * unit, g.core / config.coreHp, '#b3daa8', 36 * unit);
      const p = b?.g.player || g.player,
        px = x(p.x),
        py = y(p.y);
      if (!p.dead) {
        const size = 35 * unit,
          step = b?.moving ? Math.sin(this.time * 19) * unit : 0;
        shadow(px, py, 12 * unit);
        c.save();
        c.translate(px, py);
        c.rotate((b?.heading ?? -0.65) + Math.PI / 2);
        if (p.immune > 0 && Math.sin(this.time * 36) > 0) c.globalAlpha = 0.5;
        c.drawImage(sprite('player'), -size / 2 + step * 0.45, -size / 2, size, size);
        c.restore();
        if (g.phase === 'prep' || p.hp < p.attack.maxHp)
          bar(px, py, 22 * unit, p.hp / p.attack.maxHp, '#9ff5db', 23 * unit);
      } else {
        c.save();
        c.translate(px, py);
        c.rotate(-angle);
        c.font = 'bold 12px Consolas, sans-serif';
        c.textAlign = 'center';
        c.fillStyle = '#ffbbcd';
        c.fillText('부활 ' + Math.ceil(p.dead) + '초', 0, 0);
        c.restore();
      }
      if (b) {
        for (const m of b.mobs) {
          const mx = x(m.x),
            my = y(m.y),
            sz = (m.type === 'boss' ? 57 : m.type === 'swarm' ? 17 : 2 * m.r + (m.type === 'armor' ? 5 : 8)) * unit;
          const target = m.type === 'hunter' && !p.dead ? p : b.corePos;
          shadow(mx, my, m.r * unit);
          c.save();
          c.translate(mx, my);
          c.rotate(Math.atan2(target.y - m.y, target.x - m.x) + Math.PI / 2);
          if (m.hit) c.filter = 'brightness(2.1)';
          else if (m.type === 'lancer' && m.pulse < 0.85) c.filter = 'brightness(1.5)';
          c.drawImage(sprite(m.type), -sz / 2, -sz / 2, sz, sz);
          c.restore();
          if (m.hp < m.max || m.type === 'boss') bar(mx, my, sz * 0.72, m.hp / m.max, '#fc88ae', -sz * 0.55);
          if (m.ice) {
            c.fillStyle = '#77daff';
            c.fillRect(mx - 5, my - sz * 0.45 - 5, 3 * unit, 4 * unit);
            c.strokeStyle = '#88deff';
            c.lineWidth = 2 * unit;
            c.beginPath();
            c.moveTo(mx - 9 * unit, my - unit);
            c.lineTo(mx - 5 * unit, my + 3 * unit);
            c.lineTo(mx + 6 * unit, my + 3 * unit);
            c.lineTo(mx + 10 * unit, my - 2 * unit);
            c.stroke();
          }
          if (m.type === 'boss' && m.pulse < 1) {
            c.strokeStyle = '#ff6d8199';
            c.setLineDash([5, 5]);
            c.beginPath();
            c.ellipse(mx, my, 100 * sx, 100 * sy, 0, 0, Math.PI * 2);
            c.stroke();
            c.setLineDash([]);
          }
        }
        for (const s of b.shots) {
          c.save();
          const radius = Math.max(2, s.r * unit);
          c.translate(x(s.x), y(s.y));
          if (s.orbit) {
            c.rotate(s.age * 10);
            const size = radius * 2.4;
            c.drawImage(sprite('saw', 'silver'), -size / 2, -size / 2, size, size);
          } else {
            c.rotate(Math.atan2(Math.sin(s.a) * sy, Math.cos(s.a) * sx));
            c.fillStyle = '#58e4d48a';
            c.fillRect(-radius * 3, -radius * 0.52, radius * 3.5, radius);
            c.fillStyle = '#b9fff7';
            c.fillRect(-radius, -radius * 0.6, radius * 2, radius * 1.2);
          }
          c.restore();
        }
        function drawRay(xx: number, yy: number, tx: number, ty: number, color: string, radius: number, arcSeed?: number) {
          c.beginPath();
          c.moveTo(xx, yy);
          if (arcSeed !== undefined)
            for (let i = 1; i < 5; i++) {
              const frac = i / 5;
              c.lineTo(
                xx + (tx - xx) * frac + Math.sin(i * 4 + arcSeed * 12) * 5,
                yy + (ty - yy) * frac + Math.cos(i * 7 + arcSeed * 5) * 6,
              );
            }
          c.lineTo(tx, ty);
          c.strokeStyle = c.shadowColor = color;
          c.shadowBlur = 9;
          c.lineWidth = radius * unit;
          c.stroke();
          c.shadowBlur = 0;
          c.lineWidth = 1;
          c.strokeStyle = '#fff3ff';
          c.stroke();
        }
        if (b.beams.length) {
          c.save();
          c.translate(x(0), y(0));
          c.scale(unit, unit);
          c.lineCap = 'round';
          const groups = new Map<string, { path: Path2D; color: string; width: number }>();
          for (const beam of b.beams) {
            const key = beam.color + '/' + beam.radius;
            let group = groups.get(key);
            if (!group) {
              group = { path: new Path2D(), color: beam.color, width: Math.max(2, beam.radius) };
              groups.set(key, group);
            }
            appendBeamPath(group.path, beam);
          }
          const core = new Path2D();
          c.shadowBlur = 9;
          for (const { path, color, width } of groups.values()) {
            c.strokeStyle = c.shadowColor = color;
            c.lineWidth = width;
            c.stroke(path);
            core.addPath(path);
          }
          c.shadowBlur = 0;
          c.strokeStyle = '#fff3ff';
          c.lineWidth = 1 / unit;
          c.stroke(core);
          c.restore();
        }
        for (const f of b.fx) {
          const q = f.life / f.max,
            xx = x(f.x),
            yy = y(f.y);
          c.save();
          c.globalAlpha = Math.min(1, q * 2);
          c.strokeStyle = c.fillStyle = f.color;
          if (f.kind === 'text') {
            c.font = 'bold ' + Math.max(10, f.r * unit) + 'px Consolas,monospace';
            c.textAlign = 'center';
            c.lineWidth = 2.8;
            c.strokeStyle = '#20162a';
            c.translate(xx, yy);
            c.rotate(-angle);
            const fy = -(16 + (1 - q) * 24) * unit;
            c.strokeText(f.label!, 0, fy);
            c.fillText(f.label!, 0, fy);
          } else if (f.kind === 'beam' || f.kind === 'arc') {
            const arc = f.kind === 'arc';
            drawRay(xx, yy, x(f.x2!), y(f.y2!), f.color, arc ? 2 : Math.max(2, f.r), arc ? f.seed : undefined);
          } else if (['ring', 'boom', 'shock'].includes(f.kind)) {
            c.beginPath();
            c.ellipse(
              xx,
              yy,
              Math.max(0.2, f.r * sx * (1 - q * 0.83)),
              Math.max(0.2, f.r * sy * (1 - q * 0.83)),
              0,
              0,
              Math.PI * 2,
            );
            c.lineWidth = 1 + q * 2;
            c.stroke();
            if (f.kind === 'boom') {
              c.globalAlpha = q * 0.27;
              c.fill();
            }
          } else
            for (let i = 0; i < 8; i++) {
              const ang = i * 0.785 + f.seed,
                r = f.r * (1 - q) * unit;
              c.fillRect(xx + Math.cos(ang) * r, yy + Math.sin(ang) * r, 2 + q * 2, 2 + q * 2);
            }
          c.restore();
        }
      }
      c.restore();
    }
  }
}
