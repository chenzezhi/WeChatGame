'use strict';

/* ==================== 功能 ====================
 * 检查器的公共底座 —— 收集文件、剥注释、解析导出。
 *
 * 只提供工具，不判断任何规则。规则在 check/ 下的各文件里。
 * ==============================================*/

const fs = require('fs');
const path = require('path');

/* ==================== 约定 ====================
 * 所有源码在进规则之前都剥掉注释：
 *   注释里的示例代码不是真代码，拿去检查全是误报
 * 扫成员访问前还要抹掉字符串：
 *   require('../support/runtime.js') 里的 "runtime." 不是成员访问
 * 工作区相对路径统一用 /，不出现反斜杠
 * ==============================================*/

// 剥掉注释；行注释只认"前面不是冒号"的 //，避开字符串里的 http://
function stripComments(code) {
  return String(code)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

// 抹掉字符串内容，保留引号，方便扫标识符
function stripStrings(code) {
  return String(code)
    .replace(/'[^']*'/g, "''")
    .replace(/"[^"]*"/g, '""');
}

// 递归收集 .js，跳过 node_modules / .git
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

// 看一个模块导出了什么
// 返回 { kind: 'function' } / { kind: 'object', keys } / { kind: 'value' } / null
function parseExports(code) {
  if (!code) return null;
  if (/module\.exports\s*=\s*function/.test(code)) return { kind: 'function' };
  if (/module\.exports\s*=\s*[A-Za-z_$][\w$]*\s*;/.test(code)) return { kind: 'value' };

  const m = code.match(/module\.exports\s*=\s*\{([\s\S]*?)\};/);
  if (!m) return null;

  const keys = [];
  m[1].replace(/([A-Za-z_$][\w$]*)\s*:/g, (all, k) => { keys.push(k); return all; });
  if (!keys.length) {
    m[1].replace(/([A-Za-z_$][\w$]*)\s*,/g, (all, k) => { keys.push(k); return all; });
  }
  return { kind: 'object', keys: keys };
}

// 建上下文：一次读全，后面各规则共用
// root - 项目根目录的绝对路径
function createContext(root) {
  const abs = [];
  walk(path.join(root, 'public'), abs);
  walk(path.join(root, 'config'), abs);

  const gameFile = path.join(root, 'game.js');
  if (fs.existsSync(gameFile)) abs.push(gameFile);

  const raw = {};    // 相对路径 → 原始源码
  const code = {};   // 相对路径 → 剥掉注释的源码
  const scan = {};   // 相对路径 → 再抹掉字符串的源码

  for (const a of abs) {
    const r = path.relative(root, a).split(path.sep).join('/');
    raw[r] = fs.readFileSync(a, 'utf8');
    code[r] = stripComments(raw[r]);
    scan[r] = stripStrings(code[r]);
  }

  // 项目相对路径 → 绝对路径是否存在
  function exists(rel) {
    return fs.existsSync(path.join(root, rel));
  }

  // 从某个文件出发解析 require 的相对路径
  // 返回 { rel, exists }；包名（不以 . 开头）返回 null
  function resolve(fromFile, spec) {
    if (spec.charAt(0) !== '.') return null;
    const dir = path.dirname(path.join(root, fromFile));
    let target = path.normalize(path.join(dir, spec));
    if (!target.endsWith('.js')) target += '.js';
    const r = path.relative(root, target).split(path.sep).join('/');
    return { rel: r, exists: fs.existsSync(target) };
  }

  return {
    root: root,
    files: code,
    raw: raw,
    scan: scan,
    exists: exists,
    resolve: resolve,
    exportsOf: function (rel) { return parseExports(code[rel]); },
  };
}

module.exports = {
  createContext: createContext,
  stripComments: stripComments,
  stripStrings: stripStrings,
  parseExports: parseExports,
};
