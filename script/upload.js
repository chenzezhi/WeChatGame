#!/usr/bin/env node
/**
 * 微信小游戏 —— 预览二维码生成脚本
 * 每次都用时间戳作为预览版本号，避免微信端命中旧包缓存。
 */
'use strict';

const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

/* ================= 错误处理与加载 ================= */
process.on('uncaughtException', (e) => {
  console.error('\n未捕获异常：' + (e && e.message ? e.message : e));
  process.exit(1);
});

process.on('unhandledRejection', (e) => {
  console.error('\n未处理的 Promise 拒绝：' + (e && e.message ? e.message : e));
  process.exit(1);
});

function loadCI() {
  const candidates = [];
  try {
    const globalRoot = execSync('npm root -g', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (globalRoot) candidates.push(path.join(globalRoot, 'miniprogram-ci'));
  } catch (e) { /* 忽略 */ }

  candidates.push('/data/data/com.termux/files/usr/lib/node_modules/miniprogram-ci');
  candidates.push('miniprogram-ci');

  for (let i = 0; i < candidates.length; i++) {
    try {
      return require(candidates[i]);
    } catch (e) {}
  }
  throw new Error('无法加载 miniprogram-ci');
}

const ci = loadCI();

// 脚本现在住在 script/ 里，项目根是它的上一级
const SCRIPT_DIR = __dirname;
const PROJECT_DIR = path.resolve(SCRIPT_DIR, '..');

// 允许外部指定项目目录：
//   upload.sh / upload-proot.sh 会把复制后的目录传进来
const projectPath = process.env.WX_PROJECT_PATH
  ? path.resolve(process.env.WX_PROJECT_PATH)
  : PROJECT_DIR;

function readConfigAppid(dir) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'project.config.json'), 'utf8'));
    return (cfg && cfg.appid) || '';
  } catch (e) {
    return '';
  }
}

const CONFIG_APPID = readConfigAppid(projectPath);
const APPID = process.env.WX_APPID || CONFIG_APPID || 'wx03f8c7b1fb104183';
// 私钥可能跟脚本放一起（script/），也可能在项目根（CI 就是写在根）
function findKey() {
  if (process.env.WX_KEY_PATH) return process.env.WX_KEY_PATH;
  const cands = [
    path.join(SCRIPT_DIR, 'private.' + APPID + '.key'),
    path.join(projectPath, 'private.' + APPID + '.key'),
  ];
  for (let i = 0; i < cands.length; i++) {
    if (fs.existsSync(cands[i])) return cands[i];
  }
  return cands[0];
}

const privateKeyPath = findKey();

// 关键：版本号每次都不同，避免预览包被微信缓存复用
const BUILD_VERSION = process.env.WX_VERSION && /^[0-9.]+$/.test(process.env.WX_VERSION)
  ? process.env.WX_VERSION
  : '1.0.' + String(Date.now()).slice(-9);
const BUILD_DESC = process.env.WX_DESC || ('CI 自动预览 ' + new Date().toISOString());

const project = new ci.Project({
  appid: APPID,
  type: 'miniGame',
  projectPath: projectPath,
  privateKeyPath: privateKeyPath,
  ignores: [
    'node_modules/**/*',
    '*.key',
    'backup/**/*',
    '.git/**/*',
    // 脚本目录整包不上传（里面还躺着私钥）
    'script/**/*',
    '.github/**/*',
    'qrcode.jpg',
    'README.md',
    // 没调用的素材不上传：文件仍在本地，只是不进包
    'others/**/*',
    'docs/**/*',
  ],
});

const QR_PATH = path.join(projectPath, 'qrcode.jpg');

async function preview() {
  console.log('项目目录 : ' + projectPath);
  console.log('AppID    : ' + APPID);
  console.log('版本号   : ' + BUILD_VERSION);
  console.log('描述     : ' + BUILD_DESC);
  console.log('开始时间 : ' + new Date().toISOString());
  console.log('正在生成预览二维码...');

  const result = await ci.preview({
    project: project,
    version: BUILD_VERSION,
    desc: BUILD_DESC,
    robot: 1,
    qrcodeFormat: 'image',
    qrcodeOutputDest: QR_PATH,
    // 不过滤"无依赖文件"：图片和数据文件是运行时按字符串路径读的，
    // 静态分析看不见依赖，开着会被错别出包
    allowIgnoreUnusedFiles: false,
    setting: {
      es6: false,
      es7: false,
      minify: false,
    },
    onProgressUpdate: function (info) {
      console.log(typeof info === 'string' ? info : JSON.stringify(info));
    },
  });

  // 产物校验：确认二维码真的生成了，避免「假成功」后拿到旧图
  if (!fs.existsSync(QR_PATH)) {
    throw new Error('预览返回成功，但没有找到二维码文件：' + QR_PATH);
  }
  const stat = fs.statSync(QR_PATH);
  if (stat.size < 1000) {
    throw new Error('二维码文件异常（' + stat.size + ' 字节）：' + QR_PATH);
  }
  console.log('二维码已生成：' + QR_PATH);
  console.log('  大小 : ' + stat.size + ' 字节');
  console.log('  时间 : ' + stat.mtime.toISOString());

  console.log('预览二维码生成成功！');
  console.log('提示：扫码前先在微信里删除旧的小游戏（或清缓存），否则可能复用旧包。');
  return result;
}

preview().catch(function (error) {
  console.error('===== 预览失败 =====');
  console.error('message: ' + (error && error.message));
  console.error('code   : ' + (error && error.code));
  process.exitCode = 1;
});
