/* FROSTLINE: Northern Curling — match flow and rendering.
   Screens: menu, how-to, settings, challenges, game. A match is 4 ends of
   6 stones per team with hammer, blank-end and extra-end rules. Modes:
   versus AI (three difficulties), local two-player, and six aurora
   challenge layouts. Shot replays are recorded from real stone positions. */
(function () {
  'use strict';
  var F = window.FROST;
  var phys = F.physics;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var view = { scale: 1, ox: 0, oy: 0 };
  var mouse = { x: 960, y: 540, down: false };
  var keys = {};
  var buttons = [];
  var particles = new F.stones.Particles();
  var time = 0;
  var shake = 0;

  var settings = { lang: 'en', difficulty: 'pro', music: true, sfx: true };
  try {
    var saved = JSON.parse(localStorage.getItem('frostline-settings') || '{}');
    Object.keys(settings).forEach(function (k) { if (saved[k] !== undefined) settings[k] = saved[k]; });
  } catch (e) { /* storage unavailable: defaults stand */ }
  F.audio.settings.music = settings.music;
  F.audio.settings.sfx = settings.sfx;
  function saveSettings() {
    try { localStorage.setItem('frostline-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
    F.audio.settings.music = settings.music;
    F.audio.settings.sfx = settings.sfx;
  }
  function t() { return F.i18n[settings.lang]; }

  /* ---------------- match state ---------------- */
  var G = null;
  function newMatch(mode) {
    G = {
      screen: 'game', mode: mode, phase: 'aim', paused: false,
      stones: [], scores: [0, 0], end: 1, extraEnd: false,
      hammer: 1, turn: 0, remaining: [6, 6],
      aimAngle: 0, curl: 0.45, power: 0, chargeDir: 1,
      stamina: 1, sweeping: false, delivered: null, hitCount: 0,
      banner: null, bannerUntil: 0, scoringIds: {}, scoreResult: null,
      sweepTrail: [], replayFrames: [], replayOffer: false,
      replaying: false, replayT: 0, aiTimer: 0, message: '',
      challenge: null, shotsUsed: 0, frozen: false
    };
    startEnd();
  }
  function startEnd() {
    G.stones = [];
    G.remaining = [F.RULES.stonesPerEnd, F.RULES.stonesPerEnd];
    G.turn = 1 - G.hammer;
    G.phase = 'aim';
    G.delivered = null;
    G.sweepTrail = [];
    G.scoringIds = {};
    G.scoreResult = null;
    resetAim();
    maybeAiTurn();
  }
  function resetAim() {
    G.aimAngle = 0;
    G.curl = G.turn === 0 ? 0.45 : -0.45;
    G.power = 0;
    G.stamina = 1;
    G.sweeping = false;
  }
  function isHuman(team) {
    if (G.mode === 'local') return true;
    return team === 0;
  }
  function maybeAiTurn() {
    if (G.screen === 'game' && !isHuman(G.turn) && G.phase === 'aim') {
      G.phase = 'aiwait';
      G.aiTimer = 0.9;
    }
  }

  function throwStone(team, angle, power, curl) {
    var s = phys.makeStone(team, F.HACK.x, F.HACK.y);
    var speed = F.lerp(F.PHYS.minSpeed, F.PHYS.maxSpeed, power);
    s.vx = Math.cos(angle) * speed;
    s.vy = Math.sin(angle) * speed;
    s.curl = curl;
    s.spin = curl * 1.7;
    s.fresh = true;
    s.moving = true;
    G.stones.push(s);
    G.delivered = s;
    G.remaining[team]--;
    G.hitCount = 0;
    G.phase = 'slide';
    G.stamina = 1;
    G.replayFrames = [];
    G.replayOffer = false;
    G.sweepTrail = [];
    F.audio.release();
  }

  function finishShot() {
    var delivered = G.delivered;
    G.stones = G.stones.filter(function (s) {
      if (s.y < F.SHEET.y - 6 || s.y > F.SHEET.y + F.SHEET.h + 6) return false;
      if (s.x - s.r > F.BACK_X) return false;
      if (s === delivered && G.hitCount === 0 && s.x < F.HOG_X) return false;
      return true;
    });
    G.stones.forEach(function (s) { s.fresh = false; s.trail = []; });
    F.audio.setSlide(0);
    F.audio.setSweep(false);
    if (G.hitCount >= 2) G.replayOffer = true;

    if (G.mode === 'challenge') { finishChallengeShot(); return; }

    if (G.remaining[0] === 0 && G.remaining[1] === 0) { finishEnd(); return; }
    G.turn = 1 - G.turn;
    G.phase = 'aim';
    resetAim();
    maybeAiTurn();
  }

  function finishEnd() {
    var res = phys.scoreEnd(G.stones);
    G.scoreResult = res;
    G.scoringIds = {};
    res.scoring.forEach(function (e) { G.scoringIds[e.s.id] = e.d; });
    G.phase = 'endscore';
    G.bannerUntil = time + 3.6;
    if (res.team === -1) {
      G.banner = { title: t().blank, sub: F.TEAMS[G.hammer].name + ' · ' + t().hammer, color: '#bfe9ff' };
      // Blank end: hammer stays where it is.
    } else {
      G.scores[res.team] += res.points;
      G.banner = {
        title: '+' + res.points + ' ' + (res.points === 1 ? t().point : t().points),
        sub: F.TEAMS[res.team].name + '  ' + G.scores[0] + ' — ' + G.scores[1],
        color: F.TEAMS[res.team].main
      };
      G.hammer = 1 - res.team; // scorer leads off next end
      if (res.team === 0) F.audio.score();
    }
    particles.snow(90);
  }

  function advanceAfterEnd() {
    G.banner = null;
    var matchDone = G.extraEnd || G.end >= F.RULES.ends;
    if (matchDone && G.scores[0] !== G.scores[1]) {
      G.phase = 'over';
      var winner = G.scores[0] > G.scores[1] ? 0 : 1;
      G.banner = {
        title: F.TEAMS[winner].name + ' ' + t().wins,
        sub: G.scores[0] + ' — ' + G.scores[1] + ' · Every Stone Changes Everything',
        color: F.TEAMS[winner].main
      };
      particles.snow(220);
      if (winner === 0 || G.mode === 'local') F.audio.win();
      return;
    }
    if (matchDone && G.scores[0] === G.scores[1] && !G.extraEnd) {
      G.extraEnd = true;
      G.banner = { title: t().extraEnd, sub: G.scores[0] + ' — ' + G.scores[1], color: '#ffd166' };
      G.bannerUntil = time + 2.2;
    } else if (!G.extraEnd) {
      G.end++;
    }
    startEnd();
    if (G.banner) { /* keep extra-end banner over the fresh sheet */ }
  }

  /* ---------------- challenges ---------------- */
  var CHALLENGES = [
    { name: 'First Light', cn: '初光', desc: 'Draw one stone onto the tee.', shots: 1,
      stones: [], goal: 'tee' },
    { name: 'Clear the House', cn: '清场', desc: 'Take out the blue stone in the house.', shots: 1,
      stones: [[1, 0, -40]], goal: 'clear' },
    { name: 'Thread the Needle', cn: '穿针', desc: 'Curl past two guards and finish in the house.', shots: 2,
      stones: [[1, -330, -95], [1, -330, 95]], goal: 'house' },
    { name: 'Double Trouble', cn: '双响', desc: 'Remove both blue stones from the house.', shots: 2,
      stones: [[1, -60, -85], [1, 55, 80]], goal: 'clear' },
    { name: 'The Comeback', cn: '逆转', desc: 'Last stone: outscore blue and take the end.', shots: 1,
      stones: [[1, -30, 30], [1, 90, -70], [0, 150, 120]], goal: 'win' },
    { name: 'Three Guards Deep', cn: '三重门', desc: 'Steal the centre from three blue stones.', shots: 2,
      stones: [[1, -300, 0], [1, -70, -110], [1, 80, 95]], goal: 'centre' }
  ];
  function startChallenge(index) {
    var c = CHALLENGES[index];
    newMatch('challenge');
    G.challenge = index;
    G.scores = [0, 0];
    G.remaining = [c.shots, 0];
    G.turn = 0;
    G.hammer = 0;
    G.phase = 'aim';
    G.stones = c.stones.map(function (spec) {
      return phys.makeStone(spec[0], F.HOUSE.x + spec[1], F.HOUSE.y + spec[2]);
    });
    resetAim();
  }
  function challengeStars() {
    var c = CHALLENGES[G.challenge];
    var res = phys.scoreEnd(G.stones);
    var mine = G.stones.filter(function (s) { return s.team === 0; });
    var bestMine = mine.length ? Math.min.apply(null, mine.map(function (s) {
      return F.dist(s.x, s.y, F.HOUSE.x, F.HOUSE.y);
    })) : 9999;
    var blueInHouse = G.stones.some(function (s) {
      return s.team === 1 && F.dist(s.x, s.y, F.HOUSE.x, F.HOUSE.y) <= F.HOUSE.r + F.STONE_R;
    });
    var ok = false, great = false;
    if (c.goal === 'tee') { ok = bestMine <= F.HOUSE.r * 0.44; great = bestMine <= 62; }
    if (c.goal === 'house') { ok = bestMine <= F.HOUSE.r; great = bestMine <= F.HOUSE.r * 0.44; }
    if (c.goal === 'clear') { ok = !blueInHouse; great = ok && res.team === 0; }
    if (c.goal === 'win') { ok = res.team === 0; great = ok && res.points >= 2; }
    if (c.goal === 'centre') { ok = res.team === 0; great = ok && bestMine <= 80; }
    if (!ok) return 0;
    var stars = great ? 3 : 2;
    if (G.shotsUsed < c.shots && stars < 3) stars++;
    return stars;
  }
  function finishChallengeShot() {
    G.shotsUsed++;
    if (G.remaining[0] > 0 && challengeStars() === 0) {
      G.phase = 'aim'; G.turn = 0; resetAim(); return;
    }
    var stars = challengeStars();
    G.phase = 'challengeEnd';
    G.challengeStars = stars;
    G.banner = stars > 0
      ? { title: t().complete, sub: '★'.repeat(stars) + '☆'.repeat(3 - stars), color: '#ffd166' }
      : { title: t().failed, sub: CHALLENGES[G.challenge].desc, color: '#bfe9ff' };
    if (stars > 0) { F.audio.score(); particles.snow(120); }
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    time += dt;
    particles.update(dt);
    shake = Math.max(0, shake - dt * 26);
    if (!G || G.screen !== 'game' || G.paused || G.frozen) return;

    if (G.replaying) {
      G.replayT += dt * 0.45;
      if (G.replayT > replayDuration()) { G.replaying = false; }
      return;
    }

    if (G.phase === 'charge') {
      G.power += G.chargeDir * dt / 1.55;
      if (G.power >= 1) { G.power = 1; G.chargeDir = -1; }
      if (G.power <= 0) { G.power = 0; G.chargeDir = 1; }
      if (Math.random() < 0.3) F.audio.charge(G.power);
    }

    if (G.phase === 'aiwait') {
      G.aiTimer -= dt;
      if (G.aiTimer <= 0) {
        var shot = F.ai.chooseShot(G.stones, G.turn, settings.difficulty,
          G.remaining[G.turn], G.hammer);
        G.message = F.TEAMS[G.turn].name + ' · ' + shot.tactic;
        throwStone(G.turn, shot.angle, shot.power, shot.curl);
      }
    }

    if (G.phase === 'slide') {
      var humanShot = isHuman(G.delivered.team);
      G.sweeping = !!(humanShot && keys[' '] && G.stamina > 0 &&
                      phys.speed(G.delivered) > 60);
      if (!humanShot) {
        // The AI sweeps a draw that is dying short of the house.
        G.sweeping = G.stamina > 0 && phys.speed(G.delivered) < 300 &&
                     G.delivered.x < F.HOUSE.x - 60 && G.delivered.x > F.HOG_X;
      }
      if (G.sweeping) {
        G.stamina = Math.max(0, G.stamina - dt / 3.4);
        G.sweepTrail.push({ x: G.delivered.x, y: G.delivered.y, age: 0 });
        if (Math.random() < 0.75) {
          particles.burst(G.delivered.x + 46, G.delivered.y + (Math.random() - 0.5) * 70,
            2, 'rgba(225,246,255,', 120);
        }
      }
      F.audio.setSweep(G.sweeping);
      F.audio.setSlide(phys.speed(G.delivered) / 5200);

      phys.stepWorld(G.stones, dt, G.delivered, G.sweeping, function (a, b, hit) {
        G.hitCount++;
        shake = Math.min(7, hit / 90);
        particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2,
          Math.min(26, 6 + hit / 22), 'rgba(235,248,255,', 90 + hit * 0.5);
        F.audio.impact(hit);
      });
      G.stones.forEach(function (s) {
        if (phys.speed(s) > 30) {
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 46) s.trail.shift();
        }
      });
      G.replayFrames.push(G.stones.map(function (s) {
        return { team: s.team, x: s.x, y: s.y, angle: s.angle, id: s.id };
      }));
      if (!phys.anyMoving(G.stones)) finishShot();
    }

    G.sweepTrail.forEach(function (p) { p.age += dt; });
    G.sweepTrail = G.sweepTrail.filter(function (p) { return p.age < 4.5; });

    if (G.phase === 'endscore' && time > G.bannerUntil) advanceAfterEnd();
  }
  function replayDuration() { return G.replayFrames.length / 60; }

  /* ---------------- drawing ---------------- */
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04101f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    buttons = [];
    F.arena.draw(ctx, time);

    if (!G || G.screen === 'menu') { drawMenu(); particles.draw(ctx); return; }
    if (G.screen === 'how') { drawHow(); return; }
    if (G.screen === 'settings') { drawSettings(); return; }
    if (G.screen === 'challenges') { drawChallenges(); return; }
    drawGame();
    particles.draw(ctx);
  }

  function drawTrails() {
    // Polished sweep trail: a bright band that fades over ~4 seconds.
    if (G.sweepTrail.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      [[46, 'rgba(255,255,255,0.20)'], [28, 'rgba(150,230,255,0.28)']].forEach(function (pass) {
        ctx.strokeStyle = pass[1];
        ctx.lineWidth = pass[0];
        ctx.beginPath();
        G.sweepTrail.forEach(function (p, i) {
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      });
    }
    // Twin runner tracks behind moving stones.
    G.stones.forEach(function (s) {
      if (s.trail.length < 2) return;
      [-13, 13].forEach(function (off) {
        ctx.strokeStyle = 'rgba(120,175,225,0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        s.trail.forEach(function (p, i) {
          if (i === 0) ctx.moveTo(p.x, p.y + off); else ctx.lineTo(p.x, p.y + off);
        });
        ctx.stroke();
      });
    });
  }

  function drawPrediction() {
    var power = G.phase === 'charge' ? G.power : 0.45;
    var sim = phys.simulate(G.stones, G.turn, G.aimAngle, power, G.curl);
    var tactical = keys['shift'];
    ctx.save();
    ctx.strokeStyle = tactical ? 'rgba(94,225,255,0.95)' : 'rgba(20,90,170,0.55)';
    ctx.lineWidth = tactical ? 5 : 4;
    ctx.setLineDash([14, 12]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    sim.path.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    // Resting-spot ghost.
    var ghost = phys.makeStone(G.turn, sim.shot.x, sim.shot.y);
    F.stones.drawStone(ctx, ghost, { alpha: 0.45 });
    ctx.strokeStyle = 'rgba(94,225,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sim.shot.x, sim.shot.y, F.STONE_R + 9, 0, 7); ctx.stroke();
    if (sim.firstHit) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sim.firstHit.x, sim.firstHit.y, 17, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sim.firstHit.x - 24, sim.firstHit.y);
      ctx.lineTo(sim.firstHit.x + 24, sim.firstHit.y);
      ctx.moveTo(sim.firstHit.x, sim.firstHit.y - 24);
      ctx.lineTo(sim.firstHit.x, sim.firstHit.y + 24);
      ctx.stroke();
    }
    if (tactical) {
      var res = phys.scoreEnd(G.stones);
      res.scoring.forEach(function (e) {
        ctx.strokeStyle = 'rgba(255,196,64,0.95)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(e.s.x, e.s.y, F.STONE_R + 8, 0, 7); ctx.stroke();
      });
      ctx.fillStyle = 'rgba(6,30,58,0.85)';
      F.roundRect(ctx, 760, 916, 400, 40, 12); ctx.fill();
      ctx.fillStyle = '#9feaff';
      ctx.font = F.font(24, 800);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TACTICAL VIEW', 960, 937);
    }
    ctx.restore();
  }

  function drawGame() {
    var lang = t();
    drawTrails();

    var displayStones = G.stones;
    if (G.replaying && G.replayFrames.length) {
      var idx = Math.min(G.replayFrames.length - 1, Math.floor(G.replayT * 60));
      displayStones = G.replayFrames[idx].map(function (f) {
        var s = phys.makeStone(f.team, f.x, f.y);
        s.angle = f.angle; s.id = f.id; return s;
      });
      // Route review line for the delivered stone.
      ctx.strokeStyle = 'rgba(94,225,255,0.75)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      G.replayFrames.forEach(function (frame, i) {
        var d = frame[frame.length - 1];
        if (i === 0) ctx.moveTo(d.x, d.y); else ctx.lineTo(d.x, d.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if ((G.phase === 'aim' || G.phase === 'charge') && isHuman(G.turn) && !G.replaying) {
      var ready = phys.makeStone(G.turn, F.HACK.x, F.HACK.y);
      ready.angle = G.curl * 0.4;
      F.stones.drawStone(ctx, ready, { active: true });
      drawPrediction();
    }

    displayStones.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (s) {
      F.stones.drawStone(ctx, s, { scoring: !!G.scoringIds[s.id] });
    });

    if (G.phase === 'slide' && G.sweeping && G.delivered) {
      F.stones.drawBrushes(ctx, G.delivered, time);
    }

    // Distance lines during end scoring.
    if (G.phase === 'endscore' && G.scoreResult) {
      G.scoreResult.scoring.forEach(function (e) {
        ctx.strokeStyle = 'rgba(255,196,64,0.9)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(e.s.x, e.s.y);
        ctx.lineTo(F.HOUSE.x, F.HOUSE.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(6,30,58,0.88)';
        var mx = (e.s.x + F.HOUSE.x) / 2, my = (e.s.y + F.HOUSE.y) / 2;
        F.roundRect(ctx, mx - 52, my - 20, 104, 40, 10); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.font = F.font(22, 800);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(Math.round(e.d * 0.45) + ' cm', mx, my);
      });
    }

    F.ui.scoreboard(ctx, {
      scores: G.scores, end: Math.min(G.end, F.RULES.ends), extraEnd: G.extraEnd,
      hammer: G.hammer, remaining: G.remaining, turn: G.turn,
      phase: G.phase, lang: settings.lang
    }, lang);
    F.ui.console(ctx, {
      curl: G.curl, power: G.phase === 'charge' ? G.power : 0,
      stamina: G.stamina, sweeping: G.sweeping
    }, lang);

    // Status line.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = F.font(25, 700);
    ctx.fillStyle = 'rgba(234,246,255,0.95)';
    ctx.shadowColor = 'rgba(0,20,50,0.8)'; ctx.shadowBlur = 8;
    var status = '';
    if (G.replaying) status = '● ' + lang.replay;
    else if (G.phase === 'aiwait') status = F.TEAMS[G.turn].name + ' ' + lang.aiThinking;
    else if (G.mode === 'challenge' && G.phase === 'aim') {
      status = lang.challenge + ' ' + (G.challenge + 1) + ' · ' +
        (settings.lang === 'zh' ? CHALLENGES[G.challenge].cn : CHALLENGES[G.challenge].name) +
        ' — ' + CHALLENGES[G.challenge].desc;
    } else if (G.phase === 'aim' || G.phase === 'charge') {
      status = (G.mode === 'local' ? F.TEAMS[G.turn].name + ' ' + lang.toThrow + ' · ' : '') + lang.aimHint;
    } else if (G.message && G.phase === 'slide') status = G.message;
    if (status) {
      var w = ctx.measureText(status).width + 56;
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(6,28,54,0.82)';
      F.roundRect(ctx, 960 - w / 2, 146, w, 42, 21); ctx.fill();
      ctx.strokeStyle = 'rgba(120,205,255,0.4)';
      ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(234,246,255,0.97)';
      ctx.fillText(status, 960, 168);
    }
    ctx.shadowBlur = 0;

    if (G.replayOffer && !G.replaying && G.phase !== 'slide') {
      buttons.push(Object.assign(
        F.ui.button(ctx, 1560, 880, 300, 58, lang.watchReplay, hover(1560, 880, 300, 58), '#ffd166'),
        { id: 'replay' }));
    }
    if (G.banner && (G.phase === 'endscore' || G.phase === 'over' || G.phase === 'challengeEnd' || time < G.bannerUntil)) {
      F.ui.banner(ctx, G.banner.title, G.banner.sub, G.banner.color);
    }
    if (G.phase === 'over') {
      buttons.push(Object.assign(F.ui.button(ctx, 660, 700, 280, 64, lang.restart, hover(660, 700, 280, 64), '#37e0a0'), { id: 'restart' }));
      buttons.push(Object.assign(F.ui.button(ctx, 980, 700, 280, 64, lang.menu, hover(980, 700, 280, 64)), { id: 'menu' }));
    }
    if (G.phase === 'challengeEnd') {
      buttons.push(Object.assign(F.ui.button(ctx, 560, 700, 260, 64, lang.tryAgain, hover(560, 700, 260, 64)), { id: 'retry' }));
      if (G.challenge < CHALLENGES.length - 1) {
        buttons.push(Object.assign(F.ui.button(ctx, 850, 700, 260, 64, lang.next, hover(850, 700, 260, 64), '#37e0a0'), { id: 'nextChallenge' }));
      }
      buttons.push(Object.assign(F.ui.button(ctx, 1140, 700, 260, 64, lang.menu, hover(1140, 700, 260, 64)), { id: 'menu' }));
    }
    if (G.paused) drawPause();
  }

  function hover(x, y, w, h) {
    return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  }
  function addButton(id, x, y, w, h, label, accent) {
    buttons.push(Object.assign(F.ui.button(ctx, x, y, w, h, label, hover(x, y, w, h), accent), { id: id }));
  }

  function drawMenu() {
    var lang = t();
    ctx.fillStyle = 'rgba(3,14,30,0.38)';
    ctx.fillRect(0, 0, F.W, F.H);
    F.drawSnowflake(ctx, 960, 168, 52, 'rgba(140,230,255,0.95)', 7);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = F.font(118, 900);
    ctx.shadowColor = 'rgba(94,225,255,0.85)';
    ctx.shadowBlur = 36;
    ctx.fillText('F R O S T L I N E', 960, 292);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#9feaff';
    ctx.font = F.font(34, 700);
    ctx.fillText('NORTHERN CURLING · 极光冰境', 960, 362);
    ctx.fillStyle = 'rgba(220,240,255,0.9)';
    ctx.font = F.font(24, 600);
    ctx.fillText('Every Stone Changes Everything.', 960, 404);

    // A hero stone under the title.
    var hero = phys.makeStone(0, 960, 492);
    hero.r = 58; hero.angle = 0.5;
    F.stones.drawStone(ctx, hero, {});
    var hero2 = phys.makeStone(1, 838, 512);
    hero2.r = 44; hero2.angle = -0.4;
    F.stones.drawStone(ctx, hero2, {});
    var hero3 = phys.makeStone(1, 1084, 512);
    hero3.r = 44; hero3.angle = 0.9;
    F.stones.drawStone(ctx, hero3, {});

    addButton('playAi', 730, 590, 460, 72, lang.playAi, '#ff5a2a');
    addButton('local', 730, 680, 460, 72, lang.local, '#1e7fe0');
    addButton('challenges', 730, 770, 460, 72, lang.challenges, '#37e0a0');
    addButton('how', 730, 860, 220, 60, lang.how);
    addButton('settings', 970, 860, 220, 60, lang.settings);

    ctx.fillStyle = 'rgba(200,230,255,0.85)';
    ctx.font = F.font(21, 600);
    ctx.fillText(lang.difficulty + ': ' + lang[settings.difficulty] +
      '   ·   EMBER vs TIDAL   ·   ' + lang.end + ' 1–4', 960, 972);
  }

  function panel(title) {
    ctx.fillStyle = 'rgba(3,14,30,0.55)';
    ctx.fillRect(0, 0, F.W, F.H);
    F.glassBar(ctx, 460, 150, 1000, 780, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = F.font(52, 900);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 960, 232);
  }
  function drawHow() {
    var lang = t();
    panel(lang.how);
    ctx.textAlign = 'left';
    ctx.font = F.font(28, 600);
    ctx.fillStyle = 'rgba(230,245,255,0.96)';
    lang.howLines.forEach(function (line, i) {
      ctx.fillStyle = '#5ee1ff';
      ctx.beginPath(); ctx.arc(560, 330 + i * 82, 7, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(230,245,255,0.96)';
      wrapText(line, 592, 330 + i * 82, 760, 36);
    });
    addButton('back', 810, 830, 300, 64, lang.back);
  }
  function wrapText(text, x, y, maxWidth, lineHeight) {
    var words = text.split(' ');
    var line = '', yy = y;
    if (words.length === 1) { ctx.fillText(text, x, y); return; }
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, yy);
        line = word; yy += lineHeight;
      } else line = test;
    });
    ctx.fillText(line, x, yy);
  }
  function drawSettings() {
    var lang = t();
    panel(lang.settings);
    var rows = [
      ['difficulty', lang.difficulty, lang[settings.difficulty]],
      ['music', lang.music, settings.music ? lang.on : lang.off],
      ['sfx', lang.sfx, settings.sfx ? lang.on : lang.off],
      ['language', lang.language, settings.lang === 'en' ? 'ENGLISH' : '中文']
    ];
    rows.forEach(function (row, i) {
      var y = 330 + i * 108;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(230,245,255,0.96)';
      ctx.font = F.font(30, 700);
      ctx.fillText(row[1], 580, y + 32);
      addButton('set-' + row[0], 1010, y, 330, 64, row[2], '#5ee1ff');
    });
    addButton('back', 810, 830, 300, 64, lang.back);
  }
  function drawChallenges() {
    var lang = t();
    panel(lang.challenges);
    CHALLENGES.forEach(function (c, i) {
      var x = 540 + (i % 2) * 470;
      var y = 300 + Math.floor(i / 2) * 158;
      var label = (i + 1) + '. ' + (settings.lang === 'zh' ? c.cn : c.name);
      addButton('challenge-' + i, x, y, 430, 118, label, i % 2 ? '#1e7fe0' : '#ff5a2a');
      ctx.fillStyle = 'rgba(205,235,255,0.9)';
      ctx.font = F.font(19, 600);
      ctx.textAlign = 'center';
      ctx.fillText(c.desc, x + 215, y + 88);
    });
    addButton('back', 810, 830, 300, 64, lang.back);
  }
  function drawPause() {
    var lang = t();
    ctx.fillStyle = 'rgba(3,14,30,0.62)';
    ctx.fillRect(0, 0, F.W, F.H);
    F.glassBar(ctx, 660, 300, 600, 470, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = F.font(56, 900);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(lang.paused, 960, 386);
    addButton('resume', 760, 450, 400, 66, lang.resume, '#37e0a0');
    addButton('restart', 760, 536, 400, 66, lang.restart);
    addButton('menu', 760, 622, 400, 66, lang.menu);
  }

  /* ---------------- input ---------------- */
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    view.scale = Math.min(canvas.width / F.W, canvas.height / F.H);
    view.ox = (canvas.width - F.W * view.scale) / 2;
    view.oy = (canvas.height - F.H * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function toGame(e) {
    mouse.x = (e.clientX - view.ox) / view.scale;
    mouse.y = (e.clientY - view.oy) / view.scale;
  }
  canvas.addEventListener('mousemove', function (e) {
    toGame(e);
    if (G && G.screen === 'game' && (G.phase === 'aim' || G.phase === 'charge') && isHuman(G.turn)) {
      var ang = Math.atan2(mouse.y - F.HACK.y, Math.max(120, mouse.x - F.HACK.x));
      G.aimAngle = F.clamp(ang, -0.34, 0.34);
    }
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('mousedown', function (e) {
    toGame(e);
    F.audio.unlock();
    if (e.button === 2) {
      if (G && G.phase === 'charge') { G.phase = 'aim'; G.power = 0; }
      return;
    }
    mouse.down = true;
    // Buttons first.
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if (hover(b.x, b.y, b.w, b.h)) { onButton(b.id); return; }
    }
    if (!G || G.screen !== 'game' || G.paused) return;
    if (G.replaying) { G.replaying = false; return; }
    if (G.phase === 'aim' && isHuman(G.turn)) {
      G.phase = 'charge';
      G.power = 0;
      G.chargeDir = 1;
    } else if (G.phase === 'endscore') {
      advanceAfterEnd();
    }
  });
  canvas.addEventListener('mouseup', function (e) {
    if (e.button !== 0) return;
    mouse.down = false;
    if (G && G.screen === 'game' && G.phase === 'charge' && isHuman(G.turn)) {
      throwStone(G.turn, G.aimAngle, Math.max(0.06, G.power), G.curl);
    }
  });
  canvas.addEventListener('wheel', function (e) {
    if (G && G.screen === 'game') {
      G.curl = F.clamp(G.curl + (e.deltaY > 0 ? 0.12 : -0.12), -1, 1);
    }
  }, { passive: true });

  window.addEventListener('keydown', function (e) {
    var key = e.key.toLowerCase();
    keys[key] = true;
    if (key === ' ') e.preventDefault();
    F.audio.unlock();
    if (!G) return;
    if (key === 'escape') {
      if (G.replaying) G.replaying = false;
      else if (G.screen === 'game') G.paused = !G.paused;
      else G.screen = 'menu';
    }
    if (G.screen !== 'game') return;
    if (key === 'a') G.curl = F.clamp(G.curl - 0.25, -1, 1);
    if (key === 'd') G.curl = F.clamp(G.curl + 0.25, -1, 1);
    if (key === 's') G.curl = 0;
    if (key === 'r' && G.replayOffer && G.phase !== 'slide') startReplay();
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  function startReplay() {
    if (!G.replayFrames.length) return;
    G.replaying = true;
    G.replayT = 0;
  }

  function onButton(id) {
    F.audio.unlock();
    if (id === 'playAi') newMatch('ai');
    else if (id === 'local') newMatch('local');
    else if (id === 'challenges') { G = G || { screen: 'challenges' }; G.screen = 'challenges'; }
    else if (id === 'how') { G = G || {}; G.screen = 'how'; }
    else if (id === 'settings') { G = G || {}; G.screen = 'settings'; }
    else if (id === 'back' || id === 'menu') { G = { screen: 'menu' }; }
    else if (id === 'resume') G.paused = false;
    else if (id === 'restart') newMatch(G.mode === 'challenge' ? 'ai' : G.mode);
    else if (id === 'replay') startReplay();
    else if (id === 'retry') startChallenge(G.challenge);
    else if (id === 'nextChallenge') startChallenge(G.challenge + 1);
    else if (id.indexOf('challenge-') === 0) startChallenge(Number(id.slice(10)));
    else if (id === 'set-difficulty') {
      settings.difficulty = settings.difficulty === 'rookie' ? 'pro'
        : settings.difficulty === 'pro' ? 'master' : 'rookie';
      saveSettings();
    } else if (id === 'set-music') { settings.music = !settings.music; saveSettings(); }
    else if (id === 'set-sfx') { settings.sfx = !settings.sfx; saveSettings(); }
    else if (id === 'set-language') {
      settings.lang = settings.lang === 'en' ? 'zh' : 'en';
      saveSettings();
    }
  }

  /* ---------------- screenshot scenes ----------------
     ?shot=1..4 freezes a composed, real game state so the entry screenshots
     are honest renders of the game's own code. */
  function place(team, x, y, angle) {
    var s = phys.makeStone(team, x, y);
    s.angle = angle || 0;
    G.stones.push(s);
    return s;
  }
  function shotScene(n) {
    newMatch('ai');
    G.frozen = true;
    G.end = 3;
    G.scores = [4, 3];
    G.hammer = 1;
    if (n === 1) {
      G.remaining = [2, 2];
      G.turn = 0;
      G.phase = 'slide';
      place(1, F.HOUSE.x - 60, F.HOUSE.y - 120, 0.4);
      place(0, F.HOUSE.x + 40, F.HOUSE.y + 60, -0.7);
      place(1, F.HOUSE.x + 150, F.HOUSE.y - 40, 1.2);
      place(0, F.HOUSE.x - 190, F.HOUSE.y + 130, 0.2);
      place(1, F.HOUSE.x - 330, F.HOUSE.y - 30, -0.3);
      place(0, F.HOUSE.x - 420, F.HOUSE.y + 170, 0.9);
      place(1, F.HOUSE.x - 560, F.HOUSE.y - 190, -0.9);
      var moving = place(0, 940, 505, 0.6);
      moving.vx = 420; moving.vy = 26; moving.moving = true;
      G.delivered = moving;
      G.sweeping = true;
      G.stamina = 0.72;
      for (var i = 0; i < 26; i++) {
        G.sweepTrail.push({ x: 940 - i * 17, y: 505 - i * 1.6 + Math.sin(i / 4) * 7, age: i * 0.09 });
        moving.trail.push({ x: 940 - i * 15, y: 505 - i * 1.5 });
      }
      particles.burst(1000, 475, 34, 'rgba(235,248,255,', 170);
      particles.burst(990, 550, 26, 'rgba(200,235,255,', 140);
      G.message = 'EMBER · Draw';
    } else if (n === 2) {
      G.remaining = [3, 3];
      G.turn = 0;
      G.phase = 'charge';
      G.power = 0.68;
      G.curl = 0.85;
      G.aimAngle = -0.09;
      keys['shift'] = true;
      place(1, F.HOUSE.x - 335, F.HOUSE.y - 130, 0.3);
      place(1, F.HOUSE.x - 335, F.HOUSE.y + 130, -0.5);
      place(1, F.HOUSE.x - 30, F.HOUSE.y + 20, 0.8);
      place(0, F.HOUSE.x + 130, F.HOUSE.y - 110, -0.2);
      place(0, F.HOUSE.x - 520, F.HOUSE.y + 210, 0.5);
      G.stamina = 1;
    } else if (n === 3) {
      G.remaining = [1, 2];
      G.turn = 0;
      G.phase = 'slide';
      G.replaying = false;
      place(1, F.HOUSE.x - 46, F.HOUSE.y - 74, 0.4);
      place(1, F.HOUSE.x + 58, F.HOUSE.y + 66, -0.8);
      place(0, F.HOUSE.x - 128, F.HOUSE.y - 8, 1.1);
      place(0, F.HOUSE.x + 180, F.HOUSE.y - 150, 0.1);
      place(1, F.HOUSE.x - 300, F.HOUSE.y + 150, -0.4);
      var striker = G.stones[2];
      striker.vx = 260; striker.vy = 60;
      G.delivered = striker;
      G.sweeping = false;
      G.stamina = 0.4;
      G.message = '● ' + t().replay + ' — DOUBLE TAKEOUT';
      for (var j = 0; j < 20; j++) {
        striker.trail.push({ x: striker.x - j * 16, y: striker.y - j * 3 });
      }
      G.stones[0].trail = [{ x: F.HOUSE.x - 90, y: F.HOUSE.y - 30 }, { x: F.HOUSE.x - 66, y: F.HOUSE.y - 52 }];
      G.stones[1].trail = [{ x: F.HOUSE.x + 6, y: F.HOUSE.y + 30 }, { x: F.HOUSE.x + 32, y: F.HOUSE.y + 48 }];
      particles.burst(F.HOUSE.x - 80, F.HOUSE.y - 40, 70, 'rgba(240,250,255,', 320);
      particles.burst(F.HOUSE.x + 10, F.HOUSE.y + 40, 40, 'rgba(190,230,255,', 240);
    } else if (n === 4) {
      G.end = 4;
      G.scores = [5, 3];
      G.remaining = [0, 0];
      G.turn = 0;
      G.hammer = 0;
      place(0, F.HOUSE.x - 26, F.HOUSE.y - 18, 0.5);
      place(0, F.HOUSE.x + 74, F.HOUSE.y + 58, -0.6);
      place(1, F.HOUSE.x - 150, F.HOUSE.y + 96, 0.9);
      place(1, F.HOUSE.x + 170, F.HOUSE.y - 120, -0.2);
      place(1, F.HOUSE.x - 330, F.HOUSE.y - 40, 0.3);
      place(0, F.HOUSE.x - 470, F.HOUSE.y + 180, 1.3);
      var res = phys.scoreEnd(G.stones);
      G.scoreResult = res;
      G.scoringIds = {};
      res.scoring.forEach(function (e) { G.scoringIds[e.s.id] = e.d; });
      G.phase = 'endscore';
      G.banner = { title: '+2 ' + t().points, sub: 'EMBER 5 — 3 TIDAL', color: '#ff5a2a' };
      G.bannerUntil = 1e9;
      particles.snow(160);
      for (var k = 0; k < 14; k++) particles.update(0.12);
    }
  }

  var params = new URLSearchParams(window.location.search);
  if (params.get('shot')) shotScene(Number(params.get('shot')));
  else G = { screen: 'menu' };

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Exposed for the headless screenshot/test harness.
  window.FROSTLINE = { state: function () { return G; }, newMatch: newMatch, shotScene: shotScene };
})();
