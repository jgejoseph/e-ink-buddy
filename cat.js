(function () {
  'use strict';

  var faces = {
    normal: '平常', blink: '眨眼', happy: '開心', curious: '好奇',
    surprise: '驚訝', confused: '疑惑', annoyed: '不爽', tired: '疲累',
    sleep: '睡覺', love: '撒嬌', doze: '打瞌睡'
  };
  var poses = {
    sit: '坐著', stand: '站立', lie: '趴著', tilt: '歪頭', left: '向左看',
    right: '向右看', yawn: '打哈欠', stretch: '伸懶腰', tail: '擺動尾巴', peek: '探頭觀察'
  };
  var idle = [
    [24, 'normal', 'sit', 'center'], [10, 'normal', 'left', 'left'],
    [10, 'normal', 'right', 'right'], [8, 'curious', 'sit', 'up'],
    [7, 'curious', 'tilt', 'center'], [6, 'normal', 'stand', 'center'],
    [6, 'normal', 'tail', 'center'], [4, 'annoyed', 'sit', 'left'],
    [4, 'normal', 'lie', 'center'], [4, 'normal', 'yawn', 'center'],
    [2, 'love', 'sit', 'center'], [2, 'happy', 'stretch', 'center'],
    [1, 'curious', 'peek', 'right']
  ];

  function state(face, pose, gaze) {
    return { face: face, pose: pose, gaze: gaze || 'center' };
  }

  function Engine(now, random) {
    this.random = random || Math.random;
    this.reset(now);
  }

  Engine.prototype.reset = function (now) {
    this.current = state('normal', 'sit');
    this.lastActivity = now;
    this.lastReaction = -Infinity;
    this.taps = [];
    this.sleepStage = 0;
    this.stageSince = now;
    this.specialUntil = 0;
    this.holdUntil = now + 30000;
    this.recovery = false;
    this.beforeBlink = null;
  };

  function minuteOf(value) {
    var parts = value.split(':');
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function isNight(now, settings) {
    var date = new Date(now);
    var minute = date.getHours() * 60 + date.getMinutes();
    var start = minuteOf(settings.nightStart);
    var end = minuteOf(settings.nightEnd);
    return settings.night && (start > end ? minute >= start || minute < end :
      minute >= start && minute < end);
  }

  Engine.prototype.tap = function (now, settings) {
    if (!settings.interval) {
      return false;
    }
    this.taps = this.taps.filter(function (time) { return now - time < 5000; });
    this.taps.push(now);
    this.lastActivity = now;
    if (now - this.lastReaction < 1800 || this.recovery) {
      return false;
    }
    this.lastReaction = now;
    this.beforeBlink = null;
    this.specialUntil = now + 8000;
    if (this.sleepStage >= 2) {
      this.sleepStage = 0;
      this.stageSince = now;
      this.recovery = true;
      this.specialUntil = now + 2800;
      this.current = state('confused', 'lie');
    } else if (this.taps.length >= 3) {
      this.sleepStage = 0;
      this.current = this.taps.length === 3 ? state('surprise', 'stand') : state('annoyed', 'sit', 'left');
    } else {
      var pick = settings.random ? this.random() : 0;
      this.sleepStage = 0;
      this.current = pick < 0.55 ? state('happy', 'sit') :
        pick < 0.85 ? state('curious', 'tilt', 'up') : state('love', 'sit');
    }
    return true;
  };

  Engine.prototype.advance = function (now, settings) {
    var elapsed = now - this.lastActivity;
    var night = isNight(now, settings);
    var wantsSleep = elapsed >= (night ? 60000 : 300000);
    var i;
    var roll;
    if (!settings.interval || now < this.specialUntil) {
      return;
    }
    if (this.recovery || this.specialUntil) {
      this.recovery = false;
      this.specialUntil = 0;
      this.current = state('normal', 'sit');
      this.holdUntil = now + 30000;
      return;
    }
    if (this.beforeBlink) {
      this.current = this.beforeBlink;
      this.beforeBlink = null;
      return;
    }
    if (wantsSleep) {
      if (this.sleepStage < 3 && (!this.sleepStage || now - this.stageSince >= 30000)) {
        this.sleepStage += 1;
        this.stageSince = now;
        this.current = [null, state('tired', 'sit'), state('doze', 'lie'), state('sleep', 'lie')][this.sleepStage];
      }
      return;
    }
    if (this.sleepStage) {
      this.sleepStage = 0;
      this.current = state('normal', 'sit');
    }
    if (!settings.random) {
      this.current = state('normal', 'sit');
      return;
    }
    if (now < this.holdUntil) {
      return;
    }
    if (this.random() < 0.22) {
      this.beforeBlink = this.current;
      this.current = state('blink', this.current.pose);
      return;
    }
    roll = this.random() * 88;
    for (i = 0; i < idle.length; i += 1) {
      roll -= idle[i][0];
      if (roll < 0) {
        this.current = state(idle[i][1], idle[i][2], idle[i][3]);
        break;
      }
    }
    if (this.current.face === 'normal' || this.current.face === 'curious') {
      this.holdUntil = now + (this.random() < 0.25 ? 120000 : 30000);
    }
  };

  Engine.prototype.delay = function (now, settings) {
    if (this.specialUntil) {
      return Math.max(0, this.specialUntil - now);
    }
    if (this.beforeBlink) {
      return settings.blink;
    }
    if (this.sleepStage === 3) {
      return 120000;
    }
    return settings.interval * 1000;
  };

  function Renderer(body, head, details) {
    this.groups = [body, head, details];
    this.previous = [];
  }

  Renderer.prototype.draw = function (current) {
    var art = window.BuddyCatArt;
    var frame = art.frames[[current.face, current.pose, current.gaze].join(':')];
    var layerKeys = [0, 1, 3];
    var i;
    for (i = 0; i < this.groups.length; i += 1) {
      var key = layerKeys[i];
      if (frame[key] !== this.previous[key]) {
        this.groups[i].innerHTML = art.layers[frame[key]];
      }
    }
    if (frame[2] !== this.previous[2]) {
      this.groups[1].setAttribute('transform', art.layers[frame[2]]);
    }
    this.previous = frame;
  };

  window.BuddyCat = { Engine: Engine, Renderer: Renderer, faces: faces, poses: poses };
}());
