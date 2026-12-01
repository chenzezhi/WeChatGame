'use strict';

/* ==================== 功能 ====================
 * 对象表：素材 —— 文件路径 → 名字。别处用 名字 引用素材，不写路径。
 * ==============================================*/

/* ==================== 约定 ====================
 * 类型   image = 图片，audio = 音效
 * 名字   别处就靠这个名字取素材（图 / 帧 那几列）
 * 路径   包内路径，从 public 开始写
 * 加一个素材 = 这里加一项；代码不动
 * 图集是"一张大图 + 一个帧表"：帧表在 config/atlas/index.js 里登记
 * ==============================================*/

module.exports = [
  // ── 图集大图（帧名从 config/atlas/index.js 来）
  {
    类型: 'image',
    名字: 'map',
    路径: 'public/assets/合图/gameMap.png',
  },
  {
    类型: 'image',
    名字: '道具',
    路径: 'public/assets/合图/武器和格子底座.png',
  },
  {
    类型: 'image',
    名字: '怪物',
    路径: 'public/assets/合图/怪物精灵图.png',
  },
  {
    类型: 'image',
    名字: '场景',
    路径: 'public/assets/合图/游戏地图素材包1.png',
  },
  {
    类型: 'image',
    名字: '篝火',
    路径: 'public/assets/篝火精灵图.png',
  },

  // ── 界面用的散图
  {
    类型: 'image',
    名字: 'bg',
    路径: 'public/assets/mapBg/mb1.jpg',
  },
  {
    类型: 'image',
    名字: 'girl',
    路径: 'public/assets/小女孩.png',
  },
  {
    类型: 'image',
    名字: 'shopBg',
    路径: 'public/assets/shopBg.png',
  },
  {
    类型: 'image',
    名字: '战斗',
    路径: 'public/assets/战斗.png',
  },
  {
    类型: 'image',
    名字: '银币',
    路径: 'public/assets/银币.png',
  },
  {
    类型: 'image',
    名字: '金币',
    路径: 'public/assets/金币.png',
  },
  {
    类型: 'image',
    名字: '生命值',
    路径: 'public/assets/生命值.png',
  },
  {
    类型: 'image',
    名字: '齿轮',
    路径: 'public/assets/齿轮.png',
  },
  {
    类型: 'image',
    名字: '返回',
    路径: 'public/assets/返回.png',
  },
  {
    类型: 'image',
    名字: '叉1',
    路径: 'public/assets/叉1.png',
  },
  {
    类型: 'image',
    名字: '叉2',
    路径: 'public/assets/叉2.png',
  },
  {
    类型: 'image',
    名字: '菜单背景',
    路径: 'public/assets/菜单背景图.png',
  },
  {
    类型: 'image',
    名字: '阴影',
    路径: 'public/assets/地图边缘阴影.png',
  },
  {
    类型: 'image',
    名字: '音乐图标',
    路径: 'public/assets/游戏音乐.png',
  },
  {
    类型: 'image',
    名字: '音效图标',
    路径: 'public/assets/游戏音效.png',
  },

  // ── 音频
  {
    类型: 'audio',
    名字: 'step',
    路径: 'public/assets/music/walk.mp3',
  },
  {
    类型: 'audio',
    名字: 'bgm1',
    路径: 'public/assets/music/bgm1.mp3',
  },
];
