/* FROSTLINE broadcast UI — scoreboard, delivery controls, menus and panels.
   Styled like a televised winter final: deep-navy glass bars, team colours,
   a gold hammer for last-stone advantage, and big readable numbers. */
(function () {
  'use strict';
  var F = window.FROST;

  var TEXT = {
    en: {
      playAi: 'PLAY VS AI', local: 'LOCAL 1 VS 1', challenges: 'AURORA CHALLENGES',
      how: 'HOW TO PLAY', settings: 'SETTINGS', back: 'BACK', resume: 'RESUME',
      restart: 'RESTART MATCH', menu: 'MAIN MENU', paused: 'PAUSED',
      end: 'END', hammer: 'HAMMER', power: 'POWER', curl: 'CURL', sweep: 'SWEEP',
      left: 'LEFT', right: 'RIGHT', straight: 'STRAIGHT',
      aimHint: 'Move mouse to aim · hold click for power · A/D curl · SPACE sweep',
      aiThinking: 'is reading the ice…', yourStone: 'Your stone',
      toThrow: 'to throw', points: 'POINTS', point: 'POINT', blank: 'BLANK END',
      wins: 'WINS THE MATCH', draw: 'MATCH DRAWN', extraEnd: 'EXTRA END',
      replay: 'SHOT REPLAY', watchReplay: 'WATCH REPLAY',
      difficulty: 'AI DIFFICULTY', rookie: 'ROOKIE', pro: 'PRO', master: 'MASTER',
      music: 'MUSIC', sfx: 'SOUND FX', language: 'LANGUAGE', on: 'ON', off: 'OFF',
      challenge: 'CHALLENGE', stars: 'STARS', tryAgain: 'TRY AGAIN', next: 'NEXT',
      complete: 'CHALLENGE COMPLETE', failed: 'NOT THIS TIME',
      howLines: [
        'Deliver 6 stones per end across 4 ends. Closest stone to the tee scores.',
        'Aim with the mouse. Hold the left button to charge power, release to throw.',
        'A / D set the curl, S straightens, the wheel trims curl strength.',
        'Hold SPACE while your stone slides to sweep: it travels farther and curls less.',
        'Hold SHIFT for the tactical view: predicted line, first contact, resting spot.',
        'The hammer is last stone. Score and you lead off next end; blank ends keep it.'
      ]
    },
    zh: {
      playAi: '人机对战', local: '本地双人', challenges: '极光挑战',
      how: '玩法说明', settings: '设置', back: '返回', resume: '继续比赛',
      restart: '重新比赛', menu: '主菜单', paused: '已暂停',
      end: '局', hammer: '后手', power: '力度', curl: '旋转', sweep: '扫冰',
      left: '左旋', right: '右旋', straight: '直行',
      aimHint: '鼠标瞄准 · 按住左键蓄力 · A/D 旋转 · 空格扫冰',
      aiThinking: '正在读冰…', yourStone: '你的冰壶',
      toThrow: '投壶', points: '分', point: '分', blank: '空局',
      wins: '赢得比赛', draw: '比赛平局', extraEnd: '加赛局',
      replay: '精彩回放', watchReplay: '观看回放',
      difficulty: 'AI 难度', rookie: '新手', pro: '专业', master: '大师',
      music: '音乐', sfx: '音效', language: '语言', on: '开', off: '关',
      challenge: '挑战', stars: '星', tryAgain: '再试一次', next: '下一关',
      complete: '挑战完成', failed: '差一点',
      howLines: [
        '共 4 局，每队每局 6 壶。离靶心最近的一方得分。',
        '鼠标瞄准，按住左键蓄力，松开投壶。',
        'A / D 调整旋转方向，S 重置，滚轮调整旋转强度。',
        '冰壶滑行时按住空格扫冰：滑得更远、弯曲更小。',
        '按住 Shift 开启战术视图：预测路线、首次碰撞与落点。',
        '后手即最后一壶。得分方下局先手，空局保留后手。'
      ]
    }
  };
  F.i18n = TEXT;

  function font(size, weight) {
    return (weight || 700) + ' ' + size + 'px "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  }
  F.font = font;

  function glassBar(ctx, x, y, w, h, r) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(10,32,60,0.92)');
    g.addColorStop(1, 'rgba(5,18,38,0.94)');
    ctx.fillStyle = g;
    F.roundRect(ctx, x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = 'rgba(120,205,255,0.45)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    F.roundRect(ctx, x + 3, y + 3, w - 6, h * 0.42, r); ctx.fill();
  }
  F.glassBar = glassBar;

  function hammerIcon(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    ctx.fillStyle = '#f7b731';
    F.roundRect(ctx, -size * 0.62, -size * 0.34, size * 1.24, size * 0.52, size * 0.14); ctx.fill();
    ctx.fillStyle = '#d98e12';
    F.roundRect(ctx, -size * 0.62, size * 0.02, size * 1.24, size * 0.16, size * 0.08); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    F.roundRect(ctx, -size * 0.11, size * 0.14, size * 0.22, size * 0.95, size * 0.1); ctx.fill();
    ctx.restore();
  }

  /* Top broadcast scoreboard. `state` carries scores, end, hammer, stones
     remaining per team and whose delivery it is. */
  function scoreboard(ctx, state, t) {
    glassBar(ctx, 210, 22, 1500, 112, 22);
    ctx.textBaseline = 'middle';

    // Brand block, clear of both team names.
    F.drawSnowflake(ctx, 268, 66, 21, 'rgba(140,230,255,0.95)', 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eaf6ff';
    ctx.font = font(27, 800);
    ctx.fillText('FROSTLINE', 300, 58);
    ctx.fillStyle = 'rgba(170,215,250,0.85)';
    ctx.font = font(15, 600);
    ctx.fillText('NORTHERN CURLING', 301, 88);

    [0, 1].forEach(function (team) {
      var T = F.TEAMS[team];
      var left = team === 0;
      var crestX = left ? 560 : 1360;
      var nameX = left ? 600 : 1320;
      F.arena.crest(ctx, T.crest, crestX, 64, 56, T.main);
      ctx.textAlign = left ? 'left' : 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = font(36, 800);
      ctx.fillText(T.name, nameX, 56);
      ctx.fillStyle = 'rgba(190,222,250,0.9)';
      ctx.font = font(17, 600);
      ctx.fillText(state.lang === 'zh' ? T.cn : (left ? 'FLAME FOXES' : 'ICE WHALES'), nameX, 90);
      // Score.
      ctx.textAlign = 'center';
      ctx.fillStyle = T.main;
      ctx.font = font(60, 900);
      ctx.fillText(String(state.scores[team]), left ? 856 : 1064, 66);
      // Stones remaining, under the score.
      for (var i = 0; i < F.RULES.stonesPerEnd; i++) {
        var sx = (left ? 856 : 1064) + (i - 2.5) * 26;
        ctx.beginPath(); ctx.arc(sx, 112, 8.5, 0, 7);
        if (i < state.remaining[team]) {
          ctx.fillStyle = T.main; ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath(); ctx.arc(sx - 3, 109, 2.8, 0, 7); ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(200,228,255,0.4)';
          ctx.lineWidth = 2; ctx.stroke();
        }
      }
      // Active-team underline.
      if (state.turn === team && state.phase !== 'over') {
        ctx.fillStyle = T.main;
        F.roundRect(ctx, left ? 520 : 1160, 126, 240, 5, 3); ctx.fill();
      }
      // Hammer badge at the outer edge, clear of the name.
      if (state.hammer === team) {
        var hx = left ? 782 : 1138;
        hammerIcon(ctx, hx, 52, 24);
        ctx.fillStyle = '#ffd166';
        ctx.font = font(15, 800);
        ctx.textAlign = 'center';
        ctx.fillText(t.hammer, hx, 94);
      }
    });

    // Centre: end indicator.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190,222,250,0.9)';
    ctx.font = font(17, 700);
    ctx.fillText(state.extraEnd ? t.extraEnd : t.end, 960, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(34, 900);
    ctx.fillText(state.end + ' / ' + F.RULES.ends, 960, 84);
  }

  /* Bottom delivery console: curl | power | sweep stamina. */
  function console_(ctx, state, t) {
    glassBar(ctx, 430, 952, 1060, 104, 22);
    ctx.textBaseline = 'middle';

    // Curl dial with the direction word beneath it.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190,222,250,0.9)';
    ctx.font = font(17, 700);
    ctx.fillText(t.curl + '  A / D', 590, 978);
    ctx.strokeStyle = 'rgba(160,210,250,0.5)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(590, 1022, 26, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    var ang = Math.PI * 1.5 + state.curl * 0.62;
    ctx.strokeStyle = '#5ee1ff'; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(590, 1022);
    ctx.lineTo(590 + Math.cos(ang) * 26, 1022 + Math.sin(ang) * 26);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = font(18, 800);
    ctx.fillText(state.curl < -0.08 ? t.left : state.curl > 0.08 ? t.right : t.straight, 590, 1042);

    // Power bar with the percentage to its right.
    ctx.fillStyle = 'rgba(190,222,250,0.9)';
    ctx.font = font(17, 700);
    ctx.fillText(t.power, 940, 978);
    var px = 690, pw = 500, py = 1004;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    F.roundRect(ctx, px, py, pw, 26, 13); ctx.fill();
    if (state.power > 0.005) {
      var g = ctx.createLinearGradient(px, 0, px + pw, 0);
      g.addColorStop(0, '#37e0a0');
      g.addColorStop(0.55, '#ffd166');
      g.addColorStop(1, '#ff5a2a');
      ctx.fillStyle = g;
      F.roundRect(ctx, px, py, Math.max(26, pw * state.power), 26, 13); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(px + pw * 0.45 - 2, py - 6, 4, 38);
    ctx.font = font(15, 700);
    ctx.fillText('TEE', px + pw * 0.45, py + 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(32, 900);
    ctx.textAlign = 'left';
    ctx.fillText(Math.round(state.power * 100) + '%', px + pw + 18, py + 14);
    ctx.textAlign = 'center';

    // Sweep stamina.
    ctx.fillStyle = 'rgba(190,222,250,0.9)';
    ctx.font = font(17, 700);
    ctx.fillText(t.sweep + '  SPACE', 1385, 978);
    for (var i = 0; i < 6; i++) {
      var filled = state.stamina * 6 > i;
      ctx.fillStyle = filled ? '#5ee1ff' : 'rgba(255,255,255,0.16)';
      F.roundRect(ctx, 1302 + i * 29, 1004, 22, 26, 6); ctx.fill();
    }
    ctx.fillStyle = state.sweeping ? '#ffffff' : 'rgba(200,228,255,0.75)';
    ctx.font = font(18, 800);
    ctx.fillText(state.sweeping ? 'SWEEPING!' : t.sweep, 1385, 1046);
  }

  function button(ctx, x, y, w, h, label, hover, accent) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    if (hover) {
      g.addColorStop(0, 'rgba(46,140,220,0.95)');
      g.addColorStop(1, 'rgba(18,80,160,0.95)');
    } else {
      g.addColorStop(0, 'rgba(14,44,80,0.88)');
      g.addColorStop(1, 'rgba(7,26,52,0.92)');
    }
    ctx.fillStyle = g;
    F.roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = hover ? 'rgba(150,235,255,0.95)' : 'rgba(120,205,255,0.45)';
    ctx.lineWidth = hover ? 3 : 2; ctx.stroke();
    if (accent) {
      ctx.fillStyle = accent;
      F.roundRect(ctx, x + 14, y + h / 2 - 16, 6, 32, 3); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = font(27, 800);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    return { x: x, y: y, w: w, h: h };
  }

  function banner(ctx, title, subtitle, color) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,16,34,0.55)';
    ctx.fillRect(0, 428, 1240, 224);
    ctx.fillStyle = color || '#ffffff';
    ctx.font = font(92, 900);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(94,225,255,0.8)';
    ctx.shadowBlur = 30;
    ctx.fillText(title, 620, 512);
    ctx.shadowBlur = 0;
    if (subtitle) {
      ctx.fillStyle = 'rgba(215,238,255,0.95)';
      ctx.font = font(34, 700);
      ctx.fillText(subtitle, 620, 586);
    }
    ctx.restore();
  }

  F.ui = { scoreboard: scoreboard, console: console_, button: button, banner: banner, hammerIcon: hammerIcon };
})();
