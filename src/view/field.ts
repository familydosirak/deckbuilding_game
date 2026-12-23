namespace Rift {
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
      for (const icon of ['core', 'player', ...Object.keys(enemies)]) sprite(icon);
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
          const states = [m.fire ? '#ff994e' : '', m.poison ? '#9de476' : '', m.ice ? '#77daff' : ''].filter(
            Boolean,
          );
          states.forEach((color, i) => {
            c.fillStyle = color;
            c.fillRect(mx - 5 + i * 5, my - sz * 0.45 - 5, 3 * unit, 4 * unit);
          });
          if (m.fire) {
            for (let i = 0; i < 3; i++) {
              const stage = (this.time * 2 + i / 3) % 1;
              c.fillStyle = i === 1 ? '#ffe075' : '#ff893b';
              c.fillRect(
                mx + (i - 1) * 5 * unit,
                my - (5 + stage * 13) * unit,
                3 * unit,
                (1 - stage) * 6 * unit,
              );
            }
          }
          if (m.poison) {
            c.strokeStyle = '#96de6e';
            c.lineWidth = unit;
            for (let i = 0; i < 2; i++) {
              const stage = (this.time + i * 0.5) % 1;
              c.beginPath();
              c.arc(mx + (i ? 7 : -6) * unit, my - stage * 15 * unit, 2 * unit, 0, Math.PI * 2);
              c.stroke();
            }
          }
          if (m.ice) {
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
          c.translate(x(s.x), y(s.y));
          const saw = s.kind === 'saw' || s.kind === 'energySaw',
            radius = Math.max(2, s.r * unit);
          if (saw) {
            c.rotate(this.time * 10);
            const energy = s.kind === 'energySaw';
            c.shadowColor = energy ? '#fd6be6' : '#6eeedc';
            c.shadowBlur = energy ? 9 : 2;
            c.drawImage(
              sprite('saw', energy ? 'violet' : 'silver'),
              -radius,
              -radius,
              radius * 2,
              radius * 2,
            );
            if (energy) {
              c.strokeStyle = '#ff91f0';
              c.lineWidth = Math.max(1.5, 2 * unit);
              for (let i = 0; i < 3; i++) {
                c.beginPath();
                c.arc(0, 0, radius * 0.95, i * 2.094, i * 2.094 + 1.58);
                c.stroke();
              }
              c.fillStyle = '#d9fbff';
              c.fillRect(-2 * unit, -2 * unit, 4 * unit, 4 * unit);
            }
            if (p.attack.mods.chain) {
              c.strokeStyle = '#9beeff';
              c.lineWidth = Math.max(1.5, 2 * unit);
              c.beginPath();
              c.moveTo(-radius, radius * 0.35);
              c.lineTo(0, -radius * 0.55);
              c.lineTo(-radius * 0.14, radius * 0.4);
              c.lineTo(radius, -radius * 0.45);
              c.stroke();
            }
          } else {
            c.rotate(Math.atan2(Math.sin(s.a) * sy, Math.cos(s.a) * sx));
            c.fillStyle = '#58e4d48a';
            c.fillRect(-radius * 3, -radius * 0.52, radius * 3.5, radius);
            c.fillStyle = '#b9fff7';
            c.fillRect(-radius, -radius * 0.6, radius * 2, radius * 1.2);
          }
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
            c.beginPath();
            c.moveTo(xx, yy);
            const tx = x(f.x2!),
              ty = y(f.y2!);
            if (f.kind === 'arc')
              for (let i = 1; i < 5; i++) {
                const frac = i / 5;
                c.lineTo(
                  xx + (tx - xx) * frac + Math.sin(i * 4 + f.seed * 12) * 5,
                  yy + (ty - yy) * frac + Math.cos(i * 7 + f.seed * 5) * 6,
                );
              }
            c.lineTo(tx, ty);
            c.shadowColor = f.color;
            c.shadowBlur = 9;
            c.lineWidth = (f.kind === 'arc' ? 2 : Math.max(2, f.r)) * unit;
            c.stroke();
            c.shadowBlur = 0;
            c.lineWidth = 1;
            c.strokeStyle = '#fff3ff';
            c.stroke();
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
