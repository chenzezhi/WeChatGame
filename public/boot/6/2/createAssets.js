'use strict';

/* ==================== 功能 ====================
 * 第 6 步 2 造素材 —— 把数据里写了 image 的行交给素材加载，登记到 assets。
 *
 * 怎么用：readData 之后 require 一次；加载完 mark('assets') 放行下一小步。
 * 产出：runtime 的 'assets'（图片路径 → { img, frames }）。
 * 行里写了 frames 就用图集帧表替掉整图那一帧；没写就是整图一帧 default。
 * 约定：只把文件变成对象，不管画、不管布局。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var watch = require('../../readyWatch.js');
var loadAssets = require('../../../support/loadAssets.js');
var splitAtlas = require('../../../support/splitAtlas.js');
var readText = require('../../../support/readText.js');
var ATLAS = require('../../../../config/atlas/index.js');

var data = runtime.get('data');
if (!data) throw new Error('[assets] no data: readData did not run');

// 网格切图：按图的宽高平均切成 col × row 格，帧名用 name 模板（* 换成 1..N）
// img  - 图（拿 width / height）
// grid - { col, row, name }
function gridFrames(img, grid) {
  var out = {};
  var w = img.width / grid.col;
  var h = img.height / grid.row;
  var n = 0;

  for (var r = 0; r < grid.row; r++) {
    for (var c = 0; c < grid.col; c++) {
      n++;
      out[String(grid.name).replace('*', n)] = {
        x: Math.round(c * w),
        y: Math.round(r * h),
        w: Math.round(w),
        h: Math.round(h),
        rotated: false,
      };
    }
  }

  return out;
}

// 图集名 → 帧表（帧名 → 矩形）
// name - config/atlas/index.js 里登记的名字
function frameTable(name) {
  var src = ATLAS[name];
  if (!src) throw new Error('[assets] unknown frames: ' + name);
  // 字符串 = 图集 json 的路径：读文本再 JSON.parse
  if (typeof src === 'string') return splitAtlas.parse(JSON.parse(readText.load(src)));

  return splitAtlas.parse(src);
}

// 清单：数据里写了 image 的行，同一个路径只加载一次
var list = [];
var seen = {};
var tables = {};   // 图片路径 → 帧表（来自图集）
var grids = {};    // 图片路径 → 网格切图规格（来自数据里的 grid）

for (var i = 0; i < data.rows.length; i++) {
  var row = data.rows[i];
  var isAudio = !!row.audio;
  var path = isAudio ? row.audio : row.image;

  if (!path) continue;

  // 图集帧表只属于图片
  if (row.frames) tables[path] = frameTable(row.frames);
  if (row.grid) grids[path] = row.grid;

  if (seen[path]) continue;
  seen[path] = true;

  // 图片按路径取（对象表里写的就是路径），音频按数据里的名字取
  list.push({
    name: isAudio ? row.name : path,
    type: isAudio ? 'audio' : 'image',
    path: path,
  });
}

// 加载结束后一次性登记，再报就绪
loadAssets.load(list, function (err, assets) {
  if (err) console.error('[assets] ' + err.message);

  var out = assets || {};

  // 图集的图：帧表换掉整图那一帧
  for (var p in tables) {
    if (out[p]) out[p].frames = tables[p];
  }

  // 网格切图：用图自己的宽高算每格
  for (var g in grids) {
    if (out[g]) out[g].frames = gridFrames(out[g].img, grids[g]);
  }

  runtime.set('assets', out);
  watch.mark('assets');

  console.log('[assets] ' + list.length + ' image(s)');
});
