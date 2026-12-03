/*
 * voca 2.0 — 意群云（三层：上位固定表达 / 具体项 / 该项自己的下位词）
 * 具体项带一个很小的 ▾：点开就是它自己的下位词，点一下词本身仍然是收藏。
 */
window.VocaCloud = (function () {
  var host = null;
  var items = [];
  var zonesFn = function () { return []; };
  var pickHandler = null;
  var toggleHandler = null;
  var seq = 0;
  var MAX_TOTAL = 20;
  var RETAIN_MAX = 8;

  function narrow() { return host && host.clientWidth < 760; }
  function maxTotal() { return narrow() ? 11 : MAX_TOTAL; }
  function retainMax() { return narrow() ? 4 : RETAIN_MAX; }

  function init(opts) {
    host = opts.host;
    if (opts.zones) zonesFn = opts.zones;
    if (opts.onPick) pickHandler = opts.onPick;
    if (opts.onToggle) toggleHandler = opts.onToggle;
    window.addEventListener('resize', function () { relayout(); });
  }

  function keyOf(it) {
    return (it.type + ':' + it.en + (it.parent ? '@' + it.parent : '')).toLowerCase();
  }

  function makeEl(it) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cluster';
    btn.dataset.type = it.type;
    btn.innerHTML = '<span class="c-en"></span><span class="c-zh"></span>';
    btn.querySelector('.c-en').textContent = it.en;
    btn.querySelector('.c-zh').textContent = it.zh || '';
    btn.title = it.en + (it.zh ? ' · ' + it.zh : '') + ' — 点一下收藏';

    if (it.type === 'node' && it.children && it.children.length) {
      var caret = document.createElement('span');
      caret.className = 'caret';
      caret.dataset.on = it.expanded ? '1' : '0';
      caret.textContent = it.expanded ? '▴' : '▾';
      caret.title = it.expanded ? '收起它的下位词' : '展开它自己的下位词';
      btn.appendChild(caret);
      caret.addEventListener('click', function (e) {
        e.stopPropagation();
        if (toggleHandler) toggleHandler(it, caret);
      });
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (pickHandler) pickHandler(it, btn);
    });
    return btn;
  }

  function area() { return { w: host.clientWidth, h: host.clientHeight }; }

  function takenRects(includeItems) {
    var rects = [];
    if (includeItems !== false) {
      items.forEach(function (it) {
        if (typeof it.x !== 'number') return;
        rects.push({ l: it.x - it.w / 2, t: it.y - it.h / 2, r: it.x + it.w / 2, b: it.y + it.h / 2 });
      });
    }
    var hostRect = host.getBoundingClientRect();
    zonesFn().forEach(function (z) {
      var pad = z.pad || 0;
      rects.push({
        l: z.left - hostRect.left - pad, t: z.top - hostRect.top - pad,
        r: z.right - hostRect.left + pad, b: z.bottom - hostRect.top + pad
      });
    });
    return rects;
  }

  function fits(x, y, w, h, taken) {
    var A = area();
    if (x - w / 2 < 10 || y - h / 2 < 8 || x + w / 2 > A.w - 10 || y + h / 2 > A.h - 10) return false;
    var l = x - w / 2 - 9, t = y - h / 2 - 9, r = x + w / 2 + 9, b = y + h / 2 + 9;
    for (var i = 0; i < taken.length; i++) {
      var o = taken[i];
      if (!(r <= o.l || l >= o.r || b <= o.t || t >= o.b)) return false;
    }
    return true;
  }

  function findSpot(w, h, taken) {
    var A = area();
    var cx = A.w * 0.44;
    var cy = A.h * 0.26;
    var maxR = Math.max(A.w, A.h) * 0.68;
    for (var r = 0; r <= maxR; r += 13) {
      var steps = Math.max(10, Math.round((2 * Math.PI * r) / 62));
      for (var i = 0; i < steps; i++) {
        var a = (i / steps) * Math.PI * 2 + r * 0.55;
        var x = cx + Math.cos(a) * r * 1.22;
        var y = cy + Math.sin(a) * r * 0.6;
        if (fits(x, y, w, h, taken)) return { x: x, y: y };
      }
    }
    // 螺旋放不下（窄屏 / 词太多）时退回粗网格扫描，宁可密一点也不能叠在一起
    for (var gy = h / 2 + 10; gy < A.h - h / 2 - 10; gy += 16) {
      for (var gx = w / 2 + 10; gx < A.w - w / 2 - 10; gx += 16) {
        if (fits(gx, gy, w, h, taken)) return { x: gx, y: gy };
      }
    }
    return null;
  }

  /* 展开下位词时贴着父词往外摆 */
  function findSpotNear(parent, w, h, taken) {
    var A = area();
    var baseR = Math.max(parent.w / 2 + 40, 66);
    for (var r = baseR; r < baseR + 120; r += 12) {
      var steps = Math.max(12, Math.round((2 * Math.PI * r) / 54));
      for (var i = 0; i < steps; i++) {
        var a = (i / steps) * Math.PI * 2 + r * 0.4;
        var x = parent.x + Math.cos(a) * r * 1.35;
        var y = parent.y + Math.sin(a) * r * 0.7;
        if (x - w / 2 < 10 || y - h / 2 < 8 || x + w / 2 > A.w - 10 || y + h / 2 > A.h - 10) continue;
        if (fits(x, y, w, h, taken)) return { x: x, y: y };
      }
    }
    return findSpot(w, h, taken);
  }

  function place(it, taken) {
    it.w = it.el.offsetWidth || 120;
    it.h = it.el.offsetHeight || 34;
    var pos = findSpot(it.w, it.h, taken) || {
      x: host.clientWidth * (0.34 + Math.random() * 0.24),
      y: host.clientHeight * (0.2 + Math.random() * 0.16)
    };
    it.x = pos.x;
    it.y = pos.y;
    it.el.style.left = pos.x + 'px';
    it.el.style.top = pos.y + 'px';
    taken.push({ l: it.x - it.w / 2, t: it.y - it.h / 2, r: it.x + it.w / 2, b: it.y + it.h / 2 });
  }

  function placeNear(parent, it, taken) {
    it.w = it.el.offsetWidth || 100;
    it.h = it.el.offsetHeight || 30;
    var pos = findSpotNear(parent, it.w, it.h, taken) || { x: parent.x, y: parent.y + 60 };
    it.x = pos.x;
    it.y = pos.y;
    it.el.style.left = pos.x + 'px';
    it.el.style.top = pos.y + 'px';
    taken.push({ l: it.x - it.w / 2, t: it.y - it.h / 2, r: it.x + it.w / 2, b: it.y + it.h / 2 });
  }

  function animateIn(it, delay) {
    it.el.style.animationDelay = (delay || 0) + 'ms';
    it.el.classList.add('entering');
    it.el.addEventListener('animationend', function done() {
      it.el.style.animationDelay = '';
      it.el.classList.remove('entering');
      it.el.removeEventListener('animationend', done);
    });
  }

  function remove(it, animate) {
    var idx = items.indexOf(it);
    if (idx === -1) return;
    items.splice(idx, 1);
    if (it.type === 'child' && it.parent) {
      var parent = items.filter(function (p) { return p.type === 'node' && p.en === it.parent; })[0];
      if (parent) setExpanded(parent, false);
    }
    if (animate) {
      it.el.classList.add('leaving');
      setTimeout(function () { if (it.el.parentNode) it.el.parentNode.removeChild(it.el); }, 600);
    } else if (it.el.parentNode) {
      it.el.parentNode.removeChild(it.el);
    }
  }

  function setExpanded(item, on) {
    item.expanded = on;
    var caret = item.el.querySelector('.caret');
    if (!caret) return;
    caret.dataset.on = on ? '1' : '0';
    caret.textContent = on ? '▴' : '▾';
    caret.title = on ? '收起它的下位词' : '展开它自己的下位词';
  }

  function prune() {
    while (items.length > maxTotal()) {
      var victim = null;
      for (var i = 0; i < items.length; i++) {
        if (items[i].retained) { victim = items[i]; break; }
      }
      if (!victim) victim = items[0];
      remove(victim, true);
    }
    var kept = 0;
    for (var j = items.length - 1; j >= 0; j--) {
      if (items[j].retained) {
        kept++;
        if (kept > retainMax()) remove(items[j], true);
      }
    }
  }

  function apply(list, opts) {
    opts = opts || {};
    var stagger = opts.stagger == null ? 85 : opts.stagger;
    var incoming = [];

    var existing = {};
    items.forEach(function (it) { existing[it.key] = it; });

    var ghost = host.querySelector('.cloud-ghost');
    if (ghost && list.length) ghost.classList.add('gone');

    var taken = takenRects();
    items.forEach(function (it) { it.retained = true; it.el.classList.add('retained'); });

    list.forEach(function (raw) {
      var it = {
        type: raw.type,
        en: String(raw.en || '').trim(),
        zh: String(raw.zh || '').trim(),
        parent: raw.parent || '',
        children: raw.children || null,
        expanded: !!raw.expanded
      };
      if (!it.en) return;
      it.key = keyOf(it);
      var dup = existing[it.key];
      if (dup) {
        dup.retained = false;
        dup.el.classList.remove('retained');
        if (it.children && it.children.length) {
          dup.children = it.children;
          setExpanded(dup, it.expanded);
        }
        return;
      }
      it.el = makeEl(it);
      host.appendChild(it.el);
      it.order = ++seq;
      items.push(it);
      incoming.push(it);
      existing[it.key] = it;
    });

    // 位置一次算完再播动画：边测边挤会互相顶开；下位词贴着它的具体项放
    incoming.forEach(function (it) {
      if (it.type === 'child' && it.parent) {
        var parent = items.filter(function (x) { return x.type === 'node' && x.en === it.parent; })[0];
        if (parent && typeof parent.x === 'number') { placeNear(parent, it, taken); return; }
      }
      place(it, taken);
    });
    incoming.forEach(function (it, i) { animateIn(it, i * stagger); });

    prune();
    return incoming.length;
  }

  /* ▾ 点击：展开 / 收起这个具体项自己的下位词 */
  function expand(item) {
    if (!item.children || !item.children.length) return;
    var taken = takenRects();
    item.children.slice(0, 5).forEach(function (c, i) {
      var key = keyOf({ type: 'child', en: c.en, parent: item.en });
      if (items.some(function (x) { return x.key === key; })) return;
      var it = { type: 'child', en: c.en, zh: c.zh || '', parent: item.en, key: key };
      it.el = makeEl(it);
      host.appendChild(it.el);
      items.push(it);
      placeNear(item, it, taken);
      animateIn(it, i * 60);
    });
    setExpanded(item, true);
    item.retained = false;
    item.el.classList.remove('retained');
    prune();
  }

  function collapse(item) {
    var kids = items.filter(function (x) { return x.type === 'child' && x.parent === item.en; });
    kids.forEach(function (k) { remove(k, true); });
    setExpanded(item, false);
  }

  function relayout() {
    if (!items.length) return;
    prune();
    var taken = takenRects(false);
    items.forEach(function (it) {
      it.x = undefined;
      it.y = undefined;
      place(it, taken);
    });
  }

  function reset() {
    var old = items.slice();
    items = [];
    old.forEach(function (it) { if (it.el.parentNode) it.el.parentNode.removeChild(it.el); });
    var ghost = host.querySelector('.cloud-ghost');
    if (ghost) ghost.classList.remove('gone');
    setTopic(null);
  }

  function setTopic(topic) {
    var en = document.getElementById('topicEn');
    var zh = document.getElementById('topicZh');
    var tag = document.getElementById('topicTag');
    if (!en || !tag) return;
    if (!topic || !topic.en) {
      tag.dataset.state = 'idle';
      en.textContent = '待开始';
      zh.textContent = '先说一句话，我来解析意群';
      return;
    }
    tag.dataset.state = 'live';
    tag.style.transform = 'translateX(-50%) scale(0.96)';
    setTimeout(function () { tag.style.transform = ''; }, 90);
    en.textContent = topic.en;
    zh.textContent = topic.zh || '';
  }

  function list() {
    return items.map(function (it) {
      return { en: it.en, type: it.type, parent: it.parent, x: it.x, y: it.y, retained: it.retained };
    });
  }

  function markSaved(key) {
    items.forEach(function (it) { if (it.key === key) it.el.classList.add('saved'); });
  }

  return {
    init: init,
    apply: apply,
    expand: expand,
    collapse: collapse,
    reset: reset,
    relayout: relayout,
    setTopic: setTopic,
    list: list,
    markSaved: markSaved
  };
})();
