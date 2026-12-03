// 一键出三样东西：线上站点用的单文件版、桌面文件夹版、桌面 App 的 renderer 目录
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const root = './';
const site = root + 'bq-desk/';
import { existsSync } from 'node:fs';
const seedFile = existsSync(root + 'personal-data.js') ? root + 'personal-data.js' : site + 'data.js';
const personal = readFileSync(seedFile, 'utf8');

/* 0. 给资源打版本号，避免托管页缓存旧 JS 导致"保存按钮是假的" */
const stamp = Date.now().toString(36).slice(-6);
let indexHtml = readFileSync(site + 'index.html', 'utf8').replace(/\?v=[^"]*/g, '?v=' + stamp);
writeFileSync(site + 'index.html', indexHtml, 'utf8');
console.log('asset version:', stamp);

/* 1. 单文件（给同事，空白起步，示例数据是通用示例） */
const css = readFileSync(site + 'styles.css', 'utf8');
const data = readFileSync(site + 'data.js', 'utf8');
const app = readFileSync(site + 'app.js', 'utf8');
let single = indexHtml
  .replace(/<link rel="stylesheet" href="styles\.css[^"]*">/, () => '<style>\n' + css + '\n</style>')
  .replace(/<script src="data\.js[^"]*"><\/script>/, () => '<script>\n' + data + '\n</script>')
  .replace(/<script src="app\.js[^"]*"><\/script>/, () => '<script>window.__BLANK_FIRST__=true;</script>\n<script>\n' + app + '\n</script>')
  .replace('<title>便笺 · 装置台</title>', '<title>便笺 · 本机版</title>');
if (/src="app\.js|href="styles\.css/.test(single)) throw new Error('内联失败：仍有外部引用');
writeFileSync(site + 'bq-desk-local.html', single, 'utf8');
console.log('single:', (single.length / 1024).toFixed(1) + ' KB');

/* 2. 桌面文件夹版（带本人数据） */
const desk = './dist/';
mkdirSync(desk, { recursive: true });
cpSync(site, desk, { recursive: true, force: true });
writeFileSync(desk + 'data.js', personal, 'utf8');
console.log('desktop copy ok ->', desk);

/* 3. 桌面 App 的 renderer（带本人数据） */
const renderer = root + 'app/renderer/';
rmSync(renderer, { recursive: true, force: true });
mkdirSync(renderer, { recursive: true });
cpSync(site, renderer, { recursive: true, force: true });
writeFileSync(renderer + 'data.js', personal, 'utf8');
/* 3.5 桌面贴边便签页（只在 App 里，不发布到站点） */
cpSync(root + 'app/sticky', renderer, { recursive: true, force: true });
console.log('app renderer ok ->', renderer);
