#!/usr/bin/env node
'use strict';

/* ==================== 功能 ====================
 * 契约检查 —— 打包之前先在本地把"低级的搭配错误"扫一遍。
 *
 * 不运行游戏、不需要真机、不需要 mock。
 * 纯静态读文件，几秒钟出结果。
 * ==============================================*/

/* ==================== 用法 ====================
 *     node script/check.js
 *
 * 全部通过退出码 0；有问题的退出码 1。
 * ==============================================*/

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const problems = [];

// 剥掉注释：注释里的示例代码不是真代码，不能拿来做检查
// 行注释只认“前面不是冒号”的 //，避开字符串里的 http://
function stripComments(code) {
  return String(code)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

// 记一条问题
function add(rule, file, msg) {
  problems.push({ rule, file, msg });
}

// 把目录下的 .js 全收进来（自己递归，不依赖新版本 node）
function walk(dir, out) {
  let list;
  try {
    list = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return;
  }
  for (const it of list) {
    const full = path.join(dir, it.name);
    if (it.isDirectory()) {
      if (it.name === 'node_modules' || it.name === '.git') continue;
      walk(full, out);
    } else if (it.name.endsWith('.js')) {
      out.push(full);
    }
  }
}

// 项目路径 → 工作区相对路径（统一用 /）
function rel(abs) {
  return path.relative(ROOT, abs).split(path.sep).join('/');
}

// 解析 require 的相对路径，返回目标文件是否存在
function resolveRequire(fromFile, spec) {
  if (spec.charAt(0) !== '.') return null;                 // 包名，跳过
  const dir = path.dirname(path.join(ROOT, fromFile));
  let target = path.normalize(path.join(dir, spec));
  if (!target.endsWith('.js')) target += '.js';
  return { abs: target, exists: fs.existsSync(target) };
}

// 看一个模块导出了什么
// 返回 { kind: 'function' } 或 { kind: 'object', keys: [...] } 或 null
function exportsOf(code) {
  if (!code) return null;
  if (/module\.exports\s*=\s*[A-Za-z_$][\w$]*\s*;/.test(code)) return { kind: 'value' };
  if (/module\.exports\s*=\s*function/.test(code)) return { kind: 'function' };
  const m = code.match(/module\.exports\s*=\s*\{([\s\S]*?)\};/);
  if (!m) return null;
  const body = m[1];
  const keys = [];
  body.replace(/([A-Za-z_$][\w$]*)\s*:/g, (all, k) => { keys.push(k); return all; });
  if (!keys.length) body.replace(/([A-Za-z_$][\w$]*)\s*,/g, (all, k) => { keys.push(k); return all; });
  return { kind: 'object', keys };
}

// ---------------------------------------------------------------- 收集文件
const abs = [];
walk(path.join(ROOT, 'public'), abs);
walk(path.join(ROOT, 'config'), abs);
abs.push(path.join(ROOT, 'game.js'));

const src = {};   // 相对路径 → 源码
for (const a of abs) {
  const r = rel(a);
  try {
    src[r] = stripComments(fs.readFileSync(a, 'utf8'));
  } catch (e) {
    add('读文件', r, '读不出来：' + e.message);
  }
}

// ---------------------------------------------------------------- 规则 1
// require 指向的文件必须存在
for (const file of Object.keys(src)) {
  const re = /require\('([^']+)'\)/g;
  let m;
  while ((m = re.exec(src[file]))) {
    const r = resolveRequire(file, m[1]);
    if (r && !r.exists) {
      add('require 路径', file, "引用了不存在的文件：" + m[1]);
    }
  }
}

// ---------------------------------------------------------------- 规则 2
// 模块导出对象时，不能把它直接当函数调用；用到的成员必须真的导出
for (const file of Object.keys(src)) {
  const code = src[file];
  const re = /var\s+([A-Za-z_$][\w$]*)\s*=\s*require\('([^']+)'\)\s*;/g;
  let m;
  while ((m = re.exec(code))) {
    const name = m[1];
    const r = resolveRequire(file, m[2]);
    if (!r || !r.exists) continue;

    const targetRel = rel(r.abs);
    if (targetRel === file) continue;   // 自己引自己（注释里的示例），跳过

    const ex = exportsOf(src[targetRel]);
    if (!ex || ex.kind !== 'object') continue;

    // 抹掉字符串再扫成员：require 路径里的 "runtime.js" 不能被当成 runtime.js 成员
    const scan = code.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""');

    // 2a 被当函数调用
    if (new RegExp('\\b' + name + '\\s*\\(').test(scan)) {
      add('导出/调用', file, name + ' 是模块对象，却被当函数调用（应写成 ' + name + '.xxx）');
    }

    // 2b 用了不存在的成员
    const rx = new RegExp('\\b' + name + '\\.([A-Za-z_$][\\w$]*)', 'g');
    let u;
    while ((u = rx.exec(scan))) {
      if (!ex.keys.includes(u[1])) {
        add('导出/调用', file, name + '.' + u[1] + ' 不存在（' + targetRel + ' 只导出 ' + ex.keys.join(', ') + '）');
      }
    }
  }
}

// ---------------------------------------------------------------- 规则 3
// 固定件齐备
const FIXED = [
  'game.js',
  'public/boot/app.js',
  'public/boot/1/enableScreenLog.js',
  'public/boot/2/setCoordinateBase.js',
  'public/boot/3/createStage.js',
  'public/boot/4/showLoadingProgress.js',
  'public/boot/5/downloadResourcePackage.js',
  'public/boot/6/scene.js',
  'public/boot/6/1/readData.js',
  'public/boot/6/2/createAssets.js',
  'public/boot/6/3/createObjects.js',
  'public/boot/6/4/bindWire.js',
  'public/boot/7/startMainLoop.js',
  'public/boot/readyWatch.js',
  'public/boot/drawError.js',
  'public/support/runtime.js',
  'public/support/renderQueue.js',
  'public/support/renderer.js',
  'config/assets.js',
];
for (const f of FIXED) {
  if (!fs.existsSync(path.join(ROOT, f))) add('固定件', f, '缺文件');
}

// ---------------------------------------------------------------- 规则 4
// 用到的层号必须在 LAYER 里
const q = src['public/support/renderQueue.js'];
if (q) {
  const ex = exportsOf(q);
  const layerBlock = q.match(/var LAYER = \{([\s\S]*?)\n\};/);
  const layers = [];
  if (layerBlock) {
    layerBlock[1].replace(/([A-Za-z_$][\w$]*)\s*:/g, (all, k) => { layers.push(k); return all; });
  }
  for (const file of Object.keys(src)) {
    const rx = /\bLAYER\.([A-Za-z_$][\w$]*)/g;
    let u;
    while ((u = rx.exec(src[file]))) {
      if (!layers.includes(u[1])) {
        add('层号', file, 'LAYER.' + u[1] + ' 不存在（现有：' + layers.join(', ') + '）');
      }
    }
  }
}

// ---------------------------------------------------------------- 规则 5
// runtime.get 的 key，必须有人 set 过
const sets = new Set();
const gets = new Map();
for (const file of Object.keys(src)) {
  let m;
  const rset = /runtime\.set\('([^']+)'/g;
  while ((m = rset.exec(src[file]))) sets.add(m[1]);

  const rget = /runtime\.get\('([^']+)'\)/g;
  while ((m = rget.exec(src[file]))) {
    if (!gets.has(m[1])) gets.set(m[1], file);
  }
}
for (const [key, file] of gets) {
  if (!sets.has(key)) add('登记表', file, "取了 '" + key + "'，但全项目没人 set 过");
}

// ---------------------------------------------------------------- 汇报
console.log('');
if (!problems.length) {
  console.log('✅ 契约检查通过（' + Object.keys(src).length + ' 个文件，5 条规则）');
  console.log('');
  process.exit(0);
}

console.log('❌ 发现 ' + problems.length + ' 个问题：');
console.log('');
const byRule = {};
for (const p of problems) {
  if (!byRule[p.rule]) byRule[p.rule] = [];
  byRule[p.rule].push(p);
}
for (const rule of Object.keys(byRule)) {
  console.log('【' + rule + '】');
  for (const p of byRule[rule]) {
    console.log('  ' + p.file);
    console.log('    ' + p.msg);
  }
  console.log('');
}
process.exit(1);
