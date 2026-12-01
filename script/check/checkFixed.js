'use strict';

/* 规则：固定件必须齐备 —— 少一个游戏就起不来 */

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
  'public/support/dispatch.js',
  'public/support/boxes.js',
  'public/support/layout.js',
  'public/support/hooks.js',

  // 数据层：后缀统一 .txt，不许一张 .tsv 一张 .txt
  'config/alias.txt',
  'config/assets.txt',
  'config/boards.txt',
  'config/player.txt',
  'config/objects/list.txt',
  'config/atlas/gameMap.js',
];

module.exports = function (ctx) {
  const out = [];

  for (const f of FIXED) {
    if (!ctx.exists(f)) out.push({ file: f, msg: '缺文件' });
  }

  return out;
};
