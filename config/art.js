'use strict';

/* ==================== 功能 ====================
 * 美术映射 —— 等级用哪种底板、篝火底座、拖到垃圾桶时的缩放。
 *
 * 从 MyGame3（旧项目）的 public/config/art.js 搬过来，路径换成本项目的 public/。
 * ==============================================*/

/* ==================== 约定 ====================
 * 等级不换模型，只换底板颜色：1 青 / 2 绿 / 3 紫 / 4 金 / 5 红
 * 卡槽和棋盘用同一套底板 —— 同一张卡挪到格子上颜色不变
 * ==============================================*/

module.exports = {
  // 底板（下标 = 等级 - 1）
  bg: [
    'prop_bg_2',   // 1 级：青
    'prop_bg_1',   // 2 级：绿
    'prop_bg_3',   // 3 级：紫
    'prop_bg_4',   // 4 级：金
    'prop_bg_5',   // 5 级：红
  ],

  // 等级角标（图集里 1~5 各一个）
  lv: 'prop_bag_lv_bg_',

  // 武器图标：键 = 武器的 形状（旧项目 art.js 的 icon 映射）
  // spin 在旧项目里没有映射（退回代码画的形状），这里借用旋转镖那张图
  icon: {
    sword: 'prop_icon_124',
    axe: 'prop_icon_245',
    spear: 'prop_icon_282',
    staff: 'prop_icon_294',
    heal: 'prop_icon_141',
    speed: 'prop_icon_263',
    spin: 'prop_icon_281',
  },

  // 篝火：底座是石砌火盆，压在火焰下面
  mapAtlas: '场景',
  fireBase: 'unFire',
  fireBaseWidthRatio: 1.15,   // 底座宽度占火焰宽度的比例
  fireBaseOffsetY: 0.34,      // 底座中心相对火焰的纵向偏移（正数往下）

  // 地图边缘随机撒的树/草丛
  trees: ['sleepTree', 'tree1', 'tree2'],

  // 拖到垃圾桶上时，卡牌缩到多少、往上抬多少（露出垃圾桶的红光）
  trashShrink: 0.55,
  trashLiftRatio: 0.75,

  // Boss 来袭横幅（旧项目 monster.js：drawMapAni / 顶部 0.167 / 宽 0.5 / 3 秒 / 抖 1.5 秒）
  bannerFrame: 'drawMapAni',
  bannerTopRatio: 0.167,
  bannerWidthRatio: 0.5,
  bannerMs: 3000,
  bannerShakeMs: 1500,

  // 战斗缩放后压暗边缘用（乘算，只压暗不发白）
  vignette: {
    图: '阴影',
    alpha: 0.75,
  },
};
