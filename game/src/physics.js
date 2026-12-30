/* FROSTLINE physics — a small 2D rigid-body model for curling stones.
   Friction bleeds speed linearly, rotation curls the path sideways (more as
   the stone slows, as on real ice), sweeping cuts both friction and curl,
   and equal-mass stones exchange momentum along the line of centres. */
(function () {
  'use strict';
  var F = window.FROST;
  var P = F.PHYS;

  function makeStone(team, x, y) {
    return {
      team: team, x: x, y: y, vx: 0, vy: 0, r: F.STONE_R,
      angle: 0, spin: 0, curl: 0, moving: false, fresh: false,
      trail: [], id: Math.random().toString(36).slice(2, 8)
    };
  }

  function speed(s) { return Math.hypot(s.vx, s.vy); }

  /* Advance one stone. `sweeping` applies only to the delivered stone. */
  function stepStone(s, dt, sweeping) {
    var sp = speed(s);
    if (sp <= 0) { s.moving = false; return; }
    var ux = s.vx / sp, uy = s.vy / sp;

    // Curl: lateral acceleration, growing as the stone slows down.
    if (s.curl !== 0) {
      var late = F.clamp(1.25 - sp / 700, 0.35, 1.25);
      var a = s.curl * P.curlAccel * late * (sweeping ? P.sweepCurl : 1);
      s.vx += -uy * a * dt;
      s.vy += ux * a * dt;
    }

    // Friction along the direction of travel.
    var dec = P.friction * (sweeping ? P.sweepFriction : 1) * dt;
    sp = speed(s);
    if (sp <= dec || sp < P.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
    } else {
      var k = (sp - dec) / sp;
      s.vx *= k; s.vy *= k; s.moving = true;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt;
    s.spin *= Math.pow(0.55, dt);
  }

  /* Elastic collision between two equal-mass stones. Returns impact speed. */
  function collide(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d === 0 || d >= min) return 0;
    var nx = dx / d, ny = dy / d;
    // Separate the overlap so stones never interpenetrate.
    var push = (min - d) / 2 + 0.01;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
    // Exchange the normal component of velocity (equal masses).
    var van = a.vx * nx + a.vy * ny;
    var vbn = b.vx * nx + b.vy * ny;
    var rel = van - vbn;
    if (rel <= 0) return 0;
    var j = rel * (1 + P.restitution) / 2;
    a.vx -= j * nx; a.vy -= j * ny;
    b.vx += j * nx; b.vy += j * ny;
    // A struck stone picks up a little rotation; the striker keeps some curl.
    b.spin += (a.spin * 0.4 + (Math.random() - 0.5) * 0.6);
    b.curl = a.curl * 0.35;
    a.moving = speed(a) >= P.stopSpeed;
    b.moving = true;
    return rel;
  }

  /* Step the whole sheet with substeps; onImpact(a, b, strength) is optional. */
  function stepWorld(stones, dt, sweptStone, sweeping, onImpact) {
    var sub = Math.max(1, Math.ceil(dt / (1 / 240)));
    var h = dt / sub;
    for (var n = 0; n < sub; n++) {
      for (var i = 0; i < stones.length; i++) {
        stepStone(stones[i], h, sweeping && stones[i] === sweptStone);
      }
      for (var a = 0; a < stones.length; a++) {
        for (var b = a + 1; b < stones.length; b++) {
          var hit = collide(stones[a], stones[b]);
          if (hit > 18 && onImpact) onImpact(stones[a], stones[b], hit);
        }
      }
    }
  }

  function anyMoving(stones) {
    return stones.some(function (s) { return speed(s) >= P.stopSpeed; });
  }

  /* A stone counts only while touching the house. The closest stone's team
     scores one point for each of its stones nearer than the opponent's best. */
  function scoreEnd(stones) {
    var inHouse = stones
      .map(function (s) { return { s: s, d: F.dist(s.x, s.y, F.HOUSE.x, F.HOUSE.y) }; })
      .filter(function (e) { return e.d <= F.HOUSE.r + F.STONE_R; })
      .sort(function (a, b) { return a.d - b.d; });
    if (!inHouse.length) return { team: -1, points: 0, scoring: [], ranked: inHouse };
    var winner = inHouse[0].s.team;
    var scoring = [];
    for (var i = 0; i < inHouse.length; i++) {
      if (inHouse[i].s.team !== winner) break;
      scoring.push(inHouse[i]);
    }
    return { team: winner, points: scoring.length, scoring: scoring, ranked: inHouse };
  }

  /* Simulate a delivery without touching the real stones. Used for the aim
     prediction line and by the AI planner. Returns path points, the resting
     layout and the first contact, if any. */
  function simulate(stones, team, angle, power, curl, sweepPlan) {
    var ghost = stones.map(function (s) {
      var c = makeStone(s.team, s.x, s.y);
      c.angle = s.angle; return c;
    });
    var shot = makeStone(team, F.HACK.x, F.HACK.y);
    var sp = F.lerp(P.minSpeed, P.maxSpeed, power);
    shot.vx = Math.cos(angle) * sp;
    shot.vy = Math.sin(angle) * sp;
    shot.curl = curl;
    shot.spin = curl * 1.6;
    ghost.push(shot);
    var path = [{ x: shot.x, y: shot.y }];
    var firstHit = null, t = 0, dt = 1 / 120;
    while (t < 16 && anyMoving(ghost)) {
      var sweeping = sweepPlan ? sweepPlan(t, shot) : false;
      stepWorld(ghost, dt, shot, sweeping, function (a, b, hit) {
        if (!firstHit) firstHit = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hit: hit };
      });
      t += dt;
      if (path.length === 0 || F.dist(path[path.length - 1].x, path[path.length - 1].y, shot.x, shot.y) > 26) {
        path.push({ x: shot.x, y: shot.y });
      }
      if (shot.x > F.SHEET.x + F.SHEET.w + 80 || shot.y < F.SHEET.y - 80 || shot.y > F.SHEET.y + F.SHEET.h + 80) break;
    }
    path.push({ x: shot.x, y: shot.y });
    return { stones: ghost, shot: shot, path: path, firstHit: firstHit, time: t };
  }

  F.physics = {
    makeStone: makeStone, speed: speed, stepStone: stepStone,
    collide: collide, stepWorld: stepWorld, anyMoving: anyMoving,
    scoreEnd: scoreEnd, simulate: simulate
  };
})();
