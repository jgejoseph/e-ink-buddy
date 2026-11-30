(function () {
  'use strict';

  var date = document.getElementById('date');
  var time = document.getElementById('time');
  var robot = document.getElementById('robot');
  var expression = document.getElementById('expression');
  var fullscreen = document.getElementById('fullscreen');
  var notice = document.getElementById('notice');
  var buttons = document.getElementById('modes').getElementsByTagName('button');
  var days = ['日', '一', '二', '三', '四', '五', '六'];
  var faces = ['smile', 'blink', 'smile', 'sleep'];
  var labels = { smile: '微笑', blink: '眨眼', sleep: '睡覺' };
  var seconds = 5;
  var face = 0;
  var timer;
  var i;

  function pad(number) {
    return number < 10 ? '0' + number : String(number);
  }

  function setText(element, value) {
    if (element.textContent !== value) {
      element.textContent = value;
    }
  }

  function draw() {
    var now = new Date();
    setText(date, now.getFullYear() + '/' + pad(now.getMonth() + 1) +
      '/' + pad(now.getDate()) + '（週' + days[now.getDay()] + '）');
    setText(time, pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()));
    robot.className = 'robot ' + faces[face];
    setText(expression, labels[faces[face]]);
  }

  function refresh() {
    face = (face + 1) % faces.length;
    draw();
    timer = window.setTimeout(refresh, seconds * 1000);
  }

  function setMode(event) {
    var j;
    window.clearTimeout(timer);
    seconds = Number(event.currentTarget.getAttribute('data-mode'));
    for (j = 0; j < buttons.length; j += 1) {
      buttons[j].setAttribute('aria-pressed', buttons[j] === event.currentTarget ? 'true' : 'false');
    }
    if (seconds) {
      draw();
      timer = window.setTimeout(refresh, seconds * 1000);
    }
  }

  for (i = 0; i < buttons.length; i += 1) {
    buttons[i].addEventListener('click', setMode);
  }
  draw();
  timer = window.setTimeout(refresh, seconds * 1000);

  var root = document.documentElement;
  var enter = root.requestFullscreen || root.webkitRequestFullscreen || root.webkitRequestFullScreen;
  var exit = document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen;
  var enabled = typeof document.fullscreenEnabled === 'boolean' ?
    document.fullscreenEnabled : document.webkitFullscreenEnabled;

  function isFullscreen() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.webkitIsFullScreen;
  }

  function fullscreenError() {
    setText(notice, '瀏覽器無法切換全螢幕');
  }

  function fullscreenChanged() {
    setText(fullscreen, isFullscreen() ? '離開全螢幕' : '全螢幕');
    setText(notice, '');
  }

  if (enter && exit && enabled !== false) {
    fullscreen.removeAttribute('hidden');
    fullscreen.addEventListener('click', function () {
      var result;
      try {
        result = isFullscreen() ? exit.call(document) : enter.call(root);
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
