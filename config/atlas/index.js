'use strict';

/* ==================== 功能 ====================
 * 图集注册表：图集名 → 图集数据。读表时全部合并进同一张帧表 data.frames。
 *
 * 值有两种写法：
 *   模块    require('./xxx.js')           已经是解析好的数组/对象
 *   字符串  'public/assets/合图/xx.json'   运行时读文本再 JSON.parse
 * 为什么不用 require 读 json：小程序端的 require 不接受拼出来的字符串，
 * 而这里的路径是运行时才知道的，所以 json 走"读文件"那条路。
 * ==============================================*/

/* ==================== 约定 ====================
 * 加一个图集 = 这里加一行；帧会自动进 data.frames，别处照写 帧名 就行
 * 帧名跨图集必须唯一：重名时后注册的覆盖，同时报一条错
 * 加完记得在 config/objects/asset.js 里登记那张 png 的名字
 * ==============================================*/

module.exports = {
  // UI 图集（格底、按钮、标题…）：Cocos 数组，直接 require
  map: require('./gameMap.js'),

  // 武器图标 + 格子底座 + 等级角标
  prop: 'public/assets/合图/武器和格子底座.json',

  // 怪物序列帧（idle / walk / atk）
  monster: 'public/assets/合图/怪物精灵图.json',

  // 地图装饰、篝火底座、小 boss 之类
  scene: 'public/assets/合图/游戏地图素材包1.json',

  // 篝火序列帧：手工按 4x3 网格切（仓库里的 json 只有一个整图帧，不够用）
  fire: require('./fire.js'),
};
