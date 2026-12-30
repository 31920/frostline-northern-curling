/* FROSTLINE opponent — three difficulties, five classic tactics.
   Rookie draws to the house with a loose hand. Pro reads the score and
   chooses between draw, takeout and guard. Master generates candidate
   deliveries for every tactic, plays each one out in the physics simulator
   and keeps the shot with the best expected position. */
(function () {
  'use strict';
  var F = window.FROST;
  var P = F.PHYS;

  function gauss() {
    return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  }
  function powerForSpeed(v) { return (v - P.minSpeed) / (P.maxSpeed - P.minSpeed); }
  function drawPower(distance) {
    return powerForSpeed(Math.sqrt(2 * P.friction * Math.max(60, distance)));
  }
  function angleTo(x, y) { return Math.atan2(y - F.HACK.y, x - F.HACK.x); }

  /* How good is this layout for `team`? Points dominate, then stone
     proximity, then guards in front of the house. */
  function evaluate(stones, team, stonesLeft, hammer) {
    var res = F.physics.scoreEnd(stones);
    var value = 0;
    if (res.team === team) value += res.points * 100;
    else if (res.team !== -1) value -= res.points * 100;
    stones.forEach(function (s) {
      var d = F.dist(s.x, s.y, F.HOUSE.x, F.HOUSE.y);
      var near = Math.max(0, 1 - d / (F.HOUSE.r * 1.6));
      value += (s.team === team ? 1 : -1) * near * near * 14;
      // A guard: in front of the house, on the centre line.
      if (s.x > F.HOG_X && s.x < F.HOUSE.x - F.HOUSE.r * 0.55 &&
          Math.abs(s.y - F.HOUSE.y) < 150) {
        value += (s.team === team ? 1 : -1) * 6;
      }
      // Stones thrown out of play are simply gone.
      if (s.x > F.BACK_X || s.y < F.SHEET.y || s.y > F.SHEET.y + F.SHEET.h) {
        value += (s.team === team ? -1 : 1) * 4;
      }
    });
    if (hammer === team) value += stonesLeft * 1.5;
    return value;
  }

  /* Candidate deliveries for each tactic, aimed at the current layout. */
  function candidates(stones, team) {
    var mine = stones.filter(function (s) { return s.team === team; });
    var theirs = stones.filter(function (s) { return s.team !== team; })
      .sort(function (a, b) {
        return F.dist(a.x, a.y, F.HOUSE.x, F.HOUSE.y) - F.dist(b.x, b.y, F.HOUSE.x, F.HOUSE.y);
      });
    var list = [];
    function add(tactic, tx, ty, power, curl) {
      list.push({ tactic: tactic, angle: angleTo(tx, ty), power: F.clamp(power, 0.05, 1), curl: curl });
    }
    // Draw: finish on or near the tee, either rotation.
    [-70, 0, 70].forEach(function (off) {
      add('Draw', F.HOUSE.x + off * 0.4, F.HOUSE.y + off,
        drawPower(F.dist(F.HACK.x, F.HACK.y, F.HOUSE.x, F.HOUSE.y)) * 1.005, off === 0 ? 0.35 : -Math.sign(off) * 0.7);
    });
    // Guard: stop in front of the house on the centre line.
    add('Guard', F.HOUSE.x - F.HOUSE.r - 130, F.HOUSE.y, drawPower(F.HOUSE.x - F.HOUSE.r - 130 - F.HACK.x), 0.3);
    add('Guard', F.HOUSE.x - F.HOUSE.r - 60, F.HOUSE.y - 90, drawPower(F.HOUSE.x - F.HOUSE.r - 60 - F.HACK.x), -0.4);
    if (theirs.length) {
      var target = theirs[0];
      var d = F.dist(F.HACK.x, F.HACK.y, target.x, target.y);
      // Takeout: firm weight straight at their best stone.
      add('Takeout', target.x, target.y, Math.min(1, drawPower(d) * 1.45 + 0.12), 0.15);
      add('Takeout', target.x, target.y - 18, Math.min(1, drawPower(d) * 1.3 + 0.1), -0.3);
      // Freeze: come to rest touching their stone.
      add('Freeze', target.x - F.STONE_R * 1.7, target.y,
        drawPower(F.dist(F.HACK.x, F.HACK.y, target.x - F.STONE_R * 1.7, target.y)), 0.45);
    }
    if (mine.length) {
      var own = mine.slice().sort(function (a, b) {
        return F.dist(a.x, a.y, F.HOUSE.x, F.HOUSE.y) - F.dist(b.x, b.y, F.HOUSE.x, F.HOUSE.y);
      })[0];
      // Raise: bump our own stone closer to the tee.
      add('Raise', own.x, own.y, Math.min(1, drawPower(F.dist(F.HACK.x, F.HACK.y, own.x, own.y)) * 1.18), 0.2);
    }
    return list;
  }

  function chooseShot(stones, team, difficulty, stonesLeft, hammer) {
    var list = candidates(stones, team);
    var pick;
    if (difficulty === 'rookie') {
      pick = list.filter(function (c) { return c.tactic === 'Draw' || c.tactic === 'Guard'; })[0] || list[0];
      return jitter(pick, 0.020, 0.075);
    }
    if (difficulty === 'pro') {
      // Score each tactic family once, with a human-sized error added after.
      pick = bestOf(stones, team, list, stonesLeft, hammer);
      return jitter(pick, 0.007, 0.028);
    }
    // Master: search small variations around every candidate.
    var expanded = [];
    list.forEach(function (c) {
      [-0.006, 0, 0.006].forEach(function (da) {
        [-0.03, 0, 0.03].forEach(function (dp) {
          expanded.push({ tactic: c.tactic, angle: c.angle + da, power: F.clamp(c.power + dp, 0.05, 1), curl: c.curl });
        });
      });
    });
    pick = bestOf(stones, team, expanded, stonesLeft, hammer);
    return jitter(pick, 0.0025, 0.010);
  }

  function bestOf(stones, team, list, stonesLeft, hammer) {
    var best = list[0], bestValue = -Infinity;
    list.forEach(function (c) {
      var sim = F.physics.simulate(stones, team, c.angle, c.power, c.curl);
      var kept = sim.stones.filter(function (s) {
        return s.x <= F.BACK_X && s.y >= F.SHEET.y && s.y <= F.SHEET.y + F.SHEET.h &&
               (s !== sim.shot || s.x >= F.HOG_X);
      });
      var v = evaluate(kept, team, stonesLeft, hammer);
      if (v > bestValue) { bestValue = v; best = c; }
    });
    return best;
  }

  function jitter(shot, angleErr, powerErr) {
    return {
      tactic: shot.tactic,
      angle: shot.angle + gauss() * angleErr,
      power: F.clamp(shot.power + gauss() * powerErr, 0.05, 1),
      curl: shot.curl
    };
  }

  F.ai = { chooseShot: chooseShot, evaluate: evaluate, candidates: candidates };
})();
