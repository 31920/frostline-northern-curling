/* FROSTLINE stones, brushes and ice particles.
   A stone is layered like the real thing: soft contact shadow, dark running
   band, speckled granite body, polished top ring and a coloured handle that
   rotates with the stone's spin. Sweeping adds two animated brushes, flying
   ice chips and a bright polished trail that fades over a few seconds. */
(function () {
  'use strict';
  var F = window.FROST;
  var speckle = null;

  function granitePattern() {
    if (speckle) return speckle;
    var c = document.createElement('canvas');
    c.width = c.height = 96;
    var ctx = c.getContext('2d');
    var rand = F.rng(777);
    ctx.fillStyle = '#8d97a3';
    ctx.fillRect(0, 0, 96, 96);
    for (var i = 0; i < 1500; i++) {
      var shades = ['#6e7885', '#a7b1bc', '#5b646f', '#c3ccd5', '#7c8794'];
      ctx.fillStyle = shades[Math.floor(rand() * shades.length)];
      ctx.fillRect(rand() * 96, rand() * 96, 1.8, 1.8);
    }
    speckle = c;
    return c;
  }

  function drawStone(ctx, s, opts) {
    opts = opts || {};
    var team = F.TEAMS[s.team];
    var r = s.r;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

    // Contact shadow and faint reflection.
    ctx.fillStyle = 'rgba(18,48,86,0.30)';
    ctx.beginPath();
    ctx.ellipse(4, r * 0.52, r * 1.04, r * 0.42, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = team.glow + '0.16)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.62, r * 0.9, r * 0.3, 0, 0, 7);
    ctx.fill();

    // Running band (dark base) then granite body.
    var base = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r * 1.05);
    base.addColorStop(0, '#7d8794');
    base.addColorStop(0.75, '#59636f');
    base.addColorStop(1, '#39424d');
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.arc(0, 2, r, 0, 7); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(0, -2, r * 0.94, 0, 7); ctx.clip();
    ctx.drawImage(granitePattern(), -r, -r - 2, r * 2, r * 2);
    var shade = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.15, 0, 0, r * 1.1);
    shade.addColorStop(0, 'rgba(255,255,255,0.38)');
    shade.addColorStop(0.55, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(10,24,44,0.42)');
    ctx.fillStyle = shade;
    ctx.fillRect(-r, -r - 2, r * 2, r * 2);
    ctx.restore();

    // Polished top ring in team colour.
    ctx.beginPath(); ctx.arc(0, -3, r * 0.66, 0, 7);
    ctx.fillStyle = '#d7dee6'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -3, r * 0.60, 0, 7);
    var ringGrad = ctx.createLinearGradient(-r, -r, r, r);
    ringGrad.addColorStop(0, team.main);
    ringGrad.addColorStop(1, team.deep);
    ctx.fillStyle = ringGrad; ctx.fill();

    // Handle: two posts and an arched grip, rotating with the stone.
    ctx.save();
    ctx.translate(0, -3);
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(10,24,44,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 6, r * 0.52, r * 0.2, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = team.deep;
    ctx.lineWidth = r * 0.30;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.46, r * 0.16);
    ctx.quadraticCurveTo(0, -r * 0.52, r * 0.46, r * 0.16);
    ctx.stroke();
    ctx.strokeStyle = team.main;
    ctx.lineWidth = r * 0.20;
    ctx.beginPath();
    ctx.moveTo(-r * 0.46, r * 0.10);
    ctx.quadraticCurveTo(0, -r * 0.58, r * 0.46, r * 0.10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.moveTo(-r * 0.30, -r * 0.22);
    ctx.quadraticCurveTo(0, -r * 0.52, r * 0.30, -r * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#e8eef4';
    [-0.46, 0.46].forEach(function (k) {
      ctx.beginPath(); ctx.arc(r * k, r * 0.14, r * 0.11, 0, 7); ctx.fill();
    });
    ctx.restore();

    // Specular kiss on the granite shoulder.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.48, -r * 0.55, r * 0.20, r * 0.09, -0.6, 0, 7);
    ctx.fill();

    if (opts.scoring) {
      ctx.strokeStyle = 'rgba(255,196,64,0.95)';
      ctx.lineWidth = 4;
      ctx.shadowColor = 'rgba(255,190,50,0.9)';
      ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(0, 0, r + 7, 0, 7); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (opts.active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.arc(0, 0, r + 11, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /* Two sweeping brushes ahead of the stone, stroking alternately. */
  function drawBrushes(ctx, stone, time) {
    var sp = F.physics.speed(stone);
    if (sp < 20) return;
    var ux = stone.vx / sp, uy = stone.vy / sp;
    var px = -uy, py = ux;
    [-1, 1].forEach(function (side, i) {
      var phase = Math.sin(time * 26 + i * Math.PI);
      var bx = stone.x + ux * (stone.r + 38) + px * side * 46 + px * phase * 15;
      var by = stone.y + uy * (stone.r + 38) + py * side * 46 + py * phase * 15;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.atan2(uy, ux));
      // Handle reaching back toward the sweeper.
      ctx.strokeStyle = '#274b73';
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-86, side * 34);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(-84, side * 34 - 2);
      ctx.stroke();
      // Brush head with bristles.
      ctx.fillStyle = F.TEAMS[stone.team].main;
      F.roundRect(ctx, -15, -34, 30, 68, 9); ctx.fill();
      ctx.fillStyle = F.TEAMS[stone.team].deep;
      F.roundRect(ctx, -15, -34, 30, 14, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (var b = -28; b <= 28; b += 8) ctx.fillRect(10, b - 2, 10, 4);
      ctx.restore();
    });
  }

  /* Particle pool: ice chips from collisions and sweeping, celebration snow. */
  function Particles() { this.list = []; }
  Particles.prototype.burst = function (x, y, count, color, power) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = (0.25 + Math.random()) * (power || 160);
      this.list.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
        life: 0.45 + Math.random() * 0.6, age: 0,
        size: 1.6 + Math.random() * 3.4, color: color || 'rgba(235,248,255,'
      });
    }
  };
  Particles.prototype.snow = function (count) {
    for (var i = 0; i < count; i++) {
      this.list.push({
        x: Math.random() * F.W, y: -10 - Math.random() * 200,
        vx: -18 + Math.random() * 36, vy: 46 + Math.random() * 70,
        life: 7, age: 0, size: 2 + Math.random() * 3.6, color: 'rgba(255,255,255,', snow: true
      });
    }
  };
  Particles.prototype.update = function (dt) {
    this.list = this.list.filter(function (p) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.snow) { p.vy += 260 * dt; p.vx *= Math.pow(0.4, dt); }
      return p.age < p.life;
    });
  };
  Particles.prototype.draw = function (ctx) {
    this.list.forEach(function (p) {
      var alpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color + (alpha * 0.95) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    });
  };

  F.stones = { drawStone: drawStone, drawBrushes: drawBrushes, Particles: Particles };
})();
