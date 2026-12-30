/* FROSTLINE: Northern Curling — shared configuration.
   One logical stage (1920x1080) is scaled to fit any desktop window, so the
   arena composition the player sees is identical at every resolution. */
(function () {
  'use strict';
  var F = window.FROST = window.FROST || {};

  F.W = 1920;
  F.H = 1080;

  /* The sheet: stones are delivered from the hack on the left and travel
     right toward the house. House diameter is ~79% of the sheet width. */
  F.SHEET = { x: 150, y: 198, w: 1620, h: 684 };
  F.HOUSE = { x: 1448, y: 540, r: 270 };
  F.HACK = { x: 372, y: 540 };
  F.HOG_X = 1010;          // a delivered stone must cross this line
  F.BACK_X = 1762;         // ...and must not pass fully beyond this line
  F.STONE_R = 35;

  /* Physics tuning, in logical pixels and seconds. Draw weight to the tee
     is sqrt(2 * FRICTION * distance) ~= 620 px/s, about 57% power. */
  F.PHYS = {
    friction: 178,         // ice deceleration, px/s^2
    sweepFriction: 0.52,   // sweeping multiplies friction by this
    sweepCurl: 0.38,       // ...and curl acceleration by this
    curlAccel: 26,         // lateral acceleration at full curl, px/s^2
    restitution: 0.94,     // stone-on-stone bounciness
    stopSpeed: 7,          // below this a stone is at rest
    minSpeed: 240,         // power 0%
    maxSpeed: 1080         // power 100% (firm takeout weight)
  };

  F.TEAMS = [
    { id: 0, name: 'EMBER', cn: '赤焰队', main: '#ff5a2a', deep: '#c22e12',
      glow: 'rgba(255,106,44,', crest: 'fox' },
    { id: 1, name: 'TIDAL', cn: '潮汐队', main: '#1e7fe0', deep: '#0d4f9e',
      glow: 'rgba(46,140,255,', crest: 'whale' }
  ];

  F.RULES = { ends: 4, stonesPerEnd: 6 };

  /* Deterministic PRNG so screenshot scenes and ice texture are stable. */
  F.rng = function (seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  };
  F.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  F.lerp = function (a, b, t) { return a + (b - a) * t; };
  F.dist = function (x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); };
})();
