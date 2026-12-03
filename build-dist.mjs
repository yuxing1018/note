// 出四个可交付版本：网页版（我的 / 分享）、桌面版（我的 / 分享）
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = './';
const site = root + 'bq-desk/';
const dist = './dist/';
const personal = readFileSync(root + 'personal-data.js', 'utf8');
const blank = readFileSync(site + 'data.js', 'utf8');

const mb = (p) => (statSync(p).isDirectory()
  ? 0
  : (statSync(p).size / 1024 / 1024).toFixed(1) + ' MB');

/* 把站点文件夹内联成单文件（dataJs 决定里面带哪份数据） */
function singleFile(dataJs, extraBoot) {
  const css = readFileSync(site + 'styles.css', 'utf8');
  const app = readFileSync(site + 'app.js', 'utf8');
  let html = readFileSync(site + 'index.html', 'utf8');
  return html
    .replace(/<link rel="stylesheet" href="styles\.css[^"]*">/, () => '<style>\n' + css + '\n</style>')
    .replace(/<script src="data\.js[^"]*"><\/script>/, () => '<script>\n' + dataJs + '\n</script>')
    .replace(/<script src="app\.js[^"]*"><\/script>/, () => (extraBoot ? '<script>' + extraBoot + '</script>\n' : '') + '<script>\n' + app + '\n</script>')
    .replace('<title>便笺 · 装置台</title>', '<title>便笺 · 本机版</title>');
}

/* ---------- 1 / 2 网页版 ---------- */
for (const [dir, dataJs, boot] of [
  ['1-网页版·我的', personal, ''],
  ['2-网页版·分享', blank, 'window.__BLANK_FIRST__=true;']
]) {
  const out = join(dist, dir);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of ['index.html', 'styles.css', 'app.js']) cpSync(site + f, join(out, f));
  writeFileSync(join(out, 'data.js'), dataJs, 'utf8');
  const single = singleFile(dataJs, boot);
  writeFileSync(join(out, dir.includes('我的') ? '便笺-我的.html' : '便笺-分享.html'), single, 'utf8');
  console.log(dir, 'ok');
}

/* ---------- 3 桌面版·我的：指向已安装的 App ---------- */
const installed = process.env.LOCALAPPDATA + '\\Programs\\BianQian';
const mine = join(dist, '3-桌面版·我的');
rmSync(mine, { recursive: true, force: true });
mkdirSync(mine, { recursive: true });
writeFileSync(join(mine, '说明.txt'),
  '这个就是你电脑上安装的「便笺」App（含你自己数据）。\r\n' +
  '程序位置：' + installed + '\r\n' +
  '双击下面的快捷方式即可打开；数据存在：' + process.env.APPDATA + '\\BianQianDesk\r\n', 'utf8');

/* ---------- 4 桌面版·分享：同一套程序，数据换成空白 ---------- */
const shareApp = join(dist, '4-桌面版·分享');
rmSync(shareApp, { recursive: true, force: true });
mkdirSync(shareApp, { recursive: true });
console.log('copying app runtime ...');
cpSync(installed, join(shareApp, '便笺'), { recursive: true, force: true });
const shareRenderer = join(shareApp, '便笺', 'resources', 'app', 'renderer');
writeFileSync(join(shareRenderer, 'data.js'), blank, 'utf8');
rmSync(join(shareRenderer, 'bq-desk-local.html'), { force: true });
writeFileSync(join(shareApp, '双击 便笺.exe 使用.txt'),
  '解压后双击里面的 便笺.exe 就能用。\r\n' +
  '第一次打开是空白的，名字、照片、便笺都可以自己改。\r\n' +
  '数据保存在你自己的电脑上（%APPDATA%\\BianQianDesk），别人看不到。\r\n', 'utf8');

console.log('dist ok ->', dist);
