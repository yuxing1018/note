const { app, BrowserWindow, protocol, shell, Menu, ipcMain, screen, globalShortcut } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const SMOKE = process.argv.includes('--smoke');
const ROOT = path.join(__dirname, 'renderer');
const SCHEME = 'desk';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

/* 用自定义协议托管页面：有稳定的 origin，localStorage 才能长期保存 */
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

app.setPath('userData', path.join(app.getPath('appData'), 'BianQianDesk'));

/* 只允许一个实例：多个窗口同时写同一份数据会互相覆盖 */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.show();
      mainWin.focus();
    } else {
      /* 主窗口关掉了就重新开一个，别表现为“点了没反应/闪退” */
      createWindow();
    }
  });
}

let mainWin = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 960,
    minHeight: 660,
    backgroundColor: '#e8e7ec',
    title: '便笺',
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  Menu.setApplicationMenu(null);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(SCHEME + '://app/')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  win.loadURL(SCHEME + '://app/index.html#/stage');
  mainWin = win;

  /* 关掉主窗口 = 退出整个 App（索引条、便笺窗口一起关） */
  win.on('closed', () => {
    if (mainWin === win) mainWin = null;
    try {
      if (stickyWin && !stickyWin.isDestroyed()) stickyWin.close();
      noteWins.forEach((w) => { if (!w.isDestroyed()) w.close(); });
    } catch (e) { /* ignore */ }
    app.quit();
  });

  if (SMOKE) {
    win.webContents.on('console-message', (_e, level, message) => {
      if (level >= 2) console.log('RENDERER-ERR:', message);
    });
    win.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const res = await win.webContents.executeJavaScript(`(() => {
          let storage = 'ok';
          try { localStorage.setItem('__probe', '1'); localStorage.removeItem('__probe'); } catch (e) { storage = 'fail:' + e.message; }
          return {
            origin: location.origin,
            hash: location.hash,
            slots: document.querySelectorAll('.slot').length,
            notes: document.querySelectorAll('.ncard').length,
            badgeName: (document.querySelector('.bo-name') || {}).textContent || '',
            storage: storage
          };
        })()`);
        console.log('SMOKE-OK ' + JSON.stringify(res));
      } catch (err) {
        console.log('SMOKE-FAIL ' + err.message);
      }
      app.quit();
    });
  }

  return win;
}

app.whenReady().then(() => {
  /* 全局快捷键：Alt+Shift+B 唤出 / 收起索引条（任何软件在前台都能按） */
  try {
    globalShortcut.register('Alt+Shift+B', () => {
      if (stickyWin && !stickyWin.isDestroyed()) stickyWin.close();
      else createSticky();
    });
  } catch (e) { /* ignore */ }
  protocol.handle(SCHEME, async (request) => {
    const { pathname } = new URL(request.url);
    let rel = decodeURIComponent(pathname || '/');
    if (rel === '/' || rel === '') rel = '/index.html';
    const filePath = path.normalize(path.join(ROOT, rel));
    if (!filePath.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
    try {
      const buf = await fs.readFile(filePath);
      return new Response(buf, {
        status: 200,
        headers: { 'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' }
      });
    } catch (err) {
      return new Response('not found: ' + rel, { status: 404 });
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

/* ---------- 桌面贴边便签窗口 ---------- */
let stickyWin = null;
let stickySide = 'right';
let stickyOffset = 0;

/* 按“停在哪条边”算窗口位置：左右竖排、上下横排 */
function edgeBounds(wa, side, w, h, offset) {
  const width = Math.max(28, Math.min(wa.width - 20, Math.round(w)));
  const height = Math.max(48, Math.min(wa.height - 20, Math.round(h)));
  const off = Math.round(offset || 0);
  let x;
  let y;
  if (side === 'left') {
    x = wa.x;
    y = wa.y + Math.round((wa.height - height) / 2) + off;
  } else if (side === 'top') {
    y = wa.y;
    x = wa.x + Math.round((wa.width - width) / 2) + off;
  } else if (side === 'bottom') {
    y = wa.y + wa.height - height;
    x = wa.x + Math.round((wa.width - width) / 2) + off;
  } else {
    x = wa.x + wa.width - width;
    y = wa.y + Math.round((wa.height - height) / 2) + off;
  }
  /* 永远别把窗口放到屏幕外（拖丢过就再也抓不回来了） */
  x = Math.max(wa.x, Math.min(wa.x + wa.width - width, x));
  y = Math.max(wa.y, Math.min(wa.y + wa.height - height, y));
  return { x: x, y: y, width: width, height: height };
}

function placeSticky(w, h, offset) {
  if (!stickyWin || stickyWin.isDestroyed()) return;
  const wa = screen.getPrimaryDisplay().workArea;
  stickyWin.setBounds(edgeBounds(wa, stickySide, w, h, offset == null ? stickyOffset : offset), true);
}

/* 拖动结束后靠近哪条边就贴哪条边 */
const SNAP = 42;
let snapTimer = null;
function snapStickyToEdge() {
  if (!stickyWin || stickyWin.isDestroyed()) return;
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => {
    if (!stickyWin || stickyWin.isDestroyed()) return;
    const wa = screen.getPrimaryDisplay().workArea;
    const b = stickyWin.getBounds();
    const dl = b.x - wa.x;
    const dr = (wa.x + wa.width) - (b.x + b.width);
    const dt = b.y - wa.y;
    const db = (wa.y + wa.height) - (b.y + b.height);
    const m = Math.min(dl, dr, dt, db);
    if (m > SNAP) return;
    let side = 'right';
    if (m === dl) side = 'left';
    else if (m === dr) side = 'right';
    else if (m === dt) side = 'top';
    else side = 'bottom';
    stickySide = side;
    /* 沿边方向的位置也记住，别每次都弹回正中 */
    const off = (side === 'left' || side === 'right')
      ? (b.y - wa.y) - Math.round((wa.height - b.height) / 2)
      : (b.x - wa.x) - Math.round((wa.width - b.width) / 2);
    stickyOffset = Math.max(-Math.round((side === 'left' || side === 'right' ? wa.height - b.height : wa.width - b.width) / 2),
      Math.min(Math.round((side === 'left' || side === 'right' ? wa.height - b.height : wa.width - b.width) / 2), off));
    stickyWin.setBounds(edgeBounds(wa, side, b.width, b.height, stickyOffset));
    stickyWin.webContents.send('sticky:side', { side: side, offset: stickyOffset });
  }, 240);
}

function createSticky() {
  if (stickyWin && !stickyWin.isDestroyed()) {
    stickyWin.show();
    stickyWin.focus();
    return;
  }
  const wa = screen.getPrimaryDisplay().workArea;
  const b = edgeBounds(wa, stickySide, 30, 380, 0);
  stickyWin = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  stickyWin.setAlwaysOnTop(true, 'floating');
  stickyWin.loadURL(SCHEME + '://app/desk.html');
  stickyWin.on('moved', snapStickyToEdge);
  stickyWin.on('closed', () => { stickyWin = null; });
}

ipcMain.on('sticky:open', () => createSticky());
ipcMain.on('sticky:close', () => {
  if (stickyWin && !stickyWin.isDestroyed()) stickyWin.close();
  noteWins.forEach((w) => { if (!w.isDestroyed()) w.close(); });
});
ipcMain.on('sticky:size', (_e, size) => {
  placeSticky((size && size.w) || 30, (size && size.h) || 380);
});
ipcMain.on('sticky:side-set', (_e, cfg) => {
  if (!stickyWin || stickyWin.isDestroyed()) return;
  if (cfg && cfg.side) stickySide = cfg.side;
  if (cfg && typeof cfg.offset === 'number') stickyOffset = cfg.offset;
  placeSticky((cfg && cfg.w) || 30, (cfg && cfg.h) || 380, cfg && cfg.offset);
});
ipcMain.handle('sticky:exists', () => !!(stickyWin && !stickyWin.isDestroyed()));

ipcMain.on('main:focus', () => {
  if (mainWin && !mainWin.isDestroyed()) { mainWin.show(); mainWin.focus(); }
});

/* ---------- 展开的便笺：每张便笺一个独立可拖动小窗 ---------- */
const noteWins = new Map();

function noteBounds(index) {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = 340;
  const h = 420;
  const step = (index || 0) % 7;
  return {
    x: Math.max(wa.x + 8, wa.x + wa.width - 64 - w - step * 26),
    y: Math.max(wa.y + 8, wa.y + Math.round((wa.height - h) / 2) + step * 26),
    width: w,
    height: h
  };
}

function openNote(id) {
  const key = String(id || '');
  const url = SCHEME + '://app/desk.html#note/' + encodeURIComponent(key);
  const existing = noteWins.get(key);
  if (existing && !existing.isDestroyed()) {
    existing.loadURL(url);
    existing.show();
    existing.focus();
    return;
  }
  const b = noteBounds(noteWins.size);
  const win = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setResizable(true);
  win.setMinimumSize(200, 160);
  win.loadURL(url);
  noteWins.set(key, win);
  win.on('closed', () => {
    if (noteWins.get(key) === win) noteWins.delete(key);
  });
}

ipcMain.on('sticky:note', (_e, id) => {
  createSticky();
  openNote(id);
});
ipcMain.on('sticky:note-close', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w && w !== mainWin && w !== stickyWin) w.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
