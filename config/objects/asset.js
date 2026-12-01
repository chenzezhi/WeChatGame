'use strict';

/* ==================== 功能 ====================
 * 对象表：素材 —— 文件路径 → 名字。别处用 名字 引用素材，不写路径。
 * ==============================================*/

/* ==================== 约定 ====================
 * 类型   image = 图片，audio = 音效
 * 名字   别处就靠这个名字取素材（图 / 帧 那几列）
 * 路径   包内路径，从 public 开始写
 * 加一个素材 = 这里加一项；代码不动
 * ==============================================*/

module.exports = [
  // 背景图
  {
    类型: 'image',
    名字: 'bg',
    路径: 'public/assets/mapBg/mb1.jpg',
  },
  // 人物立绘
  {
    类型: 'image',
    名字: 'girl',
    路径: 'public/assets/小女孩.png',
  },
  // 图集大图：配 config/atlas/gameMap.js 用，帧名从那边来
  {
    类型: 'image',
    名字: 'map',
    路径: 'public/assets/合图/gameMap.png',
  },
  // 商店底图
  {
    类型: 'image',
    名字: 'shopBg',
    路径: 'public/assets/shopBg.png',
  },
  // 走路音效
  {
    类型: 'audio',
    名字: 'step',
    路径: 'public/assets/music/walk.mp3',
  },
  // 开始战斗按钮用的图
  {
    类型: 'image',
    名字: '战斗',
    路径: 'public/assets/战斗.png',
  },
];
