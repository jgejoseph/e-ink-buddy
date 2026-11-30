(function () {
  'use strict';

  function byId(id) {
    return document.getElementById(id);
  }

  function setText(node, value) {
    if (node.textContent !== value) {
      node.textContent = value;
    }
  }

  function pad(number) {
    return number < 10 ? '0' + number : String(number);
  }

  var prefKey = 'e-ink-buddy-v0.2';
  var defaults = {
    interval: 30, blink: 1000, random: true, dialogue: true,
    night: true, nightStart: '23:00', nightEnd: '07:00'
  };
  var fields = {
    interval: byId('interval'), blink: byId('blink'), random: byId('random'),
    dialogue: byId('dialogue-enabled'), night: byId('night'),
    nightStart: byId('night-start'), nightEnd: byId('night-end')
  };

  function validTime(value) {
    return typeof value === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
  }

  function settingValue(key, value) {
    if (key === 'interval' && [0, 5, 15, 30].indexOf(value) !== -1) {
      return value;
    }
    if (key === 'blink' && [500, 1000, 1500, 2000, 3000].indexOf(value) !== -1) {
      return value;
    }
    if ((key === 'nightStart' || key === 'nightEnd') && validTime(value)) {
      return value;
    }
    if (typeof defaults[key] === 'boolean' && typeof value === 'boolean') {
      return value;
    }
    return defaults[key];
  }

  function normalized(saved) {
    var result = {};
    Object.keys(defaults).forEach(function (key) {
      result[key] = settingValue(key, saved && saved[key]);
    });
    return result;
  }

  function loadSettings() {
    try {
      return normalized(JSON.parse(window.localStorage.getItem(prefKey)));
    } catch (error) {
      return normalized();
    }
  }

  function saveSettings() {
    try {
      window.localStorage.setItem(prefKey, JSON.stringify(settings));
    } catch (error) {
      // Settings remain usable in memory if storage is blocked.
    }
  }

  var settings = loadSettings();
  var engine = new window.BuddyCat.Engine(Date.now());
  var renderer = new window.BuddyCat.Renderer(byId('cat-body'), byId('cat-face'), byId('cat-detail'));
  var faceInput = byId('manual-face');
  var poseInput = byId('manual-pose');
  var catButton = byId('cat');
  var dialogue = byId('dialogue');
  var settingsPanel = byId('settings');
  var settingsToggle = byId('settings-toggle');
  var catTimer;
  var clockTimer;
  var manual;
  var blinkUntil = 0;
  var previousManual;
  var lastLineGroup;
  var lastLine;
  var lines = {
    morning: ['今天要做什麼有趣的東西？', '今天也要加油。'],
    day: ['我有在陪你工作喔。', '你又在寫程式了嗎？'],
    evening: ['今天也辛苦了，喵。'],
    happy: ['喵～'], curious: ['我只是來看看。'],
    surprise: ['喵？！'], confused: ['嗯……怎麼了？'],
    annoyed: ['不要一直戳我啦！', '看什麼看，喵！'],
    tired: ['好無聊喔……'], doze: ['讓我瞇一下……'],
    sleep: ['讓我睡一下……'], love: ['我想靠近一點，喵。']
  };

  function updateDialogue(face) {
    var hour = new Date().getHours();
    var group = lines[face] ? face : hour < 12 ? 'morning' : hour < 19 ? 'day' : 'evening';
    if (!settings.dialogue) {
      setText(dialogue, '');
      return;
    }
    if (face === 'blink' && lastLine) {
      setText(dialogue, lastLine);
      return;
    }
    if (lastLineGroup !== group) {
      var options = lines[group];
      lastLine = options[settings.random ? Math.floor(Math.random() * options.length) : 0];
      lastLineGroup = group;
    }
    setText(dialogue, lastLine);
  }

  function drawCat() {
    var current = manual || engine.current;
    renderer.draw(current);
    if (catButton.getAttribute('data-face') !== current.face) {
      catButton.setAttribute('data-face', current.face);
      catButton.setAttribute('aria-label', '和黑貓互動，目前表情：' + window.BuddyCat.faces[current.face]);
    }
    updateDialogue(current.face);
  }

  function scheduleCat() {
    window.clearTimeout(catTimer);
    if (!settings.interval || document.hidden) {
      return;
    }
    var now = Date.now();
    if (blinkUntil) {
      catTimer = window.setTimeout(function () {
        manual = previousManual;
        blinkUntil = 0;
        drawCat();
        scheduleCat();
      }, Math.max(0, blinkUntil - now));
    } else if (!manual) {
      catTimer = window.setTimeout(function () {
        engine.advance(Date.now(), settings);
        drawCat();
        scheduleCat();
      }, engine.delay(now, settings));
    }
  }

  function clearManual() {
    manual = null;
    blinkUntil = 0;
    previousManual = null;
    faceInput.value = '';
    poseInput.value = '';
  }

  function showManual() {
    var now = Date.now();
    var automatic = engine.current;
    var face = faceInput.value || (automatic.face === 'blink' ? 'normal' : automatic.face);
    var pose = poseInput.value || automatic.pose;
    if (faceInput.value === 'blink') {
      previousManual = poseInput.value ? { face: 'normal', pose: pose, gaze: 'center' } : null;
      blinkUntil = now + settings.blink;
      faceInput.value = '';
    } else {
      blinkUntil = 0;
    }
    manual = faceInput.value || poseInput.value || blinkUntil ? { face: face, pose: pose, gaze: 'center' } : null;
    drawCat();
    scheduleCat();
  }

  function fillOptions(select, choices) {
    select.add(new Option('自動', ''));
    Object.keys(choices).forEach(function (key) {
      select.add(new Option(choices[key], key));
    });
  }

  function syncSettings() {
    Object.keys(fields).forEach(function (key) {
      if (typeof settings[key] === 'boolean') {
        fields[key].checked = settings[key];
      } else {
        fields[key].value = settings[key];
      }
    });
    faceInput.disabled = !settings.interval;
    poseInput.disabled = !settings.interval;
    catButton.disabled = !settings.interval;
  }

  function modifySetting(key) {
    var field = fields[key];
    var value = typeof defaults[key] === 'boolean' ? field.checked :
      typeof defaults[key] === 'number' ? Number(field.value) : field.value;
    var previousInterval = settings.interval;
    settings[key] = settingValue(key, value);
    saveSettings();
    syncSettings();
    if (!settings.interval) {
      if (key === 'dialogue') {
        updateDialogue((manual || engine.current).face);
      }
    } else {
      if (!previousInterval) {
        clearManual();
        engine.reset(Date.now());
      }
      drawCat();
    }
    scheduleCat();
  }

  function toggleSettings(open) {
    settingsPanel.hidden = !open;
    settingsToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      byId('settings-close').focus();
    } else {
      settingsToggle.focus();
    }
  }

  fillOptions(faceInput, window.BuddyCat.faces);
  fillOptions(poseInput, window.BuddyCat.poses);
  syncSettings();
  drawCat();
  scheduleCat();
  Object.keys(fields).forEach(function (key) {
    fields[key].addEventListener('change', function () { modifySetting(key); });
  });
  faceInput.addEventListener('change', showManual);
  poseInput.addEventListener('change', showManual);
  catButton.addEventListener('click', function () {
    if (engine.tap(Date.now(), settings)) {
      clearManual();
      drawCat();
      scheduleCat();
    }
  });
  byId('reset').addEventListener('click', function () {
    settings = normalized();
    saveSettings();
    syncSettings();
    clearManual();
    engine.reset(Date.now());
    drawCat();
    scheduleCat();
  });
  settingsToggle.addEventListener('click', function () { toggleSettings(settingsPanel.hidden); });
  byId('settings-close').addEventListener('click', function () { toggleSettings(false); });
  document.addEventListener('keydown', function (event) {
    if (!settingsPanel.hidden && (event.key === 'Escape' || event.keyCode === 27)) {
      toggleSettings(false);
    }
  });

  var dateNode = byId('date');
  var timeNode = byId('time');
  var weekdays = ['日', '一', '二', '三', '四', '五', '六'];

  function updateClock() {
    var now = new Date();
    var isoDate = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    var hoursMinutes = pad(now.getHours()) + ':' + pad(now.getMinutes());
    var dateTime = isoDate + 'T' + hoursMinutes;
    setText(dateNode, now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' +
      now.getDate() + ' 日　星期' + weekdays[now.getDay()]);
    setText(timeNode, hoursMinutes);
    if (timeNode.getAttribute('datetime') !== dateTime) {
      timeNode.setAttribute('datetime', dateTime);
    }
    window.clearTimeout(clockTimer);
    if (!document.hidden) {
      clockTimer = window.setTimeout(updateClock, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()));
    }
  }

  // Future providers can supply quota, agent and sensor state through this model.
  var dashboard = {
    resources: [
      { id: 'codex-5h', name: 'Codex — 5 Hour Limit', remaining: 72 },
      { id: 'codex-weekly', name: 'Codex — Weekly Limit', remaining: 54 },
      { id: 'grok', name: 'Grok Bot', remaining: 45 }
    ],
    agent: null,
    sensors: { connected: false, temperature: null, humidity: null },
    homeServer: null,
    devices: []
  };

  dashboard.resources.forEach(function (resource) {
    var row = document.createElement('li');
    var name = document.createElement('span');
    var meter = document.createElement('div');
    var fill = document.createElement('span');
    var value = document.createElement('strong');
    row.className = 'resource';
    name.className = 'resource-name';
    meter.className = 'meter';
    meter.setAttribute('aria-hidden', 'true');
    name.textContent = resource.name;
    fill.style.width = resource.remaining + '%';
    value.textContent = '剩餘 ' + resource.remaining + '%';
    meter.appendChild(fill);
    row.appendChild(name);
    row.appendChild(meter);
    row.appendChild(value);
    byId('resources').appendChild(row);
  });
  setText(byId('sensor'), dashboard.sensors.connected ? '已連接' : '未連接');

  function updateNetwork() {
    setText(byId('network'), navigator.onLine === false ? '離線' :
      navigator.onLine === true ? '在線' : '--');
  }

  function resume() {
    updateClock();
    updateNetwork();
    if (!document.hidden && settings.interval && !manual && engine.sleepStage === 3) {
      engine.advance(Date.now(), settings);
      drawCat();
    }
    scheduleCat();
  }

  window.addEventListener('online', updateNetwork);
  window.addEventListener('offline', updateNetwork);
  window.addEventListener('pageshow', resume);
  window.addEventListener('focus', function () {
    updateClock();
    updateNetwork();
  });
  document.addEventListener('visibilitychange', resume);
  updateClock();
  updateNetwork();

  var fullscreen = byId('fullscreen');
  var notice = byId('notice');
  var root = document.documentElement;
  var enter = root.requestFullscreen || root.webkitRequestFullscreen || root.webkitRequestFullScreen;
  var exit = document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen;
  var enabled = typeof document.fullscreenEnabled === 'boolean' ?
    document.fullscreenEnabled : document.webkitFullscreenEnabled;

  function inFullscreen() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.webkitIsFullScreen;
  }

  function fullscreenError() {
    setText(notice, '瀏覽器無法切換全螢幕');
  }

  function fullscreenChanged() {
    setText(fullscreen, inFullscreen() ? '離開全螢幕' : '全螢幕');
    setText(notice, '');
  }

  if (enter && exit && enabled !== false) {
    fullscreen.hidden = false;
    fullscreen.addEventListener('click', function () {
      try {
        var result = inFullscreen() ? exit.call(document) : enter.call(root);
        if (result && typeof result.then === 'function') {
          result.then(null, fullscreenError);
        }
      } catch (error) {
        fullscreenError();
      }
    });
    document.addEventListener('fullscreenchange', fullscreenChanged);
    document.addEventListener('webkitfullscreenchange', fullscreenChanged);
    document.addEventListener('fullscreenerror', fullscreenError);
    document.addEventListener('webkitfullscreenerror', fullscreenError);
  } else {
    setText(notice, '此瀏覽器不支援網頁全螢幕');
  }
}());
