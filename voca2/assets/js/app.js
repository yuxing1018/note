/*
 * voca 2.0 — 主流程
 * 说话（或打字/示例）→ 一个意群 → 语义解析 → 词的三个层级浮到球体上方
 * 右边那颗气泡是“会议软件”那一套：实时总结 / 逐句历史 / 词典
 */
(function () {
  'use strict';

  var LEX = window.VOCA_LEXICON;
  var Engine = window.VocaEngine;
  var Speech = window.VocaSpeech;
  var Cloud = window.VocaCloud;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function mmss(sec) { var m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function clock(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function keyOf(it) {
    return (it.type + ':' + it.en + (it.parent ? '@' + it.parent : '')).toLowerCase();
  }

  var state = {
    cc: true,
    lang: 'Simplified Chinese',
    tab: 'hints',
    history: [],
    collection: [],
    collectionFilter: 'all',
    topic: null,
    last: null,
    lastText: '',
    listening: false,
    recording: false,
    micError: '',
    refText: '',
    refs: [],
    audioBlob: null,
    audioSec: 0,
    startedAt: 0,
    timerId: null,
    seq: 0,
    tok: 0,
    finalTok: 0,
    previewTimer: null,
    demo: { running: false, idx: 0, timers: [] },
    warnedFallback: false
  };

  /* ---------------- 基础交互 ---------------- */

  function toast(msg, ms) {
    var wrap = $('#toastWrap');
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, ms || 2200);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
  }

  function copy(text) {
    if (!text) return;
    var done = function () { toast('已复制 / Copied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  }

  function download(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  /* ---------------- 词云布局：避开球体和右侧气泡 ---------------- */

  function zones() {
    var list = [];
    var orb = $('#orb');
    var hint = $('.orb-hint');
    var bubble = $('#bubble');
    var tag = $('#topicTag');
    if (tag) { var r0 = tag.getBoundingClientRect(); r0.pad = 10; list.push(r0); }
    if (orb) { var r1 = orb.getBoundingClientRect(); r1.pad = 18; list.push(r1); }
    if (hint) { var r2 = hint.getBoundingClientRect(); r2.pad = 6; list.push(r2); }
    if (bubble) { var r3 = bubble.getBoundingClientRect(); r3.pad = 14; list.push(r3); }
    return list;
  }

  /* ---------------- 会话 ---------------- */

  function updateRecState() {
    var el = $('#recState');
    if (!el) return;
    if (state.recording) {
      el.textContent = state.listening ? '录音中 · 识别中' : '录音中';
      return;
    }
    if (state.micError) {
      el.textContent = state.micError;
      return;
    }
    if (state.listening) {
      el.textContent = '识别中（未录音）';
      return;
    }
    if (state.audioBlob) {
      el.textContent = '已录音 ' + state.audioSec + 's';
      return;
    }
    el.textContent = '待录制';
  }

  function setRecognizing(on) {
    state.listening = on;
    var wrap = $('.orb-wrap');
    if (wrap) wrap.classList.toggle('listening', on);
    if (on) startTimer();
    else if (!state.recording) stopTimer();
    updateRecState();
  }

  function setRecording(on) {
    state.recording = on;
    var rec = $('#recBtn');
    if (rec) rec.classList.toggle('recording', on);
    if (on) startTimer();
    else if (!state.listening) stopTimer();
    updateRecState();
  }

  function startTimer() {
    if (state.timerId) return;
    state.startedAt = Date.now();
    state.timerId = setInterval(function () {
      $('#recTime').textContent = mmss(Math.floor((Date.now() - state.startedAt) / 1000));
    }, 500);
  }
  function stopTimer() {
    clearInterval(state.timerId);
    state.timerId = null;
  }

  /* 录音键下面那行字只有 9px，用短标签；完整原因放到 toast 里 */
  function shortMicError(err) {
    if (err.name === 'SecurityError') return '麦克风被沙箱禁止';
    if (err.name === 'NotAllowedError') return '麦克风权限被拒';
    if (err.name === 'NotFoundError') return '没找到麦克风';
    return '麦克风不可用';
  }

  function startSession() {
    if (state.demo.running) stopDemo();
    state.micError = '';
    // 录音与识别互不依赖：识别服务挂了也能留下录音文件
    Speech.startRecording().then(function () {
      setRecording(true);
    }).catch(function (err) {
      state.micError = shortMicError(err);
      updateRecState();
      toast('录音没起来：' + err.message, 7000);
      if (err.name === 'SecurityError' || err.name === 'NotAllowedError') openTyping(true);
    });

    var ok = Speech.start({
      onInterim: handleInterim,
      onFinal: handleFinal,
      onState: function (s) { setRecognizing(s.listening); },
      onError: function (e) {
        toast(e.message, 5000);
        if (e.code === 'not-allowed' || e.code === 'unsupported' || e.code === 'service-not-allowed' || e.code === 'audio-capture') {
          setRecognizing(false);
          openTyping(true);
        }
      }
    });
    if (!ok) {
      setRecognizing(false);
      updateRecState();
    }
  }

  function stopSession() {
    Speech.stop();
    setRecognizing(false);
    var wasRecording = state.recording;
    if (wasRecording) $('#recState').textContent = '保存录音…';
    Speech.stopRecording().then(function (blob) {
      setRecording(false);
      if (blob && blob.size) {
        state.audioBlob = blob;
        state.audioSec = Speech.recordedSeconds();
        toast('录音已就绪（' + state.audioSec + 's），右上角「导出」可下载', 3200);
      }
      updateRecState();
    });
  }

  function toggleSession() {
    if (state.listening || state.recording) stopSession();
    else startSession();
  }

  function handleInterim(text) {
    state.interimText = text;
    setSubtitle(text, '', true);
    if (!Engine.llmReady()) {
      clearTimeout(state.previewTimer);
      state.previewTimer = setTimeout(function () {
        if (text.length >= 14) analyze(text, { preview: true });
      }, 900);
    }
  }

  function handleFinal(text) {
    var clean = text.trim();
    if (!clean) return;
    var last = state.history[state.history.length - 1];
    if (last && last.en.toLowerCase() === clean.toLowerCase()) return;
    var entry = { en: clean, zh: '', topic: '', at: new Date(), id: ++state.seq };
    state.history.push(entry);
    renderHistory(true);
    setSubtitle(clean, '', false);
    analyze(clean, { entry: entry });
  }

  /* ---------------- 解析 ---------------- */

  function contextText() {
    return state.history.slice(-4, -1).map(function (h) { return h.en; }).join(' ');
  }

  function analyze(text, opts) {
    opts = opts || {};
    var token = ++state.tok;
    var payload = {
      targetLang: state.cc && state.lang !== 'None' ? state.lang : '',
      context: contextText(),
      reference: state.refText,
      avoid: Cloud.list().map(function (i) { return i.en; }),
      preview: !!opts.preview
    };
    Engine.analyze(text, payload).then(function (res) {
      if (opts.preview && token < state.finalTok) return;
      if (!opts.preview) state.finalTok = token;
      applyResult(res, text, opts);
    }).catch(function (err) {
      toast('解析失败：' + (err && err.message ? err.message : err), 3000);
    });
  }

  function applyResult(res, text, opts) {
    // 实时预览只换话题标签，不往云上堆词（否则每组只留半秒就互相挤掉）
    if (opts.preview) {
      state.topic = res.topic;
      Cloud.setTopic(res.topic);
      renderHints(res);
      return;
    }

    state.last = res;
    state.lastText = text;

    Cloud.setTopic(res.topic);
    state.topic = res.topic;
    Cloud.apply(res.items, { stagger: opts.preview ? 55 : 95 });

    renderHints(res);
    updateFoot();

    if (res.fallbackReason && !state.warnedFallback) {
      state.warnedFallback = true;
      toast('模型没连上（' + res.fallbackReason + '），先用内置语义库', 4200);
    }

    var entry = opts.entry;
    if (entry) {
      entry.topic = res.topic ? res.topic.zh : '';
      var zh = res.translation || opts.knownZh || entry.zh;
      entry.zh = zh || '';
      renderHistory(true);
      if (zh) setSubtitle(text, zh, false);
      else if (state.cc && state.lang !== 'None') setSubtitle(text, '', false);
    }

    renderDict($('#dictInput') ? $('#dictInput').value : '');
  }

  /* ---------------- 字幕 ---------------- */

  function setSubtitle(en, zh, live) {
    var box = $('#subtitles');
    var enEl = $('#subEn');
    var zhEl = $('#subZh');
    if (!enEl || !zhEl) return;
    enEl.innerHTML = '';
    if (en) {
      enEl.appendChild(document.createTextNode(en));
      if (live) {
        var s = document.createElement('span');
        s.className = 'live';
        s.textContent = ' …';
        enEl.appendChild(s);
      }
    }
    zhEl.textContent = zh || '';
    box.hidden = !state.cc || (!en && !zh);
  }

  function renderHints(res) {
    $('#sumEn').textContent = res.summary && res.summary.en ? res.summary.en : '正在解析你的意群…';
    $('#sumZh').textContent = res.summary && res.summary.zh ? res.summary.zh : '';

    var up = res.upgrade;
    var block = $('#upgradeBlock');
    if (up && up.to) {
      block.hidden = false;
      $('#upFrom').textContent = up.from || '（原说法）';
      $('#upTo').textContent = up.to;
      $('#upZh').textContent = up.zh ? '换成：' + up.zh : '';
    } else {
      block.hidden = true;
    }

    var list = $('#sugList');
    list.innerHTML = '';
    var sugs = res.suggestions || [];
    if (!sugs.length) {
      var li = document.createElement('li');
      li.className = 'sug-empty';
      li.textContent = '说出一个意群后，这里会给你 2 句可以直接说的英文。';
      list.appendChild(li);
      return;
    }
    sugs.forEach(function (s) {
      var li = document.createElement('li');
      li.textContent = s.en;
      if (s.zh) {
        var em = document.createElement('em');
        em.textContent = s.zh;
        li.appendChild(em);
      }
      li.title = '点一下复制';
      li.addEventListener('click', function () { copy(s.en); });
      list.appendChild(li);
    });
  }

  function renderHistory(scroll) {
    var box = $('#histList');
    if (!box) return;
    if (!state.history.length) {
      box.innerHTML = '<p class="hist-empty">还没有记录。点一下球体开始，或按左下角录音键。</p>';
      return;
    }
    box.innerHTML = '';
    state.history.forEach(function (h) {
      var item = document.createElement('div');
      item.className = 'hist-item';

      var meta = document.createElement('div');
      meta.className = 'hist-meta';
      var t = document.createElement('span');
      t.textContent = clock(h.at);
      meta.appendChild(t);
      if (h.topic) {
        var tp = document.createElement('span');
        tp.className = 'h-topic';
        tp.textContent = h.topic;
        meta.appendChild(tp);
      }
      item.appendChild(meta);

      var en = document.createElement('div');
      en.className = 'hist-en';
      en.textContent = h.en;
      item.appendChild(en);

      if (h.zh) {
        var zh = document.createElement('div');
        zh.className = 'hist-zh';
        zh.textContent = h.zh;
        item.appendChild(zh);
      }

      var acts = document.createElement('div');
      acts.className = 'hist-acts';
      var b1 = document.createElement('button');
      b1.textContent = '收藏整句';
      b1.addEventListener('click', function () {
        saveItem({ type: 'phrase', en: h.en, zh: h.zh, topicZh: h.topic });
      });
      var b2 = document.createElement('button');
      b2.textContent = '复制';
      b2.addEventListener('click', function () { copy(h.en); });
      acts.appendChild(b1);
      acts.appendChild(b2);
      item.appendChild(acts);

      box.appendChild(item);
    });
    if (scroll) box.scrollTop = box.scrollHeight;
  }

  /* ---------------- 词典 ---------------- */

  function renderDict(query) {
    var box = $('#dictBody');
    if (!box) return;
    box.innerHTML = '';

    if (!query) {
      var cur = state.last && state.last.items ? state.last.items : [];
      if (!cur.length) {
        box.innerHTML = '<p class="hist-empty">云上的每个颗粒都能点开看：上位词、搭配、下位词和例句。</p>';
        return;
      }
      var head = document.createElement('div');
      head.className = 'micro';
      head.style.margin = '0 0 4px 6px';
      head.textContent = 'ON THE CLOUD / 云上正在显示';
      box.appendChild(head);
      cur.forEach(function (it) { box.appendChild(dictRow(it)); });
      return;
    }

    var hits = Engine.searchDict(query);
    if (!hits.length) {
      box.innerHTML = '<p class="hist-empty">没找到，换个说法试试（支持中英文）。</p>';
      return;
    }
    hits.forEach(function (h) { box.appendChild(dictRow(h)); });
  }

  function dictRow(it) {
    var row = document.createElement('div');
    row.className = 'dict-row';
    var left = document.createElement('div');
    var en = document.createElement('div');
    en.className = 'd-en';
    en.textContent = it.en;
    var zh = document.createElement('div');
    zh.className = 'd-zh';
    zh.textContent = it.zh || '';
    left.appendChild(en);
    left.appendChild(zh);
    var type = document.createElement('span');
    type.className = 'd-type';
    type.textContent = typeLabel(it.type);
    row.appendChild(left);
    row.appendChild(type);
    row.addEventListener('click', function () { showDictDetail(it); });
    return row;
  }

  function typeLabel(t) {
    return t === 'expression' ? '上位表达'
      : t === 'node' ? '具体项'
      : t === 'child' ? '下位词'
      : t === 'phrase' ? '句子' : '词';
  }

  function showDictDetail(it) {
    var box = $('#dictBody');
    var old = $('#dictDetail');
    if (old) old.parentNode.removeChild(old);

    var lookup = Engine.lookup(it.en);
    var topicEn = it.topicEn || (lookup && lookup.topicEn) || (state.topic && state.topic.en) || '';
    var topicZh = it.topicZh || (lookup && lookup.topicZh) || (state.topic && state.topic.zh) || '';
    var rel = Engine.related(it.en);

    var card = document.createElement('div');
    card.className = 'dict-detail';
    card.id = 'dictDetail';

    var h = document.createElement('h4');
    h.textContent = it.en;
    card.appendChild(h);

    var z = document.createElement('div');
    z.className = 'dd-zh';
    z.textContent = (it.zh || '—') + (topicEn ? ' · ' + topicEn + (topicZh ? ' / ' + topicZh : '') : '');
    card.appendChild(z);

    var meta = document.createElement('div');
    meta.className = 'dd-sec';
    meta.innerHTML = '<div class="micro">LAYER / 层级</div>';
    var p = document.createElement('p');
    p.textContent = typeLabel(it.type) + ' — ' + (it.type === 'expression'
      ? '上位层：语义框架，整句说出口就是地道表达。'
      : it.type === 'node' ? '中层：具体项。云上点它左上角的 ▾，就能展开它自己的下位词。'
      : it.type === 'phrase' ? '成块的句子，直接说出来。'
      : '下位层：这个具体项自己的词，越具体越像本地人。');
    meta.appendChild(p);
    card.appendChild(meta);

    if (rel.length) {
      var sec = document.createElement('div');
      sec.className = 'dd-sec';
      var m = document.createElement('div');
      m.className = 'micro';
      m.textContent = 'SAME SCENE / 同一场景';
      sec.appendChild(m);
      rel.forEach(function (r) {
        var line = document.createElement('p');
        line.textContent = r.en + (r.zh ? ' · ' + r.zh : '');
        sec.appendChild(line);
      });
      card.appendChild(sec);
    }

    var acts = document.createElement('div');
    acts.className = 'dd-actions';
    var save = document.createElement('button');
    save.className = 'btn-solid';
    save.style.height = '28px';
    save.style.fontSize = '11px';
    save.textContent = '收藏';
    save.addEventListener('click', function () { saveItem(it); });
    var close = document.createElement('button');
    close.className = 'btn-ghost';
    close.style.height = '28px';
    close.style.fontSize = '11px';
    close.textContent = '关闭';
    close.addEventListener('click', function () { card.parentNode.removeChild(card); });
    acts.appendChild(save);
    acts.appendChild(close);
    card.appendChild(acts);

    box.insertBefore(card, box.firstChild);
  }

  /* ---------------- 收藏 ---------------- */

  function saveItem(it) {
    var key = keyOf(it).toLowerCase();
    var exists = state.collection.some(function (c) { return keyOf(c).toLowerCase() === key; });
    if (exists) {
      toast('已经在记录本里了 / Already saved');
      return;
    }
    state.collection.push({
      type: it.type,
      en: it.en,
      zh: it.zh || '',
      topicEn: it.topicEn || (state.topic && state.topic.en) || '',
      topicZh: it.topicZh || (state.topic && state.topic.zh) || '',
      at: new Date()
    });
    Cloud.markSaved(key);
    toast('已收藏到记录本 / Saved to Notebook');
    updateFoot();
    if (!$('#sheetCollection').hidden) renderCollection();
  }

  function updateFoot() {
    var foot = $('#engineLabel');
    if (foot) foot.textContent = Engine.llmReady() ? 'AI 语义流 · ' + Engine.llmLabel() : '内置语义库';
    $('#wordCount').textContent = Cloud.list().length + ' 词';
    $('#colCount').textContent = state.collection.length;
  }

  /* ---------------- 收藏页 ---------------- */

  function renderCollection() {
    var grid = $('#colGrid');
    var f = state.collectionFilter;
    var list = state.collection.filter(function (c) { return f === 'all' || c.type === f; });
    $('#colCount').textContent = state.collection.length;
    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="col-empty">还没有收藏。点云上的任意一个词，就会进到这里。</div>';
      return;
    }
    list.forEach(function (c, i) {
      var card = document.createElement('div');
      card.className = 'col-card';
      var type = document.createElement('div');
      type.className = 'cc-type';
      type.textContent = typeLabel(c.type);
      var en = document.createElement('div');
      en.className = 'cc-en';
      en.textContent = c.en;
      var zh = document.createElement('div');
      zh.className = 'cc-zh';
      zh.textContent = c.zh || '';
      var tp = document.createElement('div');
      tp.className = 'cc-topic';
      tp.textContent = [c.topicEn, c.topicZh].filter(Boolean).join(' · ');
      var del = document.createElement('button');
      del.className = 'cc-del';
      del.textContent = '×';
      del.title = '删除';
      del.addEventListener('click', function () {
        state.collection.splice(state.collection.indexOf(c), 1);
        renderCollection();
        updateFoot();
      });
      card.appendChild(del);
      card.appendChild(type);
      card.appendChild(en);
      card.appendChild(zh);
      card.appendChild(tp);
      card.addEventListener('click', function (e) {
        if (e.target === del) return;
        showDictDetail(c);
      });
      grid.appendChild(card);
    });
  }

  /* ---------------- 导出 ---------------- */

  function buildTranscript() {
    var lines = [];
    lines.push('voca 2.0 — IELTS 口语练习记录');
    lines.push('导出时间：' + new Date().toLocaleString('zh-CN'));
    lines.push('话题：' + (state.topic ? state.topic.en + ' / ' + state.topic.zh : '—'));
    lines.push('引擎：' + (Engine.llmReady() ? 'AI 语义流（' + Engine.llmLabel() + '）' : '内置语义库'));
    lines.push('');
    lines.push('=== TRANSCRIPT / 逐句记录 ===');
    if (!state.history.length) lines.push('（本次还没有说话记录）');
    state.history.forEach(function (h, i) {
      lines.push((i + 1) + '. [' + clock(h.at) + ']' + (h.topic ? ' (' + h.topic + ')' : ''));
      lines.push('   ' + h.en);
      if (h.zh) lines.push('   ' + h.zh);
    });
    lines.push('');
    lines.push('=== WORDS ON THE CLOUD / 云上关键词 ===');
    var byType = { expression: [], node: [], child: [] };
    (state.last && state.last.items ? state.last.items : []).forEach(function (it) {
      (byType[it.type] || byType.child).push(it.en + (it.zh ? ' / ' + it.zh : '') + (it.parent ? '（' + it.parent + '）' : ''));
    });
    ['expression', 'node', 'child'].forEach(function (t) {
      if (byType[t].length) lines.push(typeLabel(t) + '：' + byType[t].join('、'));
    });
    lines.push('');
    lines.push('=== COLLECTION / 收藏（' + state.collection.length + '）===');
    state.collection.forEach(function (c) {
      lines.push('- [' + typeLabel(c.type) + '] ' + c.en + (c.zh ? ' / ' + c.zh : '') + (c.topicZh ? '（' + c.topicZh + '）' : ''));
    });
    lines.push('');
    lines.push('=== AUDIO / 录音 ===');
    lines.push(state.audioBlob ? '录音时长约 ' + state.audioSec + ' 秒，可点「下载录音 .webm」' : '本次没有可用录音');
    return lines.join('\n');
  }

  function openExport() {
    $('#exportBox').value = buildTranscript();
    $('#exportStatus').textContent = state.audioBlob ? '录音 ' + state.audioSec + 's 就绪' : '暂无录音';
    openSheet('#sheetExport');
  }

  /* ---------------- 文件解析（多选：PDF / Word / 图片 / 文本） ---------------- */

  function handleFile(file) {
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    if (/^(png|jpe?g|webp|gif)$/.test(ext)) {
      var url = URL.createObjectURL(file);
      state.refs.push({ name: file.name, kind: 'image', url: url });
      renderRefs();
      return Promise.resolve('image');
    }
    if (/^(txt|md|csv|json)$/.test(ext)) {
      return file.text().then(function (t) { addReference(file.name, t); }).catch(function () {
        state.refs.push({ name: file.name, kind: 'file' });
        renderRefs();
        toast('读取「' + file.name + '」失败');
      });
    }
    if (ext === 'docx') {
      return file.arrayBuffer().then(parseDocx).then(function (t) {
        if (t && t.trim()) { addReference(file.name, t); return 'docx'; }
        state.refs.push({ name: file.name, kind: 'file' });
        renderRefs();
        toast('这个 Word 好像没有可读文字，仅作参考');
        return 'empty';
      }).catch(function () {
        state.refs.push({ name: file.name, kind: 'file' });
        renderRefs();
        toast('读取 Word 失败，仅作参考');
        return 'fail';
      });
    }
    if (ext === 'pdf') {
      return file.arrayBuffer().then(parsePdf).then(function (t) {
        if (t && t.trim()) { addReference(file.name, t); return 'pdf'; }
        state.refs.push({ name: file.name, kind: 'file' });
        renderRefs();
        toast('这份 PDF 是扫描/嵌入字体，读不出文字，仅作参考', 3400);
        return 'empty';
      }).catch(function () {
        state.refs.push({ name: file.name, kind: 'file' });
        renderRefs();
        toast('读取 PDF 失败，仅作参考');
        return 'fail';
      });
    }
    state.refs.push({ name: file.name, kind: 'file' });
    renderRefs();
    toast('暂不支持解析 .' + ext + '，已记录文件名', 3000);
    return Promise.resolve('other');
  }

  function addReference(name, text) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    state.refText = (state.refText + '\n' + clean).slice(-6000);
    state.refs.push({ name: name, kind: 'text' });
    renderRefs();
    toast('已读入「' + name + '」，下次解析会带上它', 2600);
  }

  function renderRefs() {
    var strip = $('#refStrip');
    strip.innerHTML = '';
    strip.hidden = !state.refs.length;
    state.refs.forEach(function (r) {
      var chip = document.createElement('div');
      chip.className = 'ref-chip';
      var label = document.createElement('span');
      label.textContent = (r.kind === 'image' ? '🖼 ' : r.kind === 'text' ? '📄 ' : '📎 ') + r.name;
      chip.appendChild(label);
      var x = document.createElement('button');
      x.textContent = '×';
      x.title = '移除';
      x.addEventListener('click', function () {
        state.refs.splice(state.refs.indexOf(r), 1);
        if (r.kind === 'image' && r.url) URL.revokeObjectURL(r.url);
        renderRefs();
      });
      chip.appendChild(x);
      if (r.kind === 'image') {
        chip.style.cursor = 'zoom-in';
        chip.addEventListener('click', function (e) {
          if (e.target === x) return;
          $('#lightboxImg').src = r.url;
          $('#lightbox').hidden = false;
        });
      }
      strip.appendChild(chip);
    });
  }

  /* docx: 走 zip 中央目录 + DecompressionStream，只取 word/document.xml */
  function parseDocx(buf) {
    if (!window.DecompressionStream) return Promise.resolve('');
    var dv = new DataView(buf);
    var u8 = new Uint8Array(buf);
    var eocd = -1;
    for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd === -1) return Promise.resolve('');
    var count = dv.getUint16(eocd + 10, true);
    var cdOff = dv.getUint32(eocd + 16, true);
    var p = cdOff;
    var jobs = [];
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var compSize = dv.getUint32(p + 20, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var commentLen = dv.getUint16(p + 32, true);
      var localOff = dv.getUint32(p + 42, true);
      var name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
      if (name === 'word/document.xml') {
        var lNameLen = dv.getUint16(localOff + 26, true);
        var lExtraLen = dv.getUint16(localOff + 28, true);
        var start = localOff + 30 + lNameLen + lExtraLen;
        jobs.push({ method: method, data: u8.subarray(start, start + compSize) });
      }
      p += 46 + nameLen + extraLen + commentLen;
    }
    if (!jobs.length) return Promise.resolve('');
    var job = jobs[0];
    var raw = job.method === 0 ? Promise.resolve(job.data)
      : new Response(new Blob([job.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
        .then(function (ab) { return new Uint8Array(ab); });
    return raw.then(function (bytes) {
      var xml = new TextDecoder('utf-8').decode(bytes);
      return xml.replace(/<w:p[ >]/g, '\n<w:p ')
        .replace(/<w:tab\/>/g, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
        .replace(/\n{2,}/g, '\n').trim();
    });
  }

  /* pdf: 解 FlateDecode 流，抓 Tj/TJ 里的文本，读不出就让用户手贴 */
  function parsePdf(buf) {
    if (!window.DecompressionStream) return Promise.resolve('');
    var bytes = new Uint8Array(buf);
    var latin = '';
    var CH = 8192;
    for (var i = 0; i < bytes.length; i += CH) {
      latin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    var streams = [];
    var re = /stream\r?\n/g, m;
    while ((m = re.exec(latin))) {
      var start = m.index + m[0].length;
      var end = latin.indexOf('endstream', start);
      if (end === -1) break;
      streams.push(bytes.subarray(start, end));
      re.lastIndex = end;
    }
    var jobs = streams.slice(0, 40).map(function (s) {
      return new Response(new Blob([s]).stream().pipeThrough(new DecompressionStream('deflate')))
        .arrayBuffer().then(function (ab) { return new TextDecoder('latin1').decode(new Uint8Array(ab)); })
        .catch(function () { return ''; });
    });
    return Promise.all(jobs).then(function (texts) {
      var out = texts.map(function (t) {
        var parts = [];
        var tr = /\((?:\\.|[^\\()])*\)\s*Tj|\[(?:[^\]]*)\]\s*TJ/g, tm;
        while ((tm = tr.exec(t))) parts.push(tm[0]);
        return parts.map(function (seg) {
          var inner = seg.match(/\((?:\\.|[^\\()])*\)/g) || [];
          return inner.map(function (s) { return s.slice(1, -1).replace(/\\([()\\])/g, '$1'); }).join(' ');
        }).join(' ');
      }).join(' ');
      var printable = out.replace(/[^\x20-\x7E]/g, '');
      return printable.length > 40 ? printable : '';
    });
  }

  /* ---------------- 示例 / 打字 ---------------- */

  function playDemo() {
    if (state.demo.running) { stopDemo(); return; }
    stopSession();
    Engine.reset();
    Cloud.reset();
    state.demo.running = true;
    state.demo.idx = 0;
    $('#demoBtn').classList.add('on');
    $('#demoBtn').textContent = '停止 Demo';
    var total = LEX.samples.length;

    function step() {
      if (!state.demo.running) return;
      var s = LEX.samples[state.demo.idx % total];
      state.demo.idx++;
      typeOut(s.en, function () {
        if (!state.demo.running) return;
        var entry = { en: s.en, zh: s.zh, topic: '', at: new Date(), id: ++state.seq };
        state.history.push(entry);
        renderHistory(true);
        setSubtitle(s.en, s.zh, false);
        analyze(s.en, { entry: entry, knownZh: s.zh });
        var t = setTimeout(step, 2400);
        state.demo.timers.push(t);
      });
    }
    step();
  }

  function typeOut(text, done) {
    var words = text.split(' ');
    var i = 0;
    var timer = setInterval(function () {
      if (!state.demo.running) { clearInterval(timer); return; }
      i++;
      setSubtitle(words.slice(0, i).join(' '), '', i < words.length);
      if (i >= words.length) {
        clearInterval(timer);
        setTimeout(done, 260);
      }
    }, 78);
    state.demo.timers.push(timer);
  }

  function stopDemo() {
    state.demo.running = false;
    state.demo.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    state.demo.timers = [];
    $('#demoBtn').classList.remove('on');
    $('#demoBtn').textContent = '示例 Demo';
  }

  /* 窄屏时字幕跟着球走（固定定位会压住下面的气泡框） */
  function syncSubtitlePlacement() {
    var sub = $('#subtitles');
    var wrap = $('.orb-wrap');
    var dock = $('.dock');
    if (!sub || !wrap || !dock) return;
    var narrow = window.innerWidth <= 900;
    if (narrow) {
      if (sub.parentNode !== wrap) wrap.appendChild(sub);
      sub.classList.add('inline');
    } else {
      if (sub.parentNode !== document.body) document.body.insertBefore(sub, dock);
      sub.classList.remove('inline');
    }
  }

  function openTyping(focus) {    var bar = $('#typingBar');
    bar.hidden = false;
    if (focus) setTimeout(function () { $('#typingInput').focus(); }, 60);
  }

  function submitTyping() {
    var input = $('#typingInput');
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    if (state.demo.running) stopDemo();
    handleFinal(text);
    // 窄屏打字条会压住下面板，提交完就收起
    if (window.innerWidth <= 900) $('#typingBar').hidden = true;
  }

  /* ---------------- 面板 / 弹层 ---------------- */

  function setTab(tab) {
    state.tab = tab;
    $$('#bubbleTabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    $$('.pane').forEach(function (p) { p.hidden = p.dataset.pane !== tab; });
    if (tab === 'dict') renderDict($('#dictInput').value);
  }

  function openSheet(sel) {
    $$('.sheet').forEach(function (s) { s.hidden = true; });
    $(sel).hidden = false;
  }
  function closeSheets() {
    $$('.sheet').forEach(function (s) { s.hidden = true; });
  }

  function resetAll() {
    stopDemo();
    stopSession();
    Engine.reset();
    Cloud.reset();
    state.history = [];
    state.last = null;
    state.lastText = '';
    state.interimText = '';
    state.audioBlob = null;
    state.audioSec = 0;
    state.micError = '';
    $('#recTime').textContent = '00:00';
    $('#recState').textContent = '待录制';
    setSubtitle('', '', false);
    renderHistory();
    renderHints({ summary: {}, suggestions: [], upgrade: null });
    renderDict('');
    updateFoot();
    toast('已重置 / Reset');
  }

  /* ---------------- AI 设置 ---------------- */

  var PRESETS = {
    deepseek: { base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    openai: { base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    custom: { base: '', model: '' }
  };

  function applyPreset(name) {
    var p = PRESETS[name];
    if (!p) return;
    if (p.base) $('#setBase').value = p.base;
    if (p.model) $('#setModel').value = p.model;
  }

  /* ---------------- 绑定 ---------------- */

  function init() {
    Cloud.init({
      host: $('#cloud'),
      zones: zones,
      onPick: saveItem,
      onToggle: function (item) {
        if (item.expanded) Cloud.collapse(item);
        else Cloud.expand(item);
        updateFoot();
      }
    });

    // 球体：单击开始/停止，双击重置
    var clickTimer = null;
    $('#orb').addEventListener('click', function () {
      if (clickTimer) {
        clearTimeout(clickTimer);
        clickTimer = null;
        resetAll();
        return;
      }
      clickTimer = setTimeout(function () {
        clickTimer = null;
        toggleSession();
      }, 270);
    });

    $('#recBtn').addEventListener('click', toggleSession);
    $('#demoBtn').addEventListener('click', playDemo);
    $('#typeBtn').addEventListener('click', function () {
      var bar = $('#typingBar');
      if (bar.hidden) openTyping(true); else bar.hidden = true;
    });
    $('#typingSend').addEventListener('click', submitTyping);
    $('#typingInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') submitTyping();
      if (e.key === 'Escape') $('#typingBar').hidden = true;
    });

    // CC + 语言
    $('#ccToggle').addEventListener('click', function () {
      state.cc = !state.cc;
      this.setAttribute('aria-pressed', String(state.cc));
      if (!state.cc) setSubtitle('', '', false);
      else if (state.lastText) setSubtitle(state.lastText, '', false);
    });
    $('#langSel').addEventListener('change', function () {
      state.lang = this.value;
      if (this.value === 'None') { setSubtitle('', '', false); return; }
      if (!Engine.llmReady()) {
        toast('逐句翻译需要接入模型（AI 设置），示例 Demo 自带双语', 3200);
      }
    });

    // tabs
    $('#bubbleTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]');
      if (b) setTab(b.dataset.tab);
    });

    // 词典
    $('#dictInput').addEventListener('input', function () { renderDict(this.value); });

    // 收藏页
    $('#collectionBtn').addEventListener('click', function () {
      renderCollection();
      openSheet('#sheetCollection');
    });
    $('#colFilters').addEventListener('click', function (e) {
      var b = e.target.closest('.f-chip');
      if (!b) return;
      state.collectionFilter = b.dataset.filter;
      $$('#colFilters .f-chip').forEach(function (c) { c.classList.toggle('on', c === b); });
      renderCollection();
    });
    $('#colExport').addEventListener('click', function () {
      if (!state.collection.length) return toast('还没有收藏');
      var lines = ['voca 2.0 — 我的收藏 / My Collection', new Date().toLocaleString('zh-CN'), ''];
      state.collection.forEach(function (c) {
        lines.push('[' + typeLabel(c.type) + '] ' + c.en + (c.zh ? ' / ' + c.zh : '') + (c.topicZh ? '（' + c.topicZh + '）' : ''));
      });
      download('voca2-collection.txt', new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
      toast('已导出收藏 txt');
    });
    $('#colClear').addEventListener('click', function () {
      state.collection = [];
      renderCollection();
      updateFoot();
    });

    // 导出
    $('#exportBtn').addEventListener('click', openExport);
    $('#dlTxt').addEventListener('click', function () {
      download('voca2-transcript.txt', new Blob([buildTranscript()], { type: 'text/plain;charset=utf-8' }));
      toast('已导出 txt');
    });
    $('#copyTxt').addEventListener('click', function () { copy(buildTranscript()); });
    $('#dlAudio').addEventListener('click', function () {
      if (!state.audioBlob) return toast('这次还没有录音文件');
      download('voca2-audio.webm', state.audioBlob);
      toast('已导出录音');
    });

    // 弹层关闭
    $$('.sheet').forEach(function (sheet) {
      sheet.addEventListener('click', function (e) {
        if (e.target === sheet || e.target.closest('[data-close]')) closeSheets();
      });
    });
    $('#lightbox').addEventListener('click', function () { this.hidden = true; });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeSheets(); $('#lightbox').hidden = true; $('#typingBar').hidden = true; }
    });

    // 设置
    $('#settingsBtn').addEventListener('click', function () { openSheet('#sheetSettings'); });
    $('#setProvider').addEventListener('change', function () { applyPreset(this.value); });
    $('#setSave').addEventListener('click', function () {
      var key = $('#setKey').value.trim();
      var base = $('#setBase').value.trim();
      var model = $('#setModel').value.trim();
      if (!key || !base) {
        Engine.setLLM(null);
        $('#setStatus').textContent = '已清空，使用内置语义库';
        updateFoot();
        toast('已切回内置语义库');
        return;
      }
      Engine.setLLM({ key: key, baseUrl: base, model: model || 'deepseek-chat' });
      $('#setStatus').textContent = '已启用 ' + (model || 'deepseek-chat');
      updateFoot();
      toast('AI 语义流已启用', 2600);
    });
    $('#setClear').addEventListener('click', function () {
      Engine.setLLM(null);
      $('#setKey').value = '';
      $('#setStatus').textContent = '已清空';
      updateFoot();
      toast('已切回内置语义库');
    });

    // 上传
    $('#uploadBtn').addEventListener('click', function () { $('#fileInput').click(); });
    $('#fileInput').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files || []);
      if (!files.length) return;
      files.forEach(function (f) { handleFile(f); });
      e.target.value = '';
    });

    // 音频电平 → 球体呼吸
    Speech.onLevel(function (v) {
      var halo = $('#orbHalo');
      if (!halo) return;
      halo.classList.toggle('speaking', v > 0.16);
    });

    // 初始状态
    applyPreset('deepseek');
    syncSubtitlePlacement();
    updateFoot();
    renderDict('');
    setTimeout(function () { Cloud.relayout(); }, 400);
    window.addEventListener('resize', function () { syncSubtitlePlacement(); });

    if (!Speech.supported) {
      setTimeout(function () { toast('这个浏览器没有语音识别（建议 Chrome / Edge），先用「示例 Demo」看效果', 5200); }, 900);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
