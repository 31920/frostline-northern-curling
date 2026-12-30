/* FROSTLINE arena — the aurora-night stadium and the ice itself.
   Everything is drawn procedurally: night sky, aurora ribbons, snow peaks,
   pine forest, floodlit stands, and a sheet of ice with pebble grain,
   scratches, lamp reflections and the four house rings. The static scene is
   pre-rendered once to an offscreen canvas; only aurora shimmer, trails and
   stones are drawn per frame. */
(function () {
  'use strict';
  var F = window.FROST;
  var S = F.SHEET, HOUSE = F.HOUSE;
  var backdrop = null;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  F.roundRect = rr;

  function auroraBand(ctx, baseY, amp, hue, alpha, rand) {
    for (var layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      for (var x = -40; x <= F.W + 40; x += 24) {
        var y = baseY + Math.sin(x / 420 + layer * 1.7) * amp +
                Math.sin(x / 130 + layer) * amp * 0.28 + layer * 26;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (var x2 = F.W + 40; x2 >= -40; x2 -= 24) {
        var y2 = baseY + 120 + layer * 30 + Math.sin(x2 / 420 + layer * 1.7) * amp;
        ctx.lineTo(x2, y2);
      }
      ctx.closePath();
      var g = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 190);
      g.addColorStop(0, 'hsla(' + hue + ',95%,72%,' + alpha + ')');
      g.addColorStop(0.55, 'hsla(' + (hue + 45) + ',90%,60%,' + alpha * 0.45 + ')');
      g.addColorStop(1, 'hsla(' + (hue + 80) + ',90%,55%,0)');
      ctx.fillStyle = g;
      ctx.fill();
    }
    void rand;
  }

  function mountains(ctx, rand) {
    var layers = [
      { base: 300, h: 210, color: '#16283f', snow: 'rgba(210,230,250,0.85)' },
      { base: 360, h: 150, color: '#0f1e30', snow: 'rgba(190,215,240,0.7)' }
    ];
    layers.forEach(function (L, li) {
      ctx.beginPath();
      ctx.moveTo(-20, L.base);
      var x = -20;
      var peaks = [];
      while (x < F.W + 60) {
        var w = 190 + rand() * 260;
        var peakY = L.base - L.h * (0.55 + rand() * 0.6);
        ctx.lineTo(x + w / 2, peakY);
        ctx.lineTo(x + w, L.base - rand() * 40);
        peaks.push({ x: x + w / 2, y: peakY, w: w });
        x += w;
      }
      ctx.lineTo(F.W + 20, L.base + 60);
      ctx.lineTo(-20, L.base + 60);
      ctx.closePath();
      ctx.fillStyle = L.color;
      ctx.fill();
      // Snow caps.
      ctx.fillStyle = L.snow;
      peaks.forEach(function (p) {
        var cap = p.w * 0.16;
        ctx.beginPath();
        ctx.moveTo(p.x - cap, p.y + cap * 1.15);
        ctx.lineTo(p.x, p.y);
        ctx.lineTo(p.x + cap, p.y + cap * 1.15);
        ctx.lineTo(p.x + cap * 0.4, p.y + cap * 0.8);
        ctx.lineTo(p.x, p.y + cap * 1.05);
        ctx.lineTo(p.x - cap * 0.45, p.y + cap * 0.75);
        ctx.closePath();
        ctx.fill();
      });
      void li;
    });
  }

  function pines(ctx, rand) {
    for (var i = 0; i < 90; i++) {
      var x = rand() * F.W;
      var y = 330 + rand() * 60;
      var h = 34 + rand() * 54;
      if (x > S.x - 30 && x < S.x + S.w + 30 && y > 360) continue;
      ctx.fillStyle = 'rgba(10,34,34,0.92)';
      for (var t = 0; t < 3; t++) {
        var w = h * (0.62 - t * 0.16);
        var ty = y - h * (0.32 + t * 0.3);
        ctx.beginPath();
        ctx.moveTo(x - w / 2, ty + h * 0.34);
        ctx.lineTo(x, ty);
        ctx.lineTo(x + w / 2, ty + h * 0.34);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(220,238,252,0.5)';
      ctx.beginPath();
      ctx.moveTo(x - 3, y - h * 0.92 + 8);
      ctx.lineTo(x, y - h * 0.92);
      ctx.lineTo(x + 3, y - h * 0.92 + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function stands(ctx, rand) {
    // Floodlit grandstands left and right of the sheet, warm crowd dots.
    [[-30, 250, 300], [F.W - 270, 250, 300]].forEach(function (stand) {
      var x = stand[0], y = stand[1], w = stand[2];
      ctx.fillStyle = '#0b1830';
      rr(ctx, x, y, w, 640, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(120,190,255,0.35)';
      ctx.lineWidth = 2; ctx.stroke();
      for (var row = 0; row < 16; row++) {
        for (var col = 0; col < 12; col++) {
          var cx = x + 24 + col * ((w - 48) / 11) + (rand() - 0.5) * 6;
          var cy = y + 42 + row * 37 + (rand() - 0.5) * 5;
          var warm = ['#ffd9a0', '#ffb27a', '#fff1d6', '#9fd0ff', '#ff9d9d'][Math.floor(rand() * 5)];
          ctx.globalAlpha = 0.35 + rand() * 0.6;
          ctx.fillStyle = warm;
          ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      // Roof light strip.
      var g = ctx.createLinearGradient(x, y, x + w, y);
      g.addColorStop(0, 'rgba(255,190,110,0)');
      g.addColorStop(0.5, 'rgba(255,205,130,0.95)');
      g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + 8, y + 10, w - 16, 5);
    });
  }

  function iceSheet(ctx, rand) {
    // Apron of packed snow around the sheet.
    ctx.fillStyle = '#dcebf7';
    rr(ctx, S.x - 34, S.y - 34, S.w + 68, S.h + 68, 42); ctx.fill();
    ctx.fillStyle = 'rgba(160,195,228,0.5)';
    rr(ctx, S.x - 34, S.y + S.h - 6, S.w + 68, 40, 20); ctx.fill();

    // Ice body: glacier-white centre fading to pale blue edges.
    var g = ctx.createRadialGradient(HOUSE.x, HOUSE.y, 120, 960, 540, 1250);
    g.addColorStop(0, '#f4faff');
    g.addColorStop(0.45, '#e4f1fc');
    g.addColorStop(1, '#c3dcf2');
    ctx.fillStyle = g;
    rr(ctx, S.x, S.y, S.w, S.h, 30); ctx.fill();

    ctx.save();
    rr(ctx, S.x, S.y, S.w, S.h, 30); ctx.clip();

    // Lengthwise sheen bands from the floodlights.
    for (var i = 0; i < 5; i++) {
      var bx = S.x + 140 + i * 330;
      var bg = ctx.createLinearGradient(bx - 110, 0, bx + 110, 0);
      bg.addColorStop(0, 'rgba(255,255,255,0)');
      bg.addColorStop(0.5, 'rgba(255,255,255,0.20)');
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(bx - 110, S.y, 220, S.h);
    }
    // Pebble grain.
    for (var p = 0; p < 5200; p++) {
      var px = S.x + rand() * S.w, py = S.y + rand() * S.h;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,180,220,0.35)';
      ctx.fillRect(px, py, 1.6, 1.6);
    }
    // Old skate scratches and faint cracks.
    ctx.lineWidth = 1;
    for (var s2 = 0; s2 < 130; s2++) {
      var sx = S.x + rand() * S.w, sy = S.y + rand() * S.h;
      var len = 30 + rand() * 150, ang = (rand() - 0.5) * 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.10 + rand() * 0.22) + ')';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }
    // Centre snowflake emblem, barely-there under the ice.
    drawSnowflake(ctx, 760, 540, 150, 'rgba(90,150,210,0.13)', 7);

    // Delivery lane shading and the arena wordmark under the ice.
    var lane = ctx.createLinearGradient(0, HOUSE.y - 190, 0, HOUSE.y + 190);
    lane.addColorStop(0, 'rgba(120,180,235,0)');
    lane.addColorStop(0.5, 'rgba(120,180,235,0.13)');
    lane.addColorStop(1, 'rgba(120,180,235,0)');
    ctx.fillStyle = lane;
    ctx.fillRect(S.x, HOUSE.y - 190, S.w, 380);
    ctx.fillStyle = 'rgba(30,90,160,0.16)';
    ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A U R O R A   A R E N A', 700, S.y + S.h - 52);
    ctx.fillText('F R O S T L I N E', 700, S.y + 84);

    // House rings: deep blue, white, coral red, white, centre dot.
    var rings = [
      [HOUSE.r, '#14509e'], [HOUSE.r * 0.72, '#f6fbff'],
      [HOUSE.r * 0.44, '#e8402f'], [HOUSE.r * 0.20, '#f6fbff']
    ];
    rings.forEach(function (ring) {
      ctx.beginPath();
      ctx.arc(HOUSE.x, HOUSE.y, ring[0], 0, 7);
      ctx.fillStyle = ring[1];
      ctx.fill();
    });
    // Worn ice over the paint.
    for (var w2 = 0; w2 < 900; w2++) {
      var a = rand() * Math.PI * 2, rad = Math.sqrt(rand()) * HOUSE.r;
      ctx.fillStyle = 'rgba(240,248,255,' + (0.12 + rand() * 0.3) + ')';
      ctx.fillRect(HOUSE.x + Math.cos(a) * rad, HOUSE.y + Math.sin(a) * rad, 2.2, 2.2);
    }
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, 13, 0, 7);
    ctx.fillStyle = '#0d3f7d'; ctx.fill();
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r, 0, 7);
    ctx.strokeStyle = 'rgba(20,70,140,0.55)'; ctx.lineWidth = 3; ctx.stroke();

    // Lines: centre, tee, hog, back, sidelines.
    ctx.strokeStyle = 'rgba(30,90,160,0.5)'; ctx.lineWidth = 3;
    line(ctx, S.x + 26, HOUSE.y, S.x + S.w - 26, HOUSE.y);
    ctx.strokeStyle = 'rgba(216,52,38,0.85)'; ctx.lineWidth = 7;
    line(ctx, F.HOG_X, S.y + 18, F.HOG_X, S.y + S.h - 18);
    ctx.strokeStyle = 'rgba(30,90,160,0.65)'; ctx.lineWidth = 4;
    line(ctx, HOUSE.x, S.y + 18, HOUSE.x, S.y + S.h - 18);
    line(ctx, F.BACK_X, S.y + 18, F.BACK_X, S.y + S.h - 18);
    // Hack marks.
    ctx.strokeStyle = 'rgba(20,60,110,0.8)'; ctx.lineWidth = 6;
    line(ctx, F.HACK.x - 26, F.HACK.y - 30, F.HACK.x + 6, F.HACK.y - 6);
    line(ctx, F.HACK.x - 26, F.HACK.y + 30, F.HACK.x + 6, F.HACK.y + 6);
    ctx.restore();

    // Board and glowing edge.
    ctx.strokeStyle = '#0e2c52'; ctx.lineWidth = 10;
    rr(ctx, S.x - 5, S.y - 5, S.w + 10, S.h + 10, 34); ctx.stroke();
    ctx.strokeStyle = 'rgba(94,225,255,0.75)'; ctx.lineWidth = 3;
    rr(ctx, S.x - 12, S.y - 12, S.w + 24, S.h + 24, 38); ctx.stroke();
  }

  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawSnowflake(ctx, x, y, r, color, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      line(ctx, 0, 0, 0, -r);
      line(ctx, 0, -r * 0.55, -r * 0.24, -r * 0.8);
      line(ctx, 0, -r * 0.55, r * 0.24, -r * 0.8);
      line(ctx, 0, -r * 0.82, -r * 0.16, -r * 1.0);
      line(ctx, 0, -r * 0.82, r * 0.16, -r * 1.0);
    }
    ctx.restore();
  }
  F.drawSnowflake = drawSnowflake;

  function buildBackdrop() {
    var c = document.createElement('canvas');
    c.width = F.W; c.height = F.H;
    var ctx = c.getContext('2d');
    var rand = F.rng(20261230);

    var sky = ctx.createLinearGradient(0, 0, 0, F.H);
    sky.addColorStop(0, '#04101f');
    sky.addColorStop(0.42, '#0a2140');
    sky.addColorStop(0.75, '#103257');
    sky.addColorStop(1, '#0a1e38');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, F.W, F.H);

    // Stars.
    for (var i = 0; i < 420; i++) {
      var sx = rand() * F.W, sy = rand() * 430;
      ctx.globalAlpha = 0.25 + rand() * 0.75;
      ctx.fillStyle = rand() > 0.85 ? '#bfe9ff' : '#ffffff';
      var r = rand() > 0.94 ? 2.1 : 1.15;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon.
    var moon = ctx.createRadialGradient(1708, 104, 8, 1708, 104, 90);
    moon.addColorStop(0, 'rgba(240,250,255,0.95)');
    moon.addColorStop(0.32, 'rgba(210,235,255,0.55)');
    moon.addColorStop(1, 'rgba(210,235,255,0)');
    ctx.fillStyle = moon;
    ctx.beginPath(); ctx.arc(1708, 104, 90, 0, 7); ctx.fill();
    ctx.fillStyle = '#eef7ff';
    ctx.beginPath(); ctx.arc(1708, 104, 30, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(180,205,230,0.6)';
    ctx.beginPath(); ctx.arc(1696, 96, 6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(1718, 114, 4.5, 0, 7); ctx.fill();

    auroraBand(ctx, 66, 46, 152, 0.34, rand);
    auroraBand(ctx, 150, 34, 186, 0.20, rand);
    mountains(ctx, rand);
    pines(ctx, rand);
    stands(ctx, rand);
    iceSheet(ctx, rand);
    boards(ctx);
    foreground(ctx, rand);

    // Vignette to seat the sheet in the night.
    var vg = ctx.createRadialGradient(960, 520, 620, 960, 540, 1250);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2,8,20,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, F.W, F.H);
    return c;
  }

  /* Sponsor-style boards along the apron and team flags on the rails. */
  function boards(ctx) {
    [S.y - 30, S.y + S.h + 6].forEach(function (y) {
      ctx.fillStyle = '#0a2140';
      F.roundRect(ctx, S.x + 60, y, S.w - 120, 24, 8); ctx.fill();
      ctx.fillStyle = 'rgba(160,225,255,0.92)';
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var words = 'FROSTLINE  ·  NORTHERN CURLING  ·  EMBER vs TIDAL  ·  AURORA ARENA  ·  ';
      ctx.fillText(words.repeat(2), 960, y + 13);
    });
    // Flags: ember orange and tidal blue pennants on the top rail.
    for (var i = 0; i < 9; i++) {
      var fx = 300 + i * 165;
      ctx.strokeStyle = 'rgba(200,230,255,0.7)';
      ctx.lineWidth = 3;
      line(ctx, fx, S.y - 34, fx, S.y - 96);
      ctx.fillStyle = i % 2 ? '#1e7fe0' : '#ff5a2a';
      ctx.beginPath();
      ctx.moveTo(fx, S.y - 96);
      ctx.lineTo(fx + 52, S.y - 82);
      ctx.lineTo(fx, S.y - 68);
      ctx.closePath();
      ctx.fill();
    }
  }

  /* Snowy pine silhouettes framing the bottom corners. */
  function foreground(ctx, rand) {
    [0, 1].forEach(function (side) {
      for (var i = 0; i < 7; i++) {
        var x = side ? F.W - 30 - i * 44 - rand() * 20 : 30 + i * 44 + rand() * 20;
        var h = 120 + rand() * 130;
        var y = F.H + 6;
        ctx.fillStyle = 'rgba(6,26,30,0.95)';
        for (var t = 0; t < 3; t++) {
          var w = h * (0.58 - t * 0.15);
          var ty = y - h * (0.3 + t * 0.3);
          ctx.beginPath();
          ctx.moveTo(x - w / 2, ty + h * 0.36);
          ctx.lineTo(x, ty);
          ctx.lineTo(x + w / 2, ty + h * 0.36);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(225,242,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(x - 5, y - h * 0.9 + 14);
        ctx.lineTo(x, y - h * 0.9);
        ctx.lineTo(x + 5, y - h * 0.9 + 14);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  /* Animated aurora shimmer drawn over the static backdrop. */
  function shimmer(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (var band = 0; band < 2; band++) {
      ctx.beginPath();
      var baseY = 84 + band * 78;
      for (var x = -40; x <= F.W + 40; x += 32) {
        var y = baseY + Math.sin(x / 380 + time * 0.35 + band * 2.1) * 38;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (var x2 = F.W + 40; x2 >= -40; x2 -= 32) {
        ctx.lineTo(x2, baseY + 96 + Math.sin(x2 / 380 + time * 0.35 + band * 2.1) * 38);
      }
      ctx.closePath();
      var g = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 130);
      g.addColorStop(0, 'rgba(90,255,205,' + (0.10 - band * 0.035) + ')');
      g.addColorStop(1, 'rgba(90,160,255,0)');
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }

  /* Original team crests, drawn with simple paths: a flame fox for EMBER,
     a cresting whale for TIDAL. */
  function crest(ctx, kind, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 60, size / 60);
    ctx.fillStyle = color;
    if (kind === 'fox') {
      ctx.beginPath();
      ctx.moveTo(-24, -26); ctx.lineTo(-8, -12); ctx.lineTo(0, -18);
      ctx.lineTo(8, -12); ctx.lineTo(24, -26); ctx.lineTo(20, 2);
      ctx.lineTo(0, 28); ctx.lineTo(-20, 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.moveTo(-11, 4); ctx.lineTo(0, 24); ctx.lineTo(11, 4);
      ctx.lineTo(4, 2); ctx.lineTo(0, 8); ctx.lineTo(-4, 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#23110a';
      ctx.beginPath(); ctx.arc(-9, -4, 2.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(9, -4, 2.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 15, 2.8, 0, 7); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-28, 8);
      ctx.quadraticCurveTo(-12, -22, 14, -16);
      ctx.quadraticCurveTo(28, -12, 30, -26);
      ctx.lineTo(34, -6);
      ctx.quadraticCurveTo(28, 12, 2, 16);
      ctx.quadraticCurveTo(-18, 18, -28, 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(-24, 9);
      ctx.quadraticCurveTo(0, 20, 24, 6);
      ctx.quadraticCurveTo(0, 13, -24, 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#08283f';
      ctx.beginPath(); ctx.arc(16, -8, 2.8, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(160,225,255,0.95)';
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-26, 24);
      ctx.quadraticCurveTo(-13, 17, 0, 24);
      ctx.quadraticCurveTo(13, 31, 26, 24);
      ctx.stroke();
    }
    ctx.restore();
  }

  F.arena = {
    draw: function (ctx, time) {
      if (!backdrop) backdrop = buildBackdrop();
      ctx.drawImage(backdrop, 0, 0);
      shimmer(ctx, time || 0);
    },
    crest: crest
  };
})();
