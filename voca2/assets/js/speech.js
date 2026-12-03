/*
 * voca 2.0 — 语音层
 * 识别：Web Speech API（continuous + interim，断流自动续接）
 * 录音：MediaRecorder，导出 webm
 * 电平：AnalyserNode，给球体做呼吸反应
 */
window.VocaSpeech = (function () {
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var recog = null;
  var wantListening = false;
  var restartTimer = null;
  var handlers = {};

  var media = { stream: null, recorder: null, chunks: [], startedAt: 0, blob: null, mime: '' };
  var audio = { ctx: null, analyser: null, data: null, timer: null, onLevel: null };

  // 调用方传的是 onState / onFinal / onError，这里统一按 on + 驼峰映射
  function emit(type, payload) {
    var fn = handlers['on' + type.charAt(0).toUpperCase() + type.slice(1)];
    if (typeof fn === 'function') fn(payload);
  }

  function ensureRecog() {
    if (!Rec || recog) return recog;
    recog = new Rec();
    recog.lang = 'en-US';
    recog.continuous = true;
    recog.interimResults = true;
    recog.maxAlternatives = 1;

    recog.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        var text = res[0] && res[0].transcript ? res[0].transcript.trim() : '';
        if (!text) continue;
        if (res.isFinal) emit('final', text);
        else interim += text + ' ';
      }
      if (interim.trim()) emit('interim', interim.trim());
    };

    recog.onerror = function (e) {
      var code = e.error || 'unknown';
      if (code === 'no-speech' || code === 'aborted') return;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        wantListening = false;
        emit('error', { code: code, message: '浏览器没有麦克风权限（预览环境常见），可以用「打字」或「示例 Demo」继续。' });
        emit('state', { listening: false });
        return;
      }
      if (code === 'network') {
        emit('error', { code: code, message: '语音识别服务连不上（内网常见），可切换「打字」输入。' });
        return;
      }
      emit('error', { code: code, message: '识别出错：' + code });
    };

    recog.onend = function () {
      if (wantListening) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(function () {
          if (!wantListening) return;
          try { recog.start(); } catch (err) { /* 已在跑 */ }
        }, 320);
      } else {
        emit('state', { listening: false });
      }
    };

    return recog;
  }

  function start(opts) {
    handlers = opts || {};
    if (!Rec) {
      emit('error', { code: 'unsupported', message: '这个浏览器不支持语音识别，请用 Chrome / Edge，或改用「打字」输入。' });
      return false;
    }
    ensureRecog();
    wantListening = true;
    try { recog.start(); } catch (err) { /* 已经在监听 */ }
    emit('state', { listening: true });
    return true;
  }

  function stop() {
    wantListening = false;
    clearTimeout(restartTimer);
    if (recog) { try { recog.stop(); } catch (err) {} }
    emit('state', { listening: false });
  }

  function isListening() { return wantListening; }

  /* ---------- 录音 ---------- */

  function micError(err) {
    var name = (err && err.name) || '';
    var hint;
    if (name === 'SecurityError') hint = '沙箱禁止麦克风（内网预览页常见），本地运行才录得到';
    else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') hint = '浏览器拒绝了麦克风权限，点地址栏锁图标允许后重试';
    else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') hint = '没找到麦克风设备';
    else if (name === 'NotReadableError') hint = '麦克风被别的程序占用了';
    else hint = (err && err.message) || '拿不到麦克风';
    var e = new Error(hint);
    e.name = name || 'MicError';
    return e;
  }

  function startRecording() {
    if (media.recorder && media.recorder.state === 'recording') return Promise.resolve(true);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(micError({ name: 'SecurityError', message: 'navigator.mediaDevices 不可用' }));
    }
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      media.stream = stream;
      media.chunks = [];
      media.blob = null;
      media.duration = 0;
      var mime = '';
      ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].forEach(function (m) {
        if (!mime && window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime = m;
      });
      media.mime = mime;
      var mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      media.recorder = mr;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) media.chunks.push(e.data); };
      mr.start(500);
      media.startedAt = Date.now();
      attachMeter(stream);
      return true;
    }).catch(function (err) { throw micError(err); });
  }

  function stopRecording() {
    return new Promise(function (resolve) {
      var mr = media.recorder;
      if (!mr || mr.state === 'inactive') return resolve(media.blob);
      media.duration = Math.round((Date.now() - media.startedAt) / 1000);
      mr.onstop = function () {
        media.blob = new Blob(media.chunks, { type: media.mime || 'audio/webm' });
        if (media.stream) media.stream.getTracks().forEach(function (t) { t.stop(); });
        detachMeter();
        resolve(media.blob);
      };
      try { mr.stop(); } catch (e) { resolve(media.blob); }
    });
  }

  function isRecording() { return !!(media.recorder && media.recorder.state === 'recording'); }
  function recordedBlob() { return media.blob; }
  function recordedSeconds() {
    if (media.duration) return media.duration;
    return media.startedAt ? Math.round((Date.now() - media.startedAt) / 1000) : 0;
  }

  function attachMeter(stream) {
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var src = ctx.createMediaStreamSource(stream);
      var analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      audio.ctx = ctx;
      audio.analyser = analyser;
      audio.data = new Uint8Array(analyser.frequencyBinCount);
      audio.timer = setInterval(function () {
        if (!audio.analyser || !audio.onLevel) return;
        audio.analyser.getByteFrequencyData(audio.data);
        var sum = 0;
        for (var i = 0; i < audio.data.length; i++) sum += audio.data[i];
        audio.onLevel(Math.min(1, (sum / audio.data.length) / 90));
      }, 90);
    } catch (e) { /* 没有音频上下文就算了，不影响主流程 */ }
  }

  function detachMeter() {
    clearInterval(audio.timer);
    audio.timer = null;
    if (audio.ctx) { try { audio.ctx.close(); } catch (e) {} }
    audio.ctx = null;
    audio.analyser = null;
  }

  function onLevel(fn) { audio.onLevel = fn; }

  return {
    supported: !!Rec,
    start: start,
    stop: stop,
    isListening: isListening,
    startRecording: startRecording,
    stopRecording: stopRecording,
    isRecording: isRecording,
    recordedBlob: recordedBlob,
    recordedSeconds: recordedSeconds,
    onLevel: onLevel
  };
})();
