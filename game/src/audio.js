/* FROSTLINE audio — every sound is synthesised with Web Audio, so the game
   ships no audio files and stays fully offline. The context starts on the
   first user gesture, as browsers require. */
(function () {
  'use strict';
  var F = window.FROST;
  var ctx = null, master = null, slideGain = null, sweepGain = null;
  var settings = { music: true, sfx: true };

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    slideGain = loopNoise(900, 0.0);   // stone gliding on ice
    sweepGain = loopNoise(2600, 0.0);  // brush on ice
    if (settings.music) startPad();
    return true;
  }

  function loopNoise(freq, gain) {
    var len = ctx.sampleRate * 2;
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.7;
    var g = ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
    return g;
  }

  /* A slow aurora pad: two detuned triangles through a gentle lowpass. */
  function startPad() {
    [110, 164.8, 220].forEach(function (freq, i) {
      var osc = ctx.createOscillator();
      osc.type = 'triangle'; osc.frequency.value = freq;
      var g = ctx.createGain(); g.gain.value = 0.016 - i * 0.003;
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.03;
      var lfoGain = ctx.createGain(); lfoGain.gain.value = 0.008;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      osc.connect(g); g.connect(master);
      osc.start(); lfo.start();
    });
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!settings.sfx || !ensure()) return;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g); g.connect(master);
    osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }

  function noiseBurst(dur, freq, vol) {
    if (!settings.sfx || !ensure()) return;
    var len = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 1.1;
    var g = ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
  }

  F.audio = {
    settings: settings,
    unlock: ensure,
    hover: function () { tone(1560, 0.07, 'sine', 0.04); },
    charge: function (p) { tone(160 + p * 340, 0.09, 'sine', 0.035); },
    release: function () { noiseBurst(0.16, 700, 0.12); tone(320, 0.14, 'triangle', 0.06, 180); },
    impact: function (strength) {
      var v = F.clamp(strength / 700, 0.05, 0.5);
      noiseBurst(0.09, 2400, v);
      tone(190, 0.12, 'triangle', v * 0.7, 90);
    },
    score: function () {
      [523, 659, 784].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.32, 'sine', 0.12); }, i * 110);
      });
    },
    win: function () {
      [392, 523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.5, 'triangle', 0.13); }, i * 140);
      });
    },
    setSlide: function (level) {
      if (slideGain) slideGain.gain.value = settings.sfx ? F.clamp(level, 0, 0.16) : 0;
    },
    setSweep: function (on) {
      if (sweepGain) sweepGain.gain.value = settings.sfx && on ? 0.10 : 0;
    }
  };
})();
