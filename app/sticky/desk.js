(function () {
  'use strict';
  const KEY = 'bq-desk-state-v1';
  const SKEY = 'bq-desk-sticky-v1';
  const FREE = '__free__';
  const TONES = {
    lavender: '#e5dfee', cream: '#f2ebd6', mint: '#dee7db',
    mist: '#dde3e9', blush: '#f0e1de', sand: '#ece3d5', paper: '#fbfaf7'
  };
  const ORDER = ['lavender', 'cream', 'mint', 'mist', 'blush', 'sand', 'paper'];
  const TEMPLATES = [
    { name: '空白 To-do', text: '', kind: 'todo' },
    { name: '自由空白便笺', text: '', kind: 'free' },
    { name: '长期计划', plan: true },
    { name: '所有计划', plans: true }
  ];
  const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('bq-desk') : null;
  const $ = (s) => document.querySelector(s);
  const isNoteWindow = () => location.hash.indexOf('#note/') === 0;
  const noteIdFromHash = () => decodeURIComponent(location.hash.replace('#note/', ''));

  let state = null;
  let settings = { mode: 'tab', opacity: 96 };
  let peeked = false;

  const pad2 = (n) => String(n).padStart(2, '0');
  const todayKey = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function readState() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { notes: [], free: {} }; } catch (e) { return { notes: [], free: {} }; }
  }
  function writeState(next) {
    state = next;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) { /* ignore */ }
    if (bc) bc.postMessage('changed');
  }
  function readSettings() {
    try { return Object.assign({ mode: 'tab', opacity: 96 }, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { return { mode: 'tab', opacity: 96 }; }
  }
  function saveSettings() {
    try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
    if (bc) bc.postMessage('settings');
  }
  /* 打开过的便笺记进标签条，收起来（—）之后还能在右边点开 */
  function keepTab(id) {
    if (!id || String(id).indexOf('__') === 0) return;
    const n = findById(id);
    if (!n) return;
    settings.kept = settings.kept || [];
    if (settings.kept.indexOf(id) === -1) {
      settings.kept.push(id);
      saveSettings();
    }
  }
  function todayNotes() {
    if (!state || !Array.isArray(state.notes)) return [];
    const t = todayKey();
    /* 桌面上只显示"钉在桌面"的便笺 + 在桌面上新建的 */
    return state.notes.filter((n) => inRange(n, t) && (n.desktop === true)).sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return (a.order || 0) - (b.order || 0);
    });
  }
  /* 指定某一天的清单（今日窗口和「全部」里钉某一张都用它） */
  const inRange = (x, d) => x.date === d || (!!x.end && x.date <= d && d <= x.end);
  function dayAll(dateStr) {
    if (!state || !Array.isArray(state.notes)) return [];
    const t = dateStr || todayKey();
    const list = state.notes.filter((n) => inRange(n, t) && (String(n.text || '').trim() || (n.createdAt && Date.now() - n.createdAt < 300000)) && !(n.kind === 'free' || (state.freeId && n.id === state.freeId))).sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return (a.order || 0) - (b.order || 0);
    });
    const out = [];
    list.filter((n) => !n.parent || !list.some((p) => p.id === n.parent))
      .forEach((n) => {
        out.push(n);
        list.filter((c) => c.parent === n.id).forEach((c) => out.push(c));
      });
    return out;
  }
  const toneOf = (n) => {
    const t = n && n.tone;
    return /^#[0-9a-f]{6}$/i.test(String(t || '')) ? String(t) : (TONES[t] || TONES.paper);
  };
  function rgba(hex, a) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return 'rgba(255,255,255,' + a + ')';
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }
  function setSize(w, h) {
    const side = settings.stripSide || 'right';
    const offset = settings.stripOffset || 0;
    if (window.deskApp && window.deskApp.setStickySide) window.deskApp.setStickySide(side, w, h, offset);
    else if (window.deskApp && window.deskApp.setStickySize) window.deskApp.setStickySize(w, h);
  }
  function findById(id) {
    return (state.notes || []).find((x) => x.id === id);
  }
  /* 透明度：按窗口分别记住，默认 100% */
  function opaKey() {
    const raw = noteIdFromHash();
    const eff = raw === '__page__' ? ((state.theme && state.theme.pageTarget) || '__today__') : raw;
    if (eff.indexOf('__day__:') === 0) return 'day:' + eff.slice('__day__:'.length);
    if (eff.indexOf('__plan__:') === 0) return 'plan:' + eff.slice('__plan__:'.length);
    if (eff === '__plans__') return 'plans';
    if (eff === '__all__') return 'all';
    if (eff === '__today__') return 'today';
    return 'note:' + eff;
  }
  function getOpacity() {
    const map = settings.opacityByKey || {};
    const v = map[opaKey()];
    return typeof v === 'number' ? v : 100;
  }
  function setOpacity(v) {
    settings.opacityByKey = settings.opacityByKey || {};
    settings.opacityByKey[opaKey()] = v;
    saveSettings();
  }
  /* 今日清单的小日历图标 */
  const CAL_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10.5h17"/><circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none"/></svg>';
  /* 长期计划：折线上升 */
  const PLAN_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16.5l5-5 3.5 3.5L20 7"/><path d="M15.5 7H20v4.5"/></svg>';

  /* ---------------- 标签条 ---------------- */
  function renderStrip() {
    state = readState();
    settings = readSettings();
    $('#mode').textContent = settings.mode === 'tab' ? '标签' : '便笺';
    const notes = todayNotes();
    const tabs = $('#tabs');
    const cards = $('#cards');
    const isTab = settings.mode === 'tab';
    tabs.hidden = !isTab;
    cards.hidden = isTab;
    const side = settings.stripSide || 'right';
    const stripEl = $('#strip');
    if (stripEl) {
      stripEl.classList.toggle('is-top', side === 'top');
      stripEl.classList.toggle('is-bottom', side === 'bottom');
      stripEl.classList.toggle('is-left', side === 'left');
      const showMode = (settings.stripShow === 'hover' || settings.stripShow === 'off') ? settings.stripShow : 'always';
      stripEl.classList.toggle('is-always', showMode === 'always');
      stripEl.classList.toggle('is-hover', showMode === 'hover');
      stripEl.classList.toggle('is-off', showMode === 'off');
    }
    const horizontal = side === 'top' || side === 'bottom';

    if (isTab) {
      /* 一次性迁移：这一版开始，桌面默认只有「日历」和「✎」，钉过什么记住什么 */
      if (!settings.tabV2) {
        const fresh = readState();
        (fresh.notes || []).forEach((n) => { n.desktop = false; });
        writeState(fresh);
        state = fresh;
        settings.kept = [];
        settings.tabV2 = true;
        saveSettings();
      }
      /* 旧版把“一整张便笺”拆成了每条任务单独钉住：清掉一次 */
      if (!settings.tabV3) {
        const fresh3 = readState();
        (fresh3.notes || []).forEach((n) => { n.desktop = false; });
        writeState(fresh3);
        state = fresh3;
        settings.tabV3 = true;
        saveSettings();
      }
      /* 一整张便笺（某一天）= 一个标签；单条钉住的便笺也各占一个 */
      const isFreeN = (x) => x && (x.kind === 'free' || (state.freeId && x.id === state.freeId));      const _today = todayKey();
      /* 索引里的「日期」标签 = 钉住的整页 + 被钉住的跨天便笺所在的那几天 */
      const _pinned = ((state.theme && state.theme.pinnedDays) || []).slice();
      (state.notes || []).forEach((n) => {
        if (n.desktop && n.end && n.end > n.date && _pinned.indexOf(n.date) < 0) _pinned.push(n.date);
      });
      const dayList = _pinned
        .filter((d) => (state.notes || []).some((n) => n.date === d))
        .sort((a, b) => (a < b ? 1 : -1));
      const noteList = (state.notes || []).filter((n) => n.desktop);
      const dayTabs = dayList.map((d) => {
        const first = (state.notes || []).find((n) => n.date === d);
        const end = (state.notes || []).filter((n) => n.date === d && n.end).map((n) => n.end).sort().pop() || '';
        const label = d.slice(5).replace('-', '/') + (end ? '–' + end.slice(5).replace('-', '/') : '');
        /* 跨天且今天在区间内：标签加一个「今」点，表示这一页今天仍在进行 */
        const active = !!end && d <= _today && _today <= end;
        return { kind: 'day', date: d, tone: first ? toneOf(first) : TONES.paper, title: label, active: active };
      });
      const noteTabs = noteList.map((n) => ({ kind: 'note', id: n.id, tone: toneOf(n), title: String(n.text || '').slice(0, 40), done: n.done }));
      const planTabs = (state.plans || []).filter((p) => p.desktop).map((p) => ({
        kind: 'plan', id: p.id, tone: (TONES[p.tone] || (/^#[0-9a-f]{6}$/i.test(p.tone || '') ? p.tone : TONES.paper)),
        title: String(p.text || '长期计划').split('\n')[0].slice(0, 30) || '长期计划'
      }));
      const shown = dayTabs.concat(noteTabs).concat(planTabs);
      tabs.classList.toggle('is-dense', shown.length > 8);
      tabs.innerHTML = '<div class="tab grip-tab" title="按住拖动整列">' +
          '<span></span><span></span><span></span>' +
        '</div>' +
        '<button class="tab today" data-today="1" title="今日清单">' + CAL_ICON + '</button>' +
        shown.map((t, i) => t.kind === 'day'
          ? '<button class="tab' + (t.active ? ' is-active-day' : '') + '" style="--c:' + t.tone + '" data-day="' + t.date + '" title="' + esc(t.title) + '">' + (i + 1) + '</button>'
          : t.kind === 'plan'
            ? '<button class="tab tab-plan" style="--c:' + t.tone + '" data-plan="' + t.id + '" title="' + esc(t.title) + '">' + PLAN_ICON + '</button>'
            : '<button class="tab' + (t.done ? ' is-done' : '') + '" style="--c:' + t.tone + '" data-id="' + t.id + '" data-order="' + i + '" draggable="true" title="' + esc(t.title) + '">' + (i + 1) + '</button>').join('') +
        '<button class="tab free" data-free="1" title="新建 / 更多">✎</button>';
      /* 窗口尺寸按实际标签占位算：透明留白同样吃鼠标，会把旁边的桌面图标挡掉 */
      const tabN = shown.length + 2; /* 拖动把手 + 各标签 + ✎ */
      const dense = shown.length > 8;
      if (horizontal) {
        const needW = 8 + tabN * 46 + (tabN - 1) * 8 + 34 + 6;
        setSize(Math.min(Math.max(200, needW), (window.screen.availWidth || 1200) - 80), 46);
      } else {
        const tabH = dense ? 40 : 58;
        const needH = 30 + tabN * tabH + (tabN - 1) * 9 + 10 + 4;
        setSize(30, Math.min(Math.max(120, needH), (window.screen.availHeight || 800) - 80));
      }
    } else {
      const keptCards = (settings.kept || []).map((id) => findById(id)).filter(Boolean);
      const list = keptCards.length ? keptCards : notes;
      cards.innerHTML = list.slice(0, 8).map((n) =>
        '<button class="card' + (n.done ? ' is-done' : '') + '" style="--c:' + toneOf(n) + '" data-id="' + n.id + '">' +
          '<span class="ct">' + esc(n.text || '（空）') + '</span>' +
          '<span class="cm">' + [n.time, n.prio, n.tag].filter(Boolean).join(' · ') + '</span>' +
        '</button>').join('') +
        '<button class="card free" data-free="1"><span class="ct">自由便签</span><span class="cm">纯文本</span></button>';
      setSize(272, Math.max(240, Math.min(notes.length, 6) * 104 + 150));
    }
    if (!peeked) {
      peeked = true;
      const strip = $('#strip');
      if (strip) {
        strip.classList.add('peek');
        setTimeout(() => strip.classList.remove('peek'), 2800);
      }
    }
  }

  function openNote(id) {
    if (window.deskApp && window.deskApp.openNote) window.deskApp.openNote(id);
  }

  /* 自由便笺就是一条 kind:'free' 的普通便笺，没有就建一条 */
  function openFreeNote() {
    const next = readState();
    const t = todayKey();
    let n = (next.notes || []).find((x) => x.date === t && (x.kind === 'free' || (next.freeId && x.id === next.freeId)));
    if (!n) {
      n = {
        id: 'n' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6),
        text: '', html: '', kind: 'free', desktop: true, url: '', incomplete: false,
        tag: '', event: '', time: '', pinned: false, prio: '',
        boardId: '', tone: 'paper', date: t, done: false, doneAt: null, order: (next.notes || []).length
      };
      next.notes = (next.notes || []).concat([n]);
    }
    /* 认下这一条：以后两边都靠 freeId + kind 认它，不会再出现在今日清单里 */
    n.kind = 'free';
    next.freeId = n.id;
    writeState(next);
    openNote(n.id);
  }

  function addFromTemplate(tpl) {
    const next = readState();
    const list = Array.isArray(next.notes) ? next.notes : [];
    const id = 'n' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
    list.push({
      id: id, text: tpl.text, html: '', kind: tpl.kind || 'todo', desktop: true, url: '', incomplete: false,
      tag: '短期任务', event: '', time: '', pinned: false, prio: '',
      boardId: '', tone: 'paper', date: todayKey(), done: false, doneAt: null, order: list.length
    });
    next.notes = list;
    writeState(next);
    openNote(id);
  }

  /* ---------------- 便笺窗口 ---------------- */
  function renderNote() {
    state = readState();
    settings = readSettings();
    const rawId = noteIdFromHash();
    /* 一个“跟页面走”的窗口：内容由便笺本当前页决定 */
    const pageTarget = (state.theme && state.theme.pageTarget) || '__today__';
    const effId = rawId === '__page__' ? pageTarget : rawId;
    const isToday = effId === '__today__';
    const isPlans = effId === '__plans__';
    const isAll = effId === '__all__';
    const isDay = effId.indexOf('__day__:') === 0;
    const dayDate = isDay ? effId.slice('__day__:'.length) : '';
    const isPlanWin = effId.indexOf('__plan__:') === 0;
    const planId = isPlanWin ? effId.slice('__plan__:'.length) : '';
    const planRec = isPlanWin ? (state.plans || []).find((x) => x.id === planId) : null;
    const isList = isToday || isDay || isAll;
    const n = (isList || isPlans || isPlanWin) ? null : findById(effId);
    if (isPlanWin && !planRec) { $('#panel').hidden = true; return; }
    if (!isList && !isPlans && !isPlanWin && !n) { $('#panel').hidden = true; return; }
    if (!isList && !isPlans && !isPlanWin) keepTab(effId);

    const a = Math.max(0.45, getOpacity() / 100);
    const listTone = (state.theme && state.theme.paper) || '#fdfbf4';
    /* 某一天/今日清单的窗口：用那天第一张便笺的颜色（和便笺本里看到的一致） */
    const dayTone = (ds) => {
      const dstr = ds || todayKey();
      const first = (state.notes || []).find((x) => x.date === dstr && x.kind !== 'free');
      return first ? toneOf(first) : listTone;
    };
    const tone = isDay ? dayTone(dayDate) : isToday ? dayTone('') : isPlanWin ? (TONES[planRec.tone] || TONES.paper) : (isAll || isPlans) ? listTone : toneOf(n);
    const panel = $('#panel');
    panel.hidden = false;
    panel.style.setProperty('--op', String(a));
    panel.style.background = rgba(tone, a);

    $('#pbody').hidden = isList || isPlans;
    $('#ptools').hidden = isList || isPlans;
    $('#plist').hidden = !(isList || isPlans || isPlanWin);
    /* 列表窗口也保留删除键：清空这一整张（今日清单 / 某一天），有二次确认 */
    $('#pdel').hidden = isPlans || isAll;
    $('#prow-kind').hidden = isList || isPlans;
    if ($('#pdel')) $('#pdel').title = isList ? '删除这张便笺里的全部内容' : '删除这张便笺';

    if (isPlanWin) {
      $('#ptitle').textContent = String(planRec.text || '长期计划').split('\n')[0].slice(0, 20) || '长期计划';
      $('#ptitle').contentEditable = 'true';
      $('#pbody').hidden = false;
      $('#ptools').hidden = true;
      $('#pdel').hidden = false;
      if ($('#pdel')) $('#pdel').title = '删除这张计划便笺';
      $('#pbody').innerHTML = esc(planRec.text || '').replace(/\n/g, '<br>');
      renderPlanWin(planRec);
      $('#pswatches').innerHTML = ORDER.map((k) =>
        '<button data-tone="' + k + '"' + (listTone === TONES[k] ? ' class="is-on"' : '') +
        ' style="--c:' + TONES[k] + '" title="' + k + '"></button>').join('');
      return;
    }

    if (isPlans) {
      $('#ptitle').textContent = '长期计划';
      renderPlans();
      $('#pswatches').innerHTML = ORDER.map((k) =>
        '<button data-tone="' + k + '"' + (listTone === TONES[k] ? ' class="is-on"' : '') +
        ' style="--c:' + TONES[k] + '" title="' + k + '"></button>').join('');
      $('#popacity').value = getOpacity();
      return;
    }
    if (isToday || isDay || isAll) {
      const d = isDay ? new Date(Number(dayDate.slice(0, 4)), Number(dayDate.slice(5, 7)) - 1, Number(dayDate.slice(8, 10))) : new Date();
      $('#ptitle').textContent = isAll ? '所有便笺'
        : isDay ? (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'
          : (settings.listTitle || 'TODO');
      /* 只有今日清单的标题可以改；别的页面的标题不许被误存成 TODO 的名字 */
      $('#ptitle').contentEditable = isToday ? 'true' : 'false';
      if (isAll) renderAll(); else renderList(isDay ? dayDate : '');
      $('#pswatches').innerHTML = ORDER.map((k) =>
        '<button data-tone="' + k + '"' + (listTone === TONES[k] ? ' class="is-on"' : '') +
        ' style="--c:' + TONES[k] + '" title="' + k + '"></button>').join('');
      $('#popacity').value = getOpacity();
      return;
    }
    $('#ptitle').textContent = n.kind === 'free' ? '自由便笺' : ([n.time, n.event].filter(Boolean).join(' · ') || '便笺');
    const body = $('#pbody');
    body.innerHTML = n.html || esc(n.text || '').replace(/\n/g, '<br>');

    $('#kind-todo').classList.toggle('is-on', n.kind !== 'free');
    $('#kind-free').classList.toggle('is-on', n.kind === 'free');
    $('#pswatches').innerHTML = ORDER.map((k) =>
      '<button data-tone="' + k + '"' + (n.tone === k ? ' class="is-on"' : '') + ' style="--c:' + TONES[k] + '" title="' + k + '"></button>').join('');
    $('#popacity').value = getOpacity();
  }

  const PIN_ICON = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6l-1 6 3.5 3.5H6.5L10 9 9 3z"/><path d="M12 12.5V21"/></svg>';

  /* 今日 TODOLIST：序号（可拖动排序）+ 勾选 + 正文 + 置顶 + 删除 */
  function renderList(dateStr) {
    const notes = dayAll(dateStr || '');
    const list = $('#plist');
    list.innerHTML = notes.map((n, i) =>
      '<div class="pl-row' + (n.done ? ' is-done' : '') + (n.parent ? ' is-sub' : '') + (n.pinned ? ' is-pinned' : '') + '" data-id="' + n.id + '"' +
        (n.parent ? ' data-sub="1"' : '') + ' draggable="false">' +
        '<span class="pl-num"' + (n.parent ? '' : ' data-grip="1" title="按住拖动排序"') + '>' +
          (n.parent ? '·' : (n.kind === 'free' ? '✎' : (i + 1))) + '</span>' +
        '<button class="pl-dot" data-act="pl-toggle" aria-label="完成"></button>' +
        '<span class="pl-text" contenteditable="true" spellcheck="false" data-edit="' + n.id + '">' + (n.html || esc(n.text)) + '</span>' +
        '<button class="pl-up" data-act="pl-up" title="置顶：移到最上面">↑</button>' +
        '<button class="pl-del" data-act="pl-del" title="删除这条">✕</button>' +
      '</div>').join('') +
      '<div class="pl-row pl-new"><span class="pl-num">＋</span><span class="pl-text" contenteditable="true" spellcheck="false" data-new="1" data-placeholder="加一条"></span></div>';
  }

  /* 长期计划窗口：和便笺库里的计划是同一份数据 */
  function renderPlans() {
    const plans = state.plans || [];
    const el = $('#plist');
    el.innerHTML = plans.map((p, i) =>
      '<div class="pl-row pl-plan" data-plan="' + p.id + '">' +
        '<span class="pl-num">' + (i + 1) + '</span>' +
        '<button class="pl-dot" data-act="plan-toggle" aria-label="完成"></button>' +
        '<span class="pl-text pl-multi' + (p.done ? ' is-done' : '') + '" contenteditable="true" spellcheck="false" data-plan-edit="' + p.id + '">' +
          esc(p.text || '').replace(/\n/g, '<br>') + '</span>' +
        '<button class="pl-del" data-act="plan-del" title="删除">✕</button>' +
      '</div>' +
      ((p.items || []).length
        ? '<div class="pl-items">' + p.items.map((it) =>
            '<div class="pl-item' + (it.done ? ' is-done' : '') + '" data-plan="' + p.id + '" data-item="' + it.id + '">' +
              '<button class="pl-subdot" data-act="plan-item-toggle" aria-label="完成"></button>' +
              '<span class="pl-subtext" contenteditable="true" spellcheck="false" data-plan-item-edit="' + p.id + ':' + it.id + '">' + esc(it.text) + '</span>' +
            '</div>').join('') + '</div>'
        : '')).join('') +
      '<div class="pl-row pl-new"><span class="pl-num">＋</span><span class="pl-text" contenteditable="true" spellcheck="false" data-plan-new="1" data-placeholder="加一条长期计划"></span></div>';
  }

  /* 全部便笺：按日期从新到旧，只列顶层条目 */
  function renderAll() {
    const notes = (state.notes || [])
      .filter((n) => String(n.text || '').trim())
      .filter((n) => !(n.kind === 'free' || (state.freeId && n.id === state.freeId)))
      .sort((a, b) => (a.date === b.date ? (a.order || 0) - (b.order || 0) : (a.date < b.date ? 1 : -1)));
    const el = $('#plist');
    el.innerHTML = notes.map((n, i) => {
      const d = String(n.date || '');
      return '<div class="pl-row' + (n.done ? ' is-done' : '') + '" data-id="' + n.id + '">' +
        '<span class="pl-num">' + esc(d.slice(5).replace('-', '/')) + '</span>' +
        '<button class="pl-dot" data-act="pl-toggle" aria-label="完成"></button>' +
        '<span class="pl-text" contenteditable="true" spellcheck="false" data-edit="' + n.id + '">' + esc(n.text) + '</span>' +
        '<button class="pl-del" data-act="pl-del" title="删除这条">✕</button>' +
      '</div>';
    }).join('') || '<div class="pl-empty">还没有便笺</div>';
  }

  /* 一张计划 = 一张便笺：内容（可空行）+ 日期 + 小任务 */
  function renderPlanWin(p) {
    const el = $('#plist');
    el.innerHTML =
      '<div class="pw-dates">' +
        '<input type="date" data-plan-date="start" value="' + esc(p.start) + '">' +
        '<span>→</span>' +
        '<input type="date" data-plan-date="end" value="' + esc(p.end) + '">' +
      '</div>' +
      (p.items || []).map((it) =>
        '<div class="pl-item' + (it.done ? ' is-done' : '') + '" data-item="' + it.id + '">' +
          '<button class="pl-subdot" data-act="plan-item-toggle" aria-label="完成"></button>' +
          '<span class="pl-subtext" contenteditable="true" spellcheck="false" data-plan-item-edit="' + p.id + ':' + it.id + '">' + esc(it.text) + '</span>' +
        '</div>').join('') +
      '<div class="pl-item pl-item-new"><button class="pl-subdot" disabled></button>' +
        '<span class="pl-subtext" contenteditable="true" spellcheck="false" data-plan-item-new="1" data-placeholder="加一条小任务"></span></div>';
  }

  /* 点标题弹出格式选择：To-do / 自由 / 长期计划 */
  function openKindPop(anchor) {
    const old = document.querySelector('.kind-pop');
    if (old) { old.remove(); return; }
    const id = noteIdFromHash();
    const n = findById(id);
    if (!n) return;
    const pop = document.createElement('div');
    pop.className = 'kind-pop';
    pop.innerHTML = '<button data-kind="todo">To-do</button><button data-kind="free">自由</button><button data-kind="plan">长期计划</button>';
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 100, r.bottom + 6) + 'px';
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 130, r.left)) + 'px';
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-kind]');
      if (!b) return;
      const kind = b.dataset.kind;
      const next = readState();
      const note = (next.notes || []).find((x) => x.id === id);
      if (!note) return;
      if (kind === 'plan') {
        /* 真转成计划：便笺转计划记录 */
        const d = new Date(); d.setDate(d.getDate() + 14);
        const p2 = (v) => String(v).padStart(2, '0');
        const end = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
        const pid = 'p' + Date.now().toString(36).slice(-4);
        next.plans = next.plans || [];
        next.plans.push({
          id: pid, text: String(note.text || ''), start: todayKey(), end: end,
          done: false, items: [], desktop: true
        });
        next.notes = (next.notes || []).filter((x) => x.id !== id);
        writeState(next);
        pop.remove();
        if (window.deskApp) { window.deskApp.closeNote(); setTimeout(() => openNote('__plan__:' + pid), 260); }
        return;
      }
      note.kind = kind;
      writeState(next);
      pop.remove();
      renderNote();
    });
    setTimeout(() => {
      document.addEventListener('click', function onOut(ev) {
        if (ev.target.closest('.kind-pop') || ev.target.id === 'ptitle') return;
        const p = document.querySelector('.kind-pop');
        if (p) p.remove();
        document.removeEventListener('click', onOut);
      });
    }, 0);
  }

  /* 新建菜单：＋ 和 ✎ 都走这里 */
  function showTpl() {
    const tpl = $('#tpl');
    if (!tpl.hidden) {
      tpl.hidden = true;
      renderStrip();
      return;
    }
    tpl.innerHTML = TEMPLATES.map((t, i) => '<button data-tpl="' + i + '">' + esc(t.name) + '</button>').join('');
    tpl.hidden = false;
    setSize(320, Math.max(340, window.innerHeight));
    setTimeout(() => {
      document.addEventListener('click', function onOut(ev) {
        if (ev.target.closest('#tpl') || ev.target.closest('#add') || ev.target.closest('[data-free]')) return;
        const t = $('#tpl');
        if (t) t.hidden = true;
        document.removeEventListener('click', onOut);
        renderStrip();
      });
    }, 0);
  }

  function saveBody() {
    const raw = noteIdFromHash();
    const body = $('#pbody');
    /* 计划便笺：正文写回计划 */
    if (raw.indexOf('__plan__:') === 0) {
      const pid = raw.slice('__plan__:'.length);
      const next = readState();
      const p = (next.plans || []).find((x) => x.id === pid);
      if (!p) return;
      p.text = (body.innerText || '').replace(/\n{3,}/g, '\n\n').replace(/\u00a0/g, ' ').trim();
      p.updatedAt = Date.now();
      writeState(next);
      return;
    }
    const n = findById(raw);
    if (!n) return;
    n.html = body.innerHTML;
    n.text = (body.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
    writeState(state);
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', (e) => {
    if (!isNoteWindow()) {
      /* 点任意序号标签，都打开"今日 TODOLIST"整张列表 */
      if (e.target.closest('.tab[data-id]')) { openNote(e.target.closest('.tab[data-id]').dataset.id); return; }
      const dayTab = e.target.closest('.tab[data-day]');
      if (dayTab) { openNote('__day__:' + dayTab.dataset.day); return; }
      const planTab = e.target.closest('.tab[data-plan]');
      if (planTab) { openNote('__plan__:' + planTab.dataset.plan); return; }
      const cardItem = e.target.closest('.card[data-id]');
      if (cardItem) { openNote(cardItem.dataset.id); return; }
      if (e.target.closest('[data-today]')) { openNote('__today__'); return; }
      if (e.target.closest('[data-free]')) { showTpl(); return; }
      if (e.target.id === 'mode') {
        settings.mode = settings.mode === 'tab' ? 'note' : 'tab';
        saveSettings();
        renderStrip();
        return;
      }
      if (e.target.id === 'closer') {
        settings.open = false;
        settings.stripShow = 'off';
        saveSettings();
        if (window.deskApp) window.deskApp.closeSticky();
        return;
      }
      if (e.target.id === 'add') { showTpl(); return; }
      const tp = e.target.closest('[data-tpl]');
      if (tp) {
        const tpl = TEMPLATES[Number(tp.dataset.tpl)];
        $('#tpl').hidden = true;
        renderStrip();
        if (tpl && tpl.plans) { openNote('__plans__'); return; }
        /* 空白 To-do：建一条空任务，然后打开「今日清单」列表，而不是纯文本便笺 */
        if (tpl && (tpl.kind || 'todo') === 'todo') {
          const nextT = readState();
          nextT.notes = nextT.notes || [];
          const tid = 'n' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4);
          nextT.notes.push({
            id: tid, text: '', html: '', kind: 'todo', desktop: false, url: '', incomplete: false,
            tag: '短期任务', event: '', time: '', pinned: false, prio: '',
            boardId: '', tone: 'paper', date: todayKey(), done: false, doneAt: null,
            order: Date.now(), createdAt: Date.now()
          });
          writeState(nextT);
          openNote('__today__');
          return;
        }
        if (tpl && tpl.plan) {
          const next = readState();
          next.plans = next.plans || [];
          const id = 'p' + Date.now().toString(36).slice(-4);
          const t = todayKey();
          const d = new Date(); d.setDate(d.getDate() + 14);
          const p2 = (n) => String(n).padStart(2, '0');
          const end = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
          next.plans.push({ id: id, text: '', start: t, end: end, done: false, items: [], desktop: true });
          writeState(next);
          openNote('__plan__:' + id);
          return;
        }
        addFromTemplate(tpl);
        return;
      }
      if (!e.target.closest('#tpl')) $('#tpl').hidden = true;
      return;
    }

    /* 便笺窗口 */
    if (e.target.closest && e.target.closest('#collapse')) { if (window.deskApp) window.deskApp.closeNote(); return; }
    if (e.target.closest && e.target.closest('#ppin')) {
      /* 从桌面取下：整张便笺 / 单条便笺 / 计划，都各自取消钉住 */
      const raw = noteIdFromHash();
      const eff = raw === '__page__' ? ((state.theme && state.theme.pageTarget) || '__today__') : raw;
      const next = readState();
      if (eff.indexOf('__day__:') === 0) {
        const date = eff.slice('__day__:'.length);
        next.theme = next.theme || {};
        next.theme.pinnedDays = (next.theme.pinnedDays || []).filter((d) => d !== date);
        writeState(next);
      } else if (eff.indexOf('__plan__:') === 0) {
        const pid = eff.slice('__plan__:'.length);
        const p = (next.plans || []).find((x) => x.id === pid);
        if (p) { p.desktop = false; writeState(next); }
      } else {
        const n = (next.notes || []).find((x) => x.id === eff);
        if (n) { n.desktop = false; writeState(next); }
        settings.kept = (settings.kept || []).filter((x) => x !== eff);
        saveSettings();
      }
      if (window.deskApp) window.deskApp.closeNote();
      renderStrip();
      return;
    }
    /* 长期计划窗口里的操作 */
    const planAct = e.target.closest('[data-act="plan-toggle"], [data-act="plan-del"], [data-act="plan-item-toggle"]');
    if (planAct) {
      const act = planAct.dataset.act;
      const next = readState();
      next.plans = next.plans || [];
      if (act === 'plan-toggle') {
        const row = planAct.closest('[data-plan]');
        const p = row && next.plans.find((x) => x.id === row.dataset.plan);
        if (p) { p.done = !p.done; writeState(next); renderPlans(); }
      } else if (act === 'plan-del') {
        const row = planAct.closest('[data-plan]');
        if (row) { next.plans = next.plans.filter((x) => x.id !== row.dataset.plan); writeState(next); renderPlans(); }
      } else {
        const row = planAct.closest('[data-plan]');
        const item = planAct.closest('[data-item]');
        const p = row && next.plans.find((x) => x.id === row.dataset.plan);
        const it = p && (p.items || []).find((x) => x.id === item.dataset.item);
        if (it) { it.done = !it.done; writeState(next); renderPlans(); }
      }
      return;
    }
    /* 颜色与透明度面板 */
    if (e.target.closest && e.target.closest('#pmore')) {
      const ex = $('#pextra');
      if (ex) ex.hidden = !ex.hidden;
      return;
    }
    if (e.target.id === 'ptitle') {
      /* 点标题：切换这张便笺的格式 */
      const raw = noteIdFromHash();
      if (raw.indexOf('__') === 0) return;
      openKindPop(e.target);
      return;
    }
    if ((e.target.id === 'pdel' || (e.target.closest && e.target.closest('#pdel'))) && noteIdFromHash().indexOf('__plan__:') === 0) {
      const pid = noteIdFromHash().slice('__plan__:'.length);
      if (!window.confirm('删除这张长期计划？')) return;
      const nx = readState();
      nx.plans = (nx.plans || []).filter((x) => x.id !== pid);
      writeState(nx);
      if (window.deskApp) window.deskApp.closeNote();
      renderStrip();
      return;
    }
    if (e.target.id === 'pdel' || (e.target.closest && e.target.closest('#pdel'))) {
      const raw = noteIdFromHash();
      const eff = raw === '__page__' ? ((state.theme && state.theme.pageTarget) || '__today__') : raw;
      /* 列表窗口：清空这一整张（某一天 / 今日清单） */
      if (eff === '__today__' || eff.indexOf('__day__:') === 0) {
        const date = eff === '__today__' ? todayKey() : eff.slice('__day__:'.length);
        const list = dayAll(date);
        if (!list.length) { if (window.deskApp) window.deskApp.closeNote(); return; }
        if (!window.confirm('删除这张便笺里的全部 ' + list.length + ' 条内容？（便笺本里也会一起删掉）')) return;
        const next = readState();
        const ids = {};
        list.forEach((n) => { ids[n.id] = 1; });
        next.notes = (next.notes || []).filter((n) => !ids[n.id] && !ids[n.parent]);
        next.theme = next.theme || {};
        next.theme.pinnedDays = (next.theme.pinnedDays || []).filter((d) => d !== date);
        writeState(next);
        settings.kept = (settings.kept || []).filter((k) => !ids[k]);
        saveSettings();
        if (window.deskApp) window.deskApp.closeNote();
        renderStrip();
        return;
      }
      const id = raw;
      if (id === FREE) return;
      if (!window.confirm('删除这张便笺？（便笺本里也会一起删掉）')) return;
      state.notes = (state.notes || []).filter((x) => x.id !== id && x.parent !== id);
      writeState(state);
      settings.kept = (settings.kept || []).filter((x) => x !== id);
      saveSettings();
      if (window.deskApp) window.deskApp.closeNote();
      renderStrip();
      return;
    }
    const sw = e.target.closest('[data-tone]');
    if (sw) {
      const rawTone = noteIdFromHash();
      const effTone = rawTone === '__page__' ? ((state.theme && state.theme.pageTarget) || '__today__') : rawTone;
      /* 某一天那张便笺：改的是这一天第一张便笺的颜色（便笺本里那张卡） */
      if (effTone.indexOf('__day__:') === 0) {
        const date = effTone.slice('__day__:'.length);
        const next = readState();
        const first = (next.notes || []).find((n) => n.date === date && (n.kind || 'todo') !== 'free');
        if (first) {
          first.tone = sw.dataset.tone;
          next.meta = Object.assign({}, next.meta, { updatedAt: Date.now() });
          writeState(next);
          state = next;
          renderNote();
        }
        return;
      }
      if (effTone === '__today__') {
        /* 清单窗口的颜色就是便笺本的「页面颜色」，改哪边两边一起变 */
        const next = readState();
        next.theme = next.theme || {};
        next.theme.paper = TONES[sw.dataset.tone];
        next.meta = Object.assign({}, next.meta, { updatedAt: Date.now() });
        writeState(next);
        settings.listColor = null;
        saveSettings();
        renderNote();
        return;
      }
      const n = findById(effTone);
      if (n) {
        n.tone = sw.dataset.tone;
        writeState(state);
        renderNote();
      }
      return;
    }
    const kb = e.target.closest('[data-kind]');
    if (kb) {
      const n = findById(noteIdFromHash());
      if (n) { n.kind = kb.dataset.kind; writeState(state); renderNote(); }
      return;
    }
    const tg = e.target.closest('[data-act="pl-toggle"]');    if (tg) {
      const row = tg.closest('[data-id]');
      const n = row && findById(row.dataset.id);
      if (n) {
        n.done = !n.done;
        n.doneAt = n.done ? new Date().toISOString() : null;
        writeState(state);
        row.classList.toggle('is-done', n.done);
      }
      return;
    }
    const del = e.target.closest('[data-act="pl-del"]');
    if (del) {
      const row = del.closest('[data-id]');
      if (!row) return;
      const next = readState();
      next.notes = (next.notes || []).filter((x) => x.id !== row.dataset.id);
      writeState(next);
      row.remove();
      return;
    }
    /* 上移一位：只跟同一天的前一条交换顺序 */
    const upBtn = e.target.closest('[data-act="pl-up"]');
    if (upBtn) {
      const row = upBtn.closest('[data-id]');
      const n = row && findById(row.dataset.id);
      if (n) {
        const sib = (state.notes || []).filter((x) => x.date === n.date && x.id !== n.id);
        if (sib.length) {
          sib.forEach((x, k) => { x.order = k + 1; });
          n.order = 0;
          writeState(state);
          renderList(n.date === todayKey() ? '' : n.date);
        }
      }
      return;
    }
    /* 置顶 / 取消置顶 */
    const pinBtn = e.target.closest('[data-act="pl-pin"]');
    if (pinBtn) {
      const row = pinBtn.closest('[data-id]');
      const n = row && findById(row.dataset.id);
      if (n) {
        n.pinned = !n.pinned;
        if (n.pinned) {
          const others = dayAll(n.date || '').filter((x) => x.id !== n.id);
          const minOrder = others.reduce((m, x) => Math.min(m, Number(x.order) || 0), 0);
          n.order = minOrder - 1;
        }
        writeState(state);
        renderNote();
      }
      return;
    }
    const cmd = e.target.closest('[data-cmd]');
    if (cmd) {
      const c = cmd.dataset.cmd;
      const body = $('#pbody');
      body.focus();
      if (c === 'image') { $('#pimg').click(); return; }
      try { document.execCommand(c, false, null); } catch (err) { /* ignore */ }
      saveBody();
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'popacity') {
      setOpacity(Number(e.target.value) || 100);
      saveSettings();
      renderNote();
      return;
    }
    if (e.target.id === 'pbody') {
      clearTimeout(renderNote._t);
      renderNote._t = setTimeout(saveBody, 400);
    }
  });

  /* 回车直接新增一条（不用等失焦） */
  document.addEventListener('keydown', (e) => {
    const nw = e.target.closest && e.target.closest('[data-new]');
    if (nw) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      addFromList(nw);
      return;
    }
    /* 清单里的一条：回车 = 下面加一条；Shift+回车 = 这一条内换行；空行退格 = 删掉这条 */
    const rowText = e.target.closest && e.target.closest('[data-edit]');
    if (rowText && rowText.closest('.plist')) {
      const nid0 = rowText.dataset.edit;
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (e.repeat) return;
        if (Date.now() - (window.__lastRowEnter || 0) < 250) return;
        window.__lastRowEnter = Date.now();
        const next = readState();
        const cur = (next.notes || []).find((x) => x.id === nid0);
        if (!cur) return;
        const nid = 'n' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4);
        cur.text = String(rowText.innerText || '').replace(/\u00a0/g, ' ').trim();
        cur.html = '';
        next.notes.push({
          id: nid, text: '', html: '', kind: 'todo', desktop: false, url: '', incomplete: false,
          tag: cur.tag || '短期任务', event: cur.event || '', time: '', pinned: false, prio: '',
          boardId: cur.boardId || '', tone: cur.tone || 'paper', date: cur.date,
          done: false, doneAt: null, order: (cur.order || 0) + 0.5, createdAt: Date.now()
        });
        writeState(next);
        renderList(cur.date === todayKey() ? '' : cur.date);
        setTimeout(() => {
          const el = document.querySelector('[data-edit="' + nid + '"]');
          if (el) {
            el.focus();
            const r = document.createRange(); r.selectNodeContents(el); r.collapse(false);
            const sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r);
            /* 新建行必须是空的：清一次，防止浏览器把上一行的内容带过来 */
            el.textContent = '';
            const st2 = readState();
            const nn = (st2.notes || []).find((x) => x.id === nid);
            if (nn) { nn.text = ''; nn.html = ''; writeState(st2); }
          }
        }, 40);
        return;
      }
      if (e.key === 'Backspace' && !String(rowText.innerText || '').trim()) {
        e.preventDefault();
        const next = readState();
        next.notes = (next.notes || []).filter((x) => x.id !== nid0 && x.parent !== nid0);
        writeState(next);
        const row = rowText.closest('[data-id]');
        if (row) row.remove();
      }
      return;
    }
    /* 计划小任务：空行按退格/删除就删掉这一条 */
    const it = e.target.closest && e.target.closest('[data-plan-item-edit]');
    if (it && (e.key === 'Backspace' || e.key === 'Delete')) {
      const txt = String(it.innerText || '').trim();
      if (!txt) {
        e.preventDefault();
        const next = readState();
        const pid = String(it.dataset.planItemEdit).split(':')[0];
        const iid = String(it.dataset.planItemEdit).split(':')[1];
        const p = (next.plans || []).find((x) => x.id === pid);
        if (p) {
          p.items = (p.items || []).filter((x) => x.id !== iid);
          writeState(next);
          const row = it.closest('[data-item]');
          if (row) row.remove();
        }
      }
      return;
    }
    const pn = e.target.closest && e.target.closest('[data-plan-item-new]');
    if (pn && e.key === 'Enter') {
      e.preventDefault();
      const v = String(pn.innerText || '').trim();
      if (!v) return;
      const next = readState();
      const pid = (noteIdFromHash() || '').replace('__plan__:', '');
      const p = (next.plans || []).find((x) => x.id === pid);
      if (!p) return;
      p.items = p.items || [];
      p.items.push({ id: 'i' + Date.now().toString(36).slice(-4), text: v, done: false });
      writeState(next);
      renderNote();
    }
  });

  let adding = false;
  function addFromList(el) {
    if (adding) return;
    const v = String((el && el.innerText) || '').trim();
    if (!v) return;
    /* 先清空这一行：否则重渲染时它失焦，blur 里会再调用一次，变成“加一次出两条” */
    if (el) { el.innerText = ''; el.dataset.added = '1'; }
    adding = true;
    const next = readState();
    const list = Array.isArray(next.notes) ? next.notes : [];
    /* 这是这张便笺里的一条任务，不单独钉桌面（不会多出索引/窗口） */
    const dateStr = (noteIdFromHash().indexOf('__day__:') === 0)
      ? noteIdFromHash().slice('__day__:'.length)
      : todayKey();
    list.push({
      id: 'n' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6),
      text: v, html: '', kind: 'todo', desktop: false, url: '', incomplete: false,
      tag: '短期任务', event: '', time: '', pinned: false, prio: '',
      boardId: '', tone: 'paper', date: dateStr, done: false, doneAt: null, order: list.length, createdAt: Date.now()
    });
    next.notes = list;
    writeState(next);
    adding = false;
    renderList(dateStr === todayKey() ? '' : dateStr);
    const rows = document.querySelectorAll('#plist [data-new]');
    if (rows.length) rows[rows.length - 1].focus();
  }

  document.addEventListener('blur', (e) => {
    const planEl = e.target.closest && e.target.closest('[data-plan-edit]');
    if (planEl) {
      const next = readState();
      const p = (next.plans || []).find((x) => x.id === planEl.dataset.planEdit);
      if (p) {
        const v = String(planEl.innerText || '').replace(/\u00a0/g, ' ').replace(/\n+$/, '');
        if (v !== p.text) { p.text = v; writeState(next); }
      }
      return;
    }
    const itemEl = e.target.closest && e.target.closest('[data-plan-item-edit]');
    if (itemEl) {
      const next = readState();
      const pid = String(itemEl.dataset.planItemEdit).split(':')[0];
      const iid = String(itemEl.dataset.planItemEdit).split(':')[1];
      const p = (next.plans || []).find((x) => x.id === pid);
      const it = p && (p.items || []).find((x) => x.id === iid);
      if (it) {
        const v = String(itemEl.innerText || '').trim();
        if (v !== it.text) { it.text = v; writeState(next); }
      }
      return;
    }
    const planNew = e.target.closest && e.target.closest('[data-plan-new]');
    if (planNew) {
      const v = String(planNew.innerText || '').trim();
      if (!v) return;
      const next = readState();
      next.plans = next.plans || [];
      next.plans.push({
        id: 'p' + Date.now().toString(36).slice(-4),
        text: v, start: todayKey(), end: todayKey(),
        done: false, tone: 'sand', items: [], desktop: true
      });
      writeState(next);
      renderPlans();
      return;
    }
    if (e.target.id === 'pbody') { saveBody(); return; }
    if (e.target.id === 'ptitle') {
      const raw = noteIdFromHash();
      const eff = raw === '__page__' ? ((state.theme && state.theme.pageTarget) || '__today__') : raw;
      if (eff !== '__today__') { renderNote(); return; }
      settings.listTitle = String(e.target.innerText || '').trim() || 'TODO';
      saveSettings();
      return;
    }
    const el = e.target.closest('[data-edit]');
    if (el && el.closest('.plist')) {
      const n = findById(el.dataset.edit);
      if (n) {
        const v = String(el.innerText || '').trim();
        if (v && v !== n.text) { n.text = v; n.html = el.innerHTML; writeState(state); }
      }
      return;
    }
    const nw = e.target.closest('[data-new]');
    if (nw) { if (nw.dataset.added === '1') return; addFromList(nw); }
  }, true);

  document.addEventListener('change', (e) => {
    const pd = e.target.closest && e.target.closest('[data-plan-date]');
    if (pd) {
      const next = readState();
      const pid = (noteIdFromHash() || '').replace('__plan__:', '');
      const p = (next.plans || []).find((x) => x.id === pid);
      if (p) {
        if (pd.dataset.planDate === 'start') { p.start = e.target.value || p.start; if (p.end < p.start) p.end = p.start; }
        else { p.end = e.target.value || p.end; if (p.end < p.start) p.end = p.start; }
        writeState(next);
        renderNote();
      }
      return;
    }
    if (e.target.id === 'pimg') {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const img = new Image();
      const src = URL.createObjectURL(f);
      img.onload = () => {
        const max = 620;
        const scale = Math.min(max / img.width, max / img.height, 1);
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(src);
        const body = $('#pbody');
        body.focus();
        document.execCommand('insertImage', false, cv.toDataURL('image/jpeg', 0.82));
        saveBody();
      };
      img.src = src;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isNoteWindow() && window.deskApp) {
      const active = document.activeElement;
      if (active && active.id === 'pbody') { active.blur(); return; }
      window.deskApp.closeNote();
    }
  });

  if (bc) bc.onmessage = () => {
    const act = document.activeElement;
    if (act && (act.isContentEditable || act.tagName === 'TEXTAREA' || act.tagName === 'INPUT')) return;
    if (isNoteWindow()) renderNote(); else renderStrip();
  };

  /* 贴边位置由主进程确定：贴到上/下边时整条变横排 */
  if (window.deskApp && window.deskApp.onStickySide) {
    window.deskApp.onStickySide((cfg) => {
      if (typeof cfg === 'string') settings.stripSide = cfg;
      else if (cfg) {
        settings.stripSide = cfg.side || settings.stripSide;
        if (typeof cfg.offset === 'number') settings.stripOffset = cfg.offset;
      }
      saveSettings();
      renderStrip();
    });
  }

  /* 标签列内部拖动排序 */
  const tabsEl = $('#tabs');
  let dragTabId = null;
  if (tabsEl) {
    tabsEl.addEventListener('dragstart', (e) => {
      const t = e.target.closest('.tab[data-id]');
      if (!t) return;
      dragTabId = t.dataset.id;
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragTabId); } catch (err) { /* ignore */ }
    });
    tabsEl.addEventListener('dragover', (e) => { if (dragTabId) e.preventDefault(); });
    tabsEl.addEventListener('drop', (e) => {
      if (!dragTabId) return;
      e.preventDefault();
      const over = e.target.closest('.tab[data-id]');
      const kept = (settings.kept || []).slice();
      const from = kept.indexOf(dragTabId);
      if (from < 0) return;
      kept.splice(from, 1);
      const to = over ? Math.max(0, kept.indexOf(over.dataset.id)) : kept.length;
      kept.splice(to, 0, dragTabId);
      settings.kept = kept;
      saveSettings();
      dragTabId = null;
      renderStrip();
    });
    tabsEl.addEventListener('dragend', () => { dragTabId = null; });
  }
  /* 切回窗口时对一次，保证和便笺本一模一样 */
  window.addEventListener('focus', () => {
    const act = document.activeElement;
    if (act && (act.isContentEditable || act.tagName === 'TEXTAREA')) return;
    if (isNoteWindow()) renderNote(); else renderStrip();
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== SKEY) return;
    if (isNoteWindow()) renderNote(); else renderStrip();
  });

  /* 序号拖动排序：只有顶层条目能拖（子条目跟着父项走） */
  let dragNoteId = null;
  function bindListDrag() {
    const el = $('#plist');
    if (!el || el.__dragBound) return;
    el.__dragBound = true;

    /* 按住序号那一格才开启拖动，避免抢走正文的选字 */
    el.addEventListener('mousedown', (e) => {
      const row = e.target.closest('.pl-row[data-id]:not([data-sub])');
      const busy = e.target.closest('[contenteditable="true"]') || e.target.closest('button');
      Array.from(el.querySelectorAll('.pl-row')).forEach((r) => { r.draggable = false; });
      if (row && !busy) row.draggable = true;
    });
    document.addEventListener('mouseup', () => {
      Array.from(el.querySelectorAll('.pl-row')).forEach((r) => { r.draggable = false; });
    });

    el.addEventListener('dragstart', (e) => {
      const row = e.target.closest('.pl-row[data-id]:not([data-sub])');
      if (!row || row.draggable !== true) { e.preventDefault(); return; }
      dragNoteId = row.dataset.id;
      row.classList.add('is-drag');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragNoteId); } catch (err) { /* ignore */ }
    });

    const clearMarks = () => {
      Array.from(el.querySelectorAll('.is-drop-before, .is-drop-after')).forEach((r) => {
        r.classList.remove('is-drop-before');
        r.classList.remove('is-drop-after');
      });
    };

    el.addEventListener('dragover', (e) => {
      if (!dragNoteId) return;
      e.preventDefault();
      clearMarks();
      const over = e.target.closest('.pl-row[data-id]:not([data-sub])');
      if (over && over.dataset.id !== dragNoteId) {
        const r = over.getBoundingClientRect();
        over.classList.add((e.clientY - r.top) > r.height / 2 ? 'is-drop-after' : 'is-drop-before');
      }
    });

    el.addEventListener('drop', (e) => {
      if (!dragNoteId) return;
      e.preventDefault();
      const over = e.target.closest('.pl-row[data-id]:not([data-sub])');
      let after = true;
      if (over) {
        const r = over.getBoundingClientRect();
        after = (e.clientY - r.top) > r.height / 2;
      }
      const movedId = dragNoteId;
      dragNoteId = null;
      clearMarks();
      applyReorder(movedId, over ? over.dataset.id : null, after);
    });

    el.addEventListener('dragend', () => {
      dragNoteId = null;
      clearMarks();
      Array.from(el.querySelectorAll('.is-drag')).forEach((r) => r.classList.remove('is-drag'));
    });
  }

  /* 拖完写回 order；置顶块始终占列表最前面那几行 */
  function applyReorder(movedId, overId, after) {
    const rows = Array.from(($('#plist') || document).querySelectorAll('.pl-row[data-id]:not([data-sub])')).map((r) => r.dataset.id);
    const from = rows.indexOf(movedId);
    if (from < 0) return;
    const seq = rows.slice();
    seq.splice(from, 1);
    if (overId && overId !== movedId) {
      let to = seq.indexOf(overId);
      if (to < 0) to = seq.length;
      else if (after) to += 1;
      seq.splice(to, 0, movedId);
    } else if (!overId) {
      seq.push(movedId);
    }
    const pinnedCount = seq.reduce((c, id) => {
      const n = findById(id);
      return c + (n && n.pinned ? 1 : 0);
    }, 0);
    seq.forEach((id, i) => {
      const n = findById(id);
      if (!n) return;
      n.order = i;
      n.pinned = i < pinnedCount;
    });
    writeState(state);
    renderNote();
  }

  bindListDrag();

  if (isNoteWindow()) renderNote(); else renderStrip();

  /* 跨过 0 点换成新的一天，不然桌面清单会停在昨天 */
  let dayMark = todayKey();
  setInterval(() => {
    const t = todayKey();
    if (t === dayMark) return;
    const act = document.activeElement;
    if (act && (act.isContentEditable || act.tagName === 'TEXTAREA' || act.tagName === 'INPUT')) return;
    dayMark = t;
    if (isNoteWindow()) renderNote(); else renderStrip();
  }, 30000);
})();
