/* 便笺 · 装置台 — 交互层 */
(function () {
  'use strict';

  /* =========================================================
     1. 工具
     ========================================================= */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
  const pad2 = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const parseDay = (s) => {
    const p = String(s || '').split('-').map(Number);
    return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
  };
  const todayKey = () => ymd(new Date());
  const shiftDay = (s, n) => {
    const d = parseDay(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
  };
  const uid = (p) => (p || 'n') + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
  const clip = (s, n) => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  };
  const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const WD_S = ['一', '二', '三', '四', '五', '六', '日'];
  const WD_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MO_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const TONES = [
    ['lavender', '雾紫', '#e5dfee'], ['cream', '米白', '#f2ebd6'], ['mint', '薄荷', '#dee7db'],
    ['mist', '雾蓝', '#dde3e9'], ['blush', '藕粉', '#f0e1de'], ['sand', '沙金', '#ece3d5'],
    ['paper', '素白', '#fbfaf7']
  ];
  const TONE_HEX = {};
  TONES.forEach((t) => { TONE_HEX[t[0]] = t[2]; });
  /* 颜色既可以是预设名，也可以是 #rrggbb（用户自己调的颜色） */
  const isHexColor = (v) => /^#[0-9a-f]{6}$/i.test(String(v || ''));
  const toneColor = (t) => (isHexColor(t) ? String(t) : (TONE_HEX[t] || TONE_HEX.paper));

  /* 底板默认跟着页面颜色：同色相，明度压深一档 */
  function hexToHsl(hex) {
    const h6 = String(hex || '').replace('#', '');
    if (h6.length !== 6) return { h: 0, s: 0, l: 0.2 };
    const r = parseInt(h6.slice(0, 2), 16) / 255;
    const g = parseInt(h6.slice(2, 4), 16) / 255;
    const b = parseInt(h6.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    let h = 0;
    let s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: h, s: s, l: l };
  }
  function hslToHex(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const to = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return '#' + to(r) + to(g) + to(b);
  }
  function deriveCover(hex) {
    const { h, s, l } = hexToHsl(hex);
    if (l < 0.25) return '#16161b';
    const L = Math.max(0.17, Math.min(0.33, l * 0.34));
    const S = Math.min(0.4, Math.max(0.05, s * 1.1));
    return hslToHex(h, S, L);
  }
  function coverIsAuto() {
    const c = state.theme && state.theme.cover;
    return !c || c === 'auto';
  }
  function coverHex() {
    const c = state.theme && state.theme.cover;
    if (c && c !== 'auto') return c;
    /* 默认：正面纸是白色，不跟随页面颜色 */
    return '#ffffff';
  }
  /* 底板（内衬卡）颜色：不填就跟封面同色系，浅一档 */
  function boardHex() {
    const b = state.theme && state.theme.board;
    if (b && b !== 'auto') return b;
    /* 默认：黑色外壳 */
    return '#16161b';
  }
  function boardRowHtml() {
    const autoOn = !(state.theme && state.theme.board && state.theme.board !== 'auto');
    const cur = String(boardHex()).toLowerCase();
    return PAPERS.map((p) =>
        '<button class="sw' + (!autoOn && cur === p[0].toLowerCase() ? ' is-on' : '') +
        '" data-act="board-set" data-v="' + p[0] + '" style="--c:' + p[0] + '" title="' + p[1] + '·底板"></button>').join('');
  }

  /* 底板色卡：和页面同一套色卡，选哪个底板就是哪个颜色 */
  function coverRowHtml() {
    const autoOn = coverIsAuto();
    const cur = String(coverHex()).toLowerCase();
    return '<button class="mini' + (autoOn ? ' is-on' : '') + '" data-act="cover-reset" title="恢复原始配色">默认配色</button>' +
      PAPERS.map((p) =>
        '<button class="sw' + (!autoOn && cur === p[0].toLowerCase() ? ' is-on' : '') +
        '" data-act="cover-set" data-v="' + p[0] + '" style="--c:' + p[0] + '" title="' + p[1] + '·封面"></button>').join('');
  }
  const PRIOS = ['', 'P0', 'P1', 'P2'];
  /* 底板色与纸面同色系：纸面浅、底板取同色相加深，放在一起不打架 */
  const COVER_TONES = ['#16161b', '#4a4358', '#5c7488', '#5f7a63', '#9c6b74', '#6b6f78', '#a99a86'];
  const PAPERS = [
    ['#fdfbf4', '米黄'], ['#ffffff', '纯白'], ['#eef4fb', '雾蓝'],
    ['#eef5ee', '薄荷'], ['#fbf1f3', '藕粉'], ['#f3f3f5', '浅灰'], ['#26262c', '墨黑']
  ];
  const FOLDER_COLORS = [
    ['#f3ead9', '牛皮米'], ['#eef1f6', '雾灰'], ['#e8eefb', '雾蓝'], ['#eaf3ea', '薄荷'],
    ['#f9ecf0', '藕粉'], ['#f2eefb', '薰衣草']
  ];

  function isDarkColor(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 132;
  }

  function hashNum(s) {
    let h = 0;
    const str = String(s);
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  const prettyUrl = (u) => String(u || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const isHttp = (u) => /^https?:\/\//i.test(String(u || ''));
  function truncUrl(u, max) {
    const s = prettyUrl(u);
    const m = max || 48;
    return s.length > m ? s.slice(0, m - 1) + '…' : s;
  }
  function isoWeek(dateStr) {
    const d = parseDay(dateStr);
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3);
    const first = new Date(t.getFullYear(), 0, 4);
    first.setDate(first.getDate() - ((first.getDay() + 6) % 7) + 3);
    return 1 + Math.round((t - first) / 604800000);
  }
  const mondayOf = (dateStr) => shiftDay(dateStr, -((parseDay(dateStr).getDay() + 6) % 7));
  function relTime(ts) {
    if (!ts) return '—';
    const min = Math.floor(Math.max(0, Date.now() - ts) / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return min + ' 分钟前';
    const h = Math.floor(min / 60);
    if (h < 24) return h + ' 小时前';
    const days = Math.floor(h / 24);
    if (days < 7) return days + ' 天前';
    const d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function clock() {
    const d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /* =========================================================
     2. 存储 / 分享编码
     ========================================================= */
  const KEY = 'bq-desk-state-v1';
  /* 桌面贴边便签窗口与主窗口同步用 */
  const deskChannel = (typeof BroadcastChannel === 'function') ? new BroadcastChannel('bq-desk') : null;
  const store = {
    mode: 'memory',
    init() {
      try {
        localStorage.setItem(KEY + ':probe', '1');
        localStorage.removeItem(KEY + ':probe');
        this.mode = 'local';
      } catch (e) { this.mode = 'memory'; }
    },
    read() {
      if (this.mode !== 'local') return null;
      try {
        const raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    write(v) {
      if (this.mode !== 'local') return false;
      try {
        /* 写之前先把上一份留底，万一哪次被覆盖还能捞回来 */
        const prev = localStorage.getItem(KEY);
        if (prev && prev.slice(0, 40) !== JSON.stringify(v).slice(0, 40)) {
          localStorage.setItem(KEY + ':prev', prev);
          localStorage.setItem(KEY + ':prevAt', String(Date.now()));
        }
        localStorage.setItem(KEY, JSON.stringify(v));
        return true;
      } catch (e) { this.mode = 'memory'; return false; }
    },
    readPrev() {
      if (this.mode !== 'local') return null;
      try {
        const raw = localStorage.getItem(KEY + ':prev');
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    }
  };

  function bytesToB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64ToBytes(b64) {
    const s = String(b64).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function encodeState(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    try {
      if (typeof CompressionStream === 'function') {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        const buf = new Uint8Array(await new Response(stream).arrayBuffer());
        return 'z' + bytesToB64(buf);
      }
    } catch (e) { /* fall through */ }
    return 'j' + bytesToB64(bytes);
  }
  async function decodeState(payload) {
    try {
      let bytes = b64ToBytes(payload.slice(1));
      if (payload[0] === 'z') {
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      }
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  }

  /* =========================================================
     3. 状态
     ========================================================= */
  let state = null;
  let sortMode = 'default';
  let shared = null;
  let editingId = null;
  /* 「所有便笺」里被点开的那几张卡（存卡片第一条的 id） */
  const openCards = {};
  let fldFilter = 'all';
  let formTone = '';
  let justDragged = false;

  /* 顺序：日历 → 工牌 → 便笺 → 文件夹 → 配置台（装置台左右位置和底部 dock 一致） */
  const OBJECTS = [
    { key: 'calendar', name: '桌面日历', hint: '翻到哪天，看那天的完成情况', kind: 'cal' },
    { key: 'week', name: '工牌', hint: '本周进度，一天一格打卡', kind: 'badge' },
    { key: 'today', name: '便笺本', hint: '今天的每一条都贴在这一页', kind: 'book' },
    { key: 'boards', name: '文件夹', hint: '六个板块，常用地址都在里面', kind: 'folder' },
    { key: 'settings', name: '控制台', hint: '备份、分享、板块设置', kind: 'console' }
  ];

  const DOCK_ORDER = ['calendar', 'week', 'today', 'boards', 'settings'];

  /* 默认停在便笺本：左右依次是「日历 · 工牌 | 便笺 | 文件夹 · 配置」，和底部顺序一致 */
  let stageIndex = Math.max(0, OBJECTS.findIndex((o) => o.key === 'today'));

  const ICONS = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="5" y="3.6" width="14" height="16.8" rx="3.2"/><path d="M8.6 9h6.8M8.6 13h4.6"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3.6" y="5.2" width="16.8" height="15" rx="3.2"/><path d="M3.6 10h16.8M8.2 3.4v3.4M15.8 3.4v3.4"/></svg>',
    boards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3.6 7.4a2.4 2.4 0 0 1 2.4-2.4h3l1.9 2h5.1a2.4 2.4 0 0 1 2.4 2.4v7.2a2.4 2.4 0 0 1-2.4 2.4H6a2.4 2.4 0 0 1-2.4-2.4z"/></svg>',
    week: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 6.5h16M4 12h16M4 17.5h10"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 4v2.4M12 17.6V20M4 12h2.4M17.6 12H20M6.3 6.3l1.7 1.7M16 16l1.7 1.7M17.7 6.3L16 8M8 16l-1.7 1.7"/></svg>'
  };

  function normalize(obj) {
    const s = obj && typeof obj === 'object' ? obj : {};
    const boards = Array.isArray(s.boards) ? s.boards : [];
    const notes = Array.isArray(s.notes) ? s.notes : [];
    return {
      version: 1,
      boards: boards.map((b) => ({
        id: b.id || uid('b'),
        name: b.name || '未命名板块',
        tone: (TONE_HEX[b.tone] || isHexColor(b.tone)) ? b.tone : 'paper',
        desc: b.desc || '',
        links: (Array.isArray(b.links) ? b.links : []).map((l) => ({
          id: l.id || uid('l'),
          title: l.title || prettyUrl(l.url || '') || '未命名链接',
          url: l.url || '',
          desc: l.desc || '',
          incomplete: !!l.incomplete,
          pinned: !!l.pinned
        }))
      })),
      notes: notes.map((n, i) => ({
        id: n.id || uid('n'),
        text: n.text || '',
        html: n.html || '',
        kind: n.kind === 'free' ? 'free' : 'todo',
        url: n.url || '',
        incomplete: !!n.incomplete,
        tag: n.tag || '',
        event: n.event || '',
        time: /^\d{2}:\d{2}$/.test(n.time || '') ? n.time : '',
        pinned: !!n.pinned,
        desktop: !!n.desktop,
        prio: PRIOS.indexOf(n.prio) > 0 ? n.prio : '',
        boardId: n.boardId || '',
        tone: (TONE_HEX[n.tone] || isHexColor(n.tone)) ? n.tone : '',
        date: /^\d{4}-\d{2}-\d{2}$/.test(n.date || '') ? n.date : todayKey(),
        end: (/^\d{4}-\d{2}-\d{2}$/.test(n.end || '') && n.end > (n.date || '')) ? n.end : '',
        done: !!n.done,
        doneAt: n.doneAt || null,
        order: typeof n.order === 'number' ? n.order : i
      })),
      profile: {
        name: (s.profile && s.profile.name) || '',
        role: (s.profile && s.profile.role) || '',
        org: (s.profile && s.profile.org) || '',
        photo: (s.profile && s.profile.photo) || ''
      },
      theme: {
        title: (s.theme && s.theme.title) || '今日 TODO',
        paper: (s.theme && s.theme.paper) || '#ffffff',
        width: (s.theme && s.theme.width) === 'narrow' ? 'narrow' : 'wide',
        folder: (s.theme && s.theme.folder) || '#f3ead9',
        mode: ['today', 'all', 'plan', 'free'].indexOf(s.theme && s.theme.mode) >= 0 ? s.theme.mode : 'today',
        sort: (s.theme && s.theme.sort) === 'time' ? 'time' : 'default',
        layout: (s.theme && s.theme.layout) === 'grid' ? 'grid' : 'bar',
        allBy: (s.theme && s.theme.allBy) === 'name' ? 'name' : 'date',
        allKind: ['all', 'todo', 'plan', 'free'].indexOf(s.theme && s.theme.allKind) >= 0 ? s.theme.allKind : 'all',
        ruled: !!(s.theme && s.theme.ruled === true),
        band: (s.theme && s.theme.band) || '#89cff0',
        tab: (s.theme && s.theme.tab) || '#ff9fc0',
        cover: (s.theme && s.theme.cover) || null,
        board: (s.theme && s.theme.board) || null,
        hideCards: !!(s.theme && s.theme.hideCards),
        pinToday: !!(s.theme && s.theme.pinToday),
        emptyCleanup: !!(s.theme && s.theme.emptyCleanup),
        dayTitles: (s.theme && typeof s.theme.dayTitles === 'object' && s.theme.dayTitles) || {},
        freeActive: (s.theme && s.theme.freeActive) || '',
        freeSort: ['edit', 'created', 'name'].indexOf(s.theme && s.theme.freeSort) >= 0 ? s.theme.freeSort : 'edit',
      pinnedDays: Array.isArray(s.theme && s.theme.pinnedDays) ? s.theme.pinnedDays.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : [],
        pageTarget: (s.theme && s.theme.pageTarget) || '__today__',
        tocOpen: !!(s.theme && s.theme.tocOpen),
        pageDate: /^\d{4}-\d{2}-\d{2}$/.test((s.theme && s.theme.pageDate) || '') ? s.theme.pageDate : '',
        planActive: (s.theme && s.theme.planActive) || '',
        tocSort: ['edit', 'created', 'name'].indexOf(s.theme && s.theme.tocSort) >= 0 ? s.theme.tocSort : 'edit',
        desktopCleanup: !!(s.theme && s.theme.desktopCleanup)
      },
      _migrate: (function (notes) {
        const groups = {};
        notes.forEach((n) => {
          if (!n.end || typeof n.cardSpan === 'boolean') return;
          const k = n.date + '|' + n.end;
          (groups[k] = groups[k] || []).push(n);
        });
        Object.keys(groups).forEach((k) => {
          const arr = groups[k];
          if (arr.length >= 2) arr.forEach((n) => { n.cardSpan = true; });
        });
        return true;
      })(notes),
      freeId: s.freeId || '',
      free: { text: (s.free && s.free.text) || '' },
      plans: (Array.isArray(s.plans) ? s.plans : []).map((p) => ({
        id: p.id || uid('p'),
        text: p.text || '',
        start: /^\d{4}-\d{2}-\d{2}$/.test(p.start || '') ? p.start : todayKey(),
        end: /^\d{4}-\d{2}-\d{2}$/.test(p.end || '') ? p.end : todayKey(),
        done: !!p.done,
        items: (Array.isArray(p.items) ? p.items : []).map((it) => ({
          id: it.id || uid('i'),
          text: it.text || '',
          done: !!it.done
        })),
        desktop: !!p.desktop,
        pinned: !!p.pinned,
        tone: (TONE_HEX[p.tone] || isHexColor(p.tone)) ? p.tone : 'paper'
      })),
      summaries: (s.summaries && typeof s.summaries === 'object') ? s.summaries : {},
      meta: { updatedAt: (s.meta && s.meta.updatedAt) || Date.now(), planTonePaper: !!(s.meta && s.meta.planTonePaper) }
    };
  }

  /* 空白工作台：六个空板块、零便笺，给别人打开就是全新的一份 */
  function blankState() {
    const blankBoards = [
      ['walkthrough', '走查', 'lavender'], ['inspection', '巡检', 'mist'], ['ugc', 'UGC 视频', 'blush'],
      ['aivideo', 'AI 视频', 'mint'], ['docs', '通用文档', 'cream'], ['special', '专项', 'sand']
    ];
    return {
      version: 1,
      boards: blankBoards.map((b) => ({ id: b[0], name: b[1], tone: b[2], desc: '', links: [] })),
      notes: [],
      profile: { name: '', role: '', org: '', photo: '' },
      theme: { title: '今日 TODO', paper: '#ffffff', width: 'wide', folder: '#f3ead9', mode: 'today', sort: 'default', layout: 'bar', allBy: 'date', ruled: false, band: '#89cff0', tab: '#ff9fc0' },
      free: { text: '' },
      plans: [],
      summaries: {},
      meta: { updatedAt: Date.now() }
    };
  }

  const findNote = (id) => state.notes.find((n) => n.id === id);
  const findBoard = (id) => state.boards.find((b) => b.id === id);
  const boardName = (id) => { const b = findBoard(id); return b ? b.name : ''; };
  /* 跨天任务：date <= 这天 <= end 都算这一天的 */
  const inRange = (n, date) => n.date === date || (!!n.end && n.date <= date && date <= n.end);
  const notesOf = (date) => state.notes.filter((n) => inRange(n, date)).sort(noteOrder);
  const plansForDay = (date) => (state.plans || []).filter((p) => p.start <= date && date <= p.end);
  function noteOrder(a, b) {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    if (sortMode === 'time') {
      const ta = a.time || '99:99';
      const tb = b.time || '99:99';
      if (ta !== tb) return ta < tb ? -1 : 1;
    }
    return (a.order || 0) - (b.order || 0);
  }
  function persist() {
    state.meta.updatedAt = Date.now();
    store.write(state);
    scheduleSync();
    if (deskChannel) deskChannel.postMessage('changed');
  }
  function commit(message) {
    persist();
    render();
    if (message) toast(message);
  }
  function weekStats(dateStr) {
    const monday = mondayOf(dateStr || todayKey());
    let total = 0, done = 0;
    for (let i = 0; i < 7; i++) {
      const list = notesOf(shiftDay(monday, i));
      total += list.length;
      done += list.filter((n) => n.done).length;
    }
    return { monday, total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  /* =========================================================
     4. 路由
     ========================================================= */
  function route() {
    const raw = location.hash.replace(/^#\/?/, '');
    const parts = raw.split('/').filter((p) => p !== '');
    if (parts[0] === 'share') return { name: 'share', payload: parts.slice(1).join('/') };
    let payload = '';
    const keep = [];
    parts.forEach((p) => {
      if (!payload && /^[zj][A-Za-z0-9_-]{16,}$/.test(p)) { payload = p; return; }
      keep.push(p);
    });
    const head = keep[0] || '';
    const arg = (i) => (keep[i] ? decodeURIComponent(keep[i]) : '');
    let res;
    switch (head) {
      case 'today': res = { name: 'today' }; break;
      case 'calendar': res = { name: 'calendar', date: arg(1) || todayKey() }; break;
      case 'week': res = { name: 'week', date: arg(1) || todayKey() }; break;
      case 'boards': res = { name: 'boards' }; break;
      case 'board': res = { name: 'board', id: arg(1) }; break;
      case 'settings': res = { name: 'settings' }; break;
      case '': case 'stage': res = { name: 'stage' }; break;
      default: res = { name: 'stage' };
    }
    res.payload = payload;
    return res;
  }

  function canonicalPath(r) {
    switch (r.name) {
      case 'calendar': return '/calendar/' + r.date;
      case 'week': return '/week/' + r.date;
      case 'board': return '/board/' + encodeURIComponent(r.id || '');
      case 'today': return '/today';
      case 'boards': return '/boards';
      case 'settings': return '/settings';
      default: return '/stage';
    }
  }

  /* 托管页没有本地存储：把状态同步进网址，刷新/恢复标签页不会丢 */
  let syncedHash = '';
  let syncTimer = null;
  function scheduleSync() {
    if (store.mode !== 'memory') return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncNow, 450);
  }
  async function syncNow() {
    if (store.mode !== 'memory') return;
    const r = route();
    if (r.name === 'share') return;
    /* 全空的工作台不往网址里塞数据，保持分享出去的链接干净 */
    if (!state.notes.length && state.boards.every((b) => !b.links.length)) return;
    const payload = await encodeState(state);
    if (r.payload === payload) return;
    const next = '#' + canonicalPath(r) + '/' + payload;
    syncedHash = next;
    try { location.replace(next); } catch (e) {
      try { location.hash = next; } catch (e2) { /* 沙箱拒绝就放弃 */ }
    }
  }

  /* =========================================================
     5. 装置台
     ========================================================= */
  function avatarInner(p) {
    if (p && p.photo) return '<img src="' + p.photo + '" alt="">';
    const name = ((p && p.name) || '').trim();
    return name ? esc(name.slice(0, 1)) : '＋';
  }
  function avatarHtml(p, cls) {
    return '<span class="' + cls + '">' + avatarInner(p) + '</span>';
  }

  function objectMarkup(o) {
    const now = new Date();
    const t = todayKey();
    const list = notesOf(t);
    const done = list.filter((n) => n.done).length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;

    if (o.kind === 'book') {
      const top = list.slice(0, 3);
      return '<span class="book" style="--cover:' + esc(coverHex()) + ';--board:' + esc(boardHex()) + ';--np:' + esc((state.theme && state.theme.paper) || '#fdfbf4') + '">' +
        '<span class="book-board"></span>' +
        '<span class="book-pages">' +
          '<em class="bk-kicker">' + WD_EN[now.getDay()].slice(0, 3) + ' · ' + MO_EN[now.getMonth()].slice(0, 3) + ' ' + now.getDate() + '</em>' +
          '<strong class="bk-date">' + now.getDate() + '</strong>' +
          top.map((n) => '<span class="bk-line' + (n.done ? ' is-done' : '') + '">' + esc(clip(n.text, 15)) + '</span>').join('') +
          (list.length > 3 ? '<span class="bk-more">＋ ' + (list.length - 3) + ' 条</span>' : '') +
          '<span class="bk-foot"><span>' + done + '/' + list.length + ' 完成</span><i><b style="width:' + pct + '%"></b></i></span>' +
        '</span>' +
        '<span class="book-band" style="background:' + esc((state.theme && state.theme.band) || '#89cff0') + '"></span>' +
        '<span class="book-tab" style="background:' + esc((state.theme && state.theme.tab) || '#ff9fc0') + '"></span>' +
      '</span>';
    }

    if (o.kind === 'cal') {
      return '<span class="calobj">' +
        '<span class="rings">' + '<i></i>'.repeat(7) + '</span>' +
        '<span class="face">' +
          '<em>' + MO_EN[now.getMonth()] + ' ' + now.getFullYear() + '</em>' +
          '<strong>' + now.getDate() + '</strong>' +
          '<span class="cal-mini">' + miniMonth() + '</span>' +
        '</span>' +
      '</span>';
    }

    if (o.kind === 'folder') {
      return '<span class="folderobj">' +
        '<span class="fo-tab"></span><span class="fo-back"></span>' +
        '<span class="fo-sheets">' + state.boards.slice(0, 4).map((b) =>
          '<span class="fo-tile" style="--c:' + toneColor(b.tone) + '"><b>' + esc(clip(b.name, 6)) + '</b><span>' + b.links.length + ' links</span><i></i></span>'
        ).join('') + '</span>' +
        '<span class="fo-front"></span>' +
      '</span>';
    }

    if (o.kind === 'badge') {
      const w = weekStats(t);
      const p = state.profile || {};
      return '<span class="badgeobj">' +
        '<span class="bo-lanyard"></span><span class="bo-clip"></span>' +
        '<span class="bo-card">' +
          avatarHtml(p, 'bo-avatar') +
          '<span class="bo-name">' + esc(p.name || '你的名字') + '</span>' +
          '<span class="bo-role">' + esc(p.role || '点开设置名片') + '</span>' +
          '<span class="bo-week">W' + isoWeek(t) + '<em>本周</em></span>' +
          '<span class="bo-bar"><i style="width:' + w.pct + '%"></i></span>' +
          '<span class="bo-foot"><span>' + w.done + '/' + w.total + ' done</span><span class="bo-code"></span></span>' +
        '</span>' +
      '</span>';
    }

    /* console */
    return '<span class="consoleobj">' +
      '<span class="co-row"><span class="co-knob"></span><span class="co-knob k2"></span></span>' +
      '<span class="co-label">' + esc(((state.profile && state.profile.name) || '').slice(0, 4)) + '</span>' +
      '<span class="co-row"><span class="co-switch"></span><span class="co-read">' + state.notes.length + ' notes<br>' + state.boards.length + ' boards</span></span>' +
      '<span class="co-grid">' + '<i class="on"></i>'.repeat(6) + '<i></i>'.repeat(6) + '</span>' +
    '</span>';
  }

  function miniMonth() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const daysIn = new Date(y, m + 1, 0).getDate();
    const off = (new Date(y, m, 1).getDay() + 6) % 7;
    let out = '';
    for (let i = 0; i < 35; i++) {
      const day = i - off + 1;
      if (day < 1 || day > daysIn) { out += '<i></i>'; continue; }
      const k = y + '-' + pad2(m + 1) + '-' + pad2(day);
      const has = state.notes.some((n) => n.date === k);
      out += '<i class="' + (k === todayKey() ? 'today' : has ? 'has' : '') + '"></i>';
    }
    return out;
  }

  function caption(o) {
    return '<span class="cap-idx">' + pad2(stageIndex + 1) + ' / ' + pad2(OBJECTS.length) + '</span>' +
      '<strong>' + o.name + '</strong>' +
      '<span class="cap-hint">' + o.hint + '</span>' +
      '<button class="cap-open" data-act="obj" data-key="' + o.key + '">打开</button>';
  }

  function stageView() {
    const slots = OBJECTS.map((o, i) =>
      '<div class="slot" data-i="' + i + '">' +
        '<button class="obj" data-act="obj" data-key="' + o.key + '" data-i="' + i + '" aria-label="' + o.name + '">' +
          objectMarkup(o) +
        '</button>' +
      '</div>').join('');
    return '<div class="stage-wrap">' +
      '<div class="stage" id="stage"><div class="track" id="track">' + slots + '</div></div>' +
      '<div class="stage-foot">' +
        '<div class="stage-caption" id="stage-caption">' + caption(OBJECTS[stageIndex]) + '</div>' +
        '<div class="stage-dots">' + OBJECTS.map((o, i) =>
          '<button class="dot' + (i === stageIndex ? ' is-on' : '') + '" data-act="stage-dot" data-i="' + i + '" aria-label="' + o.name + '"></button>'
        ).join('') + '</div>' +
        '<div class="stage-note">拖动 / ← → 切换</div>' +
      '</div>' +
    '</div>';
  }

  function layoutStage() {
    const slotEls = Array.from(document.querySelectorAll('.slot'));
    if (!slotEls.length) return;
    const n = slotEls.length;
    const w = window.innerWidth;
    const cfg = w < 720
      ? { step: 150, s1: 0.7, o1: 0.34, s2: 0.58, o2: 0 }
      : w < 1024
        ? { step: 250, s1: 0.8, o1: 0.58, s2: 0.68, o2: 0.2 }
        : { step: 330, s1: 0.84, o1: 0.6, s2: 0.72, o2: 0.24 };
    slotEls.forEach((slot, i) => {
      let d = i - stageIndex;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      const ad = Math.abs(d);
      const scale = ad === 0 ? 1.04 : ad === 1 ? cfg.s1 : cfg.s2;
      const opacity = ad === 0 ? 1 : ad === 1 ? cfg.o1 : cfg.o2;
      const lift = ad * 14;
      slot.style.transform = 'translate3d(' + (d * cfg.step) + 'px,' + lift + 'px,0) rotateY(' + (d === 0 ? 0 : d < 0 ? 16 : -16) + 'deg) scale(' + scale + ')';
      slot.style.opacity = String(opacity);
      slot.style.zIndex = String(20 - ad);
      slot.style.pointerEvents = opacity === 0 ? 'none' : 'auto';
      slot.classList.toggle('is-active', d === 0);
    });
  }

  function setStage(i) {
    stageIndex = (i + OBJECTS.length) % OBJECTS.length;
    layoutStage();
    const cap = $('#stage-caption');
    if (cap) cap.innerHTML = caption(OBJECTS[stageIndex]);
    $$('.stage-dots .dot').forEach((d, k) => d.classList.toggle('is-on', k === stageIndex));
  }

  /* =========================================================
     6. 通用块
     ========================================================= */
  function viewTop(kicker, title, tools) {
    return '<div class="view-top">' +
      '<a class="back" href="#/stage" aria-label="回装置台">←</a>' +
      '<div class="view-title"><em>' + kicker + '</em><h1>' + title + '</h1></div>' +
      '<div class="view-tools">' + (tools || '') + '</div>' +
    '</div>';
  }
  /* 自由便签就是当天那条 kind:'free' 的普通便笺，和桌面上的那张是同一份数据 */
  function freeNoteToday(create) {
    const t = todayKey();
    let n = state.notes.find((x) => x.kind === 'free' && x.date === t);
    /* 兼容旧数据：曾用 state.free 存纯文本。
       只在「整本便笺库里一条自由便笺都没有」时迁移一次，避免每天凭空多出一张副本 */
    if (!n && create && state.free && String(state.free.text || '').trim()
        && !state.notes.some((x) => x.kind === 'free')) {
      n = {
        id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100),
        text: String(state.free.text), html: '', kind: 'free', date: t, tone: 'paper',
        order: Date.now(), done: false, desktop: false
      };
      state.notes.push(n);
      state.freeId = n.id;
      state.free.text = '';
    }
    if (!n && create) {
      n = {
        id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100),
        text: '', html: '', kind: 'free', date: t, tone: 'paper',
        order: Date.now(), done: false, desktop: false
      };
      state.notes.push(n);
      state.freeId = n.id;
    }
    return n;
  }
  const isFreeNote = (n) => !!n && (n.kind === 'free' || (state.freeId && n.id === state.freeId));

  /* 自由便笺：多篇 */
  function freeName(n) {
    const first = String((n && n.text) || '').split('\n').map((s) => s.trim()).filter(Boolean)[0];
    return first ? first.slice(0, 18) : '未命名';
  }
  function freeList() {
    const arr = (state.notes || []).filter((n) => (n.kind || 'todo') === 'free');
    const sort = (state.theme && state.theme.freeSort) || 'edit';
    return arr.slice().sort((a, b) => {
      if (sort === 'name') return freeName(a).localeCompare(freeName(b), 'zh');
      if (sort === 'created') return (a.order || 0) - (b.order || 0);
      return (b.updatedAt || 0) - (a.updatedAt || 0) || (b.order || 0) - (a.order || 0);
    });
  }
  function activeFree(list) {
    const arr = list || freeList();
    if (!arr.length) return null;
    const id = state.theme && state.theme.freeActive;
    return arr.find((n) => n.id === id) || arr[0];
  }

  function emptyBlock(title, text, action) {
    return '<div class="empty"><b>' + esc(title) + '</b>' + esc(text || '') +
      (action ? '<div style="margin-top:16px">' + action + '</div>' : '') + '</div>';
  }
  function modeBanner() {
    if (store.mode === 'local') return '';
    return '<div class="banner"><strong>临时模式</strong>' +
      '<span>托管页禁用了浏览器存储。改动已自动同步进当前网址，刷新、恢复标签页不会丢；长期保存请用桌面版，或导出备份。</span>' +
      '<span class="grow"></span>' +
      '<button class="link" data-act="export">导出备份</button>' +
      '<button class="link" data-act="share-link">生成分享链接</button>' +
    '</div>';
  }

  /* =========================================================
     7. 便笺本
     ========================================================= */
  function noteCard(n, readonly, sub, kids) {
    const tone = toneColor(n.tone);
    const rot = (((hashNum(n.id) % 120) / 100) - 0.6).toFixed(2);
    const hasUrl = isHttp(n.url);
    const tools = readonly ? '' :
      '<div class="n-tools">' +
        '<button class="n-subbtn" data-act="sub-add" title="加一条小任务">↳</button>' +
        '<button class="n-pinbtn' + (n.desktop ? ' is-on' : '') + '" data-act="desk-pin" title="' + (n.desktop ? '已钉在桌面，点一下取消' : '钉到桌面') + '">' +
          pinSvg(11, n.desktop) +
        '</button>' +
        '<button data-act="pin-note" title="置顶 / 取消置顶">' + (n.pinned ? '取消置顶' : '置顶') + '</button>' +
        '<button class="n-dot" data-act="tone" aria-label="换颜色" title="换整张便笺的颜色"></button>' +
        '<button data-act="edit">编辑</button>' +
        '<button data-act="del">删除</button>' +
      '</div>';
    /* 完成后不再划线，只压暗 + 勾选圈实心 */
    const check = readonly
      ? '<span class="n-check" style="cursor:default">' + (n.done ? '已完成' : '待办') + '</span>'
      : '<button class="n-check" data-act="toggle">' + (n.done ? '已完成' : '标记完成') + '</button>';
    return '<article class="ncard' + (hasUrl ? ' has-url' : '') + (n.done ? ' is-done' : '') + (sub ? ' is-sub' : '') + '"' +
      ' data-id="' + n.id + '" style="--c:' + tone + ';--rot:' + rot + 'deg"' + (readonly ? '' : ' draggable="true"') + '>' +
      '<div class="n-top">' +
        (n.pinned ? '<span class="n-pin">置顶</span>' : '') +
        (n.prio ? '<span class="n-prio ' + n.prio.toLowerCase() + '">' + n.prio + '</span>' : '') +
        (n.time ? '<span class="n-time">' + esc(n.time) + '</span>' : '') +
        (n.end && n.end !== n.date ? '<span class="n-tag">至 ' + n.end.slice(5).replace('-', '/') + '</span>' : '') +
        (n.tag ? '<span class="n-tag">' + esc(n.tag) + '</span>' : '') +
        (n.event ? '<span class="n-board">' + esc(n.event) + '</span>' : (n.boardId ? '<span class="n-board">' + esc(boardName(n.boardId)) + '</span>' : '')) +
        tools +
      '</div>' +
      '<p class="n-text" data-edit="' + n.id + '"' + (readonly ? '' : ' contenteditable="true" spellcheck="false"') + '>' + esc(n.text) + '</p>' +
      (n.url
        ? (n.incomplete
            ? '<span class="n-warn">链接待补全</span>'
            : '<a class="n-link" href="' + esc(n.url) + '" data-ext target="_blank" rel="noopener noreferrer">' + esc(truncUrl(n.url, 34)) + '</a>')
        : '') +
      (kids && kids.length
        ? '<div class="n-kids">' + kids.map((c) =>
            '<div class="n-kid' + (c.done ? ' is-done' : '') + '" data-id="' + c.id + '">' +
              '<button class="n-kid-dot" data-act="toggle" aria-label="完成"></button>' +
              '<span class="n-kid-text" contenteditable="true" spellcheck="false" data-edit="' + c.id + '">' + esc(c.text) + '</span>' +
              '<button class="n-kid-del" data-act="del" title="删除这条小任务">✕</button>' +
            '</div>').join('') + '</div>'
        : '') +
      '<div class="n-foot">' + check + '</div>' +
    '</article>';
  }

  /* 全部模式：一天（或一个名字）一张正方形便笺，里面列出当天的条目 */
  /* 图钉：未钉是空心细线，已钉是实心细线（同一个轮廓，只换填充） */
  function pinSvg(size, on) {
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" ' +
      (on ? 'fill="currentColor" stroke="currentColor" stroke-width="1.2"' : 'fill="none" stroke="currentColor" stroke-width="1.7"') +
      ' stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6l-1 6 3.5 3.5H6.5L10 9 9 3z"/><path d="M12 12.5V21"/></svg>';
  }

  /* 所有便笺顶部：横向「长期计划」带 */
  function planStripHtml() {
    const plans = (state.plans || []).slice().sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
    });
    if (!plans.length) return '';
    return '<div class="plan-strip">' +
      '<span class="ps-label">长期计划 ' + plans.length + '</span>' +
      '<div class="ps-list">' + plans.map((p) => {
        const items = Array.isArray(p.items) ? p.items : [];
        const doneItems = items.filter((it) => it.done).length;
        const pct = items.length ? Math.round((doneItems / items.length) * 100) : (p.done ? 100 : 0);
        const name = String(p.text || '').split('\n')[0] || '未命名计划';
        return '<button class="plan-card" data-act="open-plan" data-id="' + p.id + '" style="--c:' + toneColor(p.tone) + '" title="' + esc(name) + '">' +
          '<span class="pc-top"><span class="pc-name">' + esc(name) + '</span>' +
            '<i class="plan-tone" data-act="plan-tone" data-id="' + p.id + '" style="--c:' + toneColor(p.tone) + '" title="换颜色"></i>' +
            '<span class="pc-span">' + p.start.slice(5).replace('-', '/') + ' – ' + p.end.slice(5).replace('-', '/') + '</span></span>' +
          '<span class="pc-bar"><i style="width:' + pct + '%"></i></span>' +
          '<span class="pc-meta"><span>小任务 ' + doneItems + ' / ' + items.length + '</span><span>' + pct + '%</span></span>' +
        '</button>';
      }).join('') + '</div>' +
    '</div>';
  }

  function noteEditorHtml(n) {
    return '<div class="dce">' +
      '<textarea class="dce-text" rows="3" data-inline-text="' + n.id + '" placeholder="写清楚要做什么…">' + esc(n.text || '') + '</textarea>' +
      '<div class="dce-row">' +
        '<input class="dce-f" data-inline="url" data-id="' + n.id + '" value="' + esc(n.url || '') + '" placeholder="链接（可选）">' +
        '<input class="dce-f" data-inline="event" data-id="' + n.id + '" value="' + esc(n.event || '') + '" placeholder="具体事件">' +
        '<input class="dce-f" type="date" data-inline="end" data-id="' + n.id + '" value="' + esc(n.end || '') + '" title="这条任务自己的截止日（可不填）">' +
      '</div>' +
      '<div class="dce-foot">' +
        '<button type="button" class="dce-del" data-act="del-note" data-id="' + n.id + '">删除</button>' +
        '<span class="dce-sp"></span>' +
        '<button type="button" class="dce-btn" data-act="cancel-inline">取消</button>' +
        '<button type="button" class="dce-btn solid" data-act="save-inline" data-id="' + n.id + '">保存</button>' +
      '</div>' +
    '</div>';
  }

  /* 计划在「全部」页的卡片视图：和 todo 卡同款外观 */
  /* 「全部 + 计划」沿用「所有便笺」的表头样式 */
  function allPlansHead(count, byName) {
    return '<div class="nb-head">' +
      '<em>all notes · ' + (byName ? '按名字' : '按日期') + '</em>' +
      '<h2 class="nb-static">所有便笺</h2>' +
      '<div class="all-tools">' +
        [['all', '全部'], ['todo', 'todolist'], ['plan', '计划'], ['free', '自由']].map((k) =>
          '<button class="pill' + (k[0] === 'plan' ? ' is-on' : '') + '" data-act="all-kind" data-kind="' + k[0] + '">' + k[1] + '</button>').join('') +
        '<span class="all-sep"></span>' +
        '<button class="pill' + (!byName ? ' is-on' : '') + '" data-act="all-by" data-by="date">按日期</button>' +
        '<button class="pill' + (byName ? ' is-on' : '') + '" data-act="all-by" data-by="name">按名字</button>' +
        '<span class="all-stat">' + count + ' 个计划</span>' +
      '</div>' +
    '</div>';
  }

  function planCardsHtml(plans) {
    if (!plans.length) {
      return emptyBlock('还没有计划', '在「计划」页新建一个。', '<button class="btn" data-act="nb-mode" data-mode="plan">去计划</button>');
    }
    return '<div class="day-grid alldays">' + plans.map((p) => {
      const items = Array.isArray(p.items) ? p.items : [];
      const doneN = items.filter((it) => it.done).length;
      const name = String(p.text || '').split('\n')[0] || '未命名计划';
      const body = items.length
        ? items.map((it) =>
            '<li class="' + (it.done ? 'is-done' : '') + '" data-item="' + it.id + '">' +
              '<button class="dc-dot" data-act="plan-item-toggle" aria-label="完成"></button>' +
              '<span class="dc-text">' + esc(it.text) + '</span>' +
            '</li>').join('')
        : '<li><span class="dc-text" style="color:#a8a29a">还没有小任务</span></li>';
      return '<article class="daycard plan-card-view" data-plan-card="' + p.id + '" style="--c:' + toneColor(p.tone) + '">' +
        '<div class="dc-head">' +
          '<b class="dc-date" data-act="week-plan-pick" data-id="' + p.id + '" title="看这条计划">' +
            p.start.slice(5).replace('-', '/') + '–' + p.end.slice(5).replace('-', '/') +
          '</b>' +
          '<span class="dc-title">' + esc(name) + '</span>' +
          '<span>' + doneN + '/' + items.length + '</span>' +
          '<div class="dc-tools">' +
            '<button class="dc-kebab" data-act="plan-menu" data-id="' + p.id + '" title="换颜色 / 置顶">⋯</button>' +
          '</div>' +
        '</div>' +
        '<ul class="dc-list">' + body + '</ul>' +
      '</article>';
    }).join('') + '</div>';
  }

  function dayCardHtml(rawKey, list, byName) {
    /* 「自由」筛选下整张卡都是自由便签，也按自由卡渲染（没有完成圆圈） */
    const isFreeCard = rawKey.indexOf('\u0001free') >= 0 || list.every((n) => (n.kind || 'todo') === 'free');
    const key = rawKey.replace('\u0001free', '');
    const done = list.filter((n) => n.done).length;
    const d = byName ? null : parseDay(key);
    const title = (byName ? key : (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日' + (isFreeCard ? ' · 自由' : ''));
    const sub = byName ? list.length + ' 条' : (isFreeCard ? list.length + ' 条' : WD[d.getDay()] + ' · ' + done + '/' + list.length);
    const cardKey = list[0] ? list[0].id : '';
    const isOpen = !!openCards[cardKey];
    const shown = list.slice(0, 6);
    /* 卡片底色跟当天第一条便笺的颜色走（在 TODO 里设成什么颜色，这里就是什么颜色） */
    const tone = toneColor(list[0] && list[0].tone) || '#fbfaf7';
    return '<article class="daycard' + (shown.some((n) => n.id === editingId) ? ' is-editing' : '') + (isOpen ? ' is-open' : '') + (isFreeCard ? ' is-freecard' : '') + '" data-id="' + (list[0] ? list[0].id : '') + '" data-group="' + list.map((n) => n.id).join(',') + '" style="--c:' + tone + '">' +
      '<div class="dc-head' + ((state.theme.dayTitles || {})[key] ? ' has-title' : '') + '"><b class="dc-date" data-act="card-date" data-ids="' + list.map((x) => x.id).join(',') + '" data-start="' + esc(list[0] && list[0].date || '') + '" data-end="' + esc((list.find((x) => x.end) || {}).end || '') + '"' + (list.find((x) => x.end) ? ' data-hint="到 ' + esc((list.find((x) => x.end) || {}).end.slice(5).replace('-', '/')) + ' 结束"' : '') + ' title="点这里改这张便笺的日期">' + esc(title) + '</b>' +
        (isFreeCard
          ? '<span class="dc-title" contenteditable="true" spellcheck="false" data-day-title="' + key + '" title="点这里给这张便笺起个名字">' + esc(((state.theme.dayTitles || {})[key]) || '') + '</span>' +
            '<button class="dc-title-pen" data-act="title-focus" title="改标题">' + '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 20l4-1 10-10-3-3L5 16l-1 4z"/></svg>' + '</button>'
          : '<span class="dc-title" contenteditable="true" spellcheck="false" data-day-title="' + key + '" title="点这里给这一天起个名字">' + esc(((state.theme.dayTitles || {})[key]) || '') + '</span>') +
        '<span>' + esc(sub) + '</span>' +
        '<div class="dc-tools">' +
          '<button class="dc-kebab" data-act="card-menu" title="日期 / 类型 / 颜色">⋯</button>' +
          '<button class="dc-pin dc-pin-top' + ((isFreeCard ? list.every((n) => n.desktop) : (state.theme.pinnedDays || []).indexOf(key) >= 0) ? ' is-on' : '') + '" data-act="card-pin" title="整张钉到桌面">' +
            pinSvg(10, isFreeCard ? list.every((n) => n.desktop) : (state.theme.pinnedDays || []).indexOf(key) >= 0) +
          '</button>' +
          '<button class="dc-del" data-act="del-card" title="删除这张便笺">' + '<svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' + '</button>' +
        '</div>' +
      '</div>' +
      '<ul class="dc-list">' + shown.map((n) => n.id === editingId ?
        ('<li class="dc-edit" data-id="' + n.id + '">' + noteEditorHtml(n) + '</li>') :
        ('<li class="' + (n.done ? 'is-done' : '') + '" data-id="' + n.id + '">' +
          (isFreeCard ? '' : '<button class="dc-dot" data-act="toggle" aria-label="完成"></button>') +
          '<span class="dc-text" contenteditable="true" spellcheck="false" data-edit="' + n.id + '"' + (isFreeCard ? ' style="-webkit-line-clamp:unset;display:block;overflow:visible;white-space:pre-wrap;font-size:12px;line-height:1.62"' : '') + '>' + esc(n.text) + '</span>' +

          (isFreeCard ? '' : '<button class="dc-rowmove" data-act="row-up" data-id="' + n.id + '" title="置顶：移到这张便笺最上面">↑</button>' +
          '<button class="dc-rowdel" data-act="del-card-row" title="删除这条">' + '<svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' + '</button>') +
        '</li>')).join('') + '</ul>' +
      (list.length > shown.length
        ? (isOpen
          ? ''
          : '<button class="dc-more" data-act="card-more" data-open="' + cardKey + '">另外 ' + (list.length - shown.length) + ' 条 · 展开</button>')
        : '') +
      (isOpen
        ? ('<div class="dc-pop" data-pop="' + cardKey + '">' +
            '<ul class="dc-pop-list">' + list.map((n, i) =>
              (n.id === editingId
                ? '<li class="dc-edit" data-id="' + n.id + '">' + noteEditorHtml(n) + '</li>'
                : '<li class="' + (n.done ? 'is-done' : '') + '" data-id="' + n.id + '">' +
                    (isFreeCard ? '' : '<span class="dc-num">' + (i + 1) + '</span>') +
                    (isFreeCard ? '' : '<button class="dc-dot" data-act="toggle" aria-label="完成"></button>') +
                    '<span class="dc-text" contenteditable="true" spellcheck="false" data-edit="' + n.id + '"' + (isFreeCard ? ' style="-webkit-line-clamp:unset;display:block;overflow:visible;white-space:pre-wrap;font-size:12px;line-height:1.68"' : '') + '>' + esc(n.text) + '</span>' +
                    (isFreeCard ? '' : '<button class="dc-rowmove" data-act="row-up" data-id="' + n.id + '" title="置顶：移到这张便笺最上面">↑</button>' +
                    '<button class="dc-rowdel" data-act="del-card-row" title="删除这条">✕</button>') +
                  '</li>')).join('') + '</ul>' +
            '<div class="dc-pop-foot">' +
              '<button class="dc-pop-add" data-act="pop-add" data-open="' + cardKey + '">＋ 加一条</button>' +
              '<button class="dc-pop-x" data-act="card-less" data-open="' + cardKey + '">收起</button>' +
            '</div>' +
          '</div>')
        : '') +
    '</article>';
  }

  /* 便笺本左侧目录（日期 / 计划）：形式参考自由便笺的列表 */
  function notebookTocHtml(mode, t, theme) {
    const isPlan = mode === 'plan';
    let items = '';
    if (isPlan) {
      const _sort = (state.theme && state.theme.tocSort) || 'edit';
      const plans = (state.plans || []).slice().sort((a, b) => {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        if (_sort === 'name') return String(String(a.text || '').split('\n')[0]).localeCompare(String(String(b.text || '').split('\n')[0]), 'zh');
        if (_sort === 'created') return a.start < b.start ? 1 : -1;
        return (b.updatedAt || 0) - (a.updatedAt || 0) || (a.start < b.start ? 1 : -1);
      });
      const active = theme.planActive || (plans[0] && plans[0].id) || '';
      items = plans.map((p) => {
        const name = String(p.text || '').split('\n')[0] || '未命名';
        return '<div class="toc-item' + (p.id === active ? ' is-on' : '') + '" data-act="toc-plan" data-id="' + p.id + '" role="button" tabindex="0">' +
          '<span class="ti-name' + (name ? '' : ' is-ph') + '" contenteditable="true" spellcheck="false" data-plan-title="' + p.id + '" data-ph="未命名计划">' + esc(name) + '</span>' +
          '<em class="ti-date">' + p.start.slice(5).replace('-', '/') + '</em>' +
        '</div>';
      }).join('');
    } else {
      const _s2 = (state.theme && state.theme.tocSort) || 'edit';
      const _dates = Array.from(new Set((state.notes || []).filter((n) => !isFreeNote(n)).map((n) => n.date)));
      const _latest = (d) => (state.notes || []).filter((n) => n.date === d).reduce((m, n) => Math.max(m, n.updatedAt || 0), 0);
      const dates = _dates.sort((a, b) => {
        if (_s2 === 'created') return a < b ? 1 : -1;
        if (_s2 === 'name') {
          const na = (state.theme.dayTitles || {})[a] || a;
          const nb = (state.theme.dayTitles || {})[b] || b;
          return String(na).localeCompare(String(nb), 'zh');
        }
        return _latest(b) - _latest(a) || (a < b ? 1 : -1);
      });
      items = dates.map((d) => {
        const custom = (state.theme.dayTitles || {})[d];
        const dd = parseDay(d);
        const label = custom || (dd.getMonth() + 1) + ' 月 ' + dd.getDate() + ' 日';
        return '<div class="toc-item' + (d === t ? ' is-on' : '') + '" data-act="toc-date" data-date="' + d + '" role="button" tabindex="0">' +
          '<span class="ti-name' + (custom ? '' : ' is-ph') + '" contenteditable="true" spellcheck="false" data-toc-title="' + d + '" data-ph="' + esc((parseDay(d).getMonth() + 1) + ' 月 ' + parseDay(d).getDate() + ' 日') + '">' + esc(custom) + '</span>' +
          '<em class="ti-date">' + d.slice(5).replace('-', '/') + '</em>' +
        '</div>';
      }).join('');
    }
    const newAct = isPlan ? 'data-act="new-plan"' : 'data-act="toc-date" data-date="' + shiftDay(todayKey(), 1) + '"';
    return '<div class="toc-top">' +
        '<button class="toc-new" ' + newAct + '>＋ 新建</button>' +
        '<button class="toc-sort" data-act="toc-sort">' +
          ({ edit: '最近编辑', created: '创建时间', name: '名称' }[(state.theme && state.theme.tocSort) || 'edit']) +
        '</button>' +
      '</div>' +
      '<div class="toc-list">' + items + '</div>';
  }

  /* 统一的筛选胶囊行：全部 / todo / 计划 / 自由 + 排序 + 计数 */
  function modePills(active, noteCount, planCount) {
    const items = [['all', '全部'], ['today', 'todo'], ['plan', '计划'], ['free', '自由']];
    return '<div class="all-tools">' +
      items.map((k) =>
        '<button class="pill' + (active === k[0] ? ' is-on' : '') + '" data-act="nb-mode" data-mode="' + k[0] + '">' + k[1] + '</button>').join('') +
      '<span class="all-sep"></span>' +
      '<button class="pill is-on" data-act="nb-mode" data-mode="' + active + '">按日期</button>' +
      '<span class="all-stat">' + (active === 'plan' ? planCount + ' 个计划' : noteCount + ' 条') + '</span>' +
    '</div>';
  }

  function notesView() {
    const themeForDate = state.theme || {};
    const t = themeForDate.pageDate || todayKey();
    const list = notesOf(t)
      .filter((n) => !isFreeNote(n))
      .filter((n) => n.date === t || !n.cardSpan)
      .map((n) => (n.date === t ? n : Object.assign({}, n, { _cont: true })));
    const done = list.filter((n) => n.done).length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    const d = parseDay(t);
    const theme = state.theme || { title: '今日 TODO', paper: '#fdfbf4', width: 'wide', mode: 'today' };
    const narrow = theme.width === 'narrow';
    const mode = theme.mode || 'today';
    const total = state.notes.length;
    const totalDone = state.notes.filter((n) => n.done).length;

    const seg = '<div class="seg">' +
      [['all', '全部'], ['today', 'TODO'], ['plan', '计划'], ['free', '自由']].map((m) =>
        '<button type="button" data-act="nb-mode" data-mode="' + m[0] + '" class="' + (mode === m[0] ? 'is-on' : '') + '">' + m[1] + '</button>').join('') +
      '</div>';

    const tools = seg +
      '<button class="btn tiny strip-btn" data-act="show-strip" title="显示 / 唤出右侧索引">' +
        '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
        '索引</button>' +
      '<button class="btn tiny" data-act="sort-mode" title="切换排序方式">' + (theme.sort === 'time' ? '按时间' : '默认排序') + '</button>' +
      '<button class="btn tiny" data-act="toggle-width" title="切换本子宽度">' + (narrow ? '窄版' : '宽版') + '</button>' +
      '<button class="btn tiny page-color" data-act="page-color"><span class="pc-dot" style="background:' + esc(theme.paper) + '"></span>页面颜色</button>' +
      '<button class="btn tiny" data-act="new-note">＋ 新建</button>';

    /* 便笺本固定为横条：一条一行，不再跟随方格开关 */
    const layoutCls = 'is-bar';
    /* 一级任务 / 二级任务：有 parent 的挂到父任务下面 */
    const kids = (pid) => list.filter((n) => n.parent === pid).sort(noteOrder);
    const tops = list.filter((n) => !n.parent || !list.some((p) => p.id === n.parent));
    const rows = [];
    tops.forEach((n) => { rows.push(n); kids(n.id).forEach((c) => rows.push(Object.assign({}, c, { _sub: true }))); });

    let head;
    let body;
    if (mode === 'free') {
      const frees = freeList();
      const active = activeFree(frees);
      head = '<div class="nb-head">' +
        '<em>free pad · 纯文本</em>' +
        '<h2 class="nb-static">自由便签</h2>' +
        '<div class="nb-stat">' + frees.length + ' 篇 · ' + String((active && active.text) || '').length + ' 字 · 自动保存</div>' +
      '</div>';
      const listHtml = frees.length
        ? frees.map((n) => {
            const name = freeName(n);
            return '<button class="fp-item' + (active && n.id === active.id ? ' is-on' : '') + '" data-act="pick-free" data-id="' + n.id + '" title="' + esc(name) + '">' +
              '<span class="fp-name">' + esc(name) + '</span>' +
              '<span class="fp-date">' + esc(String(n.date || '').slice(5).replace('-', '/')) + '</span>' +
            '</button>';
          }).join('')
        : '<p class="fp-empty">还没有自由便签，点上面「＋ 新建」。</p>';
      body = '<div class="free-wrap">' +
        '<aside class="free-side">' +
          '<div class="fp-head">' +
            '<button class="fp-new" data-act="new-free">＋ 新建</button>' +
            '<button class="fp-sort" data-act="free-sort" title="切换排序">' +
              ({ edit: '最近编辑', created: '创建时间', name: '名称' }[(state.theme && state.theme.freeSort) || 'edit']) +
            '</button>' +
          '</div>' +
          '<div class="fp-list">' + listHtml + '</div>' +
        '</aside>' +
        '<div class="free-main">' +
          (active
            ? (function () {
                const parts = String(active.text || '').split('\n');
                const titleLine = parts[0] || '';
                const restText = parts.slice(1).join('\n');
                return '<input class="fp-title" id="free-title" value="' + esc(titleLine) + '" placeholder="标题（第一行）" maxlength="60">' +
                  '<textarea class="free-pad" id="free-pad" placeholder="第二行开始写正文…">' +
                  esc(restText) + '</textarea>';
              })()
            : '<div class="fp-blank">左边选一篇，或新建一篇。</div>') +
        '</div>' +
      '</div>';
    } else if (mode === 'all' && (theme.allKind || 'all') !== 'plan') {
      const byName = theme.allBy === 'name';
      const kind = theme.allKind || 'all';
      const q = String(allQuery || '').trim().toLowerCase();
      const pool = state.notes
        .filter((n) => kind === 'all' || (n.kind || 'todo') === kind)
        .filter((n) => !q || String(n.text || '').toLowerCase().includes(q))
        .filter((n) => String(n.text || '').trim() || state.notes.some((c) => c.parent === n.id));
      const groups = {};
      pool.forEach((n) => {
        const base = byName ? (n.event || n.tag || '未分类') : n.date;
        /* 自由便签单独成卡，不算进当天的 todolist */
        const k = (kind === 'all' && (n.kind || 'todo') === 'free') ? base + '\u0001free' : base;
        (groups[k] = groups[k] || []).push(n);
      });
      const keys = Object.keys(groups).sort((a, b) => byName ? a.localeCompare(b, 'zh') : (a < b ? 1 : -1));
      head = '<div class="nb-head">' +
        '<em>all notes · ' + (byName ? '按名字' : '按日期') + '</em>' +
        '<h2 class="nb-static">所有便笺</h2>' +
        '<div class="all-tools">' +
          '<button class="pill' + (kind === 'all' ? ' is-on' : '') + '" data-act="all-kind" data-kind="all">全部</button>' +
          '<button class="pill' + (kind === 'todo' ? ' is-on' : '') + '" data-act="all-kind" data-kind="todo">todolist</button>' +
          '<button class="pill' + (kind === 'plan' ? ' is-on' : '') + '" data-act="all-kind" data-kind="plan">计划</button>' +
          '<button class="pill' + (kind === 'free' ? ' is-on' : '') + '" data-act="all-kind" data-kind="free">自由</button>' +
          '<span class="all-sep"></span>' +
          '<button class="pill' + (!byName ? ' is-on' : '') + '" data-act="all-by" data-by="date">按日期</button>' +
          '<button class="pill' + (byName ? ' is-on' : '') + '" data-act="all-by" data-by="name">按名字</button>' +
          '<input class="all-search" id="all-search" type="search" placeholder="搜索便笺…" value="' + esc(allQuery) + '" autocomplete="off">' +
          '<span class="all-stat">' + pool.length + ' 条</span>' +
        '</div>' +
      '</div>';
      body = (kind === 'all' ? planStripHtml() : '') + (keys.length
        ? '<div class="day-grid alldays">' + keys.map((k) => dayCardHtml(k, groups[k].sort(noteOrder), byName)).join('') + '</div>'
        : emptyBlock('还没有便签', '回「TODO」写一条。', '<button class="btn" data-act="nb-mode" data-mode="today">去 TODO</button>'));
    } else if (mode === 'plan' || (mode === 'all' && (theme.allKind || '') === 'plan')) {
      const allPlans = (state.plans || []).slice().sort((a, b) => {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
      });
      const activeId = (theme.planActive && allPlans.some((p) => p.id === theme.planActive))
        ? theme.planActive
        : ((allPlans[0] && allPlans[0].id) || '');
      const plans = (theme.tocOpen && mode !== 'all' && activeId) ? allPlans.filter((p) => p.id === activeId) : allPlans;
      const donePlans = allPlans.filter((p) => p.done).length;
      head = '<div class="nb-head">' +
        '<em>long-term plans · 长期计划</em>' +
        (mode === 'all' ? '' : '<button class="toc-toggle' + (theme.tocOpen ? ' is-on' : '') + '" data-act="toc-toggle" title="目录">《</button>') +
        '<h2 class="nb-static">计划</h2>' +
        '<div class="nb-stat">' + allPlans.length + ' 条 · 已完成 ' + donePlans + '</div>' +
        (mode === 'all' ? '<div class="all-tools">' +
          [['all', '全部'], ['todo', 'todolist'], ['plan', '计划'], ['free', '自由']].map((k) =>
            '<button class="pill' + (((theme.allKind || 'all') === k[0]) ? ' is-on' : '') + '" data-act="all-kind" data-kind="' + k[0] + '">' + k[1] + '</button>').join('') +
        '</div>' : '') +
      '</div>';
      body = '<div class="plan-list">' +
        (plans.length ? plans.map((p) => {
          const now = todayKey();
          const spanning = p.start <= now && now <= p.end;
          const items = Array.isArray(p.items) ? p.items : [];
          return '<div class="plan-row' + (p.done ? ' is-done' : '') + (spanning ? ' is-now' : '') + '" data-id="' + p.id + '" style="--c:' + toneColor(p.tone) + '">' +
            '<div class="plan-main">' +
              '<button class="plan-check" data-act="plan-done" aria-label="完成"></button>' +
              '<textarea class="plan-text" data-act="plan-text" rows="2" placeholder="计划内容，可以换行写">' + esc(p.text) + '</textarea>' +
              '<button class="plan-pin' + (p.pinned ? ' is-on' : '') + '" data-act="plan-pin" title="' + (p.pinned ? '取消置顶' : '置顶') + '">' +
                pinSvg(11, p.pinned) +
              '</button>' +
            '</div>' +
            (items.length
              ? '<ul class="plan-items">' + items.map((it) =>
                  '<li class="' + (it.done ? 'is-done' : '') + '" data-item="' + it.id + '">' +
                    '<button class="pi-dot" data-act="plan-item-toggle" aria-label="完成"></button>' +
                    '<span class="pi-text" contenteditable="true" spellcheck="false" data-item-edit="' + it.id + '">' + esc(it.text) + '</span>' +
                    '<button class="pi-del" data-act="plan-item-del" title="删除">✕</button>' +
                  '</li>').join('') + '</ul>'
              : '') +
            '<div class="plan-foot">' +
              '<span class="plan-span">' +
                '<input type="date" data-act="plan-start" value="' + esc(p.start) + '">' +
                '<span class="plan-arrow">→</span>' +
                '<input type="date" data-act="plan-end" value="' + esc(p.end) + '">' +
              '</span>' +
              '<button class="plan-tone" data-act="plan-tone" data-id="' + p.id + '" style="--c:' + toneColor(p.tone) + '" title="换颜色（桌面便笺同步）"></button>' +
              '<button class="row-act" data-act="plan-add-item">＋ 小任务</button>' +
              '<button class="row-act" data-act="del-plan">删除</button>' +
            '</div>' +
          '</div>';
        }).join('') : '<p class="plan-empty">还没有长期计划。长期计划会显示在日历和工牌那一页上。</p>') +
        '<button class="btn" data-act="new-plan" style="margin-top:18px">＋ 新计划</button>' +
      '</div>';
      if (mode === 'all') {
        head = allPlansHead(allPlans.length, false);
        body = planCardsHtml(allPlans);
      }
    } else {
      head = '<div class="nb-head">' +
        '<em class="nb-date" data-act="page-date" data-date="' + t + '" role="button" tabindex="0" title="点这里改这一页的日期">' +
          WD_EN[d.getDay()] + ' · ' + MO_EN[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() +
        '</em>' +
        '<button class="toc-toggle' + (theme.tocOpen ? ' is-on' : '') + '" data-act="toc-toggle" title="目录">《</button>' +
        '<button class="pt-icon" data-act="page-new" title="新建一页">＋</button>' +
        '<button class="pt-icon" data-act="page-more" data-date="' + t + '" title="更多">⋯</button>' +
        '<div class="nb-stat" data-live="nb-stat">' + list.length + ' 条 · 已完成 ' + done +
          '<span class="meter"><i style="width:' + pct + '%"></i></span>' + pct + '%</div>' +
      '</div>';
      body = '<div class="quick">' +
          '<span class="q-plus">＋</span>' +
          '<input id="quick-input" placeholder="写一条，回车就贴到本子上…" autocomplete="off">' +
          '<button class="q-more" data-act="new-note">详细…</button>' +
        '</div>' +
          (list.length
            ? (theme.hideCards
              ? '<ul class="plain-list">' + rows.map((n) =>
                  '<li class="' + (n.done ? 'is-done' : '') + (n._sub ? ' is-sub' : '') + '" data-id="' + n.id + '">' +
                    '<button class="plain-dot" data-act="toggle" aria-label="完成"></button>' +
                    '<span class="plain-text" contenteditable="true" spellcheck="false" data-edit="' + n.id + '">' + esc(n.text) + '</span>' +
                    '<button class="plain-sub" data-act="sub-add" title="加一条小任务">↳</button>' +
                  '</li>').join('') + '</ul>'
              : '<div class="notes ' + layoutCls + '">' + tops.map((n) => noteCard(n, false, false, kids(n.id))).join('') + '</div>')
            : emptyBlock('这一页还是空的', '在上面写一句，回车就贴上；或者先看看示例长什么样。',
              '<button class="btn" data-act="new-note">新建第一条</button>' +
              '<button class="btn ghost" data-act="load-sample" style="margin-left:8px">载入示例</button>')) +
        '<div class="summary">' +
          '<div class="s-head"><span class="s-label">今日小结</span><span class="s-hint">写给自己的两三句，自动保存</span></div>' +
          '<textarea id="summary-input" placeholder="今天做完的、卡住的、明天要补的…">' + esc((state.summaries || {})[t] || '') + '</textarea>' +
        '</div>';
    }

    return '<div class="view">' +
      viewTop('notebook · ' + (mode === 'free' ? '自由' : mode === 'plan' ? '计划' : mode === 'all' ? '全部' : '今日'), '便笺本', tools) +
      '<div class="nb-stage" style="--np:' + esc(theme.paper) + '">' +

      '<section class="nb' + (narrow ? ' is-narrow' : '') + (isDarkColor(theme.paper) ? ' is-dark' : '') +
        (theme.ruled === false ? '' : ' is-ruled') +
        (mode === 'free' ? ' is-free' : '') + '" style="--np:' + esc(theme.paper) + '">' +
        '<button class="nb-pin' + (theme.pinToday ? ' is-on' : '') + '" data-act="pin-page" title="' +
          (theme.pinToday ? '这张清单已钉在桌面，点一下取消' : '把这张清单钉到桌面') + '">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 3h6l-1 6 3.5 3.5H6.5L10 9 9 3z"/><path d="M12 12.5V21"/></svg>' +
        '</button>' +
        head +
        (mode === 'free' || mode === 'all'
          ? body
          : ('<div class="nb-split' + (theme.tocOpen ? ' has-toc' : '') + '">' +
              '<aside class="nb-toc">' + notebookTocHtml(mode, t, theme) + '</aside>' +
              '<div class="nb-main">' +
                (theme.tocOpen
                  ? '<input class="nb-title nb-title-main" id="nb-title" data-date="' + t + '" value="' + esc((theme.dayTitles || {})[t] || '') + '" placeholder="' + (mode === 'plan' ? '计划' : 'TODO') + '" maxlength="24" aria-label="这一页的标题，可以改">' 
                  : '') +
                body +
              '</div>' +
            '</div>')) +
      '</section>' +
      '</div>' +
    '</div>';
  }

  /* =========================================================
     8. 桌面日历
     ========================================================= */
  function calendarView(dateStr) {
    const d = parseDay(dateStr);
    const y = d.getFullYear();
    const m = d.getMonth();
    const firstOff = (new Date(y, m, 1).getDay() + 6) % 7;
    const start = new Date(y, m, 1 - firstOff);
    const tKey = todayKey();
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = ymd(cur);
      const list = notesOf(key).filter((x) => !isFreeNote(x) && x.date === key);
      const done = list.filter((n) => n.done).length;
      const cls = ['cell'];
      if (cur.getMonth() !== m) cls.push('is-out');
      if (key === tKey) cls.push('is-today');
      if (key === dateStr) cls.push('is-sel');
      if (cur.getDay() === 0 || cur.getDay() === 6) cls.push('is-weekend');
      const bars = list.slice(0, 6).map((n) => '<i class="' + (n.done ? 'on' : 'open') + '"></i>').join('') +
        plansForDay(key).slice(0, 2).map(() => '<i class="plan"></i>').join('');
      cells += '<button class="' + cls.join(' ') + '" data-act="goto-date" data-date="' + key + '">' +
        '<span class="d">' + cur.getDate() + '</span>' +
        '<span class="bars">' + bars + '</span>' +
        (list.length ? '<span class="cnum">' + done + '/' + list.length + '</span>' : '') +
      '</button>';
    }

    const list = notesOf(dateStr).filter((x) => !isFreeNote(x));
    const doneCount = list.filter((n) => n.done).length;
    const dd = parseDay(dateStr);

    return '<div class="view">' +
      viewTop('calendar · 月视图', '桌面日历',
        '<button class="btn tiny" data-act="cal-today">今天</button>') +
      '<div class="cal-wrap">' +
        '<section class="cal-block">' +
          '<div class="cal-rings">' + '<i></i>'.repeat(9) + '</div>' +
          '<div class="cal-head">' +
            '<h2 class="cal-title" data-act="cal-pick" role="button" tabindex="0" title="点这里选年月">' +
              MO_EN[m] + ' ' + y + '<em>第 ' + isoWeek(dateStr) + ' 周</em>' +
            '</h2>' +
            (calPanelYear === null ? '' :
              '<div class="cal-ym">' +
                '<div class="ym-head">' +
                  '<button class="ym-year" data-act="cal-year-pick" title="点这里直接选年份">' + calPanelYear + '年 ▾</button>' +
                  '<button data-act="cal-year" data-step="-1" aria-label="上一年">▲</button>' +
                  '<button data-act="cal-year" data-step="1" aria-label="下一年">▼</button>' +
                '</div>' +
                (calYearMode
                  ? '<div class="ym-grid ym-years">' + Array.from({ length: 12 }, (_, i) => {
                      const yy = (Math.floor(calPanelYear / 12) * 12) + i;
                      return '<button class="ym-m' + (yy === calPanelYear ? ' is-on' : '') + '" data-act="cal-year-set" data-y="' + yy + '">' + yy + '</button>';
                    }).join('') + '</div>'
                  : '<div class="ym-grid">' + Array.from({ length: 12 }, (_, i) =>
                      '<button class="ym-m' + ((i === m && calPanelYear === y) ? ' is-on' : '') + '" data-act="cal-month" data-y="' + calPanelYear + '" data-m="' + (i + 1) + '">' +
                        (i + 1) + '月' +
                      '</button>').join('') + '</div>') +
              '</div>') +
            '<div class="cal-nav">' +
              '<button data-act="cal-prev" aria-label="上个月">‹</button>' +
              '<button class="today" data-act="cal-today">今天</button>' +
              '<button data-act="cal-next" aria-label="下个月">›</button>' +
            '</div>' +
          '</div>' +
          '<div class="cal-dow">' + WD_S.map((w) => '<span>' + w + '</span>').join('') + '</div>' +
          '<div class="calgrid">' + cells + '</div>' +
        '</section>' +
        '<aside class="cal-day">' +
          '<em>' + WD[dd.getDay()] + ' · ' + pad2(dd.getMonth() + 1) + '/' + pad2(dd.getDate()) + '</em>' +
          '<h3>' + (dd.getMonth() + 1) + ' 月 ' + dd.getDate() + ' 日</h3>' +
          '<div class="dstat" data-live="dstat">' + (list.length ? '完成 ' + doneCount + ' / ' + list.length : '这天还没有便笺') + '</div>' +
          (list.length ? rowsHtml(list) : emptyBlock('空的一天', '把想做的事放到这一天。', '')) +
          (plansForDay(dateStr).length
            ? '<div class="day-plans"><span class="dp-label">计划</span>' +
                plansForDay(dateStr).map((p) =>
                  '<span class="dp' + (p.done ? ' is-done' : '') + '" data-act="open-plan" data-id="' + p.id + '" role="button" tabindex="0">' + esc(p.text || '未命名计划') + '</span>').join('') +
              '</div>'
            : '') +
          '<div style="display:flex;gap:8px;margin-top:16px">' +
            '<button class="btn tiny" data-act="new-note" data-date="' + dateStr + '">＋ 这天的便笺</button>' +
            '<button class="btn tiny ghost" data-act="goto-week" data-date="' + dateStr + '">看这一周</button>' +
          '</div>' +
        '</aside>' +
      '</div>' +
    '</div>';
  }

  function rowsHtml(list) {
    return '<ul class="rows">' + list.map((n) => {
      const meta = [];
      if (n.prio) meta.push('<span>' + n.prio + '</span>');
      if (n.tag) meta.push('<span>' + esc(n.tag) + '</span>');
      if (n.boardId) meta.push('<span>' + esc(boardName(n.boardId)) + '</span>');
      if (n.url) meta.push('<a href="' + esc(n.url) + '" data-ext target="_blank" rel="noreferrer">' + esc(truncUrl(n.url, 30)) + '</a>');
      return '<li class="row' + (n.done ? ' is-done' : '') + '" data-id="' + n.id + '" draggable="true" title="可以拖到左边日历的某一天">' +
        '<button class="rcheck" data-act="toggle" aria-label="完成"></button>' +
        '<div class="row-body">' +
          '<p class="row-text">' + (n.time ? '<span class="row-time">' + esc(n.time) + '</span>' : '') + esc(n.text) + '</p>' +
          '<div class="row-meta">' + meta.join('') + '</div>' +
        '</div>' +
        '<button class="row-act" data-act="edit">编辑</button>' +
      '</li>';
    }).join('') + '</ul>';
  }

  /* =========================================================
     9. 工牌 · 周
     ========================================================= */
  /* 日历 / 工牌上点长期计划：展开这张计划的全文和小任务 */
  function openPlanCard(id) {
    const p = (state.plans || []).find((x) => x.id === id);
    if (!p) return;
    const items = Array.isArray(p.items) ? p.items : [];
    openModal('<div class="sheet-head"><h3>长期计划</h3><button class="x" data-act="close">✕</button></div>' +
      '<div class="plan-card">' +
        '<p class="pc-text">' + esc(p.text || '未命名计划').replace(/\n/g, '<br>') + '</p>' +
        '<div class="pc-meta">' + esc(p.start) + ' → ' + esc(p.end) + (p.done ? ' · 已完成' : '') + '</div>' +
        (items.length
          ? '<ul class="plan-items">' + items.map((it) =>
              '<li class="' + (it.done ? 'is-done' : '') + '" data-item="' + it.id + '">' +
                '<button class="pi-dot" data-act="plan-item-toggle" aria-label="完成"></button>' +
                '<span class="pi-text">' + esc(it.text) + '</span>' +
              '</li>').join('') + '</ul>'
          : '') +
        '<div class="pc-foot"><button class="btn tiny" data-act="open-plan-tab">在便笺本里编辑</button></div>' +
      '</div>');
  }

  /* 收起工牌页右边的列表：先滑走再重排，避免“啪”一下消失 */
  function closeWeekSide() {
    const side = document.querySelector('.week-side');
    const wrap = document.querySelector('.badge-wrap');
    const view = document.querySelector('.view');
    if (side) side.classList.add('is-closing');
    if (wrap) wrap.classList.remove('has-side');
    if (view) view.classList.remove('has-side');
    setTimeout(() => {
      weekSel = null;
      weekPlanSel = null;
      render();
    }, 210);
  }

  function weekView(dateStr) {
    const w = weekStats(dateStr);
    const tKey = todayKey();
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(w.monday, i));
    const sel = weekSel || null;
    const planSel = weekPlanSel && (state.plans || []).some((p) => p.id === weekPlanSel) ? weekPlanSel : null;
    const sideOpen = !!(sel || planSel);
    const cols = days.map((key) => {
      const list = notesOf(key).filter((x) => !isFreeNote(x) && x.date === key);
      const d = parseDay(key);
      const minis = list.map((n) => {
        return '<button class="mini' + (n.done ? ' is-done' : '') + '" style="--c:' + toneColor(n.tone) + '"' +
          ' data-id="' + n.id + '" data-act="week-pick" data-date="' + key + '" title="在右边看这一天">' +
          '<span class="mt">' + esc(clip(n.text, 22)) + '</span>' +
          '<span class="mm">' + (n.time ? n.time + ' · ' : '') + (n.prio ? n.prio + ' · ' : '') + esc(n.event || (n.boardId ? boardName(n.boardId) : (n.tag || ''))) + '</span>' +
        '</button>';
      }).join('');
      return '<div class="wcol' + (key === tKey ? ' is-today' : '') + (key === weekSel ? ' is-picked' : '') + '">' +
        '<div class="wcol-head" data-act="week-pick" data-date="' + key + '" role="button" tabindex="0"><span class="wn">' + d.getDate() + '</span><span class="wd">' + WD_S[(d.getDay() + 6) % 7] + '</span></div>' +
        minis +
        '<button class="mini-add" data-act="new-note" data-date="' + key + '">＋ 加一条</button>' +
      '</div>';
    }).join('');

    const end = days[6];

    /* 跨天便笺：按「哪一天开的这张便笺」归组，一条带子代表一张便笺 */
    const spanGroups = {};
    (state.notes || []).forEach((n) => {
      if (!n.end || n.end <= n.date || (n.kind || 'todo') === 'free') return;
      if (n.end < days[0] || n.date > end) return;   /* 和本周没交集 */
      (spanGroups[n.date] = spanGroups[n.date] || { date: n.date, end: n.end, n: 0 }).n += 1;
      if (n.end > spanGroups[n.date].end) spanGroups[n.date].end = n.end;
    });
    const spanBars = Object.keys(spanGroups).sort().map((k) => {
      const g = spanGroups[k];
      const s1 = Math.max(0, days.indexOf(k) < 0 ? 0 : days.indexOf(k));
      let e1 = days.indexOf(g.end) < 0 ? 6 : days.indexOf(g.end);
      if (e1 < s1) e1 = 6;
      const title = (state.theme.dayTitles || {})[k] || (parseDay(k).getMonth() + 1) + ' 月 ' + parseDay(k).getDate() + ' 日';
      return '<div class="ws-bar" style="grid-column:' + (s1 + 1) + ' / ' + (e1 + 2) + '" data-act="week-pick" data-date="' + k + '" role="button" tabindex="0">' +
        '<span class="ws-name">' + esc(title) + '</span>' +
        '<span class="ws-range">' + k.slice(5).replace('-', '/') + '–' + g.end.slice(5).replace('-', '/') + ' · ' + g.n + ' 条</span>' +
      '</div>';
    }).join('');
    const spanBand = spanBars ? '<div class="week-span" title="跨天便笺：按天铺开，不在格子里重复">' + spanBars + '</div>' : '';
    const weekPlans = (state.plans || []).filter((p) => p.end >= w.monday && p.start <= end);

    return '<div class="view' + (sideOpen ? ' has-side' : '') + '">' +
      viewTop('badge · 本周', '第 ' + isoWeek(w.monday) + ' 周',
        '<button class="btn tiny" data-act="export-week">导出给 AI</button>' +
        '<button class="btn tiny" data-act="week-prev">‹ 上周</button>' +
        '<button class="btn tiny ghost" data-act="week-today">本周</button>' +
        '<button class="btn tiny" data-act="week-next">下周 ›</button>') +
      '<div class="badge-wrap' + (sideOpen ? ' has-side' : '') + '">' +
        '<div class="badge-hero">' +
          '<span class="hero-lanyard"></span>' +
          '<div class="badge-card" data-act="edit-profile" role="button" tabindex="0" title="点这里改名字和照片">' +
            avatarHtml(state.profile || {}, 'bc-avatar') +
            '<h3>' + esc((state.profile && state.profile.name) || '你的名字') + '</h3>' +
            '<div class="bc-role">' + esc((state.profile && state.profile.role) || '点这里填写职位') + '</div>' +
            '<div class="bc-week">W' + isoWeek(w.monday) + '<em>本周</em></div>' +
            '<div class="bc-sum">完成 ' + w.done + ' / ' + w.total + ' · ' + w.pct + '%</div>' +
            '<div class="bc-bar"><i style="width:' + w.pct + '%"></i></div>' +
            '<div class="bc-code"></div>' +
            '<div class="bc-id">' + esc((state.profile && state.profile.org) || 'NOTE · DESK') + '</div>' +
            '<span class="badge-edit">改名字 / 照片</span>' +
          '</div>' +
        '</div>' +
        '<section class="week-board">' +
          '<div class="week-board-head">' +
            '<h2>' + (parseDay(w.monday).getMonth() + 1) + '/' + parseDay(w.monday).getDate() + ' – ' + (parseDay(end).getMonth() + 1) + '/' + parseDay(end).getDate() + '</h2>' +
            '<span class="wb-meta">' + w.total + ' 条 · 完成率 ' + w.pct + '%</span>' +
          '</div>' +
          spanBand +
          '<div class="week-grid">' + cols + '</div>' +
          (weekPlans.length
            ? '<div class="week-plans"><span class="wp-label">长期计划</span>' +
                weekPlans.map((p) =>
                  '<span class="wp' + (p.done ? ' is-done' : '') + '" data-act="week-plan-pick" data-id="' + p.id + '" role="button" tabindex="0">' + esc(p.text || '未命名计划') +
                  '<em>' + p.start.slice(5).replace('-', '/') + '–' + p.end.slice(5).replace('-', '/') + '</em></span>').join('') +
              '</div>'
            : '') +
        '</section>' +
        (planSel ? planSideHtml(planSel) : (sel ? daySideHtml(sel) : '')) +
      '</div>' +
    '</div>';
  }

  /* =========================================================
     10. 文件夹
     ========================================================= */
  function weekMarkdown(dateStr) {
    const monday = mondayOf(dateStr || todayKey());
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
    const w = weekStats(dateStr || todayKey());
    const m0 = parseDay(monday);
    const m6 = parseDay(days[6]);
    const out = [];
    out.push('# ' + m0.getFullYear() + ' 年第 ' + isoWeek(monday) + ' 周（' +
      (m0.getMonth() + 1) + '/' + m0.getDate() + ' – ' + (m6.getMonth() + 1) + '/' + m6.getDate() + '）');
    out.push('');
    out.push('完成 ' + w.done + ' / ' + w.total + (w.total ? ' · ' + w.pct + '%' : ''));
    out.push('');
    days.forEach((key) => {
      const list = notesOf(key);
      const d = parseDay(key);
      out.push('## ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + WD[d.getDay()]);
      if (!list.length) {
        out.push('- （这天没有记录）');
      } else {
        list.forEach((n) => {
          const meta = [n.prio, n.tag, n.boardId ? boardName(n.boardId) : ''].filter(Boolean).join(' · ');
          out.push('- ' + (n.done ? '[x]' : '[ ]') + ' ' + n.text + (meta ? '（' + meta + '）' : ''));
          if (n.url) out.push('  - 链接：' + n.url);
        });
      }
      const sum = (state.summaries || {})[key];
      if (sum && String(sum).trim()) {
        out.push('');
        out.push('> 小结：' + String(sum).trim().split('\n').join('\n> '));
      }
      out.push('');
    });
    out.push('---');
    out.push('以上是我这一周的工作记录。请帮我：1) 归纳主要产出；2) 指出可能遗漏或拖延的事；3) 给出下周的优先顺序建议。');
    return out.join('\n');
  }

  function openWeekExport(dateStr) {
    const text = weekMarkdown(dateStr);
    openModal('<div class="sheet-head"><h3>本周内容 · 导出给 AI</h3><button class="x" data-act="close">✕</button></div>' +
      '<p class="export-hint">这是纯文本，可以直接粘到任何 AI 对话框里；也可以先在这里改。</p>' +
      '<textarea class="export-box" id="week-export" spellcheck="false">' + esc(text) + '</textarea>' +
      '<div class="sheet-foot"><span></span><div class="right">' +
        '<button type="button" class="btn" data-act="download-week">下载 .md</button>' +
        '<button type="button" class="btn solid" data-act="copy-week">复制</button>' +
      '</div></div>');
  }

  /* 通用色板气泡：文件夹颜色、单个板块颜色都用它 */
  function swatchPop(btn, colors, current, onPick) {
    const wasOpen = !!document.querySelector('.paper-pop');
    closeTonePop();
    if (wasOpen) return;
    const pop = document.createElement('div');
    pop.className = 'tone-pop paper-pop';
    pop.innerHTML = colors.map((c) =>
      '<button data-swatch="' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '" style="--c:' + c[0] + '"' +
      (c[0] === current ? ' class="is-on"' : '') + '></button>').join('') +
      '<label class="tone-add" title="自己调一个颜色"><input type="color" data-swatch-custom value="' + esc(current) + '"><span>＋</span></label>';
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 62, r.bottom + 10) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 300, r.left - 160)) + 'px';
    pop.addEventListener('input', (e) => {
      if (!e.target.matches('[data-swatch-custom]')) return;
      onPick(e.target.value);
    });
    pop.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-swatch]');
      if (!sw) return;
      onPick(sw.dataset.swatch);
      closeTonePop();
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.paper-pop') && !btn.contains(ev.target)) {
          closeTonePop();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  function openBoardColorPop(btn, boardId) {
    const b = findBoard(boardId);
    if (!b) return;
    swatchPop(btn, TONES.map((t) => [t[2], t[1]]), toneColor(b.tone), (hex) => {
      const hit = TONES.find((t) => t[2] === hex);
      b.tone = hit ? hit[0] : 'paper';
      commit('板块颜色已保存');
      syncNow();
    });
  }

  function openFolderColorPop(btn) {
    const cur = (state.theme && state.theme.folder) || '#f3ead9';
    swatchPop(btn, FOLDER_COLORS, cur, (hex) => {
      state.theme.folder = hex;
      persist();
      const fld = document.querySelector('.fld');
      if (fld) fld.style.setProperty('--fl', hex);
      const dot = document.querySelector('.folder-color .pc-dot');
      if (dot) dot.style.background = hex;
      toast('文件夹颜色已保存');
      syncNow();
    });
  }

  function boardsView() {
    const filtered = state.boards.filter((b) =>
      fldFilter === 'links' ? b.links.length > 0 : fldFilter === 'empty' ? b.links.length === 0 : true)
      .slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const folderColor = (state.theme && state.theme.folder) || '#f3ead9';
    const tiles = filtered.map((b) => {
      const n = Math.min(b.links.length, 3);
      const papers = n
        ? '<span class="bf-papers n' + n + '">' +
            Array.from({ length: n }, (_, i) => '<span class="psheet"><i></i><i></i><i></i></span>').join('') +
          '</span>'
        : '';
      return '<a class="btile-glass" href="#/board/' + encodeURIComponent(b.id) + '" style="--c:' + toneColor(b.tone) + '">' +
        '<span class="bf-tab"></span><span class="bf-glow"></span>' + papers +
        '<span class="bf-flap"></span>' +
        '<button class="bf-del" type="button" data-act="del-board" data-id="' + b.id + '" title="删除这个文件夹" aria-label="删除文件夹">✕</button>' +
        '<span class="bf-foot">' +
          '<span class="bf-name" data-act="edit-board" data-id="' + b.id + '" title="点这里改名字">' + esc(b.name) + '</span>' +
          '<span class="bf-count">' + b.links.length + '</span>' +
          '<button class="bf-dot" type="button" data-act="board-color" data-id="' + b.id + '" aria-label="换颜色" style="--c:' + toneColor(b.tone) + '"></button>' +
          '<button class="bf-pin' + (b.pinned ? ' is-on' : '') + '" type="button" data-act="pin-board" data-id="' + b.id + '" title="' + (b.pinned ? '已置顶，点一下取消' : '把文件夹置顶') + '" aria-label="置顶">' +
            pinSvg(10, b.pinned) +
          '</button>' +
        '</span>' +
      '</a>';
    }).join('');

    return '<div class="view">' +
      viewTop('folder · collections', '文件夹',
        '<button class="btn tiny folder-color" data-act="folder-color"><span class="pc-dot" style="background:' + esc(folderColor) + '"></span>文件夹颜色</button>' +
        '<button class="btn tiny" data-act="new-board">＋ 新板块</button>') +
      '<section class="fld" style="--fl:' + esc(folderColor) + '">' +
        '<div class="fld-tab">collections · ' + state.boards.length + ' sections</div>' +
        '<div class="fld-inner">' +
          '<div class="fld-head">' +
            '<h2>全部板块<span>⌄</span></h2>' +
            '<span class="fld-count">' + state.boards.length + ' 个 · ' + state.boards.reduce((s, b) => s + b.links.length, 0) + ' 条链接</span>' +
            '<button class="fld-color" data-act="folder-color" title="换文件夹颜色" aria-label="换文件夹颜色"><span class="pc-dot" style="background:' + esc(folderColor) + '"></span></button>' +
            '<button class="fld-add" data-act="new-board" aria-label="新建板块">＋</button>' +
          '</div>' +
          '<div class="pills">' +
            '<button class="pill' + (fldFilter === 'all' ? ' is-on' : '') + '" data-act="fld-filter" data-f="all">All</button>' +
            '<button class="pill' + (fldFilter === 'links' ? ' is-on' : '') + '" data-act="fld-filter" data-f="links">有链接</button>' +
            '<button class="pill' + (fldFilter === 'empty' ? ' is-on' : '') + '" data-act="fld-filter" data-f="empty">空板块</button>' +
          '</div>' +
          '<div class="board-grid">' + tiles + '</div>' +
          (filtered.length ? '' : emptyBlock('没有符合的板块', '换个筛选，或者新建一个。', '')) +
        '</div>' +
      '</section>' +
    '</div>';
  }

  function boardView(id) {
    const b = findBoard(id);
    if (!b) return '<div class="view">' + viewTop('folder', '找不到板块', '') + emptyBlock('这个板块不存在', '', '<a class="btn" href="#/boards">回文件夹</a>') + '</div>';
    const sorted = [...b.links].sort((x, y) => (y.pinned ? 1 : 0) - (x.pinned ? 1 : 0));
    const rows = sorted.map((l) =>
      '<div class="lwrap' + (l.pinned ? ' is-pinned' : '') + '" data-id="' + l.id + '">' +
        '<a class="lrow" href="' + esc(l.url) + '" data-ext target="_blank" rel="noopener noreferrer">' +
          '<span class="lt">' +
            '<span class="tt">' + esc(l.title) + '</span>' +
            (l.pinned ? '<span class="pin-tag">置顶</span>' : '') +
            (l.incomplete ? '<span class="badge" data-act="complete-link" data-id="' + l.id + '" data-board="' + b.id + '">链接待补全 · 已经补好了？</span>' : '') +
          '</span>' +
          '<span class="lu">' + esc(prettyUrl(l.url)) + '</span>' +
          (l.desc ? '<span class="ld">' + esc(l.desc) + '</span>' : '') +
        '</a>' +
        '<div class="link-acts">' +
          '<button class="row-act" data-act="pin-link" data-id="' + l.id + '" data-board="' + b.id + '">' + (l.pinned ? '取消置顶' : '置顶') + '</button>' +
          '<button class="row-act" data-act="edit-link" data-id="' + l.id + '" data-board="' + b.id + '">编辑</button>' +
          '<button class="row-act" data-act="del-link" data-id="' + l.id + '" data-board="' + b.id + '">删除</button>' +
        '</div>' +
      '</div>').join('');

    return '<div class="view">' +
      viewTop('folder · ' + b.links.length + ' links', b.name, '<button class="btn tiny" data-act="edit-board" data-id="' + b.id + '">名称 / 颜色</button>') +
      '<section class="fld" style="--fl:' + esc((state.theme && state.theme.folder) || '#f3ead9') + '">' +
        '<a class="fld-tab is-back" href="#/boards">← 回文件夹</a>' +
        '<div class="fld-inner">' +
          '<div class="fld-head"><h2>' + esc(b.name) + '</h2><span class="fld-count">' + esc(b.desc || '') + '</span></div>' +
          '<form class="addlink" data-board="' + b.id + '" id="addlink-form">' +
            '<input name="title" placeholder="标题" autocomplete="off">' +
            '<input name="url" placeholder="https:// 链接" autocomplete="off">' +
            '<input name="desc" placeholder="备注（可选）" autocomplete="off">' +
            '<button class="btn solid" type="button" data-act="add-link">添加</button>' +
          '</form>' +
          '<div class="lrows">' + (rows || emptyBlock('这个板块还没有链接', '把常用地址粘进来，点标题就能跳转。', '')) + '</div>' +
        '</div>' +
      '</section>' +
    '</div>';
  }

  /* =========================================================
     11. 控制台
     ========================================================= */
  /* 贴边标签条：常显 / 仅悬停 / 关闭。配置存在 bq-desk-sticky-v1，贴边窗口读的是同一份 */
  function stickyCfg() {
    try { return JSON.parse(localStorage.getItem('bq-desk-sticky-v1') || '{}'); } catch (e) { return {}; }
  }
  function stripShow() {
    const v = stickyCfg().stripShow;
    return v === 'hover' || v === 'off' ? v : 'always';
  }
  function setStripShow(v) {
    if (!window.deskApp) { toast('贴边标签条只在桌面 App 里生效'); return; }
    const c = stickyCfg();
    c.stripShow = v;
    c.open = v !== 'off';
    try { localStorage.setItem('bq-desk-sticky-v1', JSON.stringify(c)); } catch (e) { /* ignore */ }
    if (v === 'off') { if (window.deskApp.closeSticky) window.deskApp.closeSticky(); }
    else if (window.deskApp.openSticky) window.deskApp.openSticky();
    persist();
    render();
    toast(v === 'off' ? '贴边标签条已关闭' : (v === 'hover' ? '贴边标签条改为悬停显示' : '贴边标签条常显'));
  }

  function settingsView() {
    return '<div class="view">' +
      viewTop('console · 设置', '控制台', '<a class="btn tiny ghost" href="#/stage">回装置台</a>') +
      '<div class="panes">' +
        '<section class="pane dark">' +
          '<h3>存储</h3>' +
          '<p class="hint">' + (store.mode === 'local'
            ? '改动会自动写进这台设备的 localStorage，关掉再开还在。'
            : '托管页禁用了浏览器存储。<b>改动已自动同步进当前网址</b>，刷新或恢复标签页不会丢；但换设备、或重新点开旧的网址不会带过来。长期使用请打开桌面「便笺」快捷方式，或定期导出 JSON。') + '</p>' +
          '<div class="dark-stats">' +
            '<div><b>' + state.notes.length + '</b><span>便笺</span></div>' +
            '<div><b>' + state.boards.length + '</b><span>板块</span></div>' +
            '<div><b>' + state.boards.reduce((s, b) => s + b.links.length, 0) + '</b><span>链接</span></div>' +
          '</div>' +
          '<dl class="kv">' +
            '<dt>方式</dt><dd>' + (store.mode === 'local' ? 'localStorage（本机）' : '仅内存（沙箱）') + '</dd>' +
            '<dt>最近保存</dt><dd>' + relTime(state.meta.updatedAt) + '</dd>' +
          '</dl>' +
        '</section>' +
        '<section class="pane">' +
          '<h3>备份</h3>' +
          '<p class="hint">导出一份 JSON，换设备时用「导入」还原。</p>' +
          '<div class="pane-row">' +
            '<button class="btn" data-act="export">导出 JSON</button>' +
            '<button class="btn" data-act="import">导入 JSON</button>' +
            '<input type="file" id="import-file" accept="application/json,.json" hidden>' +
          '</div>' +
          '<textarea class="share-out" id="export-out" readonly placeholder="导出后内容会出现在这里，也可以直接下载"></textarea>' +
          (store.readPrev()
            ? '<p class="hint" style="margin-top:14px">上次保存前的那一份还留着（自动备份）。如果发现内容被换掉了，可以恢复它。</p>' +
              '<div class="pane-row"><button class="btn" data-act="restore-prev">恢复上一份数据</button></div>'
            : '') +
        '</section>' +
        '<section class="pane">' +
          '<h3>给同事：一人一份</h3>' +
          '<p class="hint">把这个单文件下载给对方，他双击打开就是<b>属于他自己的一份</b>：数据存在他自己的浏览器里，刷新、关掉再开都还在，别人看不到；' +
            '他也可以在里面加自己的便笺和板块网址。你们互相看不到内容，但用的是同一套工具。</p>' +
          '<div class="pane-row">' +
            '<a class="btn solid" href="bq-desk-local.html" download="便笺.html">下载本机版</a>' +
            '<button class="btn" data-act="copy-blank">复制线上空白链接</button>' +
          '</div>' +
        '</section>' +
        '<section class="pane">' +
          '<h3>分享链接</h3>' +
          '<p class="hint"><b>空白链接</b>：打开是全新的一份，没有你的便笺和网址；' +
            '<b>快照链接</b>：把你此刻的内容只读打包进去，对方能看、能导入，但不会改到你的东西。</p>' +
          '<div class="pane-row">' +
            '<button class="btn" data-act="copy-blank">复制空白链接</button>' +
            '<button class="btn solid" data-act="share-link">生成快照链接</button>' +
            '<button class="btn" data-act="copy-share">复制快照</button>' +
          '</div>' +
          '<textarea class="share-out" id="share-out" readonly placeholder="快照链接会出现在这里"></textarea>' +
          '<p class="hint" style="margin:14px 0 0">你自己那份建议用桌面上的「便笺」快捷方式：数据存在本机，关掉再开、刷新都不会丢。</p>' +
        '</section>' +
        '<section class="pane">' +
          '<h3>板块</h3>' +
          '<p class="hint">改名、换色，或者新增。</p>' +
          '<div class="pane-row">' +
            state.boards.map((b) => '<button class="btn tiny" data-act="edit-board" data-id="' + b.id + '">' +
              '<span style="width:8px;height:8px;border-radius:2px;background:' + toneColor(b.tone) + ';display:inline-block"></span>' +
              esc(b.name) + '</button>').join('') +
            '<button class="btn tiny ghost" data-act="new-board">＋ 新增</button>' +
          '</div>' +
        '</section>' +
        '<section class="pane">' +
          '<h3>便笺本外观</h3>' +
          '<p class="hint">装置台上那本便笺本：底板、松紧带（绳子）、右侧标签的颜色，以及纸面颜色。</p>' +
          '<div class="pane-row" style="margin-bottom:12px">' +
            '<span class="pane-label">底板</span>' +
            '<div class="swatch-row">' +
              boardRowHtml() +
              '<label class="sw-add" title="自己调一个底板色"><input type="color" data-custom="board" value="' + esc(boardHex()) + '"><span>＋</span></label>' +
            '</div>' +
          '</div>' +
          '<div class="pane-row" style="margin-bottom:12px">' +
            '<span class="pane-label">索引条</span>' +
            '<div class="swatch-row">' +
              '<button class="mini' + ((function(){ try { return (JSON.parse(localStorage.getItem('bq-desk-sticky-v1')||'{}').stripShow || 'always') === 'always'; } catch(e) { return true; } })() ? ' is-on' : '') + '" data-act="strip-mode" data-v="always">常显</button>' +
              '<button class="mini' + ((function(){ try { return (JSON.parse(localStorage.getItem('bq-desk-sticky-v1')||'{}').stripShow) === 'hover'; } catch(e) { return false; } })() ? ' is-on' : '') + '" data-act="strip-mode" data-v="hover">悬停显示</button>' +
            '</div>' +
          '</div>' +
          '<div class="pane-row" style="margin-bottom:12px">' +
            '<span class="pane-label">封面</span>' +
            '<div class="swatch-row">' +
              coverRowHtml() +
              '<label class="sw-add" title="自己调一个封面色"><input type="color" data-custom="cover" value="' + esc(coverHex()) + '"><span>＋</span></label>' +
            '</div>' +
          '</div>' +
          '<div class="pane-row" style="margin-bottom:12px">' +
            '<span class="pane-label">绳子</span>' +
            '<button class="btn tiny" data-act="band-color"><span class="pc-dot" style="background:' + esc((state.theme && state.theme.band) || '#89cff0') + '"></span>改颜色</button>' +
          '</div>' +
          '<div class="pane-row">' +
            '<span class="pane-label">右侧标签</span>' +
            '<button class="btn tiny" data-act="tab-color"><span class="pc-dot" style="background:' + esc((state.theme && state.theme.tab) || '#ff9fc0') + '"></span>改颜色</button>' +
          '</div>' +
        '</section>' +
        '<section class="pane">' +
        '<section class="pane">' +
          '<h3>贴边标签条</h3>' +
          '<p class="hint">屏幕右边缘那一列便签索引。打开便笺就默认显示；也可以改成鼠标悬停才出来，或直接关掉。</p>' +
          '<div class="pane-row">' +
            [['always', '常显'], ['hover', '仅悬停'], ['off', '关闭']].map((o) =>
              '<button class="btn tiny' + (stripShow() === o[0] ? ' solid' : '') + '" data-act="strip-show" data-v="' + o[0] + '">' + o[1] + '</button>').join('') +
          '</div>' +
          (window.deskApp ? '' : '<p class="hint" style="margin-top:10px">当前是网页版，这一项只在桌面 App 里生效。</p>') +
        '</section>' +
        '<section class="pane">' +
          '<h3>名片</h3>' +
          '<p class="hint">工牌上的名字、职位、照片，以及底部那行小字。留空就显示「你的名字」。</p>' +
          '<div class="pane-row">' +
            '<button class="btn" data-act="edit-profile">编辑名片</button>' +
            '<a class="btn ghost" href="#/week">看看工牌</a>' +
          '</div>' +
        '</section>' +
        '<section class="pane">' +
          '<h3>怎么用</h3>' +
          '<p class="hint">装置台左右拖动切换；点当前装置打开。<br>' +
            '本子里回车即贴一条，带 http 的会自动变成跳转；按 <code>n</code> 打开完整表单。<br>' +
            '日历点格子看当天；工牌是本周打卡；文件夹里每个板块就是一组网址。</p>' +
        '</section>' +
        '<section class="pane">' +
          '<h3>清理</h3>' +
          '<p class="hint">立刻生效，没有撤销。</p>' +
          '<div class="pane-row">' +
            '<button class="btn danger" data-act="clear-done">清空已完成</button>' +
            '<button class="btn danger" data-act="reset">恢复示例数据</button>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</div>';
  }

  /* 工牌页右边展开的那一天（和日历右边同一种列表），右上角可跳去日历 */
  function planSideHtml(id) {
    const p = (state.plans || []).find((x) => x.id === id);
    if (!p) return '';
    const items = Array.isArray(p.items) ? p.items : [];
    const doneN = items.filter((it) => it.done).length;
    const name = String(p.text || '').split('\n')[0] || '未命名计划';
    return '<aside class="cal-day week-side">' +
      '<div class="ws-head">' +
        '<em>长期计划 · ' + esc(p.start.slice(5).replace('-', '/')) + '–' + esc(p.end.slice(5).replace('-', '/')) + '</em>' +
        '<span class="ws-acts"><button class="ws-x" data-act="week-close" title="收起" aria-label="收起">✕</button></span>' +
      '</div>' +
      '<h3>' + esc(name) + '</h3>' +
      '<div class="dstat">' + (items.length ? '小任务 ' + doneN + ' / ' + items.length : '还没有小任务') + '</div>' +
      (String(p.text || '').split('\n').slice(1).join('\n').trim()
        ? '<p class="plan-desc">' + esc(String(p.text).split('\n').slice(1).join('\n')) + '</p>' : '') +
      (items.length
        ? '<ul class="plan-items">' + items.map((it) =>
            '<li class="' + (it.done ? 'is-done' : '') + '" data-item="' + it.id + '">' +
              '<button class="pi-dot" data-act="plan-item-toggle" aria-label="完成"></button>' +
              '<span class="pi-text">' + esc(it.text) + '</span>' +
            '</li>').join('') + '</ul>'
        : '') +
      '<div style="display:flex;gap:8px;margin-top:16px">' +
        '<button class="btn tiny" data-act="open-plan-tab" data-id="' + p.id + '">在便笺本里编辑</button>' +
      '</div>' +
    '</aside>';
  }

  function daySideHtml(date) {
    const list = notesOf(date).filter((n) => !isFreeNote(n));
    const done = list.filter((n) => n.done).length;
    const dd = parseDay(date);
    const plans = plansForDay(date);
    return '<aside class="cal-day week-side">' +
      '<div class="ws-head">' +
        '<em>' + WD[dd.getDay()] + ' · ' + pad2(dd.getMonth() + 1) + '/' + pad2(dd.getDate()) + '</em>' +
        '<span class="ws-acts">' +
          '<button class="btn tiny" data-act="goto-date" data-date="' + date + '" title="在日历里看这一天">日历</button>' +
          '<button class="ws-x" data-act="week-close" title="收起" aria-label="收起">✕</button>' +
        '</span>' +
      '</div>' +
      '<h3>' + (dd.getMonth() + 1) + ' 月 ' + dd.getDate() + ' 日</h3>' +
      '<div class="dstat">' + (list.length ? '完成 ' + done + ' / ' + list.length : '这天还没有便笺') + '</div>' +
      (list.length ? rowsHtml(list) : emptyBlock('空的一天', '把想做的事放到这一天。', '')) +
      (plans.length
        ? '<div class="day-plans"><span class="dp-label">计划</span>' +
            plans.map((p) => '<span class="dp' + (p.done ? ' is-done' : '') + '" data-act="open-plan" data-id="' + p.id + '" role="button" tabindex="0">' + esc(p.text || '未命名计划') + '</span>').join('') +
          '</div>'
        : '') +
      '<div style="display:flex;gap:8px;margin-top:16px">' +
        '<button class="btn tiny" data-act="new-note" data-date="' + date + '">＋ 这天的便笺</button>' +
      '</div>' +
    '</aside>';
  }

  /* =========================================================
     12. 分享快照
     ========================================================= */
  function shareView() {
    if (!shared) {
      return '<div class="view">' + viewTop('share', '分享快照', '') +
        emptyBlock('这个链接打不开', '可能被聊天工具截断了，让分享人重新生成一次。',
          '<a class="btn" href="#/stage">回装置台</a>') + '</div>';
    }
    const t = shared.notes.some((n) => n.date === todayKey())
      ? todayKey()
      : shared.notes.map((n) => n.date).sort().pop() || todayKey();
    const list = shared.notes.filter((n) => n.date === t).sort(noteOrder);
    return '<div class="view">' +
      viewTop('share · read only', '分享快照', '<button class="btn tiny" data-act="adopt-share">导入到我的</button>') +
      '<div class="banner"><strong>分享快照</strong><span>只读展示，不会影响你自己的数据。</span>' +
        '<span class="grow"></span><a class="btn tiny" href="#/stage">回装置台</a></div>' +
      '<section class="nb">' +
        '<div class="nb-head"><em>' + t + '</em><h2>' + list.length + ' 条便笺</h2></div>' +
        '<div class="notes" style="margin-top:22px">' + list.map((n) => noteCard(n, true)).join('') + '</div>' +
      '</section>' +
    '</div>';
  }

  /* =========================================================
     13. 渲染
     ========================================================= */
  let lastRouteKey = null;
  let weekSel = null;
  let weekPlanSel = null;
  let calPanelYear = null;
  let calYearMode = false;
  let allQuery = '';
  /* 钉到桌面的那张窗口：内容跟着便笺本当前这一页 */
  function pageTargetFor() {
    const m = (state.theme && state.theme.mode) || 'today';
    if (m === 'free') return (freeNoteToday(true) || {}).id || '__today__';
    if (m === 'plan') return '__plans__';
    if (m === 'all') return '__all__';
    return '__today__';
  }

  /* 就地编辑器：文本框高度跟着内容走（3 行起步，最多 260） */
  function autoGrowEditors() {
    Array.from(document.querySelectorAll('.dce-text')).forEach((ta) => {
      ta.style.height = 'auto';
      ta.style.height = Math.min(260, Math.max(72, ta.scrollHeight)) + 'px';
    });
  }

  function render() {
    const r = route();
    sortMode = (state.theme && state.theme.sort) === 'time' ? 'time' : 'default';
    const root = $('#view');
    const scroll = window.scrollY;
    let html;
    if (r.name === 'today') html = notesView();
    else if (r.name === 'calendar') html = calendarView(r.date);
    else if (r.name === 'week') html = weekView(r.date);
    else if (r.name === 'boards') html = boardsView();
    else if (r.name === 'board') html = boardView(r.id);
    else if (r.name === 'settings') html = settingsView();
    else if (r.name === 'share') html = shareView();
    else html = stageView();
    root.innerHTML = html;
    /* 同一个页面内的重新渲染（换色等）不做入场动画，避免“闪一下” */
    const routeKey = r.name + '|' + (r.date || r.id || '');
    if (routeKey === lastRouteKey) {
      const v = root.querySelector('.view');
      if (v) v.style.animation = 'none';
    }
    lastRouteKey = routeKey;

    /* 配置台只保留三块：便笺本外观 / 备份 / 怎么用 */
    if (r.name === 'settings') {
      const keep = ['外观', '备份', '怎么用', '用法', '说明', '帮助'];
      Array.from(root.querySelectorAll('.pane')).forEach((pane) => {
        const h = pane.querySelector('h3');
        const t = h ? h.textContent.trim() : '';
        if (h && !keep.some((k) => t.indexOf(k) >= 0)) pane.remove();
      });
    }
    renderTop();
    renderDock(r);
    if (r.name === 'stage') layoutStage();
    window.scrollTo(0, scroll);
    if (r.name === 'stage') window.scrollTo(0, 0);
    /* 钉在桌面时：把“当前页对应的是什么”写进数据，桌面那张便签据此切换内容 */
    if (state.theme && state.theme.pinToday && window.deskApp) {
      const t = pageTargetFor();
      if (t && state.theme.pageTarget !== t) {
        state.theme.pageTarget = t;
        store.write(state);
        if (deskChannel) deskChannel.postMessage('changed');
      }
    }
    scheduleSync();
  }

  /* 桌面上那张便笺只在“点钉子”时打开；切换页面不再自动弹出来 */
  let lastPinTarget = null;


  function renderTop() {
    const tm = $('#topmeta');
    if (!tm) return;
    tm.innerHTML = '<span class="tm-time">' + clock() + '</span>';
  }

  function renderDock(r) {
    const active = r.name === 'board' ? 'boards' : (r.name === 'stage' || r.name === 'share') ? '' : r.name;
    $('#dock').innerHTML = '<span class="dock-ind" aria-hidden="true"></span>' + DOCK_ORDER.map((key) => {
      const o = OBJECTS.find((x) => x.key === key);
      return '<a href="#/' + key + '" class="' + (key === active ? 'is-on' : '') + '" aria-label="' + o.name + '" title="' + o.name + '">' +
        ICONS[key] +
      '</a>';
    }).join('');
    requestAnimationFrame(moveDockIndicator);
  }

  function moveDockIndicator() {
    const dock = $('#dock');
    if (!dock) return;
    const ind = dock.querySelector('.dock-ind');
    const link = dock.querySelector('a.is-on');
    if (!ind) return;
    if (!link) { ind.style.opacity = '0'; return; }
    ind.style.opacity = '1';
    ind.style.width = link.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + link.offsetLeft + 'px)';
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function openUrl(url) {
    if (!isHttp(url)) { toast('这条还没有链接'); return; }
    /* 用真实 <a target="_blank"> 触发，沙箱里也比 window.open 稳 */
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.position = 'fixed';
    a.style.top = '-1000px';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* =========================================================
     14. 数据操作
     ========================================================= */
  function toggleNote(id) {
    const n = findNote(id);
    if (!n) return;
    n.done = !n.done;
    n.doneAt = n.done ? new Date().toISOString() : null;
    persist();
    /* 原地划线，不重排、不重绘 */
    paintToggle(n);
    syncNow();
  }

  /* 就地更新，不整页重绘，所以没有"刷新一下"的感觉 */
  function paintToggle(n) {
    const card = document.querySelector('.ncard[data-id="' + n.id + '"]');
    if (card) {
      card.classList.toggle('is-done', n.done);
      const btn = card.querySelector('.n-check');
      if (btn) btn.textContent = n.done ? '已完成' : '标记完成';
    }
    const li = document.querySelector('.daycard li[data-id="' + n.id + '"]');
    if (li) li.classList.toggle('is-done', n.done);
    const row = document.querySelector('.row[data-id="' + n.id + '"]');
    if (row) row.classList.toggle('is-done', n.done);
    const mini = document.querySelector('.mini[data-id="' + n.id + '"]');
    if (mini) mini.classList.toggle('is-done', n.done);
    refreshCounters(n.date);
  }

  function refreshCounters(date) {
    const list = notesOf(date);
    const done = list.filter((x) => x.done).length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    const nb = document.querySelector('[data-live="nb-stat"]');
    if (nb) nb.innerHTML = list.length + ' 条 · 已完成 ' + done + '<span class="meter"><i style="width:' + pct + '%"></i></span>' + pct + '%';
    const ds = document.querySelector('[data-live="dstat"]');
    if (ds) ds.textContent = list.length ? '完成 ' + done + ' / ' + list.length : '这天还没有便笺';
    const cell = document.querySelector('.cell[data-date="' + date + '"]');
    if (cell) {
      const bars = cell.querySelector('.bars');
      if (bars) bars.innerHTML = list.slice(0, 6).map((x) => '<i class="' + (x.done ? 'on' : 'open') + '"></i>').join('');
      const num = cell.querySelector('.cnum');
      if (num) num.textContent = list.length ? done + '/' + list.length : '';
    }
  }

  /* 页面（便笺纸）颜色面板 */
  function applyPaper() {
    const nb = document.querySelector('.nb');
    if (!nb) return;
    const paper = (state.theme && state.theme.paper) || '#fdfbf4';
    nb.style.setProperty('--np', paper);
    nb.classList.toggle('is-dark', isDarkColor(paper));
    const dot = document.querySelector('.page-color .pc-dot');
    if (dot) dot.style.background = paper;
  }

  function openPaperPop(btn) {
    const wasOpen = !!document.querySelector('.paper-pop');
    closeTonePop();
    if (wasOpen) return;
    const theme = state.theme || {};
    const cur = theme.paper || '#ffffff';
    const pop = document.createElement('div');
    pop.className = 'paper-pop';
    pop.innerHTML =
      '<div class="pop-title">页面颜色</div>' +
      '<div class="pop-swatches">' + PAPERS.map((p) =>
        '<button data-paper="' + p[0] + '" title="' + p[1] + '" aria-label="' + p[1] + '" style="--c:' + p[0] + '"' +
        (p[0] === cur ? ' class="is-on"' : '') + '></button>').join('') +
        '<label class="sw-add" title="自己调一个纸色"><input type="color" data-custom="paper" value="' + esc(cur) + '"><span>＋</span></label>' +
      '</div>' +
      '<div class="pop-row"><span>线条</span>' +
        '<button class="mini' + (theme.ruled === false ? ' is-on' : '') + '" data-ruled="0">无线</button>' +
        '<button class="mini' + (theme.ruled !== false ? ' is-on' : '') + '" data-ruled="1">横线</button>' +
      '</div>' +
      '<div class="pop-row"><span>便签</span>' +
        '<button class="mini' + (!theme.hideCards ? ' is-on' : '') + '" data-cards="1">一条条</button>' +
        '<button class="mini' + (theme.hideCards ? ' is-on' : '') + '" data-cards="0">隐藏</button>' +
      '</div>' +
      '';    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 200, r.bottom + 10) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 280, r.right - 244)) + 'px';
    pop.addEventListener('input', (e) => {
      const picker = e.target.closest('[data-custom]');
      if (!picker) return;
      if (picker.dataset.custom === 'paper') {
        state.theme.paper = picker.value;
        persist();
        applyPaper();
        syncNow();
      } else {
        state.theme.cover = picker.value;
        persist();
        render();
        syncNow();
      }
    });
    pop.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-paper]');
      if (sw) {
        state.theme.paper = sw.dataset.paper;
        persist();
        applyPaper();
        syncNow();
        Array.from(pop.querySelectorAll('[data-paper]')).forEach((b) => b.classList.toggle('is-on', b === sw));
        return;
      }
      const lay = e.target.closest('[data-layout]');
      if (lay) {
        state.theme.layout = lay.dataset.layout;
        persist();
        closeTonePop();
        render();
        syncNow();
        return;
      }
      const rul = e.target.closest('[data-ruled]');
      if (rul) {
        state.theme.ruled = rul.dataset.ruled === '1';
        persist();
        closeTonePop();
        render();
        syncNow();
        return;
      }
      const cd = e.target.closest('[data-cards]');
      if (cd) {
        state.theme.hideCards = cd.dataset.cards === '0';
        persist();
        closeTonePop();
        render();
        syncNow();
        return;
      }
      const bv = e.target.closest('[data-board]');
      if (bv) {
        state.theme.board = bv.dataset.board === 'auto' ? null : bv.dataset.board;
        persist();
        closeTonePop();
        render();
        syncNow();
        return;
      }
      const cv = e.target.closest('[data-cover]');
      if (cv) {
        state.theme.cover = cv.dataset.cover === 'auto' ? null : cv.dataset.cover;
        persist();
        closeTonePop();
        render();
        syncNow();
      }
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.paper-pop') && !btn.contains(ev.target)) {
          closeTonePop();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  /* 便笺配色小面板 */
  function closeTonePop() {
    Array.from(document.querySelectorAll('.tone-pop, .paper-pop')).forEach((el) => el.remove());
  }
  function openTonePop(btn, id) {
    const n = findNote(id);
    if (!n) return;
    const wasOpen = !!document.querySelector('.tone-pop');
    closeTonePop();
    if (wasOpen) return;
    const pop = document.createElement('div');
    pop.className = 'tone-pop';
    const cur = n.tone || 'paper';
    pop.innerHTML = TONES.map((t) =>
      '<button data-tone="' + t[0] + '" title="' + t[1] + '" aria-label="' + t[1] + '"' +
      ' style="--c:' + t[2] + '"' + (t[0] === cur ? ' class="is-on"' : '') + '></button>').join('') +
      '<label class="tone-add" title="自己调一个颜色"><input type="color" data-tone-custom value="' +
        (isHexColor(cur) ? cur : toneColor(cur)) + '"><span>＋</span></label>';
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 60, r.bottom + 10) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 250, r.left - 96)) + 'px';
    pop.addEventListener('input', (e) => {
      if (!e.target.matches('[data-tone-custom]')) return;
      n.tone = e.target.value;
      persist();
      const card = document.querySelector('.ncard[data-id="' + id + '"]');
      if (card) card.style.setProperty('--c', toneColor(n.tone));
    });
    pop.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-tone]');
      if (!sw) return;
      n.tone = sw.dataset.tone;
      persist();
      const card = document.querySelector('.ncard[data-id="' + id + '"]');
      if (card) card.style.setProperty('--c', toneColor(n.tone));
      closeTonePop();
      toast('颜色已保存');
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.tone-pop') && !ev.target.closest('[data-act="tone"]')) {
          closeTonePop();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  /* 页码弹窗：new = 新建一页（选一个日期）；range = 改这一页的起止日期 */
  function openPageDatePop(btn, kind, date) {
    Array.from(document.querySelectorAll('.date-pop')).forEach((x) => x.remove());
    const ids = (state.notes || []).filter((n) => n.date === date).map((n) => n.id);
    const curEnd = (state.notes || []).filter((n) => n.date === date && n.end).map((n) => n.end).sort().pop() || '';
    const pop = document.createElement('div');
    pop.className = 'date-pop';
    pop.innerHTML = kind === 'new'
      ? '<label>新建一页</label>' +
        '<div class="dp-row"><input type="date" data-dp-start value="' + esc(shiftDay(todayKey(), 1)) + '"></div>' +
        '<div class="dp-foot"><button class="dp-cancel">取消</button><button class="dp-ok">建这一页</button></div>'
      : '<label>这一页的日期</label>' +
        '<div class="dp-row"><input type="date" data-dp-start value="' + esc(date) + '">' +
        '<span>→</span><input type="date" data-dp-end value="' + esc(curEnd) + '" title="结束日期（可不填）"></div>' +
        '<div class="dp-foot"><button class="dp-cancel">取消</button><button class="dp-ok">应用</button></div>';
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 150, r.bottom + 8) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 250, r.left)) + 'px';
    pop.addEventListener('click', (e) => {
      if (e.target.closest('.dp-cancel')) { pop.remove(); return; }
      if (!e.target.closest('.dp-ok')) return;
      const dv = pop.querySelector('[data-dp-start]').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { toast('先选一个日期'); return; }
      if (kind === 'new') {
        state.theme.pageDate = dv;
        state.theme.tocOpen = true;
        pop.remove();
        persist(); render();
        toast('已新建 ' + dv.slice(5).replace('-', '/') + ' 这一页');
        return;
      }
      const ev = pop.querySelector('[data-dp-end]');
      const endV = ev ? ev.value : '';
      const endOk = /^\d{4}-\d{2}-\d{2}$/.test(endV) && endV > dv ? endV : '';
      ids.forEach((id) => { const x = findNote(id); if (x) { x.date = dv; x.end = endOk; x.cardSpan = !!endOk; } });
      state.theme.pageDate = dv;
      pop.remove();
      persist(); syncNow(); render();
      toast('这一页已改到 ' + dv.slice(5).replace('-', '/') + (endOk ? ' — ' + endOk.slice(5).replace('-', '/') : ''));
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.date-pop') && !ev.target.closest('[data-act="page-more"]')) {
          pop.remove();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  function openCardDatePop(btn) {
    const ids = String(btn.dataset.ids || '').split(',').filter(Boolean);
    if (!ids.length) return;
    const wasOpen = !!document.querySelector('.date-pop');
    Array.from(document.querySelectorAll('.date-pop')).forEach((x) => x.remove());
    if (wasOpen) return;
    const pop = document.createElement('div');
    pop.className = 'date-pop';
    pop.innerHTML =
      '<label>整张便笺日期</label>' +
      '<div class="dp-row"><input type="date" data-dp-start value="' + esc(btn.dataset.start || '') + '">' +
      '<span>→</span><input type="date" data-dp-end value="' + esc(btn.dataset.end || '') + '" title="结束日期（可不填）"></div>' +
      '<div class="dp-foot"><button class="dp-cancel">取消</button><button class="dp-ok">应用</button></div>';
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 140, r.bottom + 8) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 250, r.left - 10)) + 'px';
    pop.addEventListener('click', (e) => {
      if (e.target.closest('.dp-cancel')) { pop.remove(); return; }
      if (!e.target.closest('.dp-ok')) return;
      const dv = pop.querySelector('[data-dp-start]').value;
      const ev = pop.querySelector('[data-dp-end]').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { toast('先选一个日期'); return; }
      const endOk = /^\d{4}-\d{2}-\d{2}$/.test(ev) && ev > dv ? ev : '';
      ids.forEach((id) => { const x = findNote(id); if (x) { x.date = dv; x.end = endOk; x.cardSpan = !!endOk; } });
      pop.remove();
      commit('整张便笺已改到 ' + dv.slice(5).replace('-', '/') + (endOk ? ' — ' + endOk.slice(5).replace('-', '/') : ''));
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.date-pop') && !ev.target.closest('[data-act="card-date"]')) {
          pop.remove();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  /* 便笺设置弹窗：日期 / 类型 / 颜色 */
  function openCardSettings(host) {
    const ids = (host.dataset.group || '').split(',').filter(Boolean);
    const items = ids.map(findNote).filter(Boolean);
    if (!items.length) return;
    const first = items[0];
    const isFree = items.some((n) => (n.kind || 'todo') === 'free');
    const endVal = (items.find((n) => n.end) || {}).end || '';
    const curTone = first.tone || 'paper';

    const back = document.createElement('div');
    back.className = 'cs-pop';
    back.innerHTML =
      '<div class="cs-card">' +
        '<div class="cs-head"><b>这张便笺</b><button class="cs-x" data-cs="cancel">✕</button></div>' +
        '<div class="cs-row"><span class="cs-label">日期</span>' +
          '<input type="date" data-cs="start" value="' + esc(first.date || '') + '">' +
          '<span class="cs-arrow">→</span>' +
          '<input type="date" data-cs="end" value="' + esc(endVal) + '" title="结束日期（可不填）">' +
        '</div>' +
        '<div class="cs-row"><span class="cs-label">类型</span>' +
          '<button class="cs-seg' + (isFree ? '' : ' is-on') + '" data-cs="kind" data-kind="todo">TODO</button>' +
          '<button class="cs-seg' + (isFree ? ' is-on' : '') + '" data-cs="kind" data-kind="free">自由</button>' +
        '</div>' +
        '<div class="cs-row cs-colors"><span class="cs-label">颜色</span>' +
          '<div class="cs-swatches">' + TONES.map((t) =>
            '<button class="cs-sw' + ((t[0] === curTone) ? ' is-on' : '') + '" data-cs="tone" data-tone="' + t[0] +
            '" title="' + t[1] + '" style="--c:' + t[2] + '"></button>').join('') +
          '</div>' +
        '</div>' +
        '<div class="cs-foot"><button class="cs-cancel" data-cs="cancel">取消</button><button class="cs-ok" data-cs="ok">应用</button></div>' +
      '</div>';
    document.body.appendChild(back);
    const anchor = document.querySelector('.daycard[data-id="' + (host.dataset.id || '') + '"] .dc-kebab') || host;
    const ar = anchor.getBoundingClientRect();
    back.style.top = Math.min(window.innerHeight - back.offsetHeight - 12, ar.bottom + 8) + 'px';
    back.style.left = Math.max(10, Math.min(window.innerWidth - back.offsetWidth - 12, ar.right - back.offsetWidth)) + 'px';
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.cs-pop') && !ev.target.closest('[data-act="card-menu"]')) {
          back.remove();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);

    let kind = isFree ? 'free' : 'todo';
    let tone = curTone;
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-cs="cancel"]')) { back.remove(); return; }
      const kindBtn = e.target.closest('[data-cs="kind"]');
      if (kindBtn) {
        kind = kindBtn.dataset.kind;
        Array.from(back.querySelectorAll('[data-cs="kind"]')).forEach((b) => b.classList.toggle('is-on', b.dataset.kind === kind));
        return;
      }
      const sw = e.target.closest('[data-cs="tone"]');
      if (sw) {
        tone = sw.dataset.tone;
        Array.from(back.querySelectorAll('[data-cs="tone"]')).forEach((b) => b.classList.toggle('is-on', b.dataset.tone === tone));
        return;
      }
      if (!e.target.closest('[data-cs="ok"]')) return;
      const dv = back.querySelector('[data-cs="start"]').value;
      const ev = back.querySelector('[data-cs="end"]').value;
      const endOk = /^\d{4}-\d{2}-\d{2}$/.test(ev) && ev > dv ? ev : '';
      items.forEach((n) => {
        n.kind = kind;
        n.tone = tone;
        if (/^\d{4}-\d{2}-\d{2}$/.test(dv)) n.date = dv;
        n.end = endOk;
      });
      back.remove();
      persist();
      syncNow();
      render();
      toast('这张便笺已更新');
    });
  }

  /* 整张便笺换色：一次改这张卡里的所有便笺 */
  function openNoteTonePop(btn, firstId, ids) {
    const first = findNote(firstId);
    if (!first) return;
    const wasOpen = !!document.querySelector('.tone-pop');
    closeTonePop();
    if (wasOpen) return;
    const pop = document.createElement('div');
    pop.className = 'tone-pop';
    const cur = first.tone || 'paper';
    pop.innerHTML = TONES.map((t) =>
      '<button data-tone="' + t[0] + '" title="' + t[1] + '" aria-label="' + t[1] + '"' +
      ' style="--c:' + t[2] + '"' + (t[0] === cur ? ' class="is-on"' : '') + '></button>').join('');
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 60, r.bottom + 8) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 250, r.left - 96)) + 'px';
    pop.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-tone]');
      if (!sw) return;
      (ids || [firstId]).forEach((id) => { const x = findNote(id); if (x) x.tone = sw.dataset.tone; });
      closeTonePop();
      persist();
      syncNow();
      render();
      toast('这张便笺的颜色已改');
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.tone-pop') && !ev.target.closest('[data-cm]')) {
          closeTonePop();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  function openPlanTonePop(btn, id) {
    const p = (state.plans || []).find((x) => x.id === id);
    if (!p) return;
    const wasOpen = !!document.querySelector('.tone-pop');
    closeTonePop();
    if (wasOpen) return;
    const pop = document.createElement('div');
    pop.className = 'tone-pop';
    const cur = p.tone || 'sand';
    pop.innerHTML = TONES.map((t) =>
      '<button data-ptone="' + t[0] + '" title="' + t[1] + '" aria-label="' + t[1] + '"' +
      ' style="--c:' + t[2] + '"' + (t[0] === cur ? ' class="is-on"' : '') + '></button>').join('') +
      '<label class="tone-add" title="自己调一个颜色"><input type="color" data-ptone-custom value="' +
        (isHexColor(cur) ? cur : toneColor(cur)) + '"><span>＋</span></label>';
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 60, r.bottom + 10) + 'px';
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 250, r.left - 96)) + 'px';
    const paint = () => {
      Array.from(document.querySelectorAll('[data-act="plan-tone"][data-id="' + id + '"]')).forEach((el) => {
        el.style.setProperty('--c', toneColor(p.tone));
      });
      Array.from(document.querySelectorAll('.plan-row[data-id="' + id + '"], .plan-card[data-id="' + id + '"]')).forEach((el) => {
        el.style.setProperty('--c', toneColor(p.tone));
      });
    };
    pop.addEventListener('input', (e) => {
      if (!e.target.matches('[data-ptone-custom]')) return;
      p.tone = e.target.value;
      persist();
      paint();
    });
    pop.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-ptone]');
      if (!sw) return;
      p.tone = sw.dataset.ptone;
      persist();
      paint();
      closeTonePop();
      toast('计划颜色已保存');
    });
    setTimeout(() => {
      document.addEventListener('click', function onDoc(ev) {
        if (!ev.target.closest('.tone-pop') && !ev.target.closest('[data-act="plan-tone"]')) {
          closeTonePop();
          document.removeEventListener('click', onDoc);
        }
      });
    }, 0);
  }

  function quickAdd(raw) {
    const text = String(raw || '').trim();
    if (!text) return;
    const m = text.match(/https?:\/\/\S+/i);
    const url = m ? m[0] : '';
    const rest = url ? text.replace(url, '').replace(/^[\s:：\-—,，、]+/, '').trim() : text;
    state.notes.push({
      id: uid('n'),
      text: rest || truncUrl(url, 34),
      url: url,
      incomplete: false,
      tag: '短期任务',
      prio: '',
      boardId: '',
      tone: 'paper',
      date: todayKey(),
      done: false,
      doneAt: null,
      order: state.notes.length
    });
    commit('贴好了');
  }

  function moveNoteDate(id, date) {
    const n = findNote(id);
    if (!n || n.date === date) return;
    n.date = date;
    const d = parseDay(date);
    commit('已移到 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日');
    syncNow();
  }

  function moveNote(dragIdValue, targetId) {
    const a = findNote(dragIdValue);
    const b = findNote(targetId);
    if (!a || !b || a.date !== b.date) return;
    state.notes.splice(state.notes.indexOf(a), 1);
    state.notes.splice(state.notes.indexOf(b), 0, a);
    state.notes.forEach((n, i) => { n.order = i; });
    commit('顺序已保存');
  }

  /* ---------- 弹窗 ---------- */
  let lastPoint = null;
  document.addEventListener('mousedown', (e) => { lastPoint = { x: e.clientX, y: e.clientY }; }, true);
  function openModal(html, opts) {
    $('#modal-root').innerHTML = '<div class="modal" data-modal><div class="sheet-modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    if (opts && opts.anchor && lastPoint) {
      const box = $('#modal-root').querySelector('.sheet-modal');
      if (box) {
        const w = 430;
        const left = Math.max(16, Math.min(window.innerWidth - w - 16, lastPoint.x - w / 2));
        const top = Math.max(72, Math.min(window.innerHeight - 240, lastPoint.y - 60));
        box.style.position = 'absolute';
        box.style.width = w + 'px';
        box.style.left = left + 'px';
        box.style.top = top + 'px';
        const m = $('#modal-root').querySelector('.modal');
        if (m) m.classList.add('is-anchored');
      }
    }
    if (opts && opts.focus) {
      const el = $(opts.focus);
      if (el) setTimeout(() => el.focus(), 40);
    }
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  function confirmModal(text, okLabel, onOk) {
    openModal('<div class="sheet-head"><h3>确认一下</h3><button class="x" data-act="close">✕</button></div>' +
      '<p style="font-size:13px;line-height:1.7;color:#3a3a42;margin:0">' + esc(text) + '</p>' +
      '<div class="sheet-foot"><span></span><div class="right">' +
        '<button class="btn" data-act="close">取消</button>' +
        '<button class="btn solid" data-act="confirm-ok">' + esc(okLabel || '确定') + '</button>' +
      '</div></div>');
    const ok = $('[data-act="confirm-ok"]');
    if (ok) ok.addEventListener('click', () => { closeModal(); onOk(); }, { once: true });
  }

  function boardOptions(selected) {
    return '<option value="">（不归属板块）</option>' + state.boards.map((b) =>
      '<option value="' + b.id + '"' + (b.id === selected ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');
  }
  function prioOptions(selected) {
    return ['', 'P0', 'P1', 'P2'].map((p) =>
      '<option value="' + p + '"' + (p === selected ? ' selected' : '') + '>' + (p || '无') + '</option>').join('');
  }
  function toneButtons(selected) {
    return TONES.map((t) =>
      '<button type="button" class="tone' + (t[0] === selected ? ' is-on' : '') + '" data-tone="' + t[0] + '" title="' + t[1] + '" style="background:' + t[2] + '"></button>').join('');
  }

  function openNoteModal(id, preset) {
    const n = id ? findNote(id) : null;
    const v = n || {
      text: '', url: '', tag: '短期任务', prio: '', boardId: '', event: '', time: '',
      date: (preset && preset.date) || todayKey(), tone: ''
    };
    formTone = v.tone || '';
    openModal('<div class="sheet-head"><h3>' + (n ? '编辑便笺' : '新建便笺') + '</h3><button class="x" data-act="close">✕</button></div>' +
      '<form id="note-form" data-id="' + (n ? n.id : '') + '">' +
        '<label class="field"><span>事项</span><textarea name="text" placeholder="写清楚要做什么…">' + esc(v.text) + '</textarea></label>' +
        '<label class="field"><span>链接（可选）</span><input name="url" value="' + esc(v.url) + '" placeholder="https://" autocomplete="off"></label>' +
        '<div class="field-row four">' +
          '<label class="field"><span>具体事件</span><input name="event" value="' + esc(v.event) + '" placeholder="比如：AI 视频审核" autocomplete="off"></label>' +
          '<label class="field"><span>时间（可选）</span><input type="time" name="time" value="' + esc(v.time) + '"></label>' +
          '<label class="field"><span>日期</span><input type="date" name="date" value="' + esc(v.date) + '"></label>' +
          '<label class="field"><span>优先级</span><select name="prio">' + prioOptions(v.prio) + '</select></label>' +
        '</div>' +
        '<input type="hidden" name="boardId" value="' + esc(v.boardId) + '">' +
        '<label class="field"><span>标签</span><input name="tag" value="' + esc(v.tag) + '" placeholder="短期任务 / 长期任务 / 交接" list="tag-options" autocomplete="off">' +
          '<datalist id="tag-options"><option>短期任务</option><option>长期任务</option><option>交接</option></datalist></label>' +
        '<div class="field"><span>便笺颜色</span><div class="tones" data-tones>' + toneButtons(v.tone) + '</div></div>' +
        '<div class="sheet-foot">' +
          (n ? '<button type="button" class="btn tiny danger" data-act="del-note" data-id="' + n.id + '">删除</button>' : '<span></span>') +
          '<div class="right"><button type="button" class="btn" data-act="close">取消</button>' +
          '<button type="button" class="btn solid" data-act="save-note">保存</button></div>' +
        '</div>' +
      '</form>', { focus: '#note-form textarea', anchor: true });
  }

  function saveNoteForm(form) {
    const f = form.elements;
    const id = form.dataset.id;
    const data = {
      text: (f.text.value || '').trim(),
      url: (f.url.value || '').trim(),
      boardId: f.boardId ? f.boardId.value : '',
      event: (f.event.value || '').trim(),
      time: f.time.value || '',
      prio: f.prio.value,
      date: f.date.value || todayKey(),
      tag: (f.tag.value || '').trim(),
      tone: formTone
    };
    if (!data.text) { toast('事项不能为空'); f.text.focus(); return; }
    if (data.url && !isHttp(data.url)) data.url = 'https://' + data.url.replace(/^\/+/, '');
    if (id) {
      const n = findNote(id);
      if (!n) return;
      const urlChanged = n.url !== data.url;
      Object.assign(n, data);
      if (urlChanged) n.incomplete = false;
    } else {
      state.notes.push(Object.assign({ id: uid('n'), incomplete: false, done: false, doneAt: null, order: state.notes.length }, data));
    }
    /* 先给个"已保存 ✓"的实感，再关窗；托管页立刻把状态写进网址，避免刷新丢 */
    flashSave(form, 'save-note');
    setTimeout(() => {
      closeModal();
      commit('已保存');
      syncNow();
    }, 240);
  }

  function flashSave(form, act, label) {
    const btn = form.querySelector('[data-act="' + act + '"]');
    if (!btn) return;
    const original = label || '保存';
    btn.textContent = '已保存 ✓';
    btn.disabled = true;
    setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1400);
  }

  function saveLinkForm(form) {
    const f = form.elements;
    const b = findBoard(form.dataset.board);
    if (!b) return;
    const url = (f.url.value || '').trim();
    if (!url) { toast('链接不能为空'); return; }
    const clean = isHttp(url) ? url : 'https://' + url.replace(/^\/+/, '');
    const title = (f.title.value || '').trim() || truncUrl(clean, 26);
    const desc = (f.desc.value || '').trim();
    if (form.dataset.id) {
      const l = b.links.find((x) => x.id === form.dataset.id);
      if (l) Object.assign(l, { title: title, url: clean, desc: desc, incomplete: false });
    } else {
      b.links.push({ id: uid('l'), title: title, url: clean, desc: desc, incomplete: false, pinned: false });
    }
    flashSave(form, 'save-link');
    setTimeout(() => {
      closeModal();
      commit('已保存链接');
      syncNow();
    }, 240);
  }

  function saveBoardForm(form) {
    const f = form.elements;
    const name = (f.name.value || '').trim();
    if (!name) { toast('板块需要一个名字'); return; }
    const desc = (f.desc.value || '').trim();
    if (form.dataset.id) {
      const b = findBoard(form.dataset.id);
      if (b) Object.assign(b, { name: name, desc: desc, tone: formTone || b.tone });
    } else {
      state.boards.push({ id: uid('b'), name: name, desc: desc, tone: formTone || 'sand', links: [] });
    }
    flashSave(form, 'save-board');
    setTimeout(() => {
      closeModal();
      commit('已保存板块');
      syncNow();
    }, 240);
  }

  function addLinkForm(form) {
    const f = form.elements;
    const b = findBoard(form.dataset.board);
    if (!b) return;
    const url = (f.url.value || '').trim();
    if (!url) { toast('链接不能为空'); return; }
    b.links.push({
      id: uid('l'),
      title: (f.title.value || '').trim() || truncUrl(url, 26),
      url: isHttp(url) ? url : 'https://' + url.replace(/^\/+/, ''),
      desc: (f.desc.value || '').trim(),
      incomplete: false,
      pinned: false
    });
    form.reset();
    commit('已添加链接');
    syncNow();
  }

  function openLinkModal(boardId, linkId) {
    const b = findBoard(boardId);
    if (!b) return;
    const l = linkId ? b.links.find((x) => x.id === linkId) : null;
    const v = l || { title: '', url: '', desc: '' };
    openModal('<div class="sheet-head"><h3>' + (l ? '编辑链接' : '添加链接') + '</h3><button class="x" data-act="close">✕</button></div>' +
      '<form id="link-form" data-board="' + b.id + '" data-id="' + (l ? l.id : '') + '">' +
        '<label class="field"><span>标题</span><input name="title" value="' + esc(v.title) + '" placeholder="巡检表" autocomplete="off"></label>' +
        '<label class="field"><span>链接</span><input name="url" value="' + esc(v.url) + '" placeholder="https://" autocomplete="off"></label>' +
        '<label class="field"><span>备注</span><input name="desc" value="' + esc(v.desc) + '" placeholder="可选" autocomplete="off"></label>' +
        '<div class="sheet-foot">' +
          (l ? '<button type="button" class="btn tiny danger" data-act="del-link" data-id="' + l.id + '" data-board="' + b.id + '">删除</button>' : '<span></span>') +
          '<div class="right"><button type="button" class="btn" data-act="close">取消</button>' +
          '<button type="button" class="btn solid" data-act="save-link">保存</button></div>' +
        '</div>' +
      '</form>', { focus: '#link-form input[name="title"]' });
  }

  function openBoardModal(id) {
    const b = id ? findBoard(id) : null;
    const v = b || { name: '', desc: '', tone: 'sand' };
    formTone = v.tone || 'sand';
    openModal('<div class="sheet-head"><h3>' + (b ? '板块设置' : '新建板块') + '</h3><button class="x" data-act="close">✕</button></div>' +
      '<form id="board-form" data-id="' + (b ? b.id : '') + '">' +
        '<label class="field"><span>名称</span><input name="name" value="' + esc(v.name) + '" placeholder="比如：多语种" autocomplete="off"></label>' +
        '<label class="field"><span>一句话说明</span><input name="desc" value="' + esc(v.desc) + '" placeholder="可选" autocomplete="off"></label>' +
        '<div class="field"><span>颜色</span><div class="tones" data-tones>' + toneButtons(v.tone) + '</div></div>' +
        '<div class="sheet-foot"><span></span><div class="right">' +
          (b ? '<button type="button" class="btn tiny danger" data-act="del-board" data-id="' + b.id + '">删除板块</button>' : '') +
          '<button type="button" class="btn" data-act="close">取消</button>' +
          '<button type="button" class="btn solid" data-act="save-board">保存</button>' +
        '</div></div>' +
      '</form>', { focus: '#board-form input[name="name"]' });
  }

  /* ---------- 名片 ---------- */
  let pendingPhoto = null;

  function openProfileModal() {
    const p = state.profile || {};
    pendingPhoto = p.photo || '';
    openModal('<div class="sheet-head"><h3>名片</h3><button class="x" data-act="close">✕</button></div>' +
      '<form id="profile-form">' +
        '<div class="field"><span>头像</span>' +
          '<div class="avatar-row">' +
            '<span class="avatar-preview" id="avatar-preview">' + avatarInner({ photo: pendingPhoto, name: p.name }) + '</span>' +
            '<div class="avatar-tools">' +
              '<button type="button" class="btn tiny" data-act="pick-photo">上传照片</button>' +
              '<button type="button" class="btn tiny ghost" data-act="clear-photo">移除</button>' +
              '<input type="file" accept="image/*" id="photo-input" hidden>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<label class="field"><span>姓名</span><input name="name" value="' + esc(p.name) + '" placeholder="你的名字" autocomplete="off"></label>' +
        '<label class="field"><span>职位 / 一句话</span><input name="role" value="' + esc(p.role) + '" placeholder="比如：内容运营" autocomplete="off"></label>' +
        '<label class="field"><span>工牌底部小字</span><input name="org" value="' + esc(p.org) + '" placeholder="NOTE · DESK" autocomplete="off"></label>' +
        '<div class="sheet-foot"><span></span><div class="right">' +
          '<button type="button" class="btn" data-act="close">取消</button>' +
          '<button type="button" class="btn solid" data-act="save-profile">保存</button>' +
        '</div></div>' +
      '</form>', { focus: '#profile-form input[name="name"]' });
  }

  function refreshAvatarPreview() {
    const el = $('#avatar-preview');
    const form = $('#profile-form');
    if (!el) return;
    el.innerHTML = avatarInner({ photo: pendingPhoto, name: form ? form.elements.name.value : '' });
  }

  function pickPhoto(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('请选一张图片'); return; }
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      const max = 240;
      const scale = Math.min(max / img.width, max / img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      pendingPhoto = canvas.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(src);
      refreshAvatarPreview();
    };
    img.onerror = () => { URL.revokeObjectURL(src); toast('这张图读不出来'); };
    img.src = src;
  }

  function saveProfileForm(form) {
    const f = form.elements;
    state.profile = {
      name: (f.name.value || '').trim(),
      role: (f.role.value || '').trim(),
      org: (f.org.value || '').trim(),
      photo: pendingPhoto || ''
    };
    flashSave(form, 'save-profile');
    setTimeout(() => {
      closeModal();
      commit('名片已更新');
      syncNow();
    }, 240);
  }

  /* ---------- 分享 / 备份 ---------- */
  async function makeShareLink() {
    const payload = await encodeState(state);
    const url = location.origin + location.pathname + location.search + '#/share/' + payload;
    const out = $('#share-out');
    if (out) out.value = url;
    const ok = await copyText(url);
    toast(ok ? '分享链接已复制' : '链接已生成，请手动复制');
    return url;
  }

  function exportJson() {
    const text = JSON.stringify(state, null, 2);
    const out = $('#export-out');
    if (out) out.value = text;
    let ok = false;
    try {
      const blob = new Blob([text], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'bq-desk-' + todayKey() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      ok = true;
    } catch (e) { ok = false; }
    toast(ok ? '已导出 JSON' : '浏览器拦了下载，内容在文本框里');
  }

  function importJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = normalize(JSON.parse(String(reader.result)));
        commit('已导入');
      } catch (e) { toast('这个文件读不出来'); }
    };
    reader.readAsText(file);
  }

  /* =========================================================
     15. 动作表
     ========================================================= */
  const actions = {
    'obj': (el) => {
      const key = el.dataset.key;
      const i = OBJECTS.findIndex((o) => o.key === key);
      if (justDragged) { justDragged = false; return; }
      if ($('#stage') && i !== stageIndex) { setStage(i); return; }
      location.hash = '#/' + key;
    },
    'stage-dot': (el) => setStage(Number(el.dataset.i)),
    'goto-date': (el) => { location.hash = '#/calendar/' + el.dataset.date; },
    'goto-week': (el) => { location.hash = '#/week/' + el.dataset.date; },
    'go-settings': () => { location.hash = '#/settings'; },
    'new-note': (el) => openNoteModal(null, { date: el.dataset.date }),
    'pin-board': (el) => {
      const b = state.boards.find((x) => x.id === el.dataset.id);
      if (!b) return;
      b.pinned = !b.pinned;
      persist();
      render();
      toast(b.pinned ? '已置顶' : '取消置顶');
    },
    'del-card': (el) => {
      const card = el.closest('.daycard');
      if (!card) return;
      const ids = (card.dataset.group || card.dataset.id || '').split(',').filter(Boolean);
      confirmModal('删除这张便笺？里面的 ' + ids.length + ' 条会一起删掉', '删除', () => {
        state.notes = state.notes.filter((n) => ids.indexOf(n.id) < 0);
        card.remove();
        persist();
        syncNow();
        toast('已删除');
      });
    },
    'del-card-row': (el) => {
      const li = el.closest('li[data-id]');
      if (!li) return;
      state.notes = state.notes.filter((n) => n.id !== li.dataset.id && n.parent !== li.dataset.id);
      li.remove();
      persist();
      syncNow();
      toast('已删除');
    },
    'save-inline': (el) => {
      const id = el.dataset.id;
      const n = findNote(id);
      if (!n) return;
      const ta = document.querySelector('[data-inline-text="' + id + '"]');
      if (ta) n.text = ta.value;
      Array.from(document.querySelectorAll('[data-inline][data-id="' + id + '"]')).forEach((inp) => {
        const k = inp.dataset.inline;
        if (k) n[k] = inp.value;
      });
      /* 单条设了结束日期：这是"这条任务"的时间，不是整张便笺的延续 */
      if (n.end) n.cardSpan = false;
      if (n.end && n.end <= n.date) n.end = '';
      editingId = null;
      persist();
      syncNow();
      render();
      toast('已保存');
    },
    'cancel-inline': () => { editingId = null; render(); },
    'title-focus': (el) => {
      const host = el.closest('.dc-head');
      const t = host && host.querySelector('.dc-title');
      if (t) { t.focus(); document.getSelection && document.getSelection().selectAllChildren(t); }
    },
    'card-menu': (el) => {
      const host = el.closest('.daycard');
      if (host) openCardSettings(host);
    },
    'card-kind': (el) => {
      const host = el.closest('.daycard');
      if (!host) return;
      const ids = (host.dataset.group || host.dataset.id || '').split(',').filter(Boolean);
      const items = ids.map(findNote).filter(Boolean);
      if (!items.length) return;
      const toFree = items.some((n) => (n.kind || 'todo') !== 'free');
      items.forEach((n) => { n.kind = toFree ? 'free' : 'todo'; });
      persist();
      syncNow();
      render();
      toast(toFree ? '已整张改成自由便笺' : '已整张改成 TODO');
    },
    'card-tone': (el) => {
      const host = el.closest('.daycard');
      if (host) openTonePop(el, host.dataset.id);
    },
    'sub-add': (el) => {
      const host = el.closest('[data-id]');
      const parent = host ? findNote(host.dataset.id) : null;
      const id = 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100);
      state.notes.unshift({
        id: id,
        text: '',
        kind: 'todo',
        date: parent ? parent.date : todayKey(),
        parent: parent ? parent.id : undefined,
        tone: parent ? parent.tone : undefined,
        order: Date.now()
      });
      persist();
      render();
      const box = document.querySelector('[data-edit="' + id + '"]');
      if (box) {
        box.focus();
        const r = document.createRange();
        r.selectNodeContents(box);
        r.collapse(false);
        const sl = window.getSelection();
        sl.removeAllRanges();
        sl.addRange(r);
      }
    },
    'card-pin': (el) => {
      const host = el.closest('.daycard');
      if (!host) return;
      const ids = (host.dataset.group || host.dataset.id || '').split(',').filter(Boolean);
      const items = ids.map(findNote).filter(Boolean);
      if (!items.length) return;
      const freeCard = items.some((n) => isFreeNote(n));
      if (freeCard) {
        /* 自由便签这张卡：钉的是这条自由便签本身 */
        const on = !items.every((n) => n.desktop);
        items.forEach((n) => { n.desktop = on; });
        persist();
        syncNow();
        el.classList.toggle('is-on', on);
        render();
        if (on && window.deskApp) {
          if (window.deskApp.openSticky) window.deskApp.openSticky();
          if (window.deskApp.openNote) window.deskApp.openNote(items[0].id);
        }
        toast(on ? '这张自由便笺已钉到桌面' : '已从桌面取下');
        return;
      }
      const date = items[0].date || todayKey();
      const pinned = Array.isArray(state.theme.pinnedDays) ? state.theme.pinnedDays.slice() : [];
      const on = pinned.indexOf(date) < 0;
      state.theme.pinnedDays = on ? pinned.concat([date]) : pinned.filter((d) => d !== date);
      persist();
      syncNow();
      el.classList.toggle('is-on', on);
      render();
      /* 一整张便笺 = 一个窗口（那一天的清单），不是每条任务一个窗口 */
      if (on && window.deskApp) {
        if (window.deskApp.openSticky) window.deskApp.openSticky();
        if (window.deskApp.openNote) window.deskApp.openNote('__day__:' + date);
      }
      toast(on ? '这一整张便笺已钉到桌面' : '已从桌面取下');
    },
    'tone': (el) => {
      const host = el.closest('.ncard');
      if (host) openTonePop(el, host.dataset.id);
    },
    'strip-show': (el) => { setStripShow(el.dataset.v); },
    'row-kind': (el) => {
      const host = el.closest('li[data-id]');
      const n = host ? findNote(host.dataset.id) : null;
      if (!n) return;
      const toFree = (n.kind || 'todo') !== 'free';
      n.kind = toFree ? 'free' : 'todo';
      if (toFree) { n.done = false; n.doneAt = null; }
      if (state.freeId === n.id && !toFree) state.freeId = '';
      commit(toFree ? '已改成自由便笺' : '已改回 TODO');
    },
    'pin-page': () => {
      state.theme.pinToday = !state.theme.pinToday;
      persist();
      render();
      if (state.theme.pinToday) {
        /* 钉的是"当前这一页"：TODO→今日清单；自由→那张自由便签（各开各的窗口） */
        const target = pageTargetFor();
        state.theme.pageTarget = target;
        /* 这一页有跨天便笺：把它记进 pinnedDays，桌面左侧索引才会出现对应的日期标签 */
        const pd = state.theme.pageDate || todayKey();
        const hasSpan = (state.notes || []).some((n) => n.date === pd && n.end && n.end > n.date);
        if (hasSpan) {
          state.theme.pinnedDays = state.theme.pinnedDays || [];
          if (state.theme.pinnedDays.indexOf(pd) < 0) state.theme.pinnedDays.push(pd);
        }
        persist();
        if (window.deskApp && window.deskApp.openSticky) window.deskApp.openSticky();
        if (window.deskApp && window.deskApp.openNote) window.deskApp.openNote(target);
        if (!window.deskApp) toast('桌面版才有这个功能：这一页会钉在桌面上');
        else toast(state.theme.mode === 'free' ? '自由便签已钉到桌面' : '这一页已钉到桌面');
      } else {
        toast('已取消');
      }
    },
    'desk-pin': (el) => {
      const host = el.closest('[data-id]');
      if (!host) return;
      const n = findNote(host.dataset.id);
      if (!n) return;
      n.desktop = !n.desktop;
      persist();
      syncNow();
      el.classList.toggle('is-on', n.desktop);
      if (n.desktop && window.deskApp && window.deskApp.openSticky) window.deskApp.openSticky();
      toast(n.desktop ? '已钉到桌面' : '已从桌面取下');
    },
    'pin-note': (el) => {
      const host = el.closest('[data-id]');
      if (!host) return;
      const n = findNote(host.dataset.id);
      if (!n) return;
      n.pinned = !n.pinned;
      commit(n.pinned ? '已置顶' : '已取消置顶');
      syncNow();
    },
    'toggle-ruled': () => {
      state.theme.ruled = state.theme.ruled === false;
      persist();
      render();
      syncNow();
      toast(state.theme.ruled === false ? '已去掉横线' : '已显示横线');
    },
    'all-kind': (el) => {
      state.theme.allKind = el.dataset.kind;
      persist();
      render();
      syncNow();
    },
    'all-by': (el) => {
      state.theme.allBy = el.dataset.by;
      persist();
      render();
      syncNow();
    },
    'toggle-layout': () => {
      state.theme.layout = state.theme.layout === 'grid' ? 'bar' : 'grid';
      persist();
      render();
      syncNow();
      toast(state.theme.layout === 'grid' ? '方格排列' : '横条排列');
    },
    'new-plan': () => {
      state.plans = state.plans || [];
      state.plans.push({ id: uid('p'), text: '', start: todayKey(), end: shiftDay(todayKey(), 14), done: false, tone: 'paper', items: [], desktop: false });
      persist();
      render();
      syncNow();
      setTimeout(() => {
        const rows = document.querySelectorAll('.plan-row .plan-text');
        if (rows.length) rows[rows.length - 1].focus();
      }, 80);
    },
    'del-plan': (el) => {
      const row = el.closest('[data-id]');
      if (!row) return;
      state.plans = (state.plans || []).filter((p) => p.id !== row.dataset.id);
      persist();
      render();
      syncNow();
      toast('计划已删除');
    },
    'plan-done': (el) => {
      const row = el.closest('[data-id]');
      if (!row) return;
      const p = (state.plans || []).find((x) => x.id === row.dataset.id);
      if (!p) return;
      p.done = !p.done;
      persist();
      render();
      syncNow();
    },
    'plan-pin': (el) => {
      const row = el.closest('[data-id]');
      if (!row) return;
      const p = (state.plans || []).find((x) => x.id === row.dataset.id);
      if (!p) return;
      p.pinned = !p.pinned;
      persist();
      syncNow();
      render();
      toast(p.pinned ? '已置顶' : '已取消置顶');
      return;
      p.desktop = !p.desktop;
      persist();
      syncNow();
      el.classList.toggle('is-on', p.desktop);
      if (p.desktop && window.deskApp) {
        if (window.deskApp.openSticky) window.deskApp.openSticky();
        if (window.deskApp.openNote) window.deskApp.openNote('__plan__:' + p.id);
      }
      toast(p.desktop ? '计划已钉到桌面' : '已从桌面取下');
    },
    'pop-add': (el) => {
      const firstId = el.dataset.open;
      const first = findNote(firstId);
      if (!first) return;
      const nn = {
        id: uid('n'), text: '', html: '', kind: first.kind || 'todo', url: '', incomplete: false,
        tag: '', event: '', time: '', pinned: false, desktop: false, prio: '', boardId: '',
        tone: first.tone || '', date: first.date, end: '', done: false, doneAt: null,
        order: (state.notes || []).length, createdAt: Date.now()
      };
      state.notes.push(nn);
      persist();
      render();
      const row = document.querySelector('.dc-pop-list li[data-id="' + nn.id + '"] .dc-text');
      if (row) row.focus();
    },
    'card-date': (el) => { openCardDatePop(el); },
    'card-date-apply': (el) => {
      const ids = String(el.dataset.ids || '').split(',').filter(Boolean);
      const pop = el.closest('.dc-pop');
      const st = pop && pop.querySelector('[data-cd="start"]');
      const en = pop && pop.querySelector('[data-cd="end"]');
      const dv = st ? st.value : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { toast('先选一个日期'); return; }
      const ev = en ? en.value : '';
      const endOk = /^\d{4}-\d{2}-\d{2}$/.test(ev) && ev > dv ? ev : '';
      ids.forEach((id) => { const x = findNote(id); if (x) { x.date = dv; x.end = endOk; x.cardSpan = !!endOk; } });
      commit('整张便笺已改到 ' + dv.slice(5).replace('-', '/') + (endOk ? ' — ' + endOk.slice(5).replace('-', '/') : ''));
    },
    'row-up': (el) => {
      const id = el.dataset.id;
      const me = findNote(id);
      if (!me) return;
      const list = state.notes.filter((x) => x.date === me.date && x.id !== id);
      if (!list.length) return;
      list.forEach((x, k) => { x.order = k + 1; });
      me.order = 0;
      persist();
      render();
    },
    'row-edit': (el) => { const id = el.dataset.id; if (findNote(id)) { editingId = id; render(); } },
    'card-more': (el) => { openCards[el.dataset.open] = true; render(); },
    'card-less': (el) => { delete openCards[el.dataset.open]; render(); },
    'plan-tone': (el) => {
      const id = el.dataset.id || (el.closest('[data-id]') || {}).dataset && el.closest('[data-id]').dataset.id;
      if (id) openPlanTonePop(el, id);
    },
    'plan-add-item': (el) => {
      const row = el.closest('[data-id]');
      if (!row) return;
      const p = (state.plans || []).find((x) => x.id === row.dataset.id);
      if (!p) return;
      p.items = Array.isArray(p.items) ? p.items : [];
      const id = uid('i');
      p.items.push({ id: id, text: '', done: false });
      persist();
      render();
      syncNow();
      setTimeout(() => {
        const box = document.querySelector('[data-item-edit="' + id + '"]');
        if (box) box.focus();
      }, 80);
    },
    'plan-item-toggle': (el) => {
      const row = el.closest('.plan-row');
      const li = el.closest('[data-item]');
      if (!row || !li) return;
      const p = (state.plans || []).find((x) => x.id === row.dataset.id);
      const it = p && (p.items || []).find((x) => x.id === li.dataset.item);
      if (!it) return;
      it.done = !it.done;
      persist();
      syncNow();
      li.classList.toggle('is-done', it.done);
    },
    'plan-item-del': (el) => {
      const row = el.closest('.plan-row');
      const li = el.closest('[data-item]');
      if (!row || !li) return;
      const p = (state.plans || []).find((x) => x.id === row.dataset.id);
      if (!p) return;
      p.items = (p.items || []).filter((x) => x.id !== li.dataset.item);
      persist();
      syncNow();
      li.remove();
    },
    'open-plan': (el) => openPlanCard(el.dataset.id),
    'open-plan-tab': () => {
      closeModal();
      state.theme.mode = 'plan';
      persist();
      if (location.hash.indexOf('#/today') === 0) render();
      else location.hash = '#/today';
    },
    'sort-mode': () => {
      state.theme.sort = state.theme.sort === 'time' ? 'default' : 'time';
      persist();
      render();
      syncNow();
      toast(state.theme.sort === 'time' ? '按时间排序' : '默认排序（和便笺本顺序一致）');
    },
    'page-color': (el) => openPaperPop(el),
    'nb-mode': (el) => {
      state.theme.mode = el.dataset.mode;
      persist();
      render();
      syncNow();
    },
    'pin-desktop': () => {
      if (window.deskApp && window.deskApp.openSticky) {
        try {
          const s = JSON.parse(localStorage.getItem('bq-desk-sticky-v1') || '{}');
          s.open = true;
          localStorage.setItem('bq-desk-sticky-v1', JSON.stringify(s));
        } catch (e) { /* ignore */ }
        window.deskApp.openSticky();
        toast('桌面标签已打开，贴在你屏幕右边缘');
      } else {
        toast('桌面版才有这个功能');
      }
    },
    'strip-mode': (el) => {
      try {
        const cfg = JSON.parse(localStorage.getItem('bq-desk-sticky-v1') || '{}');
        cfg.stripShow = el.dataset.v;
        localStorage.setItem('bq-desk-sticky-v1', JSON.stringify(cfg));
      } catch (e) { /* ignore */ }
      if (window.deskApp && window.deskApp.openSticky) window.deskApp.openSticky();
      render();
      toast(el.dataset.v === 'hover' ? '索引条：鼠标移过去才显示' : '索引条：一直显示');
    },
    'show-strip': async () => {
      if (window.deskApp && window.deskApp.isStickyOpen) {
        let open = false;
        try { open = await window.deskApp.isStickyOpen(); } catch (e) { open = false; }
        if (open) { window.deskApp.closeSticky(); toast('索引已隐藏'); return; }
      }
      if (window.deskApp && window.deskApp.openSticky) {
        window.deskApp.openSticky();
        try {
          const cfg = JSON.parse(localStorage.getItem('bq-desk-sticky-v1') || '{}');
          cfg.open = true;
          localStorage.setItem('bq-desk-sticky-v1', JSON.stringify(cfg));
        } catch (e) { /* ignore */ }
        toast('索引已唤出');
      } else {
        toast('桌面版才有右侧索引');
      }
    },
    'new-free': () => {
      const id = uid('n');
      state.notes.push({
        id: id, text: '', html: '', kind: 'free', date: todayKey(), tone: 'paper',
        order: Date.now(), done: false, desktop: false, updatedAt: Date.now()
      });
      state.theme.freeActive = id;
      persist();
      render();
      syncNow();
      setTimeout(() => { const t = document.querySelector('#free-pad'); if (t) t.focus(); }, 60);
    },
    'pick-free': (el) => {
      state.theme.freeActive = el.dataset.id;
      persist();
      render();
      syncNow();
      setTimeout(() => { const t = document.querySelector('#free-pad'); if (t) t.focus(); }, 60);
    },
    'free-sort': () => {
      const order = ['edit', 'created', 'name'];
      const cur = (state.theme && state.theme.freeSort) || 'edit';
      state.theme.freeSort = order[(order.indexOf(cur) + 1) % order.length];
      persist();
      render();
      syncNow();
    },
    'cover-color': (el) => {
      state.theme.cover = el.dataset.v === 'auto' ? null : el.dataset.v;
      persist();
      render();
      toast(el.dataset.v === 'auto' ? '底板已跟随页面颜色' : '底板颜色已保存');
    },
    'paper-color-set': (el) => {
      state.theme.paper = el.dataset.v;
      persist();
      render();
      toast('页面颜色已保存');
    },
    'page-new': () => {
      /* 直接新建一页：今天有内容就顺延到明天，否则就用今天 */
      const hasToday = (state.notes || []).some((n) => n.date === todayKey() && String(n.text || '').trim());
      const d = hasToday ? shiftDay(todayKey(), 1) : todayKey();
      state.theme.pageDate = d;
      persist(); render();
      toast('已新建 ' + (d.slice(5).replace('-', '/')) + ' 这一页');
    },
    'page-more': (el) => {
      const wasOpen = !!document.querySelector('.card-menu');
      Array.from(document.querySelectorAll('.card-menu')).forEach((x) => x.remove());
      if (wasOpen) return;
      const pop = document.createElement('div');
      pop.className = 'card-menu';
      pop.innerHTML = '<button data-pm="range">改这一页的日期</button>';
      document.body.appendChild(pop);
      const r = el.getBoundingClientRect();
      pop.style.top = Math.min(window.innerHeight - 120, r.bottom + 6) + 'px';
      pop.style.left = Math.max(10, Math.min(window.innerWidth - 160, r.left - 8)) + 'px';
      pop.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pm]');
        if (!b) return;
        const what = b.dataset.pm;
        pop.remove();
        if (what === 'range') openPageDatePop(el, 'range', el.dataset.date || '');
        else openPageDatePop(el, 'new', '');
      });
      setTimeout(() => {
        document.addEventListener('click', function onDoc(ev) {
          if (!ev.target.closest('.card-menu') && !ev.target.closest('[data-act="page-more"]')) {
            pop.remove();
            document.removeEventListener('click', onDoc);
          }
        });
      }, 0);
    },
    'plan-menu': (el) => {
      const id = el.dataset.id;
      const p = (state.plans || []).find((x) => x.id === id);
      if (!p) return;
      const wasOpen = !!document.querySelector('.card-menu');
      Array.from(document.querySelectorAll('.card-menu')).forEach((x) => x.remove());
      if (wasOpen) return;
      const pop = document.createElement('div');
      pop.className = 'card-menu';
      pop.innerHTML = '<button data-pmen="pin">' + (p.pinned ? '取消置顶' : '置顶') + '</button>' +
        '<button data-pmen="tone">换颜色</button>' +
        '<button data-pmen="edit">去计划页编辑</button>';
      document.body.appendChild(pop);
      const r = el.getBoundingClientRect();
      pop.style.top = Math.min(window.innerHeight - 140, r.bottom + 6) + 'px';
      pop.style.left = Math.max(10, Math.min(window.innerWidth - 160, r.right - 140)) + 'px';
      pop.addEventListener('click', (e) => {
        const b2 = e.target.closest('[data-pmen]');
        if (!b2) return;
        const w = b2.dataset.pmen;
        pop.remove();
        if (w === 'pin') { p.pinned = !p.pinned; persist(); render(); toast(p.pinned ? '已置顶' : '已取消置顶'); return; }
        if (w === 'edit') { state.theme.mode = 'plan'; state.theme.planActive = p.id; persist(); render(); return; }
        const keys = TONES.map((t) => t[0]);
        const cur = keys.indexOf(p.tone);
        p.tone = keys[(cur + 1) % keys.length];
        persist(); render();
        toast('计划颜色：' + (TONES.find((t) => t[0] === p.tone) || ['', p.tone])[1]);
      });
      setTimeout(() => {
        document.addEventListener('click', function onDoc(ev) {
          if (!ev.target.closest('.card-menu') && !ev.target.closest('[data-act="plan-menu"]')) {
            pop.remove();
            document.removeEventListener('click', onDoc);
          }
        });
      }, 0);
    },
    'board-set': (el) => {
      state.theme.board = el.dataset.v === 'auto' ? null : el.dataset.v;
      persist(); render(); syncNow();
    },
    'cover-reset': () => {
      state.theme.cover = null;
      state.theme.board = null;
      state.theme.paper = '#ffffff';
      persist(); render(); syncNow();
      toast('已恢复默认配色');
    },
    'cover-set': (el) => {
      state.theme.cover = el.dataset.v === 'auto' ? null : el.dataset.v;
      persist(); render(); syncNow();
    },
    'toc-sort': () => {
      const order = ['edit', 'created', 'name'];
      const cur = order.indexOf(state.theme.tocSort || 'edit');
      state.theme.tocSort = order[(cur + 1) % order.length];
      persist(); render();
    },
    'toc-toggle': () => { state.theme.tocOpen = !state.theme.tocOpen; persist(); render(); },
    'toc-date': (el) => {
      if (window.__tocEditing) return;
      state.theme.pageDate = el.dataset.date;
      state.theme.tocOpen = true;
      persist();
      render();
    },
    'toc-plan': (el) => { state.theme.planActive = el.dataset.id; state.theme.tocOpen = true; persist(); render(); },
    'week-plan-pick': (el) => { weekPlanSel = el.dataset.id; weekSel = null; render(); },
    'week-pick': (el) => { weekPlanSel = null;
      weekSel = el.dataset.date || null;
      const scroll = window.scrollY;
      render();
      window.scrollTo(0, scroll);
    },
    'week-close': () => closeWeekSide(),
    'band-color': (el) => {
      const palette = [['#89cff0', '天蓝'], ['#ff9fc0', '粉'], ['#c8f751', '青柠'], ['#ffd166', '杏黄'], ['#a8dadc', '薄荷'], ['#e5dfee', '雾紫']];
      swatchPop(el, palette, (state.theme && state.theme.band) || '#89cff0', (hex) => {
        state.theme.band = hex;
        persist();
        render();
        syncNow();
        toast('绳子颜色已保存');
      });
    },
    'tab-color': (el) => {
      const palette = [['#ff9fc0', '粉'], ['#89cff0', '天蓝'], ['#ffd166', '杏黄'], ['#c9f2c7', '薄荷绿'], ['#e5dfee', '雾紫'], ['#f0e1de', '藕粉']];
      swatchPop(el, palette, (state.theme && state.theme.tab) || '#ff9fc0', (hex) => {
        state.theme.tab = hex;
        persist();
        render();
        syncNow();
        toast('标签颜色已保存');
      });
    },
    'folder-color': (el) => openFolderColorPop(el),
    'board-color': (el) => openBoardColorPop(el, el.dataset.id),
    'toggle-width': () => {
      state.theme.width = state.theme.width === 'narrow' ? 'wide' : 'narrow';
      persist();
      render();
      syncNow();
      toast(state.theme.width === 'narrow' ? '已切成窄版' : '已切成宽版');
    },
    'export-week': () => openWeekExport(route().date || todayKey()),
    'copy-week': () => {
      const t = $('#week-export');
      if (!t) return;
      copyText(t.value).then((ok) => toast(ok ? '已复制，可以粘给 AI 了' : '请手动选中复制'));
    },
    'download-week': () => {
      const t = $('#week-export');
      if (!t) return;
      try {
        const blob = new Blob([t.value], { type: 'text/markdown;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '本周内容-' + todayKey() + '.md';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        toast('已下载 .md');
      } catch (err) { toast('下载被拦，请复制文本'); }
    },
    'edit-profile': () => openProfileModal(),
    'save-note': () => { const f = $('#note-form'); if (f) saveNoteForm(f); },
    'save-link': () => { const f = $('#link-form'); if (f) saveLinkForm(f); },
    'save-board': () => { const f = $('#board-form'); if (f) saveBoardForm(f); },
    'save-profile': () => { const f = $('#profile-form'); if (f) saveProfileForm(f); },
    'add-link': () => { const f = $('#addlink-form'); if (f) addLinkForm(f); },
    'pick-photo': () => { const i = $('#photo-input'); if (i) i.click(); },
    'clear-photo': () => { pendingPhoto = ''; refreshAvatarPreview(); },
    'toggle': (el) => {
      const host = el.closest('[data-id]');
      if (host) toggleNote(host.dataset.id);
    },
    'edit': (el) => {
      const host = el.closest('[data-id]');
      if (host) openNoteModal(host.dataset.id);
    },
    'del': (el) => {
      const kid = el.closest('.n-kid');
      if (kid) {
        state.notes = state.notes.filter((n) => n.id !== kid.dataset.id);
        kid.remove();
        persist();
        syncNow();
        toast('小任务已删除');
        return;
      }
      const host = el.closest('.ncard');
      if (!host) return;
      const id = host.dataset.id;
      confirmModal('删除这条便笺？', '删除', () => {
        state.notes = state.notes.filter((n) => n.id !== id);
        host.remove();
        persist();
        syncNow();
        toast('已删除');
      });
    },
    'del-note': (el) => {
      const id = el.dataset.id;
      confirmModal('删除这条便笺？', '删除', () => {
        state.notes = state.notes.filter((n) => n.id !== id);
        closeModal();
        commit('已删除');
      });
    },
    'close': () => closeModal(),
    'new-board': () => openBoardModal(null),
    'edit-board': (el) => openBoardModal(el.dataset.id),
    'del-board': (el) => {
      const b = findBoard(el.dataset.id);
      if (!b) return;
      confirmModal('删除板块「' + b.name + '」？里面的 ' + b.links.length + ' 条链接也会一起删掉。', '删除', () => {
        state.boards = state.boards.filter((x) => x.id !== b.id);
        state.notes.forEach((n) => { if (n.boardId === b.id) n.boardId = ''; });
        closeModal();
        if (route().name === 'board') location.hash = '#/boards';
        else commit('板块已删除');
      });
    },
    'pin-link': (el) => {
      const b = findBoard(el.dataset.board);
      if (!b) return;
      const l = b.links.find((x) => x.id === el.dataset.id);
      if (!l) return;
      l.pinned = !l.pinned;
      commit(l.pinned ? '已置顶' : '已取消置顶');
    },
    'complete-link': (el) => {
      const b = findBoard(el.dataset.board);
      if (!b) return;
      const l = b.links.find((x) => x.id === el.dataset.id);
      if (!l) return;
      l.incomplete = false;
      commit('已标记为完整链接');
    },
    'edit-link': (el) => openLinkModal(el.dataset.board, el.dataset.id),
    'del-link': (el) => {
      const b = findBoard(el.dataset.board);
      if (!b) return;
      const lid = el.dataset.id;
      confirmModal('删除这条链接？', '删除', () => {
        b.links = b.links.filter((l) => l.id !== lid);
        closeModal();
        commit('链接已删除');
      });
    },
    'fld-filter': (el) => { fldFilter = el.dataset.f; render(); },
    'cal-pick': () => {
      calPanelYear = calPanelYear === null ? parseDay(route().date || todayKey()).getFullYear() : null;
      calYearMode = false;
      render();
    },
    'cal-year-pick': () => { calYearMode = !calYearMode; render(); },
    'cal-year-set': (el) => { calPanelYear = Number(el.dataset.y); calYearMode = false; render(); },
    'cal-year': (el) => {
      calPanelYear = (calPanelYear || new Date().getFullYear()) + Number(el.dataset.step || 0);
      render();
    },
    'cal-month': (el) => {
      const yy = Number(el.dataset.y);
      const mm = Number(el.dataset.m);
      calPanelYear = null;
      location.hash = '#/calendar/' + yy + '-' + pad2(mm) + '-01';
    },
    'cal-prev': () => {
      const d = parseDay(route().date || todayKey());
      location.hash = '#/calendar/' + ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    },
    'cal-next': () => {
      const d = parseDay(route().date || todayKey());
      location.hash = '#/calendar/' + ymd(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    },
    'cal-today': () => { location.hash = '#/calendar/' + todayKey(); },
    'week-prev': () => { location.hash = '#/week/' + shiftDay(route().date || todayKey(), -7); },
    'week-next': () => { location.hash = '#/week/' + shiftDay(route().date || todayKey(), 7); },
    'week-today': () => { location.hash = '#/week/' + todayKey(); },
    'export': () => exportJson(),
    'restore-prev': () => {
      const prev = store.readPrev();
      if (!prev) { toast('没有可恢复的备份'); return; }
      confirmModal('用上一份自动备份替换当前数据？', '恢复', () => {
        state = normalize(prev);
        persist();
        syncNow();
        render();
        toast('已恢复到上一份数据');
      });
    },
    'import': () => { const f = $('#import-file'); if (f) f.click(); },
    'share-link': () => { makeShareLink(); },
    'copy-share': () => {
      const v = $('#share-out');
      if (!v || !v.value) { makeShareLink(); return; }
      copyText(v.value).then((ok) => toast(ok ? '已复制' : '请手动复制'));
    },
    'copy-blank': async () => {
      const url = location.origin + location.pathname;
      const ok = await copyText(url);
      toast(ok ? '空白链接已复制，打开是全新的一份' : url);
    },
    'load-sample': () => {
      confirmModal('把示例便笺载入？会覆盖当前空白状态。', '载入', () => {
        state = normalize(JSON.parse(JSON.stringify(window.SEED)));
        commit('已载入示例');
      });
    },
    'clear-done': () => {
      const n = state.notes.filter((x) => x.done).length;
      if (!n) { toast('没有已完成的便笺'); return; }
      confirmModal('清空 ' + n + ' 条已完成的便笺？', '清空', () => {
        state.notes = state.notes.filter((x) => !x.done);
        commit('已清空');
      });
    },
    'reset': () => {
      confirmModal('恢复成示例数据？当前的便笺和板块会被覆盖。', '恢复', () => {
        state = normalize(JSON.parse(JSON.stringify(window.SEED)));
        commit('已恢复');
      });
    },
    'adopt-share': () => {
      if (!shared) return;
      confirmModal('把这份快照导入成你自己的便笺？当前数据会被覆盖。', '导入', () => {
        state = normalize(JSON.parse(JSON.stringify(shared)));
        store.write(state);
        closeModal();
        location.hash = '#/stage';
        render();
        toast('已导入');
      });
    }
  };

  /* =========================================================
     16. 事件绑定
     ========================================================= */
  function bindGlobal() {
    const root = $('#view');

    /* 工牌页：列表展开时，点空白处就把它收起来（工牌回来） */
    root.addEventListener('click', (e) => {
      if (!document.querySelector('.week-side')) return;
      if (e.target.closest('.week-side')) return;
      if (e.target.closest('[data-act], a, button, input, textarea, [contenteditable="true"]')) return;
      closeWeekSide();
    });

    root.addEventListener('click', (e) => {
      const actEl = e.target.closest('[data-act]');
      if (actEl) {
        const fn = actions[actEl.dataset.act];
        if (fn) { e.preventDefault(); fn(actEl); return; }
      }
      const ext = e.target.closest('a[data-ext]');
      if (ext) { e.preventDefault(); openUrl(ext.getAttribute('href')); return; }
      const card = e.target.closest('.ncard[data-id]');
      if (card) {
        const n = findNote(card.dataset.id);
        if (n && isHttp(n.url) && !n.incomplete) openUrl(n.url);
        else {
          /* 直接点文字就地编辑，不再弹窗 */
          const t = card.querySelector('.n-text');
          if (t && t.isContentEditable) t.focus();
        }
        return;
      }
      const row = e.target.closest('.row[data-id]');
      if (row) {
        const n = findNote(row.dataset.id);
        if (n) openNoteModal(n.id);
      }
    });

    /* 双击便笺卡片：打开多行编辑器 */
    root.addEventListener('dblclick', (e) => {
      const cardOnce = e.target.closest('.daycard');
      if (cardOnce) {
        const first = (cardOnce.dataset.group || '').split(',')[0];
        if (first && findNote(first)) { e.preventDefault(); openCards[first] = true; render(); return; }
      }
      const card = e.target.closest('.ncard[data-id]');
      if (card && !e.target.closest('button') && !e.target.matches('[contenteditable]')) {
        card.querySelector('.n-text').focus();
        return;
      }
      const dayCard = e.target.closest('.daycard');
      if (!dayCard) return;
      const firstId = (dayCard.dataset.group || '').split(',')[0];
      if (firstId && findNote(firstId)) {
        e.preventDefault();
        openCards[firstId] = true; render();
      }
    });

    /* ---- 行拖拽排序（所有便笺 / 浮层通用） ---- */
    let dragLiId = '';
    root.addEventListener('mousedown', (e) => {
      const li = e.target.closest('.dc-list li[data-id], .dc-pop-list li[data-id]');
      if (li) li.draggable = !e.target.closest('[contenteditable="true"]');
    });
    root.addEventListener('dragstart', (e) => {
      const li = e.target.closest('li[data-id]');
      if (!li) return;
      dragLiId = li.dataset.id;
      li.classList.add('is-dragging');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragLiId); } catch (err) {}
    });
    root.addEventListener('dragover', (e) => {
      const li = e.target.closest('li[data-id]');
      if (!li || !dragLiId || li.dataset.id === dragLiId) return;
      e.preventDefault();
      Array.from(document.querySelectorAll('li.is-drop')).forEach((x) => x.classList.remove('is-drop'));
      li.classList.add('is-drop');
    });
    root.addEventListener('dragend', () => {
      dragLiId = '';
      Array.from(document.querySelectorAll('.is-dragging, .is-drop')).forEach((x) => x.classList.remove('is-dragging', 'is-drop'));
    });
    root.addEventListener('drop', (e) => {
      const li = e.target.closest('li[data-id]');
      if (!li || !dragLiId) return;
      e.preventDefault();
      const me = findNote(dragLiId);
      const over = findNote(li.dataset.id);
      dragLiId = '';
      if (!me || !over || me.id === over.id || me.date !== over.date) return;
      const sib = state.notes.filter((x) => x.date === me.date && x.id !== me.id).sort(noteOrder);
      const at = sib.findIndex((x) => x.id === over.id);
      sib.splice(at < 0 ? sib.length : at, 0, me);
      sib.forEach((x, k) => { x.order = k; });
      persist();
      render();
    });

    /* 计划里的小任务：空行按退格直接删掉 */
    root.addEventListener('keydown', (e) => {
      const t = e.target.closest('[data-item-edit]');
      if (!t) return;
      if (e.key !== 'Backspace' || String(t.textContent || '').trim()) return;
      const li = t.closest('li[data-item]');
      const row = t.closest('.plan-row[data-id]');
      if (!li || !row) return;
      const plan = (state.plans || []).find((p) => p.id === row.dataset.id);
      if (!plan || !Array.isArray(plan.items)) return;
      e.preventDefault();
      plan.items = plan.items.filter((it) => it.id !== li.dataset.item);
      persist();
      render();
    });

    root.addEventListener('keydown', (e) => {
      if (e.target.id === 'nb-title') {
        if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
        return;
      }
      if (e.target.id === 'quick-input' && e.key === 'Enter') {
        e.preventDefault();
        const v = e.target.value;
        e.target.value = '';
        quickAdd(v);
        const again = $('#quick-input');
        if (again) again.focus();
        return;
      }
      const box = e.target.closest && e.target.closest('[data-edit]');
      if (box) {
        const id = box.dataset.edit;
        const n = findNote(id);
        if (!n) return;
        const txt = String(box.textContent || '');
        /* 空白便笺：直接退格就删掉 */
        if (e.key === 'Backspace' && !txt.trim()) {
          e.preventDefault();
          state.notes = state.notes.filter((x) => x.id !== id);
          const goner = box.closest('.ncard') || box.closest('li[data-id]');
          if (goner) goner.remove();
          persist();
          syncNow();
          toast('已删除空便笺');
          return;
        }
        /* 小任务里回车 = 再加一条小任务（Shift+回车 才是换行） */
        if (e.key === 'Enter' && !e.shiftKey && box.classList.contains('n-kid-text')) {
          e.preventDefault();
          n.text = txt;
          const kidId = 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100);
          state.notes.unshift({
            id: kidId, text: '', kind: 'todo', date: n.date,
            parent: n.parent || n.id, tone: n.tone, order: Date.now() + 1
          });
          persist();
          render();
          syncNow();
          const next = document.querySelector('[data-edit="' + kidId + '"]');
          if (next) {
            next.focus();
            const rg = document.createRange();
            rg.selectNodeContents(next);
            rg.collapse(false);
            const sl = window.getSelection();
            sl.removeAllRanges();
            sl.addRange(rg);
          }
        }
      }
    });

    root.addEventListener('change', (e) => {
      const planAct = e.target.dataset && e.target.dataset.act;
      if (planAct && planAct.indexOf('plan-') === 0) {
        const row = e.target.closest('[data-id]');
        const p = row && (state.plans || []).find((x) => x.id === row.dataset.id);
        if (p) {
          if (planAct === 'plan-text') p.text = e.target.value;
          if (planAct === 'plan-start') p.start = e.target.value || todayKey();
          if (planAct === 'plan-end') p.end = e.target.value || p.start;
          if (p.end < p.start) p.end = p.start;
          persist();
          syncNow();
        }
        return;
      }
      if (e.target.id === 'free-pad') {
        const fn = activeFree();
        if (!fn) return;
        const ttl2 = ((document.querySelector('#free-title') || {}).value || '');
        fn.text = ttl2 + (e.target.value ? '\n' + e.target.value : '');
        fn.html = '';
        fn.updatedAt = Date.now();
        state.theme.freeActive = fn.id;
        persist();
        syncNow();
        return;
      }
      if (e.target.id === 'all-search') {
        allQuery = e.target.value || '';
        render();
        const box = document.getElementById('all-search');
        if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
        return;
      }
      if (e.target.id === 'summary-input') {
        state.summaries = state.summaries || {};
        state.summaries[todayKey()] = e.target.value;
        persist();
        syncNow();
        toast(e.target.value.trim() ? '小结已保存' : '小结已清空');
        return;
      }
      if (e.target.id !== 'nb-title') return;
      const v = (e.target.value || '').trim() || '今日 TODO';
      e.target.value = v;
      state.theme.title = v;
      if (e.target.dataset.date) {
        state.theme.dayTitles = state.theme.dayTitles || {};
        state.theme.dayTitles[e.target.dataset.date] = v;
      }
      persist();
      toast('标题已保存');
    });

    /* 目录里的页标题：失焦保存到 dayTitles */
    root.addEventListener('mousedown', (e) => {
      const ttl = e.target.closest && (e.target.closest('[data-toc-title]') || e.target.closest('[data-plan-title]'));
      window.__tocEditing = !!ttl;
      /* 在目录里改标题时，顺手把右边切到这一页（但不重渲染，避免输入框被销毁） */
      if (ttl && ttl.dataset.tocTitle) {
        state.theme.pageDate = ttl.dataset.tocTitle;
        persist();
      }
    });
    root.addEventListener('mouseup', () => {
      setTimeout(() => { window.__tocEditing = false; }, 0);
    });
    root.addEventListener('focusout', (e) => {
      const pel = e.target.closest && e.target.closest('[data-plan-title]');
      if (pel) {
        const p = (state.plans || []).find((x) => x.id === pel.dataset.planTitle);
        const v = String(pel.textContent || '').trim();
        if (p) {
          const rest = String(p.text || '').split('\n').slice(1).join('\n');
          p.text = v + (rest ? '\n' + rest : '');
          p.updatedAt = Date.now();
          pel.classList.toggle('is-ph', !v);
          persist(); render();
        }
        return;
      }
      const el = e.target.closest && e.target.closest('[data-toc-title]');
      if (!el) return;
      const d = el.dataset.tocTitle;
      const v = String(el.textContent || '').trim();
      state.theme.dayTitles = state.theme.dayTitles || {};
      if (v) state.theme.dayTitles[d] = v;
      else delete state.theme.dayTitles[d];
      el.classList.toggle('is-ph', !v);
      persist();
      render();
    });

    let freeTimer = null;
    root.addEventListener('click', (e) => {
      const cv = e.target.closest && e.target.closest('[data-cover]');
      if (!cv) return;
      e.preventDefault();
      state.theme.cover = cv.dataset.cover === 'auto' ? null : cv.dataset.cover;
      persist();
      render();
      syncNow();
    });

    root.addEventListener('input', (e) => {
      const pick = e.target.closest && e.target.closest('[data-custom]');
      if (pick) {
        if (pick.dataset.custom === 'paper') state.theme.paper = pick.value;
        else if (pick.dataset.custom === 'board') state.theme.board = pick.value;
        else state.theme.cover = pick.value;
        persist();
        render();
        syncNow();
        return;
      }
      if (e.target.id === 'free-title') {
        const fnT = activeFree();
        if (!fnT) return;
        const restT = String(fnT.text || '').split('\n').slice(1).join('\n');
        fnT.text = (e.target.value || '') + (restT ? '\n' + restT : '');
        fnT.updatedAt = Date.now();
        /* 左边列表的名字跟着变，不用等整页重渲染 */
        const curItem = document.querySelector('.fp-list .fp-item.is-on .fp-name') || document.querySelector('.fp-list .fp-item.is-on');
        if (curItem) {
          const sp = curItem.querySelector ? (curItem.querySelector('.fp-name') || curItem) : curItem;
          if (sp) sp.textContent = (e.target.value || '').trim() || '未命名';
        }
        clearTimeout(freeTimer);
        freeTimer = setTimeout(() => { persist(); syncNow(); }, 450);
        return;
      }
      if (e.target.id !== 'free-pad') return;
      const fn = activeFree();
      if (!fn) return;
      const ttl3 = ((document.querySelector('#free-title') || {}).value || '');
      fn.text = ttl3 + (e.target.value ? '\n' + e.target.value : '');
      fn.html = '';
      fn.updatedAt = Date.now();
      const stat = document.querySelector('.nb-stat');
      if (stat) stat.textContent = freeList().length + ' 篇 · ' + String(fn.text || '').length + ' 字 · 自动保存';
      clearTimeout(freeTimer);
      freeTimer = setTimeout(() => { persist(); syncNow(); }, 450);
    });

    /* 计划里的小任务：失焦保存 */
    root.addEventListener('blur', (e) => {
      const dtEl = e.target.closest && e.target.closest('[data-day-title]');
      if (dtEl) {
        const key = dtEl.dataset.dayTitle;
        const v = String(dtEl.innerText || '').replace(/\u00a0/g, ' ').trim();
        state.theme.dayTitles = state.theme.dayTitles || {};
        if (v) state.theme.dayTitles[key] = v; else delete state.theme.dayTitles[key];
        persist();
        syncNow();
        render();
        return;
      }
      const itemEl = e.target.closest && e.target.closest('[data-item-edit]');
      if (!itemEl) return;
      const row = itemEl.closest('.plan-row');
      if (!row) return;
      const p = (state.plans || []).find((x) => x.id === row.dataset.id);
      const it = p && (p.items || []).find((x) => x.id === itemEl.dataset.itemEdit);
      if (!it) return;
      const v = String(itemEl.innerText || '').replace(/\u00a0/g, ' ').trim();
      if (v === it.text) return;
      if (!v) {
        p.items = (p.items || []).filter((x) => x.id !== it.id);
        persist();
        syncNow();
        render();
        return;
      }
      it.text = v;
      persist();
      syncNow();
    }, true);

    /* 全部页里直接改文字：失焦保存 */
    root.addEventListener('blur', (e) => {
      const el = e.target.closest('[data-edit]');
      if (!el) return;
      const n = findNote(el.dataset.edit);
      if (!n) return;
      const v = String(el.innerText || '').replace(/\u00a0/g, ' ').trim();
      /* 小任务：空内容就删掉；粘进来的多行拆成多条小任务，各自一个勾 */
      if (el.classList.contains('n-kid-text')) {
        const lines = String(el.innerText || '').replace(/\u00a0/g, ' ')
          .split('\n').map((t) => t.trim()).filter(Boolean);
        if (!lines.length) {
          state.notes = state.notes.filter((x) => x.id !== n.id);
          persist();
          render();
          syncNow();
          return;
        }
        if (lines.length > 1) {
          const at = state.notes.findIndex((x) => x.id === n.id);
          n.text = lines[0];
          n.html = '';
          const base = Date.now();
          let added = 0;
          lines.slice(1).forEach((t) => {
            const dup = state.notes.some((x) => x.id !== n.id && x.parent === n.parent && x.text === t);
            if (dup) return;
            state.notes.splice(at + 1 + added, 0, {
              id: 'n' + base.toString(36) + added,
              text: t, kind: 'todo', date: n.date,
              parent: n.parent, tone: n.tone, order: base + added
            });
            added += 1;
          });
          persist();
          render();
          syncNow();
          return;
        }
        if (lines[0] === n.text) return;
        n.text = lines[0];
        n.html = '';
        persist();
        syncNow();
        return;
      }
      if (!v || v === n.text) return;
      n.text = v;
      n.html = '';
      persist();
      syncNow();
      toast('已保存');
    }, true);

    root.addEventListener('submit', (e) => {
      if (e.target.id !== 'addlink-form') return;
      e.preventDefault();
      addLinkForm(e.target);
    });

    /* 便笺卡片拖动排序（同一页内）/ 日历任务拖到别的日期 */
    let dragCardId = null;
    let dragRowId = null;
    root.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.ncard[data-id]');
      if (card) {
        dragCardId = card.dataset.id;
        card.classList.add('dragging');
        try {
          e.dataTransfer.setData('text/plain', dragCardId);
          e.dataTransfer.effectAllowed = 'move';
        } catch (err) { /* ignore */ }
        return;
      }
      const row = e.target.closest('.row[data-id]');
      if (row) {
        dragRowId = row.dataset.id;
        row.classList.add('dragging');
        try {
          e.dataTransfer.setData('text/plain', dragRowId);
          e.dataTransfer.effectAllowed = 'move';
        } catch (err) { /* ignore */ }
      }
    });
    root.addEventListener('dragend', () => {
      dragCardId = null;
      dragRowId = null;
      Array.from(document.querySelectorAll('.dragging')).forEach((el) => el.classList.remove('dragging'));
      Array.from(document.querySelectorAll('.drop-target')).forEach((el) => el.classList.remove('drop-target'));
      Array.from(document.querySelectorAll('.cell.is-drop')).forEach((c) => c.classList.remove('is-drop'));
    });
    root.addEventListener('dragover', (e) => {
      if (dragCardId) {
        const card = e.target.closest('.ncard[data-id]');
        if (!card || card.dataset.id === dragCardId) return;
        e.preventDefault();
        Array.from(document.querySelectorAll('.ncard.drop-target')).forEach((el) => { if (el !== card) el.classList.remove('drop-target'); });
        card.classList.add('drop-target');
        return;
      }
      if (dragRowId) {
        const cell = e.target.closest('.cell[data-date]');
        if (!cell) return;
        e.preventDefault();
        Array.from(document.querySelectorAll('.cell.is-drop')).forEach((c) => { if (c !== cell) c.classList.remove('is-drop'); });
        cell.classList.add('is-drop');
      }
    });
    root.addEventListener('drop', (e) => {
      if (dragCardId) {
        const card = e.target.closest('.ncard[data-id]');
        if (!card) return;
        e.preventDefault();
        const from = dragCardId;
        dragCardId = null;
        card.classList.remove('drop-target');
        moveNote(from, card.dataset.id);
        return;
      }
      if (dragRowId) {
        const cell = e.target.closest('.cell[data-date]');
        if (!cell) return;
        e.preventDefault();
        const id = dragRowId;
        dragRowId = null;
        cell.classList.remove('is-drop');
        moveNoteDate(id, cell.dataset.date);
      }
    });

    /* 装置台拖拽 */
    let dragStartX = null;
    let dragDelta = 0;

    root.addEventListener('pointerdown', (e) => {
      const stage = e.target.closest('#stage');
      if (!stage || e.button === 2) return;
      dragStartX = e.clientX;
      dragDelta = 0;
      stage.classList.add('is-dragging');
    });
    root.addEventListener('pointermove', (e) => {
      if (dragStartX == null) return;
      dragDelta = e.clientX - dragStartX;
      const track = $('#track');
      if (track) track.style.transform = 'translateX(' + dragDelta * 0.85 + 'px)';
    });
    function endDrag() {
      if (dragStartX == null) return;
      const moved = dragDelta;
      dragStartX = null;
      const stage = $('#stage');
      const track = $('#track');
      if (stage) stage.classList.remove('is-dragging');
      if (track) track.style.transform = '';
      if (Math.abs(moved) > 46) {
        justDragged = true;
        setStage(stageIndex + (moved < 0 ? 1 : -1));
        setTimeout(() => { justDragged = false; }, 60);
      }
    }
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);

    root.addEventListener('wheel', (e) => {
      if (!e.target.closest('#stage')) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = Date.now();
      if (now - (bindGlobal._wheelAt || 0) < 380) return;
      bindGlobal._wheelAt = now;
      setStage(stageIndex + (e.deltaX > 0 ? 1 : -1));
    }, { passive: false });

    /* 弹窗 */
    const modalRoot = $('#modal-root');
    modalRoot.addEventListener('click', (e) => {
      const tone = e.target.closest('.tone');
      if (tone) {
        formTone = tone.dataset.tone;
        $$('.tone', modalRoot).forEach((t) => t.classList.toggle('is-on', t === tone));
        return;
      }
      if (e.target.matches('[data-modal]')) { closeModal(); return; }
      const actEl = e.target.closest('[data-act]');
      if (!actEl) return;
      const fn = actions[actEl.dataset.act];
      if (fn) { e.preventDefault(); fn(actEl); }
    });

    modalRoot.addEventListener('submit', (e) => {
      e.preventDefault();
      if (e.target.id === 'note-form') saveNoteForm(e.target);
      else if (e.target.id === 'profile-form') saveProfileForm(e.target);
      else if (e.target.id === 'link-form') saveLinkForm(e.target);
      else if (e.target.id === 'board-form') saveBoardForm(e.target);
    });

    document.addEventListener('change', (e) => {
      if (e.target.id === 'import-file') importJsonFile(e.target.files && e.target.files[0]);
      if (e.target.id === 'photo-input') pickPhoto(e.target.files && e.target.files[0]);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#modal-root').innerHTML) { closeModal(); return; }
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const typing = /INPUT|TEXTAREA|SELECT/.test(tag);
      if (typing) return;
      if (e.key === 'ArrowLeft' && $('#stage')) { e.preventDefault(); setStage(stageIndex - 1); }
      if (e.key === 'ArrowRight' && $('#stage')) { e.preventDefault(); setStage(stageIndex + 1); }
      if ((e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        openNoteModal(null, {});
      }
    });

    window.addEventListener('resize', () => { if ($('#stage')) layoutStage(); });

    window.addEventListener('hashchange', async () => {
      if (syncedHash && location.hash === syncedHash) return;
      const r = route();
      if (r.name === 'share' && r.payload) {
        const decoded = await decodeState(r.payload);
        shared = decoded ? normalize(decoded) : null;
      } else if (r.payload) {
        const decoded = await decodeState(r.payload);
        if (decoded) state = normalize(decoded);
      }
      render();
      scheduleSync();
    });
  }

  /* =========================================================
     17. 启动
     ========================================================= */
  async function boot() {
    store.init();
    const r = route();
    if (r.name === 'share' && r.payload) {
      const decoded = await decodeState(r.payload);
      shared = decoded ? normalize(decoded) : null;
    }
    const fromUrl = r.payload && r.name !== 'share' ? await decodeState(r.payload) : null;
    /* 主数据没了就退回上一次的留底，别用示例种子盖掉你的内容 */
    const saved = store.read() || store.readPrev();
    /* 本机版首次打开带你原来的便笺；托管链接（和发给别人的单文件）首次打开是全新空白的一份 */
    const fresh = (window.__BLANK_FIRST__ || store.mode !== 'local')
      ? blankState()
      : JSON.parse(JSON.stringify(window.SEED));
    state = normalize(saved || fromUrl || fresh);
    /* 一次性迁移：计划默认色从沙金改成素白（老的沙金计划一并转白，之后仍可手动换色） */
    if (!state.meta.planTonePaper) {
      let hit = false;
      (state.plans || []).forEach((p) => { if (p.tone === 'sand') { p.tone = 'paper'; hit = true; } });
      state.meta.planTonePaper = true;
      if (hit && store.mode === 'local') store.write(state);
    }
    if (!saved && store.mode === 'local') store.write(state);
    if (!location.hash) location.hash = '#/stage';
    render();
    bindGlobal();
    if (deskChannel) {
      deskChannel.onmessage = (e) => {
        if (e.data !== 'changed') return;
        const saved = store.read();
        if (saved) { state = normalize(saved); render(); }
      };
    }
    /* 从桌面便笺切回来时再对一次数据，避免漏同步 */
    window.addEventListener('focus', () => {
      if (store.mode !== 'local') return;
      const saved = store.read();
      if (!saved) return;
      const fresh = normalize(saved);
      if (fresh.meta.updatedAt !== state.meta.updatedAt) {
        state = fresh;
        render();
      }
    });
    /* 一次性清理：以前"整张钉到桌面"会把组里每条都标成钉住，导致右侧标签条冒出一排 */
    if (state.theme && !state.theme.desktopCleanup) {
      state.notes.forEach((n) => { n.desktop = false; });
      state.theme.desktopCleanup = true;
      store.write(state);
    }
    /* 一次性清理：没写字的空便笺不留在库里（有子任务的保留） */
    if (state.theme && !state.theme.emptyCleanup) {
      state.notes = state.notes.filter((n) => String(n.text || '').trim() || state.notes.some((c) => c.parent === n.id));
      state.theme.emptyCleanup = true;
      store.write(state);
    }
    /* 页面开着跨过 0 点：自动翻到新的一天，不停在昨天的清单上 */
    let dayMark = todayKey();
    const checkDay = () => {
      const t = todayKey();
      if (t === dayMark) return;
      const act = document.activeElement;
      if (act && (act.isContentEditable || act.tagName === 'INPUT' || act.tagName === 'TEXTAREA') && store.mode === 'local') return;
      dayMark = t;
      render();
      toast('已切换到新的一天 · ' + t.slice(5));
    };
    setInterval(checkDay, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
    if (window.deskApp && window.deskApp.openSticky) {
      try {
        const stickyCfg = JSON.parse(localStorage.getItem('bq-desk-sticky-v1') || '{}');
        /* 这一次升级先强制贴出来一次，之后按用户自己的开关走 */
        if (!stickyCfg.migrated) {
          stickyCfg.migrated = true;
          stickyCfg.open = true;
          localStorage.setItem('bq-desk-sticky-v1', JSON.stringify(stickyCfg));
        }
        /* 启动时总是把索引条显示出来；显示模式沿用上次的（常显 / 悬停） */
        if (!stickyCfg.stripShow || stickyCfg.stripShow === 'on' || stickyCfg.stripShow === 'off') stickyCfg.stripShow = 'always';
        localStorage.setItem('bq-desk-sticky-v1', JSON.stringify(stickyCfg));
        setTimeout(() => window.deskApp.openSticky(), 400);
        /* 上次钉着的那张，重开时恢复出来（每张自己的窗口） */
        if (false && state.theme && state.theme.pinToday) {
          const t = state.theme.pageTarget || '__today__';
          setTimeout(() => { try { window.deskApp.openNote(t); } catch (e) { /* ignore */ } }, 900);
        }
      } catch (e) { /* ignore */ }
    }
    const quick = $('#quick-input');
    if (quick) quick.focus({ preventScroll: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
