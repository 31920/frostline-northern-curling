/* FROSTLINE self-tests: physics, scoring and AI, run in Node.
   Usage: node tests/run-tests.js */
'use strict';
const fs = require('fs');
const path = require('path');

global.window = global;
for (const file of ['config.js', 'physics.js', 'ai.js']) {
  eval(fs.readFileSync(path.join(__dirname, '..', 'game', 'src', file), 'utf8'));
}
const F = global.FROST;
const phys = F.physics;

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? '  ' + extra : '')); }
}

/* Draw weight reaches the tee. */
{
  const sim = phys.simulate([], 0, 0, 0.45, 0);
  const d = F.dist(sim.shot.x, sim.shot.y, F.HOUSE.x, F.HOUSE.y);
  check('draw weight stops near the tee', d < 90, 'distance ' + d.toFixed(0));
  check('draw crosses the hog line', sim.shot.x > F.HOG_X);
}

/* Curl bends the path; sign flips with rotation. */
{
  const right = phys.simulate([], 0, 0, 0.45, 1);
  const left = phys.simulate([], 0, 0, 0.45, -1);
  const straight = phys.simulate([], 0, 0, 0.45, 0);
  check('right curl bends right', right.shot.y > straight.shot.y + 25,
    'dy ' + (right.shot.y - straight.shot.y).toFixed(0));
  check('left curl bends left', left.shot.y < straight.shot.y - 25,
    'dy ' + (left.shot.y - straight.shot.y).toFixed(0));
}

/* Sweeping carries the stone farther and holds its line. */
{
  const plain = phys.simulate([], 0, 0, 0.5, 0.8);
  const swept = phys.simulate([], 0, 0, 0.5, 0.8, () => true);
  check('sweeping travels farther', swept.shot.x > plain.shot.x + 120,
    'extra ' + (swept.shot.x - plain.shot.x).toFixed(0));
  check('sweeping reduces curl', Math.abs(swept.shot.y - F.HOUSE.y) < Math.abs(plain.shot.y - F.HOUSE.y));
}

/* A firm takeout removes the target stone from the house. */
{
  const target = phys.makeStone(1, F.HOUSE.x, F.HOUSE.y);
  const sim = phys.simulate([target], 0, 0, 0.95, 0);
  const moved = sim.stones[0];
  check('takeout displaces the target', F.dist(moved.x, moved.y, F.HOUSE.x, F.HOUSE.y) > 200,
    'moved to ' + moved.x.toFixed(0) + ',' + moved.y.toFixed(0));
  check('first contact is reported', !!sim.firstHit);
}

/* Collisions conserve momentum (equal masses, near-elastic). */
{
  const a = phys.makeStone(0, 500, 540); a.vx = 400;
  const b = phys.makeStone(1, 565, 540);
  const before = a.vx + b.vx;
  phys.stepWorld([a, b], 0.2, null, false);
  const after = a.vx + b.vx;
  check('momentum roughly conserved', Math.abs(after - before) < 60,
    before.toFixed(0) + ' -> ' + after.toFixed(0));
  check('struck stone moves off', b.vx > 150, 'b.vx ' + b.vx.toFixed(0));
}

/* Scoring: closest team counts every stone nearer than the opponent's best. */
{
  const mk = (team, dx, dy) => phys.makeStone(team, F.HOUSE.x + dx, F.HOUSE.y + dy);
  let res = phys.scoreEnd([mk(0, 20, 0), mk(0, 60, 30), mk(1, 120, 0), mk(0, 200, 0)]);
  check('two closest stones score two', res.team === 0 && res.points === 2,
    JSON.stringify({ team: res.team, points: res.points }));
  res = phys.scoreEnd([mk(0, 400, 0), mk(1, -420, 0)]);
  check('empty house is a blank end', res.team === -1 && res.points === 0);
  res = phys.scoreEnd([mk(1, 10, 0), mk(0, 30, 0), mk(0, 50, 0)]);
  check('single closest stone scores one', res.team === 1 && res.points === 1);
}

/* AI picks legal shots at every difficulty and Master finds the takeout. */
{
  const layout = [phys.makeStone(0, F.HOUSE.x - 10, F.HOUSE.y + 10)];
  for (const diff of ['rookie', 'pro', 'master']) {
    const shot = F.ai.chooseShot(layout, 1, diff, 3, 1);
    check(diff + ' AI returns a legal shot',
      shot.power > 0 && shot.power <= 1 && Math.abs(shot.angle) < 0.4,
      JSON.stringify(shot));
  }
  const master = F.ai.chooseShot(layout, 1, 'master', 1, 1);
  const sim = phys.simulate(layout, 1, master.angle, master.power, master.curl);
  const res = phys.scoreEnd(sim.stones.filter(s =>
    s.x <= F.BACK_X && s.y >= F.SHEET.y && s.y <= F.SHEET.y + F.SHEET.h));
  check('master AI answers a stone on the tee', res.team === 1 || res.team === -1,
    'tactic ' + master.tactic + ', result team ' + res.team);
}

/* A full simulated end terminates with every stone at rest. */
{
  let stones = [];
  for (let i = 0; i < 12; i++) {
    const team = i % 2;
    const shot = F.ai.chooseShot(stones, team, 'pro', 6 - Math.floor(i / 2), 1);
    const sim = phys.simulate(stones, team, shot.angle, shot.power, shot.curl);
    stones = sim.stones.filter(s =>
      s.x <= F.BACK_X && s.y >= F.SHEET.y - 6 && s.y <= F.SHEET.y + F.SHEET.h + 6 &&
      (s !== sim.shot || s.x >= F.HOG_X || sim.firstHit));
  }
  check('simulated end completes', stones.length > 0 && !phys.anyMoving(stones),
    stones.length + ' stones remain');
  const res = phys.scoreEnd(stones);
  check('simulated end scores sanely', res.points >= 0 && res.points <= 6);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
